// Works out the whole body from a CharacterPose, every frame, in code. No clips: each state writes a target pose, and whatever gap a change of
// state leaves is carried over and fades, so nothing jumps.
import { Quaternion, Vector3 } from 'three';
import { MOVE } from '../shared/constants.ts';
import type { CharacterPose, MoveMode } from '../shared/types.ts';
import { A, ANKLE, ARM, arm, blend, body, Ch, clamp, D, L, LEG, leg, mix, N, pose, SIDE, step, trunk, wrap, type P } from './channels.ts';
import { Cloth, Spring } from './cloth.ts';
import { Gait } from './gait.ts';
import { B, REST } from './rig.ts';
import { newJoints, type Joints } from './skin.ts';
import { dangle, over, solve, turn, type Grip, type Loose } from './solve.ts';

const UP = new Vector3(0, 1, 0);
const HANG_REACH = 0.415;

/** A hand that holds a point in the world. */
interface Hold extends Grip { world: Vector3; want: number; rate: number; v: number }
const newHold = (): Hold => ({ w: 0, p: new Vector3(), pitch: 0, curl: 0, world: new Vector3(), want: 0, rate: 0.05, v: 0 });

const down = [0.35, 0, -1] as const, sideways = [1, -0.25, -0.35] as const, tuckIn = [0.55, -0.9, -0.5] as const, knee = [0.12, 0.05, 1] as const;

export class Animator {
  readonly joints: Joints = newJoints();
  readonly cloth: Cloth;
  readonly gait = new Gait();
  readonly holds: [Hold, Hold] = [newHold(), newHold()];
  readonly origin = new Vector3();
  readonly facing = new Quaternion();
  /** Heading as drawn. */
  yaw = 0;
  private yawV = 0;

  private readonly t: P = pose();
  private readonly out: P = pose();
  private readonly gap: P = pose();
  private readonly gapV: P = pose();
  private readonly a: P = pose();
  private readonly b: P = pose();
  private readonly qt = new Quaternion();
  private readonly qo = new Quaternion();
  private readonly qGap = new Vector3();
  private readonly qGapV = new Vector3();
  private ease = 24;

  private first = true;
  private mode: MoveMode = 'air';
  private time: number;
  private readonly seed: number;
  private lastModeTime = 0;
  private clock = 0;
  private clockA = 1; private clockB = 1;
  private readonly vel = new Vector3();
  private readonly acc = new Vector3();
  private speed = 0;
  private lead = 1;
  private jumpRun = 0;
  private jumped = 0;
  private fallTime = 0;
  private lastVy = 0;
  private stairs = 0;
  private crouch = 0;
  private idle = 0;
  private lookYaw = 0; private lookPitch = 0;
  private grabbed = 1.3;
  private readonly swayIn = { x: 0, z: 0 };
  private blink = 2;
  private slope = 0;

  private readonly duck = new Spring(24, 1);
  private readonly squash = new Spring(17, 0.62);
  private readonly leanF = new Spring(10, 0.62);
  private readonly leanS = new Spring(10, 0.7);
  private readonly swingF = [new Spring(13, 0.38), new Spring(14.5, 0.38)] as const;
  private readonly swingS = [new Spring(13, 0.4), new Spring(14.5, 0.4)] as const;
  private readonly satP = new Spring(19, 0.3);
  private readonly satR = new Spring(16, 0.32);
  private readonly satY = new Spring(24, 0.35);
  private readonly tipP = new Spring(16, 0.24);
  private readonly tipR = new Spring(14, 0.24);
  private readonly loose: Loose = { satPitch: 0, satRoll: 0, satLift: 0, tipPitch: 0, tipRoll: 0 };
  private readonly chest = new Vector3(); private readonly chestV = new Vector3(); private readonly chestA = new Vector3();

  private readonly v1 = new Vector3(); private readonly v2 = new Vector3(); private readonly v3 = new Vector3(); private readonly q1 = new Quaternion(); private readonly q2 = new Quaternion();

  constructor(seed = 0) { this.seed = seed; this.time = seed * 3.7; this.cloth = new Cloth(seed); this.blink = 1.5 + (seed % 3); }

  /** World to object space. */
  private inward(p: Vector3): Vector3 { return p.sub(this.origin).applyAxisAngle(UP, -this.yaw); }

