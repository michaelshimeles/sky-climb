// The courier in every state, driven by the real controller.
//   /dev/character.html                      everything, moving, from the back and the side
//   ?sheet=run,sprint&view=back,side         contact sheet: one row per state and view, columns are moments in time
//   ?rest=1&turns=180,90,0                   the bind pose; rest=idle for the first idle frame
//   ?coats=180                               every coat, seen from that angle
import * as THREE from 'three';
import { COATS } from '../game/contracts.ts';
import { createCharacter } from './index.ts';
import { BLOCKS, record, type Track } from './stage.ts';
import { newJoints, writeSkin } from './skin.ts';
import { TICK } from '../shared/constants.ts';

const q = new URLSearchParams(location.search);
const canvas = document.querySelector<HTMLCanvasElement>('#c')!;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight, false);
renderer.setScissorTest(true);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fc4dd);
const sun = new THREE.DirectionalLight(0xfff0d8, 3.2); sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
const sc = sun.shadow.camera; sc.left = -3; sc.right = 3; sc.top = 3; sc.bottom = -3; sc.far = 24;
scene.add(sun, sun.target, new THREE.HemisphereLight(0xcfe6ff, 0x8a7a66, 1.5));
const grid = document.createElement('canvas'); grid.width = grid.height = 64;
{ const g = grid.getContext('2d')!; g.fillStyle = '#b7a68d'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#a4937b'; g.fillRect(0, 0, 32, 32); g.fillRect(32, 32, 32, 32); }
const tex = new THREE.CanvasTexture(grid); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
for (const b of BLOCKS) {
  const g = new THREE.BoxGeometry(b.h[0] * 2, b.h[1] * 2, b.h[2] * 2), uv = g.getAttribute('uv'), pos = g.getAttribute('position'), n = g.getAttribute('normal');
  for (let i = 0; i < uv.count; i++) { const a = Math.abs(n.getX(i)) > 0.5 ? pos.getZ(i) : pos.getX(i), c = Math.abs(n.getY(i)) > 0.5 ? pos.getZ(i) : pos.getY(i); uv.setXY(i, a, c); }
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, color: b === BLOCKS[0] ? 0xffffff : 0xd8e0e8, roughness: 0.95 }));
  m.position.set(...b.p); if (b.q) m.quaternion.set(...b.q); m.receiveShadow = true; m.castShadow = b !== BLOCKS[0]; scene.add(m);
}
const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 200);
const zoom = +(q.get('zoom') ?? 1), coat = +(q.get('coat') ?? 0);
const VIEWS: Record<string, [number, number]> = { back: [180, 14], side: [90, 4], front: [0, 6], quarter: [140, 14], game: [180, 12], other: [270, 4] };

function aim(p: THREE.Vector3, yaw: number, view: string, lift = 0.82) {
  const [a, e] = VIEWS[view] ?? VIEWS['back']!, r = 4.5 / zoom, t = yaw + (a * Math.PI) / 180, h = (e * Math.PI) / 180;
  cam.position.set(p.x - Math.sin(t) * Math.cos(h) * r, p.y + lift + Math.sin(h) * r, p.z - Math.cos(t) * Math.cos(h) * r);
  cam.lookAt(p.x, p.y + lift, p.z);
  sun.target.position.copy(p); sun.position.set(p.x + 4, p.y + 8, p.z + 3.5);
}
function tile(x: number, y: number, w: number, h: number) {
  renderer.setViewport(x, innerHeight - y - h, w, h); renderer.setScissor(x, innerHeight - y - h, w, h);
  cam.aspect = w / h; cam.updateProjectionMatrix(); renderer.render(scene, cam);
}
function tag(text: string, x: number, y: number) {
  const d = document.createElement('div'); d.className = 'tag'; d.textContent = text; d.style.left = `${x}px`; d.style.top = `${y}px`; document.body.append(d);
}
const at = new THREE.Vector3();

