import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { createAudio } from '../audio/index.ts';
import { createCharacter } from '../character/index.ts';
import { createNet } from '../net/index.ts';
import { createAtmosphere } from '../render/atmosphere.ts';
import { GuideString } from '../render/guide.ts';
import { MaterialLibrary, WorldView } from '../render/worldView.ts';
import { MOVE, TICK } from '../shared/constants.ts';
import type { CharacterPose, V3, WorldDef } from '../shared/types.ts';
import { Controller, newPlayer, type PlayerState } from '../sim/controller.ts';
import { initPhysics, PhysWorld, toLocal, toWorld } from '../sim/physics.ts';
import { createUi } from '../ui/index.ts';
import { buildWorld, sectionAt } from '../world/index.ts';
import type { AtmosphereView, AudioView, CharacterView, NetView, RemotePlayer, Settings, UiActions, UiView } from './contracts.ts';
import { EndingFlight } from './ending.ts';
import { Input } from './input.ts';
import { clearRun, keepAlive, loadRun, parseRun, saveRun, takeRun, type RunSave } from './save.ts';

export interface GameOptions { only?: string[]; dev: boolean }

const lerp = (a: number, b: number, f: number) => a + (b - a) * f;
const lerpAngle = (a: number, b: number, f: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * f;

export class Game {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(72, 1, 0.08, 4000);
  readonly renderer: THREE.WebGLRenderer;
  readonly input: Input;
  readonly ui: UiView;
  readonly audio: AudioView;
  readonly net: NetView;
  def!: WorldDef;
  phys!: PhysWorld;
  ctrl!: Controller;
  view!: WorldView;
  atmosphere!: AtmosphereView;
  character!: CharacterView;
  guide!: GuideString;

  state: PlayerState = newPlayer([0, 0, 0]);
  private prev: PlayerState = this.state;
  worldTime = 0;
  playing = false;
  paused = false;
  finished = false;
  /** Replaces the camera while taking pictures. */
  freeCamera: { p: V3; look: V3 } | null = null;
  /** Runs before each tick reads the input. Used by the autopilot. */
  beforeTick: (() => void) | null = null;
  ticks = 0;

  /** The flight home after the finish, once it has begun. */
  flight: EndingFlight | null = null;
  private flightDelay = 0;
  private resting = false;

  private seconds = 0;
  private best = 0;
  private falls = 0;
  private lost = 0;
  private jumps = 0;
  private idle = 0;
  private heard = new Set<string>();
  private sections = new Set<string>();
  private section = '';
  private acc = 0;
  private slow = 0;
  private last = 0;
  private saveTimer = 0;
  private boom = 3.9;
  private camY = 0;
  private roll = 0;
  private fov = 72;
  private readonly friends = new Map<string, { view: CharacterView; tag: THREE.Sprite; name: string; coat: number }>();
  private readonly shadow: THREE.Mesh;
  private readonly camBall = new RAPIER.Ball(0.16);
  readonly stats = { frames: 0, ms: 0 };

  constructor(private readonly canvas: HTMLCanvasElement, uiRoot: HTMLElement, private readonly opts: GameOptions) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.input = new Input(canvas);
    this.net = createNet();
    this.audio = createAudio();
    this.ui = createUi(uiRoot, this.actions());
    this.audio.onLine = (text, seconds) => this.ui.subtitle(text, seconds + 0.6);
    this.input.onPause = () => this.pause();
    this.net.onEvent = (e) => {
      const said = { joined: 'joined the climb', left: 'left', dropped: 'lost connection. Their place is kept', back: 'is back', finished: 'reached the top' }[e.t];
      this.ui.toast(`${e.name} ${said}`);
      if (e.t === 'joined') this.audio.ui('join');
    };
    const g = new THREE.CircleGeometry(0.34, 24).rotateX(-Math.PI / 2);
    this.shadow = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.shadow.renderOrder = 2;
    keepAlive();
    window.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.store(true); });
    window.addEventListener('pagehide', () => this.store(true));
    // Ctrl+W is one slip away from the movement keys.
    window.addEventListener('beforeunload', (e) => { if (this.playing && !this.finished && this.state.y > 8 && !this.opts.dev) e.preventDefault(); });
  }

  async load(): Promise<void> {
    this.ui.loading(0.05, 'Waking the wind');
    await initPhysics();
    this.def = await buildWorld({ only: this.opts.only, onError: (id, e) => { console.error(`section ${id} failed`, e); if (!this.opts.dev) throw e; } });
    this.ui.loading(0.35, 'Stacking the sky');
    await new Promise((r) => setTimeout(r, 0));
    this.phys = new PhysWorld(this.def);
    this.ctrl = new Controller(this.phys);
    const mats = new MaterialLibrary();
    this.atmosphere = createAtmosphere(this.scene, this.renderer, mats);
    mats.init();
    this.ui.loading(0.55, 'Tying it all together');
    await new Promise((r) => setTimeout(r, 0));
    this.view = new WorldView(this.def, mats);
    this.scene.add(this.view.group, this.shadow);
    this.guide = new GuideString(this.def, mats);
    this.scene.add(this.guide.group);
    this.character = createCharacter(this.ui.settings.coat);
    this.scene.add(this.character.object);
    this.applySettings(this.ui.settings);
    this.resize();
    this.state = newPlayer(this.def.spawn.p, this.def.spawn.yaw);
    this.prev = this.state;
    this.input.yaw = this.def.spawn.yaw;
    this.camY = this.state.y;
    this.ui.loading(0.8, 'Hanging the last lanterns');
    await Promise.race([this.view.ready, new Promise((r) => setTimeout(r, 8000))]);
    this.ui.loading(1, 'Ready');
    this.last = performance.now();
    this.renderer.setAnimationLoop((now) => this.frame(now));
  }

  menu(room: string | null): void {
    const r = loadRun();
    this.ui.showMenu({ resume: r && !this.opts.only ? { height: r.state.y, seconds: r.seconds } : null, room: room ?? r?.room ?? null });
  }

  private actions(): UiActions {
    return {
      // Leaving first also calls off a join that is still waiting for its answer.
      solo: () => { this.net.leave(); this.begin(loadRun()?.room ? null : takeRun()); },
      carryOnAlone: () => { this.net.leave(); const r = takeRun(); if (r?.room) this.net.forgetRoom(r.room); this.begin(r && { ...r, room: null }); },
      createRoom: async () => { this.endKeptRun(); const j = await this.net.create(this.ui.settings.name || 'Climber', this.ui.settings.coat); this.enterRoom(j.room, j.resume, false, true); return j.room; },
      joinRoom: async (code) => { const j = await this.net.join(code, this.ui.settings.name || 'Climber', this.ui.settings.coat); this.enterRoom(j.room, j.resume, !!j.secondTab); },
      pause: () => this.pause(),
      resume: () => { this.paused = false; this.ui.hidePause(); this.input.enabled = true; this.input.lock(); this.audio.pause(false); },
      quit: () => { this.endKeptRun(); this.net.leave(); clearRun(); this.playing = false; this.paused = false; history.replaceState(null, '', '/'); this.input.enabled = false; this.ui.hidePause(); this.reset(); this.menu(null); },
      restart: () => { this.reset(); this.paused = false; this.ui.hidePause(); this.input.enabled = true; this.input.lock(); this.audio.pause(false); },
      settings: (s) => this.applySettings(s),
      sound: (s) => this.audio.ui(s),
    };
  }

  /** A run being given up may also be kept by a room this page is not in, for example after a refresh. */
  private endKeptRun() {
    const kept = this.playing ? null : loadRun()?.room;
    if (kept && kept !== this.net.room) this.net.forgetRoom(kept);
  }

  private enterRoom(room: string, resume: string | null, secondTab: boolean, carry = false) {
    history.replaceState(null, '', `/r/${room}`);
    const local = secondTab ? null : loadRun();
    // Whichever copy of the run is newer wins: this browser may have climbed on while the connection was down.
    const remote = parseRun(resume);
    // Someone who opens a room in the middle of a climb brings the climb along.
    const mine = local && (local.room === room || carry) ? takeRun() : null;
    this.begin(mine && (!remote || mine.savedAt > remote.savedAt) ? mine : remote);
  }

  private applySettings(s: Settings) {
    this.input.sensitivity = s.sensitivity;
    this.input.invertY = s.invertY;
    this.audio.apply(s);
    if (!this.atmosphere) return;
    this.view.quality = { low: { near: 70, aniso: 2 }, medium: { near: 110, aniso: 4 }, high: { near: 170, aniso: 8 } }[s.quality];
    this.atmosphere.setQuality(s.quality);
    this.character.setCoat(s.coat);
    this.resize();
  }

  /** Counters of a climb that starts now. */
  private newRun() {
    this.seconds = this.best = this.falls = this.lost = this.jumps = this.idle = 0;
    this.finished = false;
    this.section = ''; this.sections.clear(); this.heard.clear();
    this.net.newRun();
  }

  private reset() {
    this.state = newPlayer(this.def.spawn.p, this.def.spawn.yaw);
    this.prev = this.state;
    this.newRun();
    this.flightDelay = 0;
    this.view.hidden.clear();
    if (this.flight) { this.scene.remove(this.flight.group); this.flight.dispose(); this.flight = null; }
    this.input.yaw = this.def.spawn.yaw; this.input.pitch = -0.12;
  }

  /** Starts climbing, from a saved run or from the ground. */
  begin(save: RunSave | null): void {
    this.reset();
    if (save) {
      this.state = { ...newPlayer([0, 0, 0]), ...save.state };
      this.prev = this.state;
      this.seconds = save.seconds; this.best = save.best; this.falls = save.falls; this.lost = save.lost; this.jumps = save.jumps;
      this.heard = new Set(save.heard);
      this.input.yaw = save.state.yaw;
      if (this.net.worldTime() === null) this.worldTime = save.worldTime;
    }
    this.syncClock(this.net.worldTime() ?? this.worldTime);
    if (save) this.reattach();
    this.camY = this.state.y;
    this.playing = true; this.paused = false;
    this.ui.hideMenu();
    this.audio.unlock();
    this.input.clear();
    this.input.enabled = true;
    this.input.lock();
    this.audio.narrate({ t: 'start', resumed: !!save });
  }

  /** A saved player on a moving piece returns to the same spot on that piece, wherever it is now. */
  private reattach() {
    const s = this.state as RunSave['state'], id = s.moverId;
    if (s.mover < 0 && !id) return;
    const i = id ? this.phys.moverIndex.get(id) : undefined, l = s.onMover;
    if (i === undefined || !l) { s.mover = -1; s.mode = 'air'; return; }
    const p = toWorld(this.phys.movers[i]!, l);
    s.x = p[0]; s.y = p[1]; s.z = p[2];
    // Hands keep their hold: the ledge is stored in the piece's own space.
    if (s.mode === 'hang' || s.mode === 'climb') { s.mover = i; return; }
    s.y += 0.03; s.mode = 'air'; s.mover = -1;
  }

  private syncClock(t: number) { this.worldTime = t; this.phys.setTime(t - TICK); this.phys.setTime(t); }

  pause(): void {
    if (!this.playing || this.paused || this.input.fakeLock) return;
    this.paused = true;
    this.input.enabled = false; this.input.clear(); this.input.unlock();
    this.audio.pause(true);
    this.ui.showPause({ room: this.net.room });
    this.store(true);
  }

  private snapshot(): RunSave {
    const s = this.state, m = s.mover >= 0 ? this.phys.movers[s.mover]! : null;
    const state: RunSave['state'] = { ...s, moverId: m ? m.def.id : null, onMover: m ? toLocal(m, s.x, s.y, s.z) : undefined };
    return { state, worldTime: this.worldTime, seconds: this.seconds, best: this.best, falls: this.falls, lost: this.lost, jumps: this.jumps, heard: [...this.heard], room: this.net.room, savedAt: Date.now() };
  }
  private store(now = false) {
    if (!this.playing || this.finished || this.opts.only) return;
    if (!now && this.saveTimer > 0) return;
    this.saveTimer = 1;
    saveRun(this.snapshot());
  }

  private startFlight() {
    const s = this.state, land = this.def.spawn.p;
    this.flight = new EndingFlight([s.x, s.y, s.z], [land[0], 0, land[2]], this.camera.position, this.view.mats);
    this.view.hidden.add('quiet/kite');
    this.scene.add(this.flight.group);
    this.input.firstPerson = false;
  }

  private tick() {
    this.beforeTick?.();
    const inp = this.input.sample();
    const room = this.net.worldTime();
    let dt: number = TICK;
    if (room !== null) {
      // Friends share the clock, so slow motion slows this player only while the world keeps its pace.
      dt = TICK / lerp(1, MOVE.slowScale, this.slow);
      const err = room - (this.worldTime + dt);
      if (Math.abs(err) > 1) dt += err; else dt += Math.max(-0.5, Math.min(1, err * 2)) * dt;
    }
    this.worldTime += dt;
    this.phys.setTime(this.worldTime, this.state, 340);
    this.prev = { ...this.state };
    if (this.flight) { this.ticks++; return; }
    if (this.flightDelay > 0 && (this.flightDelay -= TICK) <= 0) { this.startFlight(); return; }
    this.ctrl.step(this.state, inp, Math.max(1e-3, dt));
    this.ticks++;
    this.afterTick(inp.x !== 0 || inp.z !== 0 || inp.jump);
  }

  private afterTick(active: boolean) {
    const s = this.state;
    if (active) this.resting = false;
    if (!this.finished && !this.resting) this.seconds += TICK;
    this.idle = active || s.mode !== 'ground' ? 0 : this.idle + TICK;
    if (this.idle > 0 && Math.floor(this.idle) !== Math.floor(this.idle - TICK) && Math.floor(this.idle) % 45 === 0) this.audio.narrate({ t: 'idle', seconds: this.idle, height: s.y });
    for (const e of this.ctrl.events) {
      this.audio.event(e);
      if (e.t === 'jump') this.jumps++;
      if (e.t === 'land' && e.fell > 6) {
        this.falls++; this.lost += e.fell;
        this.ui.fell(e.fell);
        this.audio.narrate({ t: 'fell', lost: e.fell, height: s.y });
      }
    }
    this.ctrl.events.length = 0;
    if (s.mode === 'ground') {
      const sec = sectionAt(s.y);
      if (sec.id !== this.section) {
        this.section = sec.id;
        const first = !this.sections.has(sec.id);
        this.sections.add(sec.id);
        if (first) this.ui.sectionTitle(sec.title, s.y);
        this.audio.narrate({ t: 'section', id: sec.id, first });
      }
      if (s.y > this.best) { if (this.best > 20 && Math.floor(s.y / 100) > Math.floor(this.best / 100)) this.audio.narrate({ t: 'best', height: s.y }); this.best = s.y; }
    }
    for (const t of this.def.triggers) {
      if (this.heard.has(t.id)) continue;
      if (Math.hypot(t.p[0] - s.x, t.p[1] - s.y, t.p[2] - s.z) < t.r) { if (!t.repeat) this.heard.add(t.id); if (t.say) this.audio.say(t.say); }
    }
    const f = this.def.finish;
    if (!this.finished && s.mode === 'ground' && Math.hypot(f.p[0] - s.x, f.p[1] - s.y, f.p[2] - s.z) < f.r) {
      this.finished = true;
      this.flightDelay = 4;
      // The last card frees the mouse, which must not count as pausing.
      this.input.enabled = false; this.input.clear();
      clearRun();
      this.net.sendFinished(this.seconds);
      this.audio.narrate({ t: 'finish', seconds: this.seconds });
      this.ui.ending({ seconds: this.seconds, falls: this.falls, lost: this.lost, jumps: this.jumps });
    }
  }

  /** Share of the chosen resolution in use. Slow graphics cards get fewer pixels instead of fewer frames. */
  private pixels = 1;
  private pace = 1 / 60;
  private paceTimer = 4;
  private calm = 0;
  private keepPace(real: number) {
    if (this.opts.dev || !this.playing || this.paused || real >= 0.1) return;
    this.pace += (real - this.pace) * 0.03;
    this.calm += real;
    if ((this.paceTimer -= real) > 0) return;
    this.paceTimer = 2;
    if (this.pace > 1 / 50 && this.pixels > 0.6) { this.pixels = Math.max(0.6, this.pixels * 0.85); this.calm = 0; this.resize(); }
    else if (this.pace < 1 / 58 && this.pixels < 1 && this.calm > 25) { this.pixels = Math.min(1, this.pixels / 0.92); this.calm = 0; this.resize(); }
  }

  private frame(now: number) {
    const real = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    const t0 = performance.now();
    this.keepPace(real);
    this.input.frame(real);
    // In a room the world cannot stop for one player's pause menu, but the player can.
    const run = this.playing && !(this.paused && this.net.worldTime() === null);
    if (run) {
      const want = this.input.sample(true).slow ? 1 : 0;
      this.slow += (want - this.slow) * (1 - Math.exp(-real * 14));
      this.acc += real * lerp(1, MOVE.slowScale, this.slow);
      let n = 0;
      while (this.acc >= TICK && n++ < 8) { this.tick(); this.acc -= TICK; }
      if (n >= 8) this.acc = 0;
      this.saveTimer -= real;
      this.store();
    } else if (!this.playing) {
      this.worldTime += real;
      this.phys.setTime(this.worldTime);
      this.acc = TICK;
    }
    this.draw(real, Math.min(1, this.acc / TICK));
    this.stats.frames++; this.stats.ms += performance.now() - t0;
  }

  private readonly pos = new THREE.Vector3();
  private draw(dt: number, a: number) {
    const s = this.state, q = this.prev;
    this.pos.set(lerp(q.x, s.x, a), lerp(q.y, s.y, a), lerp(q.z, s.z, a));
    const pose = this.ctrl.pose(s, this.input.yaw, this.input.pitch);
    pose.p = [this.pos.x, this.pos.y, this.pos.z];
    pose.yaw = lerpAngle(q.yaw, s.yaw, a);
    if (this.flight) this.fly(dt, pose);
    this.character.update(dt, pose);
    if (!this.flight || this.freeCamera) this.placeCamera(dt);
    this.placeShadow();
    this.view.update(dt, this.camera.position, this.phys, a);
    this.guide.update(dt, this.camera.position, this.worldTime);

    if (this.net.room) {
      const m = s.mover >= 0 ? this.phys.movers[s.mover]! : null;
      this.net.send(pose, m ? m.def.id : null, m ? toLocal(m, s.x, s.y, s.z) : null, JSON.stringify(this.snapshot()));
    }
    const friends = this.net.room ? this.net.remotes((id, l) => this.moverPoint(id, l)) : [];
    this.drawFriends(dt, friends);

    const fall = s.mode === 'air' ? Math.max(0, -s.vy) : 0;
    this.atmosphere.update({ dt, camera: this.camera, player: this.pos, worldTime: this.worldTime, slow: this.slow, fall });
    this.audio.update({ dt, height: s.y, section: this.section, fall, speed: pose.speed, slow: this.slow, airborne: s.mode === 'air' });
    if (this.playing) this.ui.hud({
      height: Math.max(0, s.y), best: this.best, seconds: this.seconds, section: this.section, slow: this.slow > 0.3, net: this.net.status, room: this.net.room,
      players: [{ id: 'me', name: this.ui.settings.name || 'You', coat: this.ui.settings.coat, height: Math.max(0, s.y), me: true, online: true, finished: this.finished },
        ...friends.map((f) => ({ id: f.id, name: f.name, coat: f.coat, height: f.height, me: false, online: f.online, finished: f.finished }))],
    });
    this.atmosphere.render(this.scene, this.camera);
  }

  /** Follows the kite home, then hands the controls back on the ground. */
  private fly(dt: number, pose: CharacterPose) {
    const f = this.flight!, r = f.update(dt), s = this.state;
    Object.assign(pose, r.pose);
    this.pos.set(...r.pose.p);
    s.x = r.pose.p[0]; s.y = r.pose.p[1]; s.z = r.pose.p[2]; s.vx = s.vy = s.vz = 0; s.yaw = r.pose.yaw; s.mover = -1;
    this.camera.position.copy(r.camera); this.camera.lookAt(r.look);
    this.camera.fov = this.ui.settings.fov; this.camera.updateProjectionMatrix();
    this.character.object.visible = true;
    if (f.done) {
      this.scene.remove(f.group); f.dispose(); this.flight = null;
      this.state = newPlayer([s.x, s.y + 0.05, s.z], s.yaw); this.prev = this.state; this.camY = s.y;
      this.input.yaw = s.yaw; this.input.pitch = -0.05;
      // Back on the ground, so whatever comes next is a new climb. Its clock waits for the first step.
      this.newRun(); this.resting = true;
    }
  }

  /** Mover-local point to world, using the poses drawn this frame. */
  private moverPoint(id: string, l: V3): V3 | null {
    const i = this.phys.moverIndex.get(id);
    if (i === undefined) return null;
    const g = this.view.movers[i]!;
    const v = new THREE.Vector3(...l).applyQuaternion(g.quaternion).add(g.position);
    return [v.x, v.y, v.z];
  }

  private placeCamera(dt: number) {
    const cam = this.camera, s = this.state, st = this.ui.settings;
    if (this.freeCamera) {
      cam.position.set(...this.freeCamera.p); cam.up.set(0, 1, 0); cam.lookAt(...this.freeCamera.look); cam.fov = st.fov; cam.updateProjectionMatrix();
      this.character.setFirstPerson(false);
      return;
    }
    if (!this.playing) {
      // Slow orbit behind the menu.
      const t = this.worldTime * 0.03;
      cam.position.set(Math.sin(t) * 74, 26 + Math.sin(t * 0.7) * 8, Math.cos(t) * 74);
      cam.lookAt(0, 58, 0); cam.fov = 58; cam.updateProjectionMatrix();
      return;
    }
    if (this.input.recentre) { this.input.recentre = false; this.input.yaw = s.yaw; this.input.pitch = -0.12; }
    // Steps and ledges should not shake the view.
    const k = s.mode === 'air' ? 30 : 13;
    this.camY = Math.abs(this.camY - this.pos.y) > 3 ? this.pos.y : lerp(this.camY, this.pos.y, 1 - Math.exp(-k * dt));
    const yaw = this.input.yaw, pitch = this.input.pitch;
    const first = this.input.firstPerson;
    this.character.setFirstPerson(first);
    const eye = new THREE.Vector3(this.pos.x, this.camY + (s.crouch ? 0.85 : 1.42), this.pos.z);
    cam.rotation.set(pitch, yaw, 0, 'YXZ');
    if (first) {
      cam.position.set(eye.x - Math.sin(yaw) * 0.12, eye.y + 0.06, eye.z - Math.cos(yaw) * 0.12);
    } else {
      const back = new THREE.Vector3(0, 0, 1).applyQuaternion(cam.quaternion);
      const want = this.input.zoom;
      const hit = this.phys.world.castShape({ x: eye.x, y: eye.y, z: eye.z }, { x: 0, y: 0, z: 0, w: 1 }, back, this.camBall, 0, want, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS);
      const room = hit ? Math.max(0.35, hit.time_of_impact - 0.05) : want;
      this.boom = room < this.boom ? lerp(this.boom, room, 1 - Math.exp(-30 * dt)) : lerp(this.boom, room, 1 - Math.exp(-5 * dt));
      this.boom = Math.min(this.boom, room + 0.4);
      cam.position.copy(eye).addScaledVector(back, this.boom);
      this.character.object.visible = this.boom > 0.75;
    }
    const speed = Math.hypot(s.vx, s.vz), fall = s.mode === 'air' ? Math.max(0, -s.vy - 6) : 0;
    const fov = st.fov + Math.max(0, speed - MOVE.run) * 2 + Math.min(16, fall * 0.55) - this.slow * 5;
    this.fov = lerp(this.fov, fov, 1 - Math.exp(-6 * dt));
    this.roll = lerp(this.roll, Math.min(1, fall / 40) * Math.sin(this.worldTime * 7) * 0.012, 1 - Math.exp(-8 * dt));
    cam.rotateZ(this.roll);
    cam.fov = this.fov; cam.updateProjectionMatrix();
  }

  /** A soft dark spot straight below the player, so jumps can be judged from the air. */
  private placeShadow() {
    const from = this.pos.y + 0.3;
    this.phys.focus(this.pos.y);
    const hit = this.phys.world.castRayAndGetNormal(new RAPIER.Ray({ x: this.pos.x, y: from, z: this.pos.z }, { x: 0, y: -1, z: 0 }), 40, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS);
    const h = hit ? hit.timeOfImpact - 0.3 : 99;
    this.shadow.visible = !!hit && h < 38;
    if (!hit) return;
    this.shadow.position.set(this.pos.x, from - hit.timeOfImpact + 0.015, this.pos.z);
    this.shadow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(hit.normal.x, hit.normal.y, hit.normal.z));
    this.shadow.scale.setScalar(1 + Math.min(1.2, h * 0.05));
    (this.shadow.material as THREE.MeshBasicMaterial).opacity = 0.42 * Math.max(0.25, 1 - h / 30);
  }

  private drawFriends(dt: number, list: RemotePlayer[]) {
    for (const [id, f] of this.friends) if (!list.some((r) => r.id === id)) { this.scene.remove(f.view.object, f.tag); f.view.dispose(); f.tag.material.map?.dispose(); f.tag.material.dispose(); this.friends.delete(id); }
    for (const r of list) {
      let f = this.friends.get(r.id);
      if (!f || f.name !== r.name || f.coat !== r.coat) {
        if (f) { this.scene.remove(f.view.object, f.tag); f.view.dispose(); f.tag.material.map?.dispose(); f.tag.material.dispose(); }
        f = { view: createCharacter(r.coat), tag: nameTag(r.name), name: r.name, coat: r.coat };
        this.scene.add(f.view.object, f.tag);
        this.friends.set(r.id, f);
      }
      const d = this.camera.position.distanceTo(f.view.object.position.set(...r.pose.p));
      f.view.object.visible = r.online || Math.floor(this.worldTime * 2) % 2 === 0;
      f.view.update(dt, r.pose as CharacterPose);
      f.tag.position.set(r.pose.p[0], r.pose.p[1] + 2.05, r.pose.p[2]);
      const k = Math.max(0.55, d * 0.055);
      f.tag.scale.set(k * 4, k, 1);
      f.tag.material.opacity = r.online ? 1 : 0.45;
    }
  }

  resize(): void {
    const w = window.innerWidth, h = window.innerHeight;
    const cap = { low: 1, medium: 1.25, high: 2 }[this.ui.settings.quality];
    const pr = Math.min(window.devicePixelRatio, cap) * this.pixels;
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.atmosphere?.resize(w, h, pr);
  }
}

function nameTag(name: string): THREE.Sprite {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const g = c.getContext('2d')!;
  g.font = '700 58px "Alegreya Sans", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 12; g.lineJoin = 'round'; g.strokeStyle = 'rgba(12,14,20,0.8)';
  g.strokeText(name, 256, 64, 490); g.fillStyle = '#fff'; g.fillText(name, 256, 64, 490);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, fog: false }));
  s.renderOrder = 10;
  return s;
}