  update(real: number, c: CharacterPose): void {
    const jump = this.first || this.origin.distanceToSquared(this.v1.set(...c.p)) > 9 + (Math.hypot(...c.v) * real * 2) ** 2;
    const dt = this.scaled(Math.min(real, 0.1), c);
    // A bump or the first moment past an edge is not a fall yet.
    if (!jump && c.mode === 'air' && this.mode === 'ground' && c.airTime < 0.1 && Math.abs(c.v[1]) < 1.6) c = { ...c, mode: 'ground' };
    // Waiting behind the menu, before the first step: stand, do not hover.
    if (c.mode === 'air' && c.airTime === 0 && c.v[0] === 0 && c.v[1] === 0 && c.v[2] === 0) c = { ...c, mode: 'ground' };
    this.time += dt;
    const px = this.origin.x, py = this.origin.y, pz = this.origin.z;
    // The controller can swing round 35 degrees in one tick. The body needs a moment more.
    let yaw = c.yaw;
    if (jump) this.yawV = 0;
    else { const w = 42, x = wrap(this.yaw - c.yaw), b = this.yawV + w * x, e = Math.exp(-w * dt); yaw = wrap(c.yaw + (x + b * dt) * e); this.yawV = (this.yawV - w * b * dt) * e; }
    const turned = jump ? 0 : wrap(yaw - this.yaw);
    c = { ...c, yaw };
    this.origin.set(...c.p); this.yaw = yaw; this.facing.setFromAxisAngle(UP, c.yaw);
    const sin = Math.sin(c.yaw), cos = Math.cos(c.yaw);
    const vx = c.v[0] * cos - c.v[2] * sin, vz = c.v[0] * sin + c.v[2] * cos;
    const s = Math.hypot(c.v[0], c.v[2]);

    // What the body feels when speed or direction change, in object space.
    if (jump || dt <= 0) { this.vel.set(c.v[0], 0, c.v[2]); this.acc.set(0, 0, 0); }
    else {
      const wx = (c.v[0] - this.vel.x) / dt, wz = (c.v[2] - this.vel.z) / dt;
      const k = 1 - Math.exp(-dt / 0.03);
      this.acc.x += (clamp(wx * cos - wz * sin, -45, 45) - this.acc.x) * k; this.acc.z += (clamp(wx * sin + wz * cos, -45, 45) - this.acc.z) * k;
      this.vel.set(c.v[0], 0, c.v[2]);
    }
    // Speed over the ground as drawn. Where the drawn path agrees with the reported velocity it is the better number: it knows about slopes, walls
    // and slow motion. On a moving platform it does not agree, and the velocity relative to the platform counts.
    let gx = vx, gz = vz;
    if (!jump && dt > 0 && s > 0.15) {
      const dx = (c.p[0] - px) / dt, dz = (c.p[2] - pz) / dt, d = Math.hypot(dx, dz);
      if (d > s * 0.2 && d < s * (dt < real * 0.95 ? 1.6 : 1.12) && (dx * c.v[0] + dz * c.v[2]) / (d * s) > 0.94) { gx = dx * cos - dz * sin; gz = dx * sin + dz * cos; }
    }
    this.speed += (s - this.speed) * (1 - Math.exp(-dt / 0.07));

    const entered = jump || c.mode !== this.mode;
    const from = this.mode;
    this.mode = c.mode;
    // Mode time and climb progress arrive in steps of one tick. Run a smooth clock next to them for screens faster than 60 Hz and for slow motion.
    const lag = c.modeTime - this.clock - dt;
    this.clock = entered || Math.abs(lag) > 0.1 ? c.modeTime : this.clock + dt + lag * (1 - Math.exp(-dt / 0.08));
    c = { ...c, modeTime: this.clock, climb: c.modeTime > 0 ? Math.min(1, (c.climb * this.clock) / c.modeTime) : c.climb };
    const grounded = c.mode === 'ground';

    // Steps and kerbs lift the body at once; the picture follows over a tenth of a second.
    const rise = c.p[1] - py, flat = Math.hypot(c.p[0] - px, c.p[2] - pz);
    let ground = 0;
    if (!jump && grounded && from === 'ground') {
      ground = rise;
      const smooth = clamp(rise, -0.9 * flat - 0.012, 0.9 * flat + 0.012);
      if (s > 0.15 || Math.abs(rise) > 0.12) this.stairs = clamp(this.stairs - (rise - smooth), -0.36, 0.36);
      this.trackSlope(s, flat, rise);
    }
    this.stairs *= Math.exp(-dt / 0.075);
    this.crouch = clamp(this.duck.update(dt, c.crouch ? 1 : 0));

    if (jump) { this.gap.fill(0); this.gapV.fill(0); this.qGap.set(0, 0, 0); this.qGapV.set(0, 0, 0); this.stairs = 0; this.squash.set(0); this.cloth.reset(); this.speed = s; this.tug.set(0, 0, 0); for (const h of this.holds) h.w = h.v = 0; }
    if (entered) this.enter(from, c, s, vx, vz, jump);

    // Falling and springboards.
    if (c.mode === 'air') {
      if (!entered && c.v[1] - this.lastVy > 2.5) { this.jumped = 1; this.fallTime = 0; this.jumpRun *= 0.6; this.squash.set(-0.12, -1.2); this.carry(17); }
      this.fallTime = c.v[1] < -0.5 ? this.fallTime + dt : 0;
    }

    this.vaulting = c.mode === 'climb' && !c.climbHigh;
    const t = this.t;
    for (const h of this.holds) h.want = 0;
    switch (c.mode) {
      case 'air': this.air(t, c); break;
      case 'hang': this.hang(t, c); break;
      case 'climb': this.climb(t, c); break;
      case 'roll': this.tumble(t, c.modeTime / MOVE.rollTime); break;
      case 'stun': this.sprawl(t, c.modeTime); break;
      default: this.ground(t, c, dt, Math.hypot(gx, gz), gx, gz, turned, ground);
    }
    this.look(t, c, dt);

    // Weight: knees give on landing, arms swing on after a stop.
    const give = this.squash.update(dt, 0);
    if (c.mode === 'ground') { t[Ch.Y]! += Math.max(-0.33, give) + this.stairs; t[Ch.Lean]! += clamp(-give * 1.7, -0.1, 0.55); t[Ch.Nod]! -= clamp(-give * 0.9, 0, 0.3); }
    const loose = c.mode === 'ground' || c.mode === 'air' ? 1 : 0.25;
    for (let i = 0; i < 2; i++) {
      const o = ARM(i);
      t[o + A.Fwd]! += this.swingF[i]!.update(dt, 0, clamp(this.acc.z, -32, 32) * 0.62) * loose;
      t[o + A.Out]! += Math.abs(this.swingS[i]!.update(dt, 0, clamp(this.acc.x, -30, 30) * 0.4)) * loose;
      if (c.mode === 'ground') { t[o + A.Up]! += clamp(-give * 0.5, 0, 0.14); t[o + A.Out]! += clamp(-give * 0.7, 0, 0.16); }
    }
    if (jump) for (const sp of [...this.swingF, ...this.swingS, this.leanF, this.leanS]) sp.set(0);

    this.settle(dt, jump);
    this.reach(dt);
    solve(this.out, this.qo, this.holds, this.joints);
    this.stretch(dt);
    this.trinkets(dt, c, jump);
    dangle(this.loose, this.joints);
    this.blinkEyes(dt);
    this.cloth.cling += ((c.mode === 'roll' ? 1 : c.mode === 'stun' ? 0.35 : 0) - this.cloth.cling) * (1 - Math.exp(-dt / 0.05));
    this.cloth.floor = c.mode === 'ground' || c.mode === 'roll' || c.mode === 'stun' ? c.p[1] + 0.02 : -1e9;
    if (dt > 0 || jump) this.cloth.update(dt, this.joints, this.origin, this.facing, this.v1.set(...c.v));
    this.lastVy = c.v[1];
    this.first = false;
  }

  /** In slow motion the world runs slower than the clock on the wall. `modeTime` counts world time, so it tells how much slower. */
  private scaled(dt: number, c: CharacterPose): number {
    const d = c.modeTime - this.lastModeTime;
    if (c.mode === this.mode && d >= 0 && d < 0.5) { const k = Math.exp(-dt / 0.14); this.clockA = this.clockA * k + d; this.clockB = this.clockB * k + dt; }
    this.lastModeTime = c.modeTime;
    const r = this.clockB > 0 ? this.clockA / this.clockB : 1;
    return r > 0.86 ? dt : dt * clamp(r, 0, 1);
  }

  /** Average steepness over the last half metre, which reads a flight of stairs as a slope. */
  private trackSlope(s: number, flat: number, rise: number) {
    if (s < 0.4 || flat < 1e-5) return;
    const f = 1 - Math.exp(-flat / 0.3);
    this.slope += (clamp(rise / flat, -4, 4) - this.slope) * f;
    this.gait.slope += (clamp(this.slope, -0.9, 0.9) - this.gait.slope) * (1 - Math.exp(-flat / 0.15));
  }

