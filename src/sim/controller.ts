import RAPIER from '@dimforge/rapier3d-compat';
import { MOVE, TICK, WORLD } from '../shared/constants.ts';
import type { CharacterPose, InputState, MoveMode, SimEvent, Surface, V3 } from '../shared/types.ts';
import { carry, toLocal, toWorld, velocityAt, type PhysWorld } from './physics.ts';

/** Everything that changes about a player. Plain data, so a state can be cloned, saved and replayed. */
export interface PlayerState {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  yaw: number;
  mode: MoveMode;
  modeTime: number;
  crouch: boolean;
  /** Mover under the feet (or held ledge), -1 for none. */
  mover: number;
  surface: Surface;
  coyote: number;
  buffer: number;
  jumpHeld: boolean;
  crouchHeld: boolean;
  /** Time since crouch was last pressed, for the double tap. */
  crouchTap: number;
  /** A roll asked for in the air; spends itself on landing. */
  rollArmed: number;
  grabCooldown: number;
  airTime: number;
  /** The player jumped (or was thrown) rather than ran off an edge. Hands only reach for ledges after a jump or a real drop. */
  jumped: boolean;
  peakY: number;
  /** Horizontal speed the current jump may keep. */
  airSpeed: number;
  stuck: number;
  /** Seconds spent pressing against scenery with no footing and no way to move. */
  pinned: number;
  pinAt: V3;
  stride: number;
  /** Ledge data, in mover space when `mover` >= 0. */
  from: V3; edge: V3; to: V3;
  climbDur: number;
  climbHigh: boolean;
  dirX: number; dirZ: number;
  /** Mover ignored for a moment after it squeezed the player, so nobody gets pinned. */
  ghostMover: number;
  ghostTime: number;
}

export function newPlayer(p: V3, yaw = 0): PlayerState {
  return {
    x: p[0], y: p[1], z: p[2], vx: 0, vy: 0, vz: 0, yaw, mode: 'air', modeTime: 0, crouch: false, mover: -1, surface: 'dirt',
    coyote: 0, buffer: 0, jumpHeld: false, crouchHeld: false, crouchTap: 9, rollArmed: 0, grabCooldown: 0, airTime: 0, jumped: false, peakY: p[1],
    airSpeed: MOVE.run, stuck: 0, pinned: 0, pinAt: [...p], stride: 0, from: [0, 0, 0], edge: [0, 0, 0], to: [0, 0, 0], climbDur: 1, climbHigh: false,
    dirX: 0, dirZ: -1, ghostMover: -1, ghostTime: 0,
  };
}
export const cloneState = (s: PlayerState): PlayerState => ({ ...s, from: [...s.from], edge: [...s.edge], to: [...s.to], pinAt: [...s.pinAt] });

const ROT = { x: 0, y: 0, z: 0, w: 1 };
const SKIN = 0.02;
const COS_SLOPE = Math.cos((MOVE.maxSlopeDeg * Math.PI) / 180);
const DOWN = { x: 0, y: -1, z: 0 };
const approach = (v: number, to: number, d: number) => (v < to ? Math.min(to, v + d) : Math.max(to, v - d));
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Player movement at a fixed 60 Hz step. The same class runs in the browser, in tests and in the route checker.
 * All state lives in PlayerState; the class only owns Rapier query objects.
 */
export class Controller {
  readonly events: SimEvent[] = [];
  private readonly kcc: RAPIER.KinematicCharacterController;
  private readonly tall: RAPIER.Collider;
  private readonly low: RAPIER.Collider;
  private readonly probe: RAPIER.Capsule;
  private readonly probeLow: RAPIER.Capsule;
  private readonly slim: RAPIER.Ball;
  private readonly foot: RAPIER.Ball;
  private ghost = -1;
  private readonly filter = (c: RAPIER.Collider): boolean => {
    if (c.handle === this.tall.handle || c.handle === this.low.handle) return false;
    return this.ghost < 0 || this.phys.info.get(c.handle)?.mover !== this.ghost;
  };

  constructor(private readonly phys: PhysWorld) {
    const w = phys.world;
    this.kcc = w.createCharacterController(SKIN);
    this.kcc.setMaxSlopeClimbAngle((MOVE.maxSlopeDeg * Math.PI) / 180);
    this.kcc.setMinSlopeSlideAngle((MOVE.maxSlopeDeg * Math.PI) / 180);
    this.kcc.setApplyImpulsesToDynamicBodies(false);
    const capsule = (h: number) => {
      const c = w.createCollider(RAPIER.ColliderDesc.capsule(h / 2 - MOVE.radius, MOVE.radius).setSensor(true));
      c.setTranslation({ x: 0, y: -500, z: 0 });
      return c;
    };
    this.tall = capsule(MOVE.height);
    this.low = capsule(MOVE.crouchHeight);
    this.probe = new RAPIER.Capsule(MOVE.height / 2 - MOVE.radius, MOVE.radius * 0.88);
    this.probeLow = new RAPIER.Capsule(MOVE.crouchHeight / 2 - MOVE.radius, MOVE.radius * 0.88);
    this.slim = new RAPIER.Ball(MOVE.radius * 0.7);
    this.foot = new RAPIER.Ball(MOVE.radius);
  }

