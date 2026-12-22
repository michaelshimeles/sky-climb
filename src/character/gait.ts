// Feet on the ground. A planted foot stays where it is in the world while the body moves over it, so it cannot skate.
import { FOOT } from './rig.ts';
import { ANKLE, clamp, D, mix, SIDE, step, wrap } from './channels.ts';

/** Metres between two footfalls. */
export const stepLength = (speed: number, crouch: number): number => mix(Math.min(0.17 + speed * 0.265, 0.75 + speed * 0.14), Math.min(0.22 + speed * 0.24, 0.72), crouch);
/** How far the body travels while one foot is down. */
const contact = (s: number) => mix(mix(mix(0.3, 0.68, clamp(s / 1.7)), 0.69, clamp((s - 1.7) / 2.9)), 0.76, clamp((s - 4.6) / 2.6));

export interface Foot {
  down: boolean;
  /** Ground point under the ankle, in object space. */
  x: number; y: number; z: number; yaw: number;
  /** Progress through the stance or the swing. */
  u: number;
  /** Swing starts here (ankle position, pitch, and the phase at that moment). */
  fx: number; fy: number; fz: number; fp: number; fyaw: number; u0: number;
  /** Result: ankle, pitch, toe bend. */
  ax: number; ay: number; az: number; pitch: number; toe: number; ayaw: number;
  /** What is left of the last discontinuity. */
  rx: number; ry: number; rz: number; rp: number; ryaw: number;
  /** Timed step while standing. */
  timer: number; dur: number;
  /** Just changed its rule outside of `walk`. */
  fresh: boolean;
  /** 1 for a step that starts from standing. */
  gentle: number;
}
const newFoot = (side: number): Foot => ({
  down: true, x: 0.1 * SIDE[side]!, y: 0, z: 0, yaw: 0, u: 0, fx: 0, fy: 0, fz: 0, fp: 0, fyaw: 0, u0: 0,
  ax: 0.1 * SIDE[side]!, ay: ANKLE, az: 0, pitch: 0, toe: 0, ayaw: 0, rx: 0, ry: 0, rz: 0, rp: 0, ryaw: 0, timer: -1, dur: 0.2, fresh: false, gentle: 0,
});

const S = [0, 0.3, 0.62, 0.86, 1];
/** Smooth curve through five knots at the swing times above. */
function through(a: number, b: number, c: number, d: number, e: number, t: number, soft = 1, ends = 0, pull = 0): number {
  const k = [a, b, c, d, e];
  let i = 0; while (i < 3 && t > S[i + 1]!) i++;
  const h = S[i + 1]! - S[i]!, f = clamp((t - S[i]!) / h);
  const m = (j: number) => (j === 0 ? soft * mix((k[1]! - k[0]!) / S[1]!, ends, 0.3 * pull) : j === 4 ? mix((k[4]! - k[3]!) / (1 - S[3]!), ends, 0.55 * pull) : (k[j + 1]! - k[j - 1]!) / (S[j + 1]! - S[j - 1]!));
  const f2 = f * f, f3 = f2 * f;
  return (2 * f3 - 3 * f2 + 1) * k[i]! + (f3 - 2 * f2 + f) * h * m(i) + (-2 * f3 + 3 * f2) * k[i + 1]! + (f3 - f2) * h * m(i + 1);
}

export class Gait {
  readonly feet: [Foot, Foot] = [newFoot(0), newFoot(1)];
  /** 0..1 over two steps. The left foot lands at 0, the right one at 0.5. */
  phase = 0;
  duty = 0.6;
  moving = false;
  /** Set when the phase jumped, so that arms and hips can be blended across. */
  broke = false;
  /** Smoothed direction of travel in object space. */
  dx = 0; dz = -1;
  /** Rise of the ground per metre toward the direction of travel. */
  slope = 0;

  reset(): void {
    this.phase = 0; this.moving = false; this.slope = 0;
    this.feet.forEach((f, i) => { Object.assign(f, newFoot(i)); });
  }