  /** Remembers the gap between what was last drawn and what the new state wants. `ease` sets how fast it closes. */
  private carry(ease: number) { this.ease = ease; this.pending = true; }
  private pending = false;

  private enter(from: MoveMode, c: CharacterPose, s: number, vx: number, vz: number, jump: boolean): void {
    const feet = () => [0, 1].map((i) => {
      const o = LEG(i), p = this.out;
      // While the foot follows the shin its pitch is relative; read the drawn one instead.
      const q = this.joints.rot[i ? B.footR : B.footL]!, f = this.v2.set(0, 0, -1).applyQuaternion(q);
      return { x: p[o + L.X]!, y: p[o + L.Y]!, z: p[o + L.Z]!, pitch: Math.asin(clamp(f.y, -1, 1)), yaw: clamp(Math.atan2(-f.x, -f.z), -1, 1) };
    });
    if (jump) this.gait.reset();
    switch (c.mode) {
      case 'air': {
        const L0 = this.gait.feet[0], R0 = this.gait.feet[1];
        this.jumpRun = step(1.6, 4.4, s);
        this.jumped = c.v[1] > 2.5 ? 1 : 0;
        // The knee that is already coming through leads the jump.
        this.lead = L0.down === R0.down ? (L0.az < R0.az ? 0 : 1) : L0.down ? 1 : 0;
        this.fallTime = 0;
        this.carry(this.jumped ? 24 : 13);
        break;
      }
      case 'ground': {
        const v = from === 'air' ? Math.max(0, -this.lastVy) : 0;
        if (from === 'air') this.squash.set(this.squash.x * 0.5, -Math.min(6.4, v * mix(0.52, 0.3, step(1.5, 5, s))));
        this.slope = this.gait.slope = 0; this.idle = 0;
        if (jump) break;
        const f = feet();
        if (s > 0.3) {
          const l = s || 1; this.gait.dx = vx / l; this.gait.dz = vz / l;
          const along = (i: number) => f[i]!.x * this.gait.dx + f[i]!.z * this.gait.dz;
          this.gait.begin(f, along(0) > along(1) ? 0 : 1, s, this.crouch);
        } else { this.gait.begin(f, f[0]!.y < f[1]!.y ? 0 : 1, 0.5, 0); this.gait.moving = false; for (const g of this.gait.feet) { g.down = true; g.timer = -1; g.x = clamp(g.ax, -0.24, 0.24); g.z = clamp(g.az, -0.24, 0.24); g.y = 0; g.yaw = g.ayaw; } }
        this.carry(from === 'air' ? 30 : from === 'climb' ? 17 : from === 'stun' ? 12 : 19);
        break;
      }
      case 'hang': case 'climb':
        if (from !== 'hang') { this.swayIn.x = clamp(vx * 0.05, -0.2, 0.2); this.swayIn.z = clamp(-this.vel.length() * 0.04, -0.3, 0); }
        if (c.ledge && from !== 'hang') this.grabbed = c.ledge[1] - c.p[1];
        this.carry(from === 'hang' ? 15 : 24);
        break;
      case 'roll': this.carry(30); break;
      case 'stun': this.carry(34); break;
    }
    if (jump) this.pending = false;
  }

  // ------------------------------------------------------------ states

  private ground(t: P, c: CharacterPose, dt: number, s: number, vx: number, vz: number, turned: number, rise: number): void {
    const g = this.gait, cr = this.crouch, sp = this.speed;
    // A turning platform carries the feet with it, so heading only counts while walking.
    g.update(dt, s, vx, vz, s > 0.05 ? turned : 0, rise, cr);
    if (g.broke) { g.broke = false; if (!this.pending) this.carry(20); }
    this.idle = s > 0.15 || c.crouch ? 0 : this.idle + dt;
    const m = step(0.15, 1.4, sp), run = step(1.9, 4.2, sp) * (1 - cr), fast = step(4.8, 7, sp);
    const T = Math.PI * 2, ph = g.phase, d = g.duty;
    const bobW = Math.cos(2 * T * (ph - d / 2)) * 0.017 * m * (1 - run) * (1 - cr * 0.4), bobR = Math.cos(2 * T * (ph - (d + 0.5) / 2)) * mix(0.034, 0.041, fast) * run;
    const leftFwd = Math.cos(T * (ph + 0.05)) * m, sway = Math.sin(T * (ph + 0.12)) * m;
    const drop = mix(mix(mix(0.012, 0.045, m), 0.066, run), 0.086, fast) + Math.abs(g.slope) * 0.06;

    const lf = this.leanF.update(dt, clamp(-this.acc.z * 0.0115, -0.26, 0.26)), ls = this.leanS.update(dt, clamp(this.acc.x * 0.0125, -0.3, 0.3));
    const forward = mix(mix(1.5, 4, m), 11, run) + 9 * fast + g.slope * 14 * m;
    body(t, -sway * mix(0.02, 0.008, run) , -drop + bobW + bobR, 0.01 - 0.03 * fast, forward * 0.55, -leftFwd * mix(8, 13, run), sway * mix(3.5, 4, run));
    t[Ch.X]! += ls * 0.12; t[Ch.Pitch]! += lf * 0.6; t[Ch.Roll]! += ls * 0.55;
    trunk(t, forward * 0.45 + run * 1.5 * Math.cos(2 * T * ph), leftFwd * mix(14, 25, run), -sway * mix(3, 5, run), -forward * 0.62, -leftFwd * mix(5, 11, run), 0);
    t[Ch.Lean]! += lf * 0.75; t[Ch.Bend]! += ls * 0.5; t[Ch.Tilt]! -= ls * 0.5;

    for (let i = 0; i < 2; i++) {
      const f = g.feet[i]!, o = LEG(i);
      t[o + L.X] = f.ax; t[o + L.Y] = f.ay; t[o + L.Z] = f.az; t[o + L.Pitch] = f.pitch; t[o + L.Yaw] = f.ayaw; t[o + L.Roll] = 0; t[o + L.Toe] = f.toe; t[o + L.Free] = 0;
      t[o + L.KX] = SIDE[i]! * mix(0.16, 0.05, run) - Math.sin(f.ayaw) * 0.6; t[o + L.KY] = 0.12; t[o + L.KZ] = -1;
      // Each arm swings with the opposite leg.
      const w = (i ? leftFwd : -leftFwd), fw = Math.max(0, w), bk = Math.max(0, -w);
      arm(this.a, i, 0.105 - 0.01 * w, -0.405 + 0.035 * fw + 0.012 * bk, 0.02 + 0.17 * w, down, 0, 28);
      if (run > 0) {
        const pump = mix(1, 1.18, fast);
        arm(this.b, i, 0.1 - 0.13 * fw + 0.05 * bk, -0.235 + (0.12 * fw + 0.0 * bk) * pump, 0.1 + (0.17 * fw - 0.27 * bk) * pump, [0.75 - 0.2 * fw, -0.25, -1], 8, 55, 3 + 4 * bk, 0, 8 * w);
        blend(this.a, this.b, run);
      }
      for (let k = 0; k < A.Size; k++) t[ARM(i) + k] = this.a[ARM(i) + k]!;
    }
    if (m < 1) this.breathe(t, 1 - m);
    if (cr > 0.001) this.low(t, cr, leftFwd, bobW);
  }