  private free(x: number, y: number, z: number, crouch: boolean): boolean {
    const h = crouch ? MOVE.crouchHeight : MOVE.height;
    return !this.phys.world.intersectionWithShape({ x, y: y + h / 2 + 0.05, z }, ROT, crouch ? this.probeLow : this.probe,
      undefined, undefined, undefined, undefined, this.filter);
  }

  private move(s: PlayerState, dx: number, dy: number, dz: number, ground: boolean): { x: number; y: number; z: number } {
    const small = s.crouch || s.mode === 'roll';
    const col = small ? this.low : this.tall;
    const half = (small ? MOVE.crouchHeight : MOVE.height) / 2;
    col.setTranslation({ x: s.x, y: s.y + half + SKIN, z: s.z });
    if (ground) {
      this.kcc.enableSnapToGround(0.32);
    } else {
      this.kcc.disableSnapToGround();
    }
    this.kcc.computeColliderMovement(col, { x: dx, y: dy, z: dz }, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, this.filter);
    const m = this.kcc.computedMovement();
    s.x += m.x; s.y += m.y; s.z += m.z;
    return m;
  }

  /** Walks over a step or along a slope: up, forward, down. Returns false and leaves the player alone when there is nothing to step onto. */
  private stepUp(s: PlayerState, dx: number, dz: number, better: number): boolean {
    const w = this.phys.world, flags = RAPIER.QueryFilterFlags.EXCLUDE_SENSORS;
    const small = s.crouch || s.mode === 'roll', h = small ? MOVE.crouchHeight : MOVE.height, shape = (small ? this.low : this.tall).shape;
    const cast = (x: number, y: number, z: number, d: { x: number; y: number; z: number }, max: number) => {
      const hit = w.castShape({ x, y: y + h / 2 + SKIN, z }, ROT, d, shape, SKIN * 0.5, max, true, flags, undefined, undefined, undefined, this.filter);
      return hit ? Math.max(0, hit.time_of_impact) : max;
    };
    const len = Math.hypot(dx, dz), fx = dx / len, fz = dz / len;
    const up = cast(s.x, s.y + 0.002, s.z, { x: 0, y: 1, z: 0 }, MOVE.step);
    if (up < 0.02) return false;
    const fwd = cast(s.x, s.y + up, s.z, { x: fx, y: 0, z: fz }, len);
    if (fwd < better + 1e-4) return false;
    const x = s.x + fx * fwd, z = s.z + fz * fwd;
    const down = cast(x, s.y + up, z, DOWN, up + 0.3);
    const old = { x: s.x, y: s.y, z: s.z };
    s.x = x; s.y = s.y + up - down + SKIN * 0.5; s.z = z;
    if (s.y - old.y < MOVE.step + 0.01 && this.ground(s, 0.1, fx, fz)) return true;
    s.x = old.x; s.y = old.y; s.z = old.z;
    return false;
  }

  /** Looks for something to stand on just below the feet. */
  /**
   * `mx, mz` is the way the player is heading. An edge under the round bottom of the capsule looks like a steep slope; when the player is
   * moving onto it, what counts is the surface behind the edge.
   */
  private ground(s: PlayerState, reach: number, mx = 0, mz = 0): { mover: number; surface: Surface; bounce: number; belt: V3 | null; gap: number } | null {
    // Start well above the feet, so that feet pressed slightly into the floor still find it.
    const up = 0.25;
    const hit = this.phys.world.castShape({ x: s.x, y: s.y + MOVE.radius + SKIN + up, z: s.z }, ROT, DOWN, this.foot, 0, reach + up, true,
      RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, this.filter);
    if (!hit) return this.floorBelow(s, reach);
    // Take whichever sign of the normal faces the player.
    const sign = hit.normal1.y < 0 ? -1 : 1;
    const nx = hit.normal1.x * sign, ny = hit.normal1.y * sign, nz = hit.normal1.z * sign;
    if (ny < COS_SLOPE) {
      const l = Math.hypot(nx, nz) || 1, ex = -nx / l, ez = -nz / l; // from the player toward the edge
      if (mx * ex + mz * ez < 0.1) return this.floorBelow(s, reach);
      const cy = s.y + MOVE.radius + SKIN + up - hit.time_of_impact - ny * MOVE.radius;
      const d = l * MOVE.radius + 0.03;
      const top = this.phys.world.castRayAndGetNormal(new RAPIER.Ray({ x: s.x + ex * d, y: cy + 0.1, z: s.z + ez * d }, DOWN), 0.2, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, this.filter);
      if (!top || top.timeOfImpact < 1e-3 || top.normal.y < COS_SLOPE) return this.floorBelow(s, reach);
    }
    const info = this.phys.info.get(hit.collider.handle);
    return { mover: info?.mover ?? -1, surface: info?.surface ?? 'stone', bounce: info?.bounce ?? 0, belt: info?.belt ?? null, gap: hit.time_of_impact - up };
  }