  /** Starts walking on from wherever the feet are now. `lands` is the foot that takes the weight. */
  begin(ankles: { x: number; y: number; z: number; pitch: number; yaw: number }[], lands: number, speed: number, crouch: number): void {
    const a0 = ankles[lands]!, travel = contact(speed), front = travel * 0.42;
    this.duty = Math.min(0.68, travel / (2 * stepLength(speed, crouch)));
    this.phase = (lands ? 0.5 : 0) + this.duty * clamp((front - a0.x * this.dx - a0.z * this.dz) / travel, 0, 0.7);
    this.feet.forEach((f, i) => {
      const a = ankles[i]!;
      f.ax = a.x; f.ay = a.y; f.az = a.z; f.pitch = a.pitch; f.ayaw = a.yaw; f.timer = -1;
      f.rx = f.ry = f.rz = f.rp = f.ryaw = 0;
      if (i === lands) { f.down = true; this.plant(f, a.x, 0, a.z, a.yaw); }
      else { this.lift(f, (this.phase + (i ? 0.5 : 0)) % 1); f.gentle = 0.5; }
    });
    this.moving = true;
  }

  private lift(f: Foot, phase: number) { f.down = false; f.fx = f.ax; f.fy = f.ay; f.fz = f.az; f.fp = f.pitch; f.fyaw = f.ayaw; f.u0 = Math.min(phase, 0.9); f.gentle = 0; }
  private plant(f: Foot, x: number, y: number, z: number, yaw: number) { f.down = true; f.x = x; f.y = y; f.z = z; f.yaw = yaw; }
  /** Keeps the drawn foot where it was when its rule changes. */
  private keep(f: Foot, ax: number, ay: number, az: number, p: number, yaw: number) { f.rx = ax - f.ax; f.ry = ay - f.ay; f.rz = az - f.az; f.rp = p - f.pitch; f.ryaw = wrap(yaw - f.ayaw); }

  /** `vx`, `vz` is the speed over the ground in object space; `turn` the change in heading; `rise` how much higher the ground under the body got. */
  update(dt: number, speed: number, vx: number, vz: number, turn: number, rise: number, crouch: number): void {
    const cos = Math.cos(turn), sin = Math.sin(turn);
    const go = speed > 0.15;
    for (const f of this.feet) {
      const spin = (o: 'x' | 'fx' | 'rx', z: 'z' | 'fz' | 'rz') => { const x = f[o]; f[o] = x * cos - f[z] * sin; f[z] = x * sin + f[z] * cos; };
      if (go) { spin('x', 'z'); spin('fx', 'fz'); spin('rx', 'rz'); f.yaw -= turn; f.fyaw -= turn; f.y -= rise; f.fy -= rise; }
      else f.y *= Math.exp(-dt / 0.08);
      f.x -= vx * dt; f.z -= vz * dt;
      // The foot in the air keeps some of its own momentum.
      f.fx -= vx * dt * 0.25; f.fz -= vz * dt * 0.25;
      const k = Math.exp(-dt / 0.045); f.rx *= k; f.ry *= k; f.rz *= k; f.rp *= k; f.ryaw *= k;
    }
    if (go) {
      const k = this.moving ? 1 - Math.exp(-dt * 18) : 1;
      if (this.moving && (vx * this.dx + vz * this.dz) / speed < 0.1) {
        // Turned on the heel: whichever foot is now in front takes over.
        this.dx = vx / speed; this.dz = vz / speed;
        const at = this.feet.map((f) => ({ x: f.ax, y: f.ay, z: f.az, pitch: f.pitch, yaw: f.ayaw })), far = at.map((p) => p.x * this.dx + p.z * this.dz);
        this.begin(at, far[0]! > far[1]! ? 0 : 1, speed, crouch);
        for (const f of this.feet) f.fresh = true;
        this.broke = true;
      }
      this.dx += (vx / speed - this.dx) * k; this.dz += (vz / speed - this.dz) * k;
      const l = Math.hypot(this.dx, this.dz) || 1; this.dx /= l; this.dz /= l;
      this.walk(dt, speed, crouch);
    } else this.stand(dt, crouch);
    this.moving = go;
  }