  private breathe(t: P, k: number): void {
    const b = this.time, br = Math.sin(b * 1.75), sway = Math.sin(b * 0.52 + this.seed) * 0.6 + Math.sin(b * 0.31) * 0.4;
    const kk = k * (1 - this.crouch * 0.6);
    t[Ch.Y]! += (0.0035 * br - 0.002) * kk; t[Ch.X]! += 0.015 * sway * kk; t[Ch.Roll]! += 1.7 * D * sway * kk; t[Ch.Bend]! -= 2.4 * D * sway * kk;
    t[Ch.Lean]! += (1.6 * br * -1 + 1) * D * kk; t[Ch.Nod]! += 1.2 * D * br * kk;
    for (let i = 0; i < 2; i++) { t[ARM(i) + A.Shrug]! += (2.4 * br + 1.5) * D * kk; t[ARM(i) + A.Up]! += 0.006 * br * kk; t[ARM(i) + A.Fwd]! += 0.012 * Math.sin(b * 0.9 + i * 2) * kk; }
    // Small habits after a while: hitch up the bag, look for the kite.
    const cyc = (this.idle - 3.5) % 15, w1 = this.idle > 3.5 ? step(0, 0.45, cyc) * step(2.5, 2.0, cyc) : 0, w2 = this.idle > 3.5 ? step(7, 7.6, cyc) * step(11.4, 10.7, cyc) : 0;
    if (w1 > 0) {
      const tug = Math.sin(clamp((cyc - 0.55) / 1.3) * Math.PI * 2) * 0.022;
      this.a.set(t); arm(this.a, 1, -0.055, -0.1 + tug, 0.175, [0.8, -0.8, 0.1], 25, 70, 4 + tug * 180); arm(this.a, 0, 0.1, -0.41, -0.02, down, 0, 28, tug * 160);
      this.a[Ch.Tilt]! -= 5 * D; this.a[Ch.Y]! += tug * 0.25; this.a[Ch.Bend]! += 4 * D; blend(t, this.a, w1 * k);
    }
    if (w2 > 0) {
      this.a.set(t); arm(this.a, 0, -0.045, 0.345, 0.2, [1, -0.3, 0.2], 48, 10, 12, -30); arm(this.a, 1, 0.1, -0.33, 0.0, [1, 0, -0.6], 20, 40);
      this.a[Ch.Nod]! -= 24 * D; this.a[Ch.Lean]! -= 6 * D; this.a[Ch.Look]! += 14 * D * Math.sin((cyc - 7) * 1.5); blend(t, this.a, w2 * k);
    }
  }

  private low(t: P, k: number, leftFwd: number, bob: number): void {
    const p = this.b; p.set(t);
    body(p, 0, -0.325 + bob, 0.09, 30, -leftFwd * 9, 0);
    trunk(p, 42, leftFwd * 13, 0, -50, -leftFwd * 4, 0);
    p[Ch.Lean]! += Math.sin(this.time * 1.75) * 1.2 * D;
    for (let i = 0; i < 2; i++) {
      const w = (i ? leftFwd : -leftFwd);
      arm(p, i, 0.1, -0.24 + 0.02 * w, 0.23 + 0.11 * w, [0.8, -0.1, -1], 20, 40, 0);
      const o = LEG(i); p[o + L.KX] = SIDE[i]! * 0.42; p[o + L.KY] = 0.25; p[o + L.KZ] = -1;
    }
    blend(t, p, k);
  }