  /** The wide probe can catch on the side of something beside the feet. What lies straight below still counts as footing. */
  private floorBelow(s: PlayerState, reach: number): ReturnType<Controller['ground']> {
    const up = 0.3;
    const hit = this.phys.world.castRayAndGetNormal(new RAPIER.Ray({ x: s.x, y: s.y + up, z: s.z }, DOWN), up + 0.4, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, this.filter);
    if (!hit || hit.timeOfImpact < 1e-3 || hit.normal.y < COS_SLOPE) return null;
    // On a slope the round bottom of the body rests a little uphill, which leaves room under its middle.
    if (hit.timeOfImpact - up > reach + MOVE.radius * (1 / hit.normal.y - 1)) return null;
    const info = this.phys.info.get(hit.collider.handle);
    return { mover: info?.mover ?? -1, surface: info?.surface ?? 'stone', bounce: info?.bounce ?? 0, belt: info?.belt ?? null, gap: SKIN + 0.004 };
  }

  /** Finds a ledge ahead whose top lies between `minH` and `maxH` above the feet. */
  private findLedge(s: PlayerState, dx: number, dz: number, minH: number, maxH: number): { y: number; mover: number; surface: Surface; edge: V3; to: V3; low: boolean } | null {
    const w = this.phys.world;
    const flags = RAPIER.QueryFilterFlags.EXCLUDE_SENSORS;
    for (const d of [MOVE.radius + 0.06, MOVE.radius + 0.2, MOVE.radius + 0.36]) {
      const ox = s.x + dx * d, oz = s.z + dz * d;
      const ray = new RAPIER.Ray({ x: ox, y: s.y + maxH + 0.04, z: oz }, DOWN);
      const hit = w.castRayAndGetNormal(ray, maxH - minH + 0.04, true, flags, undefined, undefined, undefined, this.filter);
      if (!hit || hit.timeOfImpact < 1e-3 || hit.normal.y < 0.72) continue;
      const info = this.phys.info.get(hit.collider.handle);
      if (info?.noGrab) continue;
      const y = s.y + maxH + 0.04 - hit.timeOfImpact;
      // Nothing may block the way up beside the ledge.
      const rise = y + 0.12 - s.y;
      const block = w.castShape({ x: s.x, y: s.y + MOVE.height - MOVE.radius * 0.7 - 0.05, z: s.z }, ROT, { x: 0, y: 1, z: 0 }, this.slim, 0, Math.max(0, rise - 0.25), true,
        flags, undefined, undefined, undefined, this.filter);
      if (block) continue;
      // Stand as far onto the ledge as it allows. Narrow beams get their middle.
      for (const inset of [0.26, 0.14, 0.04]) {
        const tx = ox + dx * inset, tz = oz + dz * inset;
        const g = w.castRay(new RAPIER.Ray({ x: tx, y: y + 0.3, z: tz }, DOWN), 0.55, true, flags, undefined, undefined, undefined, this.filter);
        if (!g || g.timeOfImpact < 1e-3) continue;
        const ty = y + 0.3 - g.timeOfImpact;
        const stand = this.free(tx, ty, tz, false);
        if (!stand && !this.free(tx, ty, tz, true)) continue;
        // The way over the ledge has to be open too, or players would pull themselves through thin walls. A wall blocks knees and chest alike;
        // a curved top behind the edge only the knees.
        const ahead = { x: tx - s.x, y: 0, z: tz - s.z };
        if ([0.35, stand ? 1.25 : 0.7].every((h) => w.castShape({ x: s.x, y: y + h, z: s.z }, ROT, ahead, this.slim, 0, 1, true, flags, undefined, undefined, undefined, this.filter))) continue;
        const face = w.castRay(new RAPIER.Ray({ x: s.x, y: y - 0.05, z: s.z }, { x: dx, y: 0, z: dz }), d + 0.05, true, flags, undefined, undefined, undefined, this.filter);
        const e = face ? Math.max(0.05, face.timeOfImpact) : d - 0.03;
        return { y, mover: info?.mover ?? -1, surface: info?.surface ?? 'stone', edge: [s.x + dx * e, y, s.z + dz * e], to: [tx, ty, tz], low: !stand };
      }
    }
    return null;
  }