  private pace = 0;
  private walk(dt: number, speed: number, crouch: number): void {
    // The shape of the stride follows the speed with a short delay; the planted foot always uses the real speed.
    const moved = speed * dt;
    this.pace = this.moving ? this.pace + (speed - this.pace) * (1 - Math.exp(-dt / (speed > this.pace ? 0.025 : 0.09))) : speed;
    speed = this.pace;
    const len = stepLength(speed, crouch), cycle = len * 2;
    const travel = Math.min((contact(speed) * mix(1, 0.82, crouch)) / (1 + 0.9 * Math.abs(this.slope)), cycle * 0.68);
    this.duty = travel / cycle;
    if (!this.moving) {
      // Push off with the foot that is further behind, or finish the step already under way.
      const [a, b] = this.feet, back = (f: Foot) => f.ax * this.dx + f.az * this.dz;
      const swing = !a.down ? 0 : !b.down ? 1 : back(a) < back(b) - 0.01 ? 0 : 1;
      this.phase = (swing ? 0 : 0.5) + 0.13;
      this.broke = true;
      this.feet.forEach((f, i) => { f.timer = -1; if (!f.down || i === swing) { this.lift(f, (this.phase + (i ? 0.5 : 0)) % 1); f.gentle = 1; } });
    }
    this.phase = (this.phase + moved / cycle) % 1;
    const run = step(1.9, 4.2, speed) * (1 - crouch), fast = step(4.8, 7, speed);
    const front = travel * mix(0.42, 0.385, run);
    this.feet.forEach((f, i) => {
      const s = SIDE[i]!;
      const ph = (this.phase + (i ? 0.5 : 0)) % 1;
      const track = mix(mix(0.085, 0.05, run), 0.038, fast) + crouch * 0.03;
      // Where the foot comes down. Sideways travel keeps the legs from crossing.
      const tx = this.dx * front + s * track * Math.max(0.35, Math.abs(this.dz)), tz = this.dz * front + s * track * -this.dx * 0.6;
      const ty = this.slope * front;
      const hx = f.ax, hy = f.ay, hz = f.az, hp = f.pitch, hyaw = f.ayaw;
      let changed = f.fresh; f.fresh = false;
      // Lift on time, or sooner when the body has already left the foot behind.
      const behind = (-(f.x * this.dx + f.z * this.dz) > travel - front + 0.05 && ph > this.duty * 0.4) || Math.hypot(f.x - s * 0.08, f.z) > 0.47;
      if (f.down && (ph >= this.duty || behind)) { this.lift(f, ph); changed = true; }
      else if (!f.down && ph < Math.min(f.u0, this.duty * 0.6)) { this.plant(f, tx, ty, tz, -s * 5 * D); changed = true; }
      if (f.down) {
        f.u = clamp(ph / this.duty);
        const strike = mix(18, mix(6, -4, fast), run) * D, push = -mix(47, mix(58, 66, fast), run) * D;
        const p = strike * (1 - step(0, 0.2, f.u)) + push * clamp((f.u - mix(0.5, 0.34, run)) / (1 - mix(0.5, 0.34, run))) ** 1.6;
        // Comes down exactly where it is drawn. Leftover tilt rolls out around the heel or ball, leftover height just fades.
        if (changed) f.rp = hp - p;
        this.roll(f, p + f.rp);
        if (changed) { const ex = hx - f.ax, ez = hz - f.az; f.x += ex; f.z += ez; f.ax += ex; f.az += ez; f.rx = f.rz = 0; f.ry = hy - f.ay; f.ryaw = wrap(hyaw - f.ayaw); changed = false; }
        f.pitch -= f.rp; // `settle` adds it back
      } else {
        const t = ph < f.u0 ? (ph < this.duty * 0.6 ? 1 : 0) : clamp((ph - f.u0) / (1 - f.u0));
        const late = clamp((f.u0 - this.duty) / (1 - this.duty));
        f.u = t;
        // A step that starts from standing is short, so it stays lower and leaves the ground more gently.
        const calm = (1 - late) * (1 - 0.35 * f.gentle), soft = 1 - Math.max(f.gentle, Math.min(1, late * 2.4));
        const along = f.fx * this.dx + f.fz * this.dz, land = mix(16, mix(6, -4, fast), run) * D;
        const k1 = mix(-0.17, mix(-0.38, -0.4, fast), run), h1 = mix(0.17, mix(0.31, 0.43, fast), run);
        const k2 = mix(0.08, mix(0.08, 0.12, fast), run), h2 = mix(0.13, mix(0.28, 0.37, fast), run);
        const k3 = mix(front + 0.005, mix(0.36, 0.42, fast), run), h3 = mix(0.125, mix(0.17, 0.21, fast), run);
        const low = (1 - 0.35 * crouch) * mix(1, 0.6, Math.max(clamp(late * 2), f.gentle));
        const fwd = through(along, mix(along, k1, 0.85 * calm), k2, k3, tx * this.dx + tz * this.dz, t, soft, -(1 - this.duty) * cycle, 1);
        const up = through(f.fy, ANKLE + (h1 - ANKLE) * low + this.slope * k1 * 0.5, ANKLE + (h2 - ANKLE) * low + this.slope * k2 + Math.max(0, this.slope) * 0.06, ANKLE + (h3 - ANKLE) * low + this.slope * k3, ty + this.lift0(land), t, soft);
        const e = step(0, 0.7, t);
        const side0 = f.fx * -this.dz + f.fz * this.dx, side1 = tx * -this.dz + tz * this.dx, across = mix(side0, side1, e);
        f.ax = this.dx * fwd - this.dz * across; f.az = this.dz * fwd + this.dx * across; f.ay = up;
        // The strike pose sits a little behind the ground point because the heel leads.
        const o = this.shift(land) * t * t; f.ax -= this.dx * o; f.az -= this.dz * o;
        f.pitch = through(f.fp, mix(-38, mix(-82, -100, fast), run) * D * calm, mix(-6, mix(-30, -34, fast), run) * D, mix(16, 8, run) * D, land, t, soft);
        f.ayaw = f.fyaw + wrap(-s * 5 * D - f.fyaw) * e;
        f.toe = mix(f.toe, 0, 1 - Math.exp(-dt * 20));
      }
      if (changed) this.keep(f, hx, hy, hz, hp, hyaw);
      this.settle(f);
    });
  }