  private air(t: P, c: CharacterPose): void {
    const vy = c.v[1], r = this.jumpRun, i1 = this.lead, i0 = 1 - i1, bt = this.time;
    const up = step(0.4, 3.6, vy) , fall = step(-0.6, -6.5, vy);
    const wide = 0.025 * Math.sin(bt * 5.3);
    // Rising: one knee driven up, or both legs trailing from a standing jump.
    const p = this.a;
    body(t, 0, 0.0, 0.01, 7 * r + 2, (i1 ? 9 : -9) * r, 0); trunk(t, 5 * r + 1, (i1 ? -20 : 20) * r, 0, -9, (i1 ? 9 : -9) * r);
    leg(t, i1, 0.088, mix(0.2, 0.43, r), mix(-0.06, 0.17, r), [0.12, 0.35, 1], mix(-32, -12, r), 0, 5);
    leg(t, i0, 0.088, mix(0.115, 0.2, r), mix(-0.12, -0.37, r), knee, mix(-48, -66, r), 0, 5, mix(10, 25, r));
    arm(t, i0, mix(0.2, 0.05, r), mix(0.12, 0.05, r), mix(0.27, 0.32, r), [1, -0.6, -0.3], 5, 30, 12);
    arm(t, i1, mix(0.24, 0.24, r), mix(0.08, -0.16, r), mix(0.22, -0.23, r), [0.8, -0.2, -0.9], 5, 35, 10);
    // Top of the arc: gathered up, arms spread.
    body(p, 0, 0.02, 0.0, 6 * r + 3, (i1 ? 4 : -4) * r, 0); trunk(p, 9 * r + 5, (i1 ? -9 : 9) * r, 0, -8, 0);
    const tuck = mix(0.45, 1, this.jumped);
    leg(p, i1, 0.095, mix(0.13, mix(0.34, 0.36, r), tuck), mix(0.08, mix(0.08, 0.31, r), tuck), [0.2, 0.3, 1], mix(-10, 4, r), 0, 8);
    leg(p, i0, 0.095, mix(0.13, mix(0.28, 0.33, r), tuck), mix(-0.12, mix(-0.05, -0.33, r), tuck), [0.18, 0.1, 1], mix(-24, -58, r), 0, 8);
    arm(p, i0, 0.33, 0.07 + wide, 0.13, sideways, -8, 14, 10); arm(p, i1, 0.36, 0.0 - wide, -0.06, sideways, -8, 14, 9);
    blend(t, p, 1 - up);
    if (fall > 0) {
      // Coming down: feet reach for the ground, arms held high for balance.
      const f = Math.sin(bt * 6.1), g2 = Math.sin(bt * 7.7 + 1);
      body(p, 0, 0.0, 0.02, -2 + 5 * r, 0, 2 * f); trunk(p, 7, 0, -3 * f, 12, 0);
      leg(p, i1, 0.105, 0.135, 0.17, [0.22, 0.15, 1], 8, 0, 10); leg(p, i0, 0.11, 0.2, -0.1, [0.22, 0.1, 1], -22, 0, 10);
      arm(p, i0, 0.29, 0.2 + 0.03 * f, 0.07, [0.8, -0.8, -0.4], -14, 8, 18); arm(p, i1, 0.31, 0.16 + 0.03 * g2, -0.02, [0.8, -0.8, -0.4], -14, 8, 17);
      blend(t, p, fall);
    }
    const panic = step(1.0, 1.5, this.fallTime);
    if (panic > 0) {
      const w = bt * 13.5, kick = bt * 10.5;
      body(p, 0.02 * Math.sin(bt * 5), 0.02, 0, 26 + 9 * Math.sin(bt * 3.1), 12 * Math.sin(bt * 2.3), 13 * Math.sin(bt * 3.7 + 1));
      trunk(p, 12 + 6 * Math.sin(bt * 4.4), 17 * Math.sin(w), 8 * Math.sin(bt * 4.9), -26 + 8 * Math.sin(bt * 5.3), 14 * Math.sin(bt * 4.1), 8 * Math.sin(bt * 6));
      for (let i = 0; i < 2; i++) {
        const k = kick + i * Math.PI, a = w + i * 2.6;
        leg(p, i, 0.13, 0.25 + 0.11 * Math.cos(k), -0.08 + 0.29 * Math.sin(k), [0.3, 0.1, 1], -28 + 26 * Math.sin(k), 0, 12);
        arm(p, i, 0.25 + 0.06 * Math.sin(a * 0.5), 0.12 + 0.24 * Math.sin(a), 0.06 + 0.25 * Math.cos(a), [0.35, -1, -0.45], -10, 6, 12 + 10 * Math.sin(a));
      }
      blend(t, p, panic);
    }
  }

  /** Points where the hands hold, in object space. `over` 0 hangs from the edge, 1 presses down on top. */
  private hold(c: CharacterPose, over: number, w0: number, w1: number, rate: number): Vector3 {
    const e = this.inward(this.v1.set(...c.ledge!)), spread = mix(0.135, 0.16, over);
    for (let i = 0; i < 2; i++) {
      const h = this.holds[i]!;
      h.want = i ? w1 : w0; h.rate = rate;
      h.pitch = mix(72, -4, over) * D; h.curl = mix(78, 2, over) * D;
      h.world.set(e.x + SIDE[i]! * spread, e.y + 0.017, e.z - mix(0.004, 0.055, over)).applyAxisAngle(UP, this.yaw).add(this.origin);
    }
    return e;
  }

  private hangPose(t: P, e: Vector3, sway: number): void {
    // The body hangs from the hands, close to the wall, however high the ledge was caught.
    const wrist = e.y - 0.055;
    const near = clamp(-e.z - 0.17, -0.05, 0.22); // forward shift that leaves room for chest and knees
    const drop = Math.sqrt(Math.max(0.01, HANG_REACH ** 2 - Math.min(0.16, -e.z - 0.03 - near) ** 2));
    const shoulder = wrist - drop, y = clamp(shoulder - 1.105, -0.3, 0.12);
    const s = sway, br = Math.sin(this.time * 1.9);
    body(t, s * 0.035, y + 0.004 * br, -near, -5, 0, s * 4); trunk(t, 3 + br, 0, -s * 5, -14, 0, 0);
    const low = clamp(-y / 0.3), k = Math.sin(this.time * 2.6);
    leg(t, 0, 0.085, Math.max(0.09, y + 0.125 + 0.012 * k) + low * 0.1, near - 0.09 + 0.035 * k, [0.3, 0.15, 1], -38, 0, 8, 6);
    leg(t, 1, 0.09, Math.max(0.12, y + 0.2 - 0.012 * k) + low * 0.13, near - 0.02 - 0.035 * k, [0.36, 0.2, 1], -30, 0, 10, 6);
    for (let i = 0; i < 2; i++) arm(t, i, 0.02, 0.38, 0.12, [0.9, -0.5, 0.0], 30, 70, 24, 0, 6);
  }

  private hang(t: P, c: CharacterPose): void {
    if (!c.ledge) { this.air(t, c); return; }
    const e = this.hold(c, 0, 1, 1, 0.031);
    this.grabbed = e.y;
    const f = Math.exp(-c.modeTime * 2.4), swing = Math.cos(c.modeTime * 7.2);
    this.hangPose(t, e, this.swayIn.x * 5 * f * swing);
    // Momentum carries the legs under the ledge, then they settle.
    const z = this.swayIn.z * f * Math.sin(c.modeTime * 7.2 + 0.4);
    t[Ch.Pitch]! += z * 0.7; for (let i = 0; i < 2; i++) t[LEG(i) + L.Z]! += z * (i ? 1.05 : 0.9);
  }