  private local(s: PlayerState, v: V3): V3 { return s.mover >= 0 ? toLocal(this.phys.movers[s.mover]!, v[0], v[1], v[2]) : v; }
  private world(s: PlayerState, v: V3): V3 { return s.mover >= 0 ? toWorld(this.phys.movers[s.mover]!, v) : v; }

  private setMode(s: PlayerState, mode: MoveMode) {
    if (s.mode !== mode) { s.mode = mode; s.modeTime = 0; }
  }

  /** Pushes the player out of moving pieces that ran into them. */
  private unstick(s: PlayerState) {
    const small = s.crouch || s.mode === 'roll';
    const h = small ? MOVE.crouchHeight : MOVE.height;
    const shape = (small ? this.low : this.tall).shape;
    for (let i = 0; i < this.phys.movers.length; i++) {
      const m = this.phys.movers[i]!;
      const dx = m.cur.p.x - s.x, dy = m.cur.p.y - s.y, dz = m.cur.p.z - s.z;
      const r = m.def.radius + 2;
      if (dx * dx + dy * dy + dz * dz > r * r) continue;
      for (const col of m.colliders) {
        const c = col.contactShape(shape, { x: s.x, y: s.y + h / 2 + SKIN, z: s.z }, ROT, 0);
        if (!c || c.distance > -0.004) continue;
        // Still inside the piece that squeezed us: keep passing through it until clear.
        if (i === this.ghost) { s.ghostTime = Math.max(s.ghostTime, 0.15); break; }
        const push = -c.distance + 0.004;
        const n = c.normal1;
        // Pressed into the floor: let the piece pass through instead.
        if (n.y < -0.5 && s.mode !== 'air') { s.ghostMover = i; s.ghostTime = 0.7; this.ghost = i; break; }
        const x0 = s.x, y0 = s.y, z0 = s.z;
        const old = this.ghost;
        this.ghost = i;
        this.move(s, n.x * push, n.y * push, n.z * push, false);
        this.ghost = old;
        const moved = Math.hypot(s.x - x0, s.y - y0, s.z - z0);
        if (push > 0.08 && moved < push * 0.4) { s.ghostMover = i; s.ghostTime = 0.7; this.ghost = i; break; }
        if (n.y > 0.6 && s.vy < 0) s.vy = 0;
      }
    }
  }

  /** True when even a slightly slimmer body cannot move 45 cm in any direction. */
  private enclosed(s: PlayerState): boolean {
    const h = s.crouch ? MOVE.crouchHeight : MOVE.height, shape = s.crouch ? this.probeLow : this.probe;
    for (let k = 0; k < 8; k++) for (const lift of [0.06, MOVE.step]) {
      const a = (k / 8) * Math.PI * 2;
      if (!this.phys.world.castShape({ x: s.x, y: s.y + h / 2 + lift, z: s.z }, ROT, { x: Math.cos(a), y: 0, z: Math.sin(a) }, shape, 0, 0.45, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, this.filter)) return false;
    }
    return true;
  }

  /** Last resort for pockets the level builders missed: someone who keeps trying to move and cannot, in any direction, is put beside the pocket. */
  private watchPinned(s: PlayerState, trying: boolean) {
    if (Math.hypot(s.x - s.pinAt[0], s.y - s.pinAt[1], s.z - s.pinAt[2]) > 0.35) { s.pinAt = [s.x, s.y, s.z]; s.pinned = 0; return; }
    if (trying && (s.mode === 'ground' || s.mode === 'air')) s.pinned += TICK;
    if (s.pinned > 1.5) { s.pinned = 0.9; if (this.enclosed(s)) this.squeezeOut(s); }
  }