  private stand(dt: number, crouch: number): void {
    const [a, b] = this.feet;
    const home = (i: number) => ({ x: SIDE[i]! * mix(0.098, 0.135, crouch), z: i ? 0.03 : -0.03, yaw: -SIDE[i]! * mix(9, 16, crouch) * D });
    const err = (f: Foot, i: number) => { const h = home(i); return Math.hypot(f.x - h.x, f.z - h.z) + Math.abs(wrap(f.yaw - h.yaw)) * 0.12; };
    this.feet.forEach((f, i) => {
      const h = home(i), hx = f.ax, hy = f.ay, hz = f.az, hp = f.pitch, hyaw = f.ayaw;
      let changed = false;
      const other = i ? a : b;
      if (!f.down && f.timer < 0) { f.timer = 0; f.dur = 0.15; this.lift(f, 0); changed = true; } // caught mid-stride
      if (f.down && other.down && err(f, i) > 0.05 && err(f, i) >= err(other, 1 - i)) { this.lift(f, 0); f.timer = 0; f.dur = 0.2; changed = true; }
      if (f.down) this.roll(f, 0);
      else {
        f.timer += dt;
        const t = clamp(f.timer / f.dur), e = step(0, 1, t), arc = Math.sin(Math.PI * t) * Math.min(0.075, 0.03 + Math.hypot(f.fx - h.x, f.fz - h.z) * 0.18);
        f.u = t;
        f.ax = mix(f.fx, h.x, e); f.az = mix(f.fz, h.z, e); f.ay = mix(f.fy, ANKLE, e) + arc;
        f.pitch = mix(f.fp, 0, e) - 0.35 * Math.sin(Math.PI * t) * (1 - t); f.ayaw = f.fyaw + wrap(h.yaw - f.fyaw) * e; f.toe *= 1 - e;
        if (t >= 1) { this.plant(f, h.x, 0, h.z, h.yaw); f.timer = -1; this.roll(f, 0); }
      }
      if (changed) this.keep(f, hx, hy, hz, hp, hyaw);
      this.settle(f);
    });
  }

  private settle(f: Foot) { f.ax += f.rx; f.ay += f.ry; f.az += f.rz; f.pitch += f.rp; f.ayaw += f.ryaw; }
  /** Ankle height when the foot is pitched about its heel or ball. */
  private lift0(p: number) { return p > 0 ? ANKLE * Math.cos(p) + FOOT.heel * Math.sin(p) : ANKLE * Math.cos(p) - FOOT.ball * Math.sin(p); }
  /** How far back the ankle moves for that pitch. */
  private shift(p: number) { return p > 0 ? ANKLE * Math.sin(p) + FOOT.heel * (1 - Math.cos(p)) : ANKLE * Math.sin(p) + FOOT.ball * (Math.cos(p) - 1); }
  /** Rolls a planted foot from heel to ball around whichever touches the ground. */
  private roll(f: Foot, p: number) {
    const back = this.shift(p), fx = -Math.sin(f.yaw), fz = -Math.cos(f.yaw);
    f.ax = f.x - fx * back; f.az = f.z - fz * back; f.ay = f.y + this.lift0(p);
    f.pitch = p; f.ayaw = f.yaw; f.toe = p < 0 ? Math.min(-p, 55 * D) : 0;
  }
}