  private climb(t: P, c: CharacterPose): void {
    if (!c.ledge) { this.ground(t, c, 0, 0, 0, 0, 0, 0); return; }
    const u = clamp(c.climb);
    if (!c.climbHigh) { this.vault(t, c, u); return; }
    const over = step(0.16, 0.42, u);
    const e = this.hold(c, over, step(0.67, 0.57, u), step(0.6, 0.5, u), 0.031);
    const p = this.a;
    // e.y runs from hanging height down to 0 as the body rises; e.z from in front to behind.
    this.hangPose(t, e, 0);
    // Pull up: chest to the edge, feet scrabbling.
    const scr = (a: number, b: number) => Math.sin(clamp((u - a) / (b - a)) * Math.PI);
    const near = clamp(-e.z - 0.17, -0.05, 0.2);
    body(p, 0, 0.03, -near * 0.25, 4, 0, 0); trunk(p, 8, 0, 0, -14, 0);
    leg(p, 0, 0.1, 0.18 + 0.22 * scr(0.18, 0.5), near + 0.02 + 0.05 * scr(0.18, 0.5), [0.35, 0.25, 1], -20, 0, 8);
    leg(p, 1, 0.1, 0.22 + 0.25 * scr(0.02, 0.36), near + 0.03 + 0.05 * scr(0.02, 0.36), [0.4, 0.3, 1], -14, 0, 8);
    for (let i = 0; i < 2; i++) arm(p, i, 0.05, 0.1, 0.24, [1, -0.5, -0.2], 40, 20, 14);
    blend(t, p, step(0.02, 0.3, u));
    // Over the edge: weight on straight arms, right knee up onto the ledge.
    const top = Math.max(e.y, 0) + ANKLE, on = (i: number, f: number) => ({ x: SIDE[i]! * 0.095, z: Math.min(e.z, 0.3) - f });
    body(p, 0.0, -0.2, -0.05, 33, 6, 4); trunk(p, 34, -7, 0, -42, 5);
    const r = on(1, 0.2);
    leg(p, 1, 0.095, top + 0.05 * step(0.62, 0.5, u), -r.z, [0.3, 0.6, 1], -6, 0, 7);
    leg(p, 0, 0.1, 0.17, -0.12, [0.25, 0.1, 1], -46, 0, 8);
    for (let i = 0; i < 2; i++) arm(p, i, 0.1, -0.33, 0.12, [1, 0.05, -0.7], 50, 12, 8);
    blend(t, p, step(0.3, 0.56, u));
    // Stand: left leg swings through, hands leave the edge.
    const l = on(0, 0.36), lift = Math.sin(clamp((u - 0.58) / 0.36) * Math.PI);
    body(p, 0, -0.16 * step(1, 0.72, u) - 0.01, -0.02, mix(20, 4, step(0.7, 1, u)), 0, 0); trunk(p, mix(32, 4, step(0.66, 1, u)), 5, 0, mix(-34, -5, step(0.66, 1, u)));
    leg(p, 1, 0.095, top, -r.z, [0.2, 0.3, 1], 0, 0, 7);
    leg(p, 0, 0.095, ANKLE + e.y * (1 - step(0.62, 0.8, u)) + 0.16 * lift, mix(-0.24, clamp(-l.z, -0.05, 0.3), step(0.6, 0.95, u)), [0.2, 0.3, 1], -40 * step(0.9, 0.6, u), 0, 7);
    arm(p, 0, 0.17, -0.31, 0.14, [0.8, -0.1, -1], 10, 25); arm(p, 1, 0.17, -0.31, 0.02, [0.8, -0.1, -1], 10, 25);
    blend(t, p, step(0.6, 0.82, u));
  }

  private vault(t: P, c: CharacterPose, u: number): void {
    const use = step(0.3, 0.5, this.grabbed);
    const e = this.hold(c, 1, use * step(0.44, 0.33, u), use * step(0.38, 0.27, u), 0.025);
    const top = Math.max(e.y, 0) + ANKLE, mid = Math.sin(Math.PI * clamp(u * 1.05));
    body(t, 0.03 * mid * use, -0.04 - 0.05 * mid, -0.05, 8 + 24 * mid * use, -10 * mid, 9 * mid * use); trunk(t, 8 + 28 * mid, 8 * mid, 0, -26 * mid - 4, 0);
    // Right leg leads up and over, left one follows through.
    const a = step(0, 0.5, u), b = step(0.28, 0.92, u);
    leg(t, 1, 0.1, mix(0.17, top + 0.11 * Math.sin(Math.PI * clamp(u / 0.62)), a), mix(-0.02, clamp(-e.z + 0.2, 0.02, 0.36), a), [0.3, 0.6, 1], mix(-20, 0, a), 0, 8);
    leg(t, 0, 0.1, mix(0.14, ANKLE + 0.75 * Math.max(0, e.y) * (1 - b) + 0.13 * Math.sin(Math.PI * clamp((u - 0.2) / 0.76)), step(0.1, 0.4, u)), mix(-0.24, 0.2, b), [0.25, 0.05, 1], -52 * step(0.95, 0.5, u), 0, 8);
    arm(t, 0, 0.12, -0.32, 0.16, [0.8, 0.1, -1], 40, 20); arm(t, 1, 0.24, -0.16, 0.1, sideways, 5, 25);
  }

  private tumble(t: P, u: number): void {
    u = clamp(u);
    const w0 = clamp((u - 0.03) / 0.89), th = Math.PI * 2 * mix(w0, step(0, 1, w0), 0.6), e = th - Math.sin(th) * 0.2, curl = step(0, 0.16, u) * step(1.02, 0.78, u);
    // A ball turning about its own middle; higher while the bag passes underneath.
    const mid = 0.355 + 0.075 * Math.sin(Math.min(th, Math.PI * 2) / 2) ** 2, off = this.v1.set(0, -0.075, 0.155);
    turn(this.q1, e, 0, 0); off.applyQuaternion(this.q1);
    body(t, 0, mix(-0.2, mid + off.y - REST[B.pelvis]![1], curl), mix(0.02, off.z, curl), 0, 0, 0);
    t[Ch.Pitch] = e; t[Ch.Yaw] = 0; t[Ch.Roll] = 0.22 * Math.sin(th / 2) * curl;
    trunk(t, 20 + 62 * curl, 0, 0, 6 + 40 * curl, 0);
    const hips = this.v2.set(t[Ch.X]!, REST[B.pelvis]![1] + t[Ch.Y]!, t[Ch.Z]!);
    for (let i = 0; i < 2; i++) {
      const s = SIDE[i]!, o = LEG(i);
      // Feet tucked to the seat, given in the turning frame of the hips.
      const f = this.v1.set(s * 0.1, -0.2 - 0.03 * i, -0.17 + 0.05 * i).applyQuaternion(this.q1).add(hips), out = step(0.74, 1, u);
      const kn = this.v3.set(s * 0.25, 0.4, -1).applyQuaternion(this.q1);
      leg(t, i, 0.1, ANKLE + (i ? 0 : 0.03), i ? 0.13 : -0.16, [0.2, 0.4, 1], i ? 0 : -20, 0, 8);
      const w = curl * (1 - out);
      t[o + L.X] = mix(t[o + L.X]!, f.x, w); t[o + L.Y] = Math.max(0.085, mix(t[o + L.Y]!, f.y, w)); t[o + L.Z] = mix(t[o + L.Z]!, f.z, w);
      t[o + L.KX] = mix(t[o + L.KX]!, kn.x, w); t[o + L.KY] = mix(t[o + L.KY]!, kn.y, w); t[o + L.KZ] = mix(t[o + L.KZ]!, kn.z, w);
      t[o + L.Free] = w; t[o + L.Pitch] = mix(t[o + L.Pitch]!, -20 * D, w);
      arm(t, i, mix(0.12, -0.02, curl), mix(-0.3, -0.2, curl), mix(0.16, 0.27, curl), [0.9, -0.3, -0.2], 20, 45);
      // Palms meet the ground first.
      const h = this.holds[i]!, reach = step(0, 0.07, u) * step(0.27, 0.17, u);
      if (reach > 0) {
        h.want = reach; h.rate = 0.02; h.pitch = -8 * D; h.curl = 0;
        if (u < 0.075) h.world.set(s * 0.17, 0.02, -0.4).applyAxisAngle(UP, this.yaw).add(this.origin);
      }
    }
  }