if (q.has('rest')) {
  const turns = (q.get('turns') ?? '180,90,0').split(',').map(Number), w = innerWidth / turns.length;
  const hero = createCharacter(coat); scene.add(hero.object);
  hero.update(0, { p: [0, 0, 0], v: [0, 0, 0], yaw: 0, mode: 'ground', modeTime: 0, crouch: false, speed: 0, climb: 0, climbHigh: false, ledge: null, airTime: 0, lookYaw: 0, lookPitch: 0 });
  if (q.get('rest') !== 'idle') writeSkin(hero.object.children[0] as THREE.SkinnedMesh, newJoints());
  turns.forEach((t, i) => { VIEWS['x'] = [t, +(q.get('tilt') ?? 6)]; aim(at.set(0, 0, 0), 0, 'x', +(q.get('at') ?? 0.82)); tile(i * w, 0, w, innerHeight); });
} else if (q.has('coats')) {
  // Everyone at once, as in a full room.
  const all = COATS.map((_, i) => createCharacter(i)), [t] = await record(['run']);
  all.forEach((c, i) => { scene.add(c.object); for (let k = 0; k < 60 + i * 5; k++) { const p = structuredClone(t!.poses[k]!); p.p = [(i - 3.5) * 0.95, 0, 0]; c.update(TICK, p); } });
  VIEWS['x'] = [+(q.get('coats') || 180), 8]; aim(at.set(0, 0, 0), 0, 'x'); cam.position.z *= 1.6; tile(0, 0, innerWidth, innerHeight);
} else if (q.has('sheet')) {
  const names = q.get('sheet')!.split(','), views = (q.get('view') ?? 'back,side').split(',');
  const tracks = await record(names);
  const shots = q.get('at')?.split(',').map(Number);
  const cols = Math.max(...tracks.map((t) => (shots ?? t.scene.shots).length)), rows = tracks.length * views.length;
  const w = innerWidth / cols, h = innerHeight / rows;
  names.forEach((name) => {
    const r = tracks.findIndex((t) => t.scene.name === name), t = tracks[r]; if (!t) return;
    const hero = createCharacter(coat); scene.add(hero.object); hero.setFirstPerson(q.has('first'));
    const list = (shots ?? t.scene.shots).map((s) => Math.min(t.poses.length - 1, Math.round(s / TICK)));
    t.poses.forEach((p, i) => {
      hero.update(TICK, p);
      list.forEach((n, k) => { if (n === i) views.forEach((v, j) => { aim(at.set(...p.p), v === 'game' ? 0 : p.yaw, v); tile(k * w, (r * views.length + j) * h, w, h); if (j === 0) tag(`${name} ${(i * TICK).toFixed(2)}`, k * w + w / 2, (r * views.length) * h + 2); }); });
    });
    scene.remove(hero.object);
  });
} else {
  const tracks: Track[] = await record();
  const cells = tracks.flatMap((t) => ['back', 'side'].map((v) => ({ t, v })));
  const heroes = tracks.map((_, i) => { const c = createCharacter(i); c.object.visible = false; scene.add(c.object); return c; });
  const cols = Math.ceil(Math.sqrt((cells.length * innerWidth) / innerHeight / 0.8) / 2) * 2, rows = Math.ceil(cells.length / cols), w = innerWidth / cols, h = innerHeight / rows;
  tracks.forEach((t, i) => tag(t.scene.name, ((i * 2) % cols) * w + w, Math.floor((i * 2) / cols) * h + 2));
  const clock = tracks.map(() => 0);
  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)) * +(q.get('rate') ?? 1); last = now;
    tracks.forEach((t, i) => {
      clock[i] = (clock[i]! + dt) % (t.poses.length * TICK);
      const p = t.poses[Math.min(t.poses.length - 1, Math.floor(clock[i]! / TICK))]!;
      heroes[i]!.update(dt, p);
    });
    cells.forEach((c, i) => {
      const k = i >> 1, p = heroes[k]!.object; heroes.forEach((x, n) => { x.object.visible = n === k; });
      aim(p.position, p.rotation.y, c.v); tile((i % cols) * w, Math.floor(i / cols) * h, w, h);
    });
  });
}
(window as unknown as { ready: boolean }).ready = true;