  private squeezeOut(s: PlayerState): boolean {
    for (const d of [0.5, 0.8, 1.1, 1.5]) for (const dy of [0, 0.3, 0.7, -0.4]) for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2, x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d;
      if (this.free(x, s.y + dy, z, false)) { s.x = x; s.y += dy; s.z = z; s.vx = s.vy = s.vz = 0; return true; }
    }
    return false;
  }

  /** Rapier only collides with a floor while a small gap remains under the feet. Something pressing from above can use it up; put it back. */
  private keepGap(s: PlayerState, gap: number) { if (gap < SKIN + 0.002) s.y += SKIN + 0.004 - gap; }

  /** Lifts the player out of solid scenery they overlap. Normally that never happens, so it only runs when a move went nowhere. */
  private recover(s: PlayerState) {
    const small = s.crouch || s.mode === 'roll';
    const h = small ? MOVE.crouchHeight : MOVE.height;
    const shape = (small ? this.low : this.tall).shape;
    for (let pass = 0; pass < 3; pass++) {
      const hits: RAPIER.Collider[] = [];
      this.phys.world.intersectionsWithShape({ x: s.x, y: s.y + h / 2 + SKIN, z: s.z }, ROT, shape, (c) => { hits.push(c); return true; }, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, this.filter);
      let moved = false;
      for (const col of hits) {
        const c = col.contactShape(shape, { x: s.x, y: s.y + h / 2 + SKIN, z: s.z }, ROT, 0);
        if (!c || c.distance > -0.002) continue;
        const d = Math.min(0.3, -c.distance + 0.002);
        s.x += c.normal1.x * d; s.y += c.normal1.y * d; s.z += c.normal1.z * d;
        moved = true;
      }
      if (!moved) return;
    }
  }

  private leaveGround(s: PlayerState) {
    // Keep the speed of whatever we stood on.
    if (s.mover >= 0) {
      const v = velocityAt(this.phys.movers[s.mover]!, s.x, s.y, s.z, this.dt);
      const cap = (n: number, c: number) => Math.max(-c, Math.min(c, n));
      s.vx += cap(v[0], 12); s.vz += cap(v[2], 12); s.vy += Math.max(0, cap(v[1], 8));
    }
    s.airSpeed = Math.max(MOVE.run, Math.hypot(s.vx, s.vz));
    s.mover = -1;
    s.jumped = false;
    s.peakY = s.y;
    s.airTime = 0;
    this.setMode(s, 'air');
  }

  /** Seconds of world time covered by one tick. Larger than TICK while a player in a shared room uses slow motion. */
  private dt: number = TICK;

  /**
   * Advances the player by one tick. Call `phys.setTime` for the new world time first.
   * `worldDt` is how far world time moved, which sets the speed of moving pieces as the player feels them.
   */
  step(s: PlayerState, inp: InputState, worldDt: number = TICK): void {
    this.dt = worldDt;
    this.phys.focus(s.y);
    s.modeTime += TICK;
    s.buffer = Math.max(0, s.buffer - TICK);
    s.coyote = Math.max(0, s.coyote - TICK);
    s.grabCooldown = Math.max(0, s.grabCooldown - TICK);
    s.rollArmed = Math.max(0, s.rollArmed - TICK);
    s.crouchTap += TICK;
    s.ghostTime = Math.max(0, s.ghostTime - TICK);
    this.ghost = s.ghostTime > 0 ? s.ghostMover : -1;

    if (inp.jump && !s.jumpHeld) s.buffer = MOVE.buffer;
    s.jumpHeld = inp.jump;
    const crouchPressed = inp.crouch && !s.crouchHeld;
    s.crouchHeld = inp.crouch;

    // Ride along with the piece underfoot.
    if (s.mover >= 0 && (s.mode === 'ground' || s.mode === 'stun' || s.mode === 'roll')) {
      const p = { x: s.x, y: s.y, z: s.z };
      const turn = carry(this.phys.movers[s.mover]!, p);
      s.x = p.x; s.y = p.y; s.z = p.z;
      s.yaw = wrap(s.yaw + turn);
    }
    if (s.mode !== 'climb' && s.mode !== 'hang') this.unstick(s);

    // Input in world axes. yaw 0 looks toward -Z.
    let ix = inp.x, iz = inp.z;
    const il = Math.hypot(ix, iz);
    if (il > 1) { ix /= il; iz /= il; }
    const sin = Math.sin(inp.yaw), cos = Math.cos(inp.yaw);
    const wx = ix * cos - iz * sin;
    const wz = -ix * sin - iz * cos;
    const wish = Math.min(1, il);

    if (s.mode === 'hang' || s.mode === 'climb') return this.onLedge(s, wx, wz, wish, crouchPressed);

    if (crouchPressed) {
      if (s.crouchTap < 0.32) {
        if (s.mode === 'ground') {
          const l = wish > 0.1 ? Math.hypot(wx, wz) : 0;
          s.dirX = l ? wx / l : -Math.sin(s.yaw);
          s.dirZ = l ? wz / l : -Math.cos(s.yaw);
          s.crouch = false;
          this.setMode(s, 'roll');
          this.events.push({ t: 'roll' });
        } else if (s.mode === 'air') s.rollArmed = 0.7;
        s.crouchTap = 9;
      } else {
        s.crouchTap = 0;
        if (s.mode === 'ground') {
          if (!s.crouch) { s.crouch = true; this.events.push({ t: 'crouch', on: true }); }
          else if (this.free(s.x, s.y, s.z, false)) { s.crouch = false; this.events.push({ t: 'crouch', on: false }); }
        }
      }
    }

    if (s.mode === 'ground' || s.mode === 'roll' || s.mode === 'stun') this.onGround(s, wx, wz, wish, inp);
    else this.inAir(s, wx, wz, wish);

    this.watchPinned(s, wish > 0.05 || inp.jump);

    const target = s.mode === 'roll' ? Math.atan2(-s.dirX, -s.dirZ) : wish > 0.05 && s.mode !== 'stun' ? Math.atan2(-wx, -wz) : s.yaw;
    const rate = s.mode === 'air' ? MOVE.turnRate * 0.55 : MOVE.turnRate;
    s.yaw = wrap(s.yaw + wrap(target - s.yaw) * (1 - Math.exp(-rate * TICK)));
  }

  private onGround(s: PlayerState, wx: number, wz: number, wish: number, inp: InputState) {
    let speed: number = s.crouch ? MOVE.crouch : inp.walk ? MOVE.walk : inp.sprint ? MOVE.sprint : MOVE.run;
    if (s.mode === 'stun') { speed = 0; if (s.modeTime > MOVE.stunTime) this.setMode(s, 'ground'); }
    if (s.mode === 'roll') {
      if (s.modeTime > MOVE.rollTime) {
        this.setMode(s, 'ground');
        if (!this.free(s.x, s.y, s.z, false)) s.crouch = true;
      } else {
        const f = 1 - 0.45 * (s.modeTime / MOVE.rollTime);
        s.vx = s.dirX * MOVE.rollSpeed * f; s.vz = s.dirZ * MOVE.rollSpeed * f;
      }
    }
    if (s.mode !== 'roll') {
      const tx = wx * speed, tz = wz * speed;
      const rate = (wish > 0.05 && speed > 0 ? MOVE.accelGround : MOVE.decelGround) * TICK;
      const ex = tx - s.vx, ez = tz - s.vz;
      const el = Math.hypot(ex, ez);
      if (el <= rate) { s.vx = tx; s.vz = tz; } else { s.vx += (ex / el) * rate; s.vz += (ez / el) * rate; }
    }

    const canJump = s.mode === 'ground' || (s.mode === 'roll' && s.modeTime > 0.3);
    if (s.buffer > 0 && canJump && (!s.crouch || this.free(s.x, s.y, s.z, false))) {
      this.doJump(s, inp.sprint);
      this.inAir(s, wx, wz, wish);
      return;
    }

    const g0 = this.ground(s, 0.1, wx, wz);
    if (g0) this.keepGap(s, g0.gap);
    let bx = 0, bz = 0;
    if (g0?.belt) { bx = g0.belt[0]; bz = g0.belt[2]; }
    const x0 = s.x, y0 = s.y, z0 = s.z;
    // No downward push here: snapping keeps the feet down, and pressing into the floor makes Rapier drop whole ticks of movement.
    const dx = (s.vx + bx) * TICK, dz = (s.vz + bz) * TICK, want = Math.hypot(dx, dz);
    this.move(s, dx, 0, dz, true);
    if (want > 1e-4) {
      const got = ((s.x - x0) * dx + (s.z - z0) * dz) / want;
      if (got < want * 0.98) {
        const at = { x: s.x, y: s.y, z: s.z };
        s.x = x0; s.y = y0; s.z = z0;
        if (!this.stepUp(s, dx, dz, got)) { s.x = at.x; s.y = at.y; s.z = at.z; }
      }
    }
    const mx = (s.x - x0) / TICK - bx, mz = (s.z - z0) / TICK - bz;
    if (wish > 0.05 && speed > 0 && Math.abs(s.x - x0) + Math.abs(s.z - z0) < 0.002) {
      this.recover(s);
    }
    // Running into a wall costs the speed that went into it.
    if (s.y - y0 < 0.004 && Math.hypot(mx, mz) < Math.hypot(s.vx, s.vz) * 0.8) { s.vx = approach(s.vx, mx, 60 * TICK); s.vz = approach(s.vz, mz, 60 * TICK); }

    const g = this.ground(s, 0.14, wx, wz);
    if (g) {
      this.keepGap(s, g.gap);
      s.mover = g.mover; s.surface = g.surface; s.coyote = MOVE.coyote; s.vy = 0; s.peakY = s.y; s.airTime = 0;
      const sp = Math.hypot(s.vx, s.vz);
      s.stride += sp * TICK;
      // Same as stepLength in src/character/gait.ts, so that feet and footsteps agree.
      const len = s.crouch ? Math.min(0.22 + sp * 0.24, 0.72) : Math.min(0.17 + sp * 0.265, 0.75 + sp * 0.14);
      if (s.stride > len && s.mode === 'ground') { s.stride = 0; this.events.push({ t: 'step', surface: s.surface, speed: sp }); }
      if (sp < 0.2) s.stride = 0.1;
    } else {
      if (s.mode === 'roll') s.crouch = false;
      this.leaveGround(s);
      s.vy = Math.max(0, s.vy);
      if (s.crouch && this.free(s.x, s.y, s.z, false)) s.crouch = false;
      s.coyote = MOVE.coyote;
    }
  }

  private doJump(s: PlayerState, sprint: boolean) {
    s.crouch = false;
    s.buffer = 0; s.coyote = 0;
    s.vy = MOVE.jump;
    const vy = s.vy;
    if (s.mode !== 'air') this.leaveGround(s);
    s.vy = Math.max(vy, s.vy);
    s.jumped = true;
    s.grabCooldown = 0;
    this.events.push({ t: 'jump', sprint });
  }

  private inAir(s: PlayerState, wx: number, wz: number, wish: number) {
    s.airTime += TICK;
    if (s.buffer > 0 && s.coyote > 0 && s.vy <= 0.1) this.doJump(s, false);

    if (wish > 0.05) {
      const tx = wx * s.airSpeed, tz = wz * s.airSpeed;
      const ex = tx - s.vx, ez = tz - s.vz;
      const el = Math.hypot(ex, ez), rate = MOVE.accelAir * TICK;
      if (el <= rate) { s.vx = tx; s.vz = tz; } else { s.vx += (ex / el) * rate; s.vz += (ez / el) * rate; }
    } else {
      const k = Math.exp(-0.9 * TICK);
      s.vx *= k; s.vz *= k;
    }
    // Wind at the rim keeps long falls over the map.
    const r = Math.hypot(s.x, s.z);
    if (r > WORLD.windRadius) {
      const push = Math.min(22, (r - WORLD.windRadius) * 0.9) * TICK;
      s.vx -= (s.x / r) * push; s.vz -= (s.z / r) * push;
    }
    s.vy = Math.max(-MOVE.terminal, s.vy - (s.vy > 0 ? MOVE.gravityUp : MOVE.gravityDown) * TICK);

    if (wish > 0.3 && s.grabCooldown === 0 && (s.jumped || s.airTime > 0.4) && s.vy > -17 && this.tryGrab(s, wx, wz)) return;

    const dx = s.vx * TICK, dy = s.vy * TICK, dz = s.vz * TICK;
    const fallSpeed = -s.vy;
    const m = this.move(s, dx, dy, dz, false);
    s.peakY = Math.max(s.peakY, s.y);
    if (Math.abs(m.x - dx) > 1e-4 || Math.abs(m.z - dz) > 1e-4) { s.vx = m.x / TICK; s.vz = m.z / TICK; }
    if (s.vy > 0 && m.y < dy - 1e-4) s.vy = Math.max(0, m.y / TICK);
    else if (s.vy < 0 && m.y > dy + 1e-3) s.vy = Math.min(0, Math.max(s.vy, m.y / TICK));

    // Wedged between steep faces: after a moment treat it as footing so the player can always jump out.
    if (Math.abs(m.x) + Math.abs(m.y) + Math.abs(m.z) < 0.004 && s.airTime > 0.1) s.stuck += TICK; else s.stuck = 0;
    if (s.stuck > 0.1) this.recover(s);
    const wedged = s.stuck > 0.2;

    if (fallSpeed > -0.5 && s.airTime > 0.05) {
      const g = this.ground(s, 0.04, wx, wz);
      if (g || wedged) this.land(s, Math.max(0, fallSpeed), g);
    }
  }

  private land(s: PlayerState, speed: number, g: ReturnType<Controller['ground']>) {
    const fell = Math.max(0, s.peakY - s.y);
    s.stuck = 0;
    s.surface = g?.surface ?? 'stone';
    if (g) this.keepGap(s, g.gap);
    if (g?.bounce && !s.crouchHeld) {
      s.vy = g.bounce; s.jumped = true; s.peakY = s.y; s.airTime = 0; s.coyote = 0;
      s.airSpeed = Math.max(MOVE.run, Math.hypot(s.vx, s.vz));
      this.events.push({ t: 'bounce', speed: g.bounce });
      return;
    }
    // Velocity becomes relative to the piece landed on.
    s.mover = g?.mover ?? -1;
    if (s.mover >= 0) {
      const v = velocityAt(this.phys.movers[s.mover]!, s.x, s.y, s.z, this.dt);
      s.vx -= v[0]; s.vz -= v[2];
    }
    s.vy = 0; s.coyote = MOVE.coyote;
    const hard = speed > MOVE.hardLanding && s.rollArmed <= 0;
    this.events.push({ t: 'land', speed, surface: s.surface, hard, fell });
    if (hard) { this.setMode(s, 'stun'); s.vx *= 0.25; s.vz *= 0.25; }
    else if (s.rollArmed > 0) {
      const l = Math.hypot(s.vx, s.vz);
      s.dirX = l > 0.5 ? s.vx / l : -Math.sin(s.yaw); s.dirZ = l > 0.5 ? s.vz / l : -Math.cos(s.yaw);
      this.setMode(s, 'roll');
      this.events.push({ t: 'roll' });
    } else this.setMode(s, 'ground');
    s.rollArmed = 0; s.airTime = 0; s.peakY = s.y; s.stride = 0;
  }

  private tryGrab(s: PlayerState, wx: number, wz: number): boolean {
    const l = Math.hypot(wx, wz);
    const dx = wx / l, dz = wz / l;
    let min: number = 0.2;
    if (s.vy > 0) {
      // On the way up, only take ledges the jump will not clear by itself.
      const apex = (s.vy * s.vy) / (2 * MOVE.gravityUp);
      min = Math.max(MOVE.grabMin, apex - 0.05);
      if (min >= MOVE.grabReach) return false;
    }
    const led = this.findLedge(s, dx, dz, min, MOVE.grabReach);
    if (!led) return false;
    const h = led.y - s.y;
    s.mover = led.mover; s.surface = led.surface;
    s.dirX = dx; s.dirZ = dz;
    s.climbHigh = h > MOVE.vaultMax;
    s.climbDur = s.climbHigh ? MOVE.climbTime * (0.8 + 0.2 * Math.min(1, h / MOVE.grabReach)) : MOVE.vaultTime * (0.8 + 0.4 * (h / MOVE.vaultMax));
    const back = MOVE.radius + 0.04;
    const start: V3 = s.climbHigh ? [led.edge[0] - dx * back, Math.max(s.y, led.y - MOVE.grabReach + 0.1), led.edge[2] - dz * back] : [s.x, s.y, s.z];
    s.from = this.local(s, start);
    s.edge = this.local(s, led.edge);
    s.to = this.local(s, led.to);
    s.crouch = led.low;
    s.vx = s.vy = s.vz = 0;
    s.airTime = 0; s.peakY = s.y; s.rollArmed = 0; s.stuck = 0;
    this.events.push({ t: 'grab', surface: led.surface });
    if (s.climbHigh) this.setMode(s, 'hang');
    else { this.setMode(s, 'climb'); this.events.push({ t: 'climb', high: false }); }
    return true;
  }

  private onLedge(s: PlayerState, wx: number, wz: number, wish: number, drop: boolean) {
    const from = this.world(s, s.from), to = this.world(s, s.to);
    const fx = to[0] - from[0], fz = to[2] - from[2];
    const fl = Math.hypot(fx, fz) || 1;
    if (Math.hypot(fx, fz) > 0.05) { s.dirX = fx / fl; s.dirZ = fz / fl; }
    const toward = wish > 0.1 ? wx * s.dirX + wz * s.dirZ : 0;
    s.yaw = wrap(s.yaw + wrap(Math.atan2(-s.dirX, -s.dirZ) - s.yaw) * 0.3);

    if (s.mode === 'hang') {
      const k = Math.min(1, s.modeTime / 0.1);
      s.x += (from[0] - s.x) * (0.25 + 0.75 * k); s.y += (from[1] - s.y) * (0.25 + 0.75 * k); s.z += (from[2] - s.z) * (0.25 + 0.75 * k);
      if (drop || toward < -0.4) {
        s.grabCooldown = 0.45; s.mover = -1; s.airSpeed = MOVE.run; s.peakY = s.y; s.crouch = false;
        this.setMode(s, 'air');
        return;
      }
      if (s.modeTime > 0.1 && (toward > 0.25 || s.buffer > 0)) {
        s.buffer = 0;
        this.setMode(s, 'climb');
        this.events.push({ t: 'climb', high: true });
      }
      return;
    }

    const t = Math.min(1, s.modeTime / s.climbDur);
    const ease = (x: number) => x * x * (3 - 2 * x);
    const up = ease(Math.min(1, t / (s.climbHigh ? 0.78 : 0.6)));
    const fwd = ease(Math.max(0, Math.min(1, (t - (s.climbHigh ? 0.45 : 0.15)) / (s.climbHigh ? 0.55 : 0.85))));
    s.x = from[0] + (to[0] - from[0]) * fwd;
    s.z = from[2] + (to[2] - from[2]) * fwd;
    s.y = from[1] + (to[1] + 0.01 - from[1]) * up;
    if (t >= 1) {
      this.setMode(s, 'ground');
      s.vx = s.dirX * 1.6; s.vz = s.dirZ * 1.6; s.vy = 0;
      s.coyote = MOVE.coyote; s.peakY = s.y; s.stride = 0;
      if (s.crouch && this.free(s.x, s.y, s.z, false)) s.crouch = false;
    }
  }

  pose(s: PlayerState, lookYaw: number, lookPitch: number): CharacterPose {
    const ledge = s.mode === 'hang' || s.mode === 'climb';
    return {
      p: [s.x, s.y, s.z], v: [s.vx, s.vy, s.vz], yaw: s.yaw, mode: s.mode, modeTime: s.modeTime, crouch: s.crouch,
      speed: Math.hypot(s.vx, s.vz), climb: s.mode === 'climb' ? Math.min(1, s.modeTime / s.climbDur) : 0, climbHigh: s.climbHigh,
      ledge: ledge ? this.world(s, s.edge) : null, airTime: s.airTime, lookYaw, lookPitch,
    };
  }
}