  private sprawl(t: P, time: number): void {
    const key: [number, (p: P) => void][] = [
      [0, (p) => { // legs give way
        body(p, 0, -0.42, 0.06, 30, 0, 4); trunk(p, 45, 0, 0, -10, 0);
        for (let i = 0; i < 2; i++) { leg(p, i, 0.13, ANKLE, 0.02 - 0.05 * i, [0.5, 0.3, 1], 0, 0, 14); arm(p, i, 0.12, -0.28, 0.24, [0.9, 0, -0.6], 50, 5); }
      }],
      [0.13, (p) => { // flat out
        body(p, 0, -0.55, 0.17, 91, 0, 0); trunk(p, 1, 0, 0, -1, 28, 14);
        leg(p, 0, 0.17, 0.075, -0.68, [0.3, -1, 0.2], -84, 0, 20, 0); leg(p, 1, 0.13, 0.08, -0.69, [0.3, -1, 0.2], -84, 0, 14, 0);
        arm(p, 0, 0.17, 0.3, 0.05, [1, 0, 0.1], 10, 6, 14); arm(p, 1, 0.22, 0.25, 0.05, [1, 0, 0.1], 10, 6, 14);
      }],
      [0.4, (p) => { // a breath, face down
        body(p, 0, -0.545, 0.16, 90, 0, 0); trunk(p, 1, 0, 0, -8, 16, 8);
        leg(p, 0, 0.17, 0.075, -0.68, [0.3, -1, 0.2], -84, 0, 20, 0); leg(p, 1, 0.13, 0.08, -0.69, [0.3, -1, 0.2], -84, 0, 14, 0);
        arm(p, 0, 0.14, 0.2, 0.06, [1, 0, -0.2], 25, 6, 12); arm(p, 1, 0.17, 0.17, 0.06, [1, 0, -0.2], 25, 6, 12);
      }],
      [0.62, (p) => { // hands and knees, shaking the head
        body(p, 0, -0.33, 0.15, 60, 0, 0); trunk(p, 8, 0, 0, -20, 26 * Math.sin((time - 0.5) * 26) * step(0.45, 0.55, time) * step(0.85, 0.72, time), 0);
        leg(p, 0, 0.12, 0.075, -0.41, [0.2, -1, 0.6], -78, 0, 8, 30); leg(p, 1, 0.12, 0.075, -0.4, [0.2, -1, 0.6], -78, 0, 8, 30);
        for (let i = 0; i < 2; i++) arm(p, i, 0.05, -0.16, 0.37, [0.8, 0, -0.8], 60, 5, 6);
      }],
      [0.84, (p) => { // one foot under
        body(p, 0, -0.27, 0.07, 30, 0, 3); trunk(p, 28, 5, 0, -30, 0);
        leg(p, 0, 0.115, ANKLE, 0.12, [0.25, 0.4, 1], 0, 0, 8); leg(p, 1, 0.1, 0.11, -0.3, [0.15, -0.2, 1], -56, 0, 6, 50);
        arm(p, 0, 0.0, -0.3, 0.2, [1, 0.2, -0.6], 40, 30); arm(p, 1, 0.13, -0.36, 0.13, [0.8, 0, -1], 20, 20);
      }],
      [1.05, (p) => {
        body(p, 0, -0.05, 0.02, 7, 0, 0); trunk(p, 13, 0, 0, -8, 0);
        leg(p, 0, 0.1, ANKLE, 0.06, knee, 0, 0, 8); leg(p, 1, 0.1, ANKLE, -0.05, knee, 0, 0, 8);
        for (let i = 0; i < 2; i++) arm(p, i, 0.11, -0.4, 0.04, down, 0, 28);
      }],
    ];
    let i = 0; while (i < key.length - 2 && time > key[i + 1]![0]) i++;
    key[i]![1](t); key[i + 1]![1](this.b);
    blend(t, this.b, step(key[i]![0], key[i + 1]![0], time));
    // Hands carry the push-up.
    const w = step(0.03, 0.12, time) * step(0.74, 0.64, time);
    for (let s = 0; s < 2; s++) {
      const h = this.holds[s]!, back = step(0.3, 0.5, time);
      h.want = w; h.rate = 0.03; h.pitch = -3 * D; h.curl = 0;
      h.world.set(SIDE[s]! * mix(0.33 - 0.03 * s, 0.2, back), 0.02, mix(-0.5 - 0.06 * s, -0.33, back)).applyAxisAngle(UP, this.yaw).add(this.origin);
    }
  }

  // ------------------------------------------------------------ on top of every state

  private look(t: P, c: CharacterPose, dt: number): void {
    const away = wrap(c.lookYaw - c.yaw);
    // Past the shoulder the head gives up and faces forward again.
    const near = 1 - step(1.75, 2.6, Math.abs(away));
    let y = clamp(away, -1.15, 1.15) * near, p = clamp(c.lookPitch + 0.12, -0.6, 0.65) * near;
    // Left alone, the eyes wander.
    if (c.mode === 'ground' && this.idle > 1.2 && Math.abs(away) < 0.6) {
      const k = step(1.2, 2.4, this.idle), a = Math.floor(this.time / 2.3 + this.seed), h = Math.sin(a * 78.233 + this.seed) * 43758.5453, r = h - Math.floor(h);
      if (r > 0.4) { y += (r - 0.7) * 2.4 * k; p += (Math.sin(a * 3.1) * 0.12) * k; }
    }
    const w = { ground: 1, air: 0.8, hang: 0.55, climb: 0.3, roll: 0, stun: 0.12 }[c.mode], k = 1 - Math.exp(-dt / 0.11);
    this.lookYaw += (y * w - this.lookYaw) * k; this.lookPitch += (p * w - this.lookPitch) * k;
    t[Ch.Twist]! += this.lookYaw * 0.2; t[Ch.Look]! += this.lookYaw * 0.8;
    t[Ch.Nod]! -= this.lookPitch * 0.75; t[Ch.Lean]! -= this.lookPitch * 0.12;
  }

  private settle(dt: number, jump: boolean): void {
    const { t, out, gap, gapV, qGap, qGapV } = this;
    turn(this.qt, t[Ch.Pitch]!, t[Ch.Yaw]!, t[Ch.Roll]!);
    if (this.pending && !jump) {
      for (let i = 0; i < N; i++) { gap[i] = out[i]! - t[i]!; gapV[i] = 0; }
      // Only the drawn motion goes into the gap, so the first frame after a change repeats the last one and moves on from there.
      rotVec(this.q1.copy(this.qo).multiply(this.q2.copy(this.qt).invert()), qGap); qGapV.set(0, 0, 0);
    }
    this.pending = false;
    const w = this.ease, e = Math.exp(-w * dt);
    for (let i = 0; i < N; i++) {
      const x = gap[i]!, v = gapV[i]!, b = v + w * x;
      gap[i] = (x + b * dt) * e; gapV[i] = (v - w * b * dt) * e;
      out[i] = t[i]! + gap[i]!;
    }
    this.v1.copy(qGapV).addScaledVector(qGap, w);
    this.v2.copy(qGap).addScaledVector(this.v1, dt).multiplyScalar(e);
    qGapV.addScaledVector(this.v1, -w * dt).multiplyScalar(e); qGap.copy(this.v2);
    const a = qGap.length();
    this.qo.copy(this.qt);
    if (a > 1e-5) this.qo.premultiply(this.q1.setFromAxisAngle(this.v1.copy(qGap).divideScalar(a), a));
  }

  private reach(dt: number): void {
    for (const h of this.holds) {
      // Critically damped: starts gently, arrives without a jolt.
      const w = h.want > h.w ? 1 / h.rate : this.vaulting ? 60 : 32, x = h.w - h.want, b = h.v + w * x, e = Math.exp(-w * dt);
      h.w = clamp(h.want + (x + b * dt) * e); h.v = (h.v - w * b * dt) * e;
      if (h.want === 0 && h.w < 0.003) h.w = h.v = 0; else if (h.want === 1 && h.w > 0.997) h.w = 1;
      if (h.w > 0) this.inward(h.p.copy(h.world));
    }
  }

  /** A planted hand is worth more than the planned posture: the body moves toward the ledge until both arms reach. */
  private readonly tug = new Vector3();
  private vaulting = false;
  private stretch(dt: number): void {
    const o = this.out, tug = this.tug.multiplyScalar(Math.exp(-dt / 0.075));
    const move = (d: Vector3) => { o[Ch.X]! += d.x; o[Ch.Y]! += d.y; o[Ch.Z]! += d.z; solve(o, this.qo, this.holds, this.joints); };
    if (tug.lengthSq() < 1e-7) tug.set(0, 0, 0); else move(tug);
    for (let n = 0; n < 3; n++) {
      const d = this.v2.set(0, 0, 0); let most = 0;
      for (let i = 0; i < 2; i++) {
        const h = this.holds[i]!, far = (over.arm[i]! + 0.012) * step(0.35, 0.85, h.w) * step(0.1, 0.9, h.want);
        if (far <= 0) continue;
        d.addScaledVector(this.v1.copy(h.p).sub(this.joints.pos[i ? B.armR : B.armL]!).normalize(), far); most++;
      }
      if (!most) break;
      d.divideScalar(most);
      const room = (this.vaulting ? 0.09 : 0.24) - tug.length(); if (room < 0.002) break;
      if (d.length() > room) d.setLength(room);
      tug.add(d); move(d);
    }
    // The gap must not count this shift twice when the state changes.
    o[Ch.X]! -= tug.x; o[Ch.Y]! -= tug.y; o[Ch.Z]! -= tug.z;
  }

  /** Bag and hood tip lag behind the chest. */
  private trinkets(dt: number, c: CharacterPose, jump: boolean): void {
    const j = this.joints, now = this.v1.copy(j.pos[B.chest]!).applyQuaternion(this.facing).add(this.origin);
    if (jump || dt <= 0) { if (jump) { this.chest.copy(now); this.chestV.set(0, 0, 0); this.chestA.set(0, 0, 0); for (const s of [this.satP, this.satR, this.satY, this.tipP, this.tipR]) s.set(0); } return; }
    const v = this.v2.copy(now).sub(this.chest).divideScalar(dt); this.chest.copy(now);
    const k = 1 - Math.exp(-dt / 0.028);
    v.sub(this.chestV).multiplyScalar(k); this.chestV.add(v); v.divideScalar(dt).applyAxisAngle(UP, -this.yaw);
    this.chestA.lerp(v, k);
    const ax = clamp(this.chestA.x, -50, 50), ay = clamp(this.chestA.y, -60, 60), az = clamp(this.chestA.z, -50, 50);
    const drift = clamp(-c.v[1] / 22, -0.25, 1) * (c.mode === 'air' ? 1 : 0);
    const L0 = this.loose;
    // The bag may swing off the back but not into it.
    L0.satPitch = softMin(this.satP.update(dt, 0.05 + drift * 0.3, Math.abs(ay) * 0.35 - az * 0.9), -0.015, 0.6);
    L0.satRoll = clamp(this.satR.update(dt, 0, ax * 1.5), -0.3, 0.3);
    L0.satLift = clamp(this.satY.update(dt, drift * 0.045, -ay * 0.55), -0.022, 0.06);
    L0.tipPitch = clamp(this.tipP.update(dt, -drift * 0.5, az * 2.2 - ay * 1.1), -0.7, 0.7);
    L0.tipRoll = clamp(this.tipR.update(dt, 0, ax * 2.4), -0.6, 0.6);
  }

  private blinkEyes(dt: number): void {
    this.blink -= dt;
    if (this.blink < -0.13) this.blink = 1.8 + ((this.time * 7.13) % 3.2);
    this.joints.blink = this.blink < 0 ? 1 - 0.9 * Math.sin((clamp(-this.blink / 0.13)) * Math.PI) : 1;
  }
}

const softMin = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
function rotVec(q: Quaternion, out: Vector3): Vector3 {
  if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
  const s = Math.hypot(q.x, q.y, q.z);
  return s < 1e-6 ? out.set(0, 0, 0) : out.set(q.x, q.y, q.z).multiplyScalar((2 * Math.atan2(s, q.w)) / s);
}
