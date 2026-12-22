import { NET } from '../shared/constants.ts';
import type { CharacterPose, V3 } from '../shared/types.ts';
import type { NetState } from './protocol.ts';

export type MoverPoint = (mover: string, local: V3) => V3 | null;

/** How far past the last known state a friend keeps moving, in seconds. */
const GUESS = 0.2;
const MAX_DELAY = 0.6;

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const lerp = (a: number, b: number, f: number) => a + (b - a) * f;
const lerp3 = (a: V3, b: V3, f: number): V3 => [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)];
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const lerpAngle = (a: number, b: number, f: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * f;

/** The axes of a moving piece, worked out from three of its points. */
export interface MoverFrame { x: V3; y: V3; z: V3 }
export function moverFrame(at: MoverPoint, id: string): MoverFrame | null {
  const o = at(id, [0, 0, 0]), x = o && at(id, [1, 0, 0]), y = o && at(id, [0, 1, 0]), z = o && at(id, [0, 0, 1]);
  return o && x && y && z ? { x: sub(x, o), y: sub(y, o), z: sub(z, o) } : null;
}
export const intoFrame = (f: MoverFrame, w: V3): V3 => [
  w[0] * f.x[0] + w[1] * f.x[1] + w[2] * f.x[2], w[0] * f.y[0] + w[1] * f.y[1] + w[2] * f.y[2], w[0] * f.z[0] + w[1] * f.z[1] + w[2] * f.z[2]];
/** How far an upright piece has turned about the vertical. Null for one that tips over, where "facing" has no steady meaning. */
export const frameTurn = (f: MoverFrame): number | null => (f.y[1] > 0.9 ? Math.atan2(f.z[0] - f.x[2], f.x[0] + f.z[2]) : null);

const still = (s: NetState) => s.mode === 'hang' || s.mode === 'climb' || s.mode === 'stun';

/**
 * Draws one friend smoothly from the states that arrive. It shows them a little in the past, between two known states. Someone on a moving
 * piece is followed in that piece's own space and put back on it where it is drawn now, so delay never shows as sliding.
 */
export class Track {
  private buf: NetState[] = [];
  /** State before the first one in `buf`. */
  private before: NetState | null = null;
  /** Age of the newest state at the last frame, and how old it tends to get before the next one arrives. */
  private age = 0;
  private wait = 0;
  private readonly ages: number[] = [];
  private delay: number = NET.interpDelay;
  /** Left over from a correction, fading out. */
  private off: V3 = [0, 0, 0];
  private shown: V3 | null = null;
  private vel: V3 = [0, 0, 0];
  /** The moving piece this friend is drawn on, empty for the world, and where on it. */
  private space = '';
  private spot: V3 | null = null;
  private guessed = 0;

  get empty(): boolean { return this.buf.length === 0; }
  get latest(): NetState | undefined { return this.buf[this.buf.length - 1]; }
  /** Seconds behind the shared clock at which this friend is drawn. */
  get behind(): number { return this.delay; }

  push(s: NetState): void {
    const last = this.latest;
    if (last && s.t <= last.t) {
      if (last.t - s.t < 2) return;
      this.buf = []; this.before = null;
    }
    // A longer silence is an absence, not a slow line. Of the last three seconds the worst few are left out: a rare hiccup is better guessed
    // over than paid for with delay all the time.
    if (last && this.age < 0.6) {
      this.ages.push(this.age);
      if (this.ages.length > 60) this.ages.shift();
      this.wait = [...this.ages].sort((x, y) => x - y)[Math.floor(this.ages.length * 0.95)]!;
    }
    this.buf.push(s);
    if (this.buf.length > 60) this.before = this.buf.shift()!;
  }

  sample(now: number, dt: number, at: MoverPoint): CharacterPose | null {
    if (!this.buf.length) return null;
    this.age = now - this.latest!.t;
    // Far enough back that the next state is always there in time: 120 ms on a good line, more on a slow one.
    const want = clamp(this.wait + 0.005, NET.interpDelay, MAX_DELAY);
    this.delay += clamp(want - this.delay, -0.05 * dt, 0.3 * dt);
    const t = now - this.delay;
    while (this.buf.length > 1 && this.buf[1]!.t <= t) this.before = this.buf.shift()!;

    const a = this.buf[0]!, b = this.buf[1] ?? null;
    const past = b ? 0 : Math.max(0, t - a.t);
    let raw: V3, on: V3 | null = null, spot: V3 | null = null, f = 0, jump = false;
    if (b) {
      // After a pause in sending, only the end of the gap is movement.
      const from = b.t - a.t > 0.4 ? b.t - 0.12 : a.t;
      f = clamp((t - from) / (b.t - from), 0, 1);
      jump = len(sub(b.p, a.p)) > 4 + 60 * (b.t - a.t);
      if (jump) f = 0;
      if (a.mover && a.mover === b.mover) on = at(a.mover, (spot = lerp3(a.local!, b.local!, f)));
      raw = on ?? lerp3(a.p, b.p, f);
    } else {
      // Nothing newer: carry on for a moment, then settle back to the last place that is certain.
      const e = past <= GUESS ? past : GUESS * (1 - smooth(clamp((past - GUESS) / 0.5, 0, 1)));
      const c = this.before, gap = c ? a.t - c.t : 0;
      if (a.mover) {
        const walking = !still(a) && c && c.mover === a.mover && gap > 0 && gap < 0.25;
        on = at(a.mover, (spot = walking ? add(a.local!, sub(a.local!, c.local!), e / gap) : a.local!));
      }
      raw = on ?? (still(a) ? [...a.p] : add(a.p, a.v, e));
      if (!on && a.mode === 'air') raw[1] -= 7 * e * e;
    }

    // Where a new state shows that the last frames were a wrong guess, or someone gets on or off a piece, fade from the old place to the new one.
    // After a long frame everything jumps anyway.
    const newest = this.latest!.t, space = on ? a.mover! : '';
    if (dt > 0.1 || jump) this.off = [0, 0, 0];
    else if (this.shown && (space !== this.space || (this.guessed && this.guessed !== newest))) {
      const was = space && space === this.space && this.spot ? at(space, this.spot) : null;
      this.off = was ? add(this.off, sub(was, raw)) : sub(add(this.shown, this.vel, dt), raw);
      if (len(this.off) > 3) this.off = [0, 0, 0];
    }
    this.space = space;
    this.spot = on && spot;
    this.guessed = past > 0 ? newest : 0;

    // The mode changes at its own moment, not at the next state.
    let m = a, modeTime = a.modeTime + Math.min(t > a.t ? t - a.t : 0, b ? 1 : GUESS), climb = a.climb;
    if (b && b.mode !== a.mode && !jump && t >= b.t - b.modeTime) { m = b; modeTime = Math.max(0, b.modeTime - (b.t - t)); climb = b.modeTime > 0 ? b.climb * (modeTime / b.modeTime) : b.climb; }
    else if (a.mode === 'climb') climb = b && b.mode === 'climb' && b.climb >= a.climb ? lerp(a.climb, b.climb, f) : a.modeTime > 0 ? Math.min(1, a.climb * (modeTime / a.modeTime)) : a.climb;

    // Hands on a ledge show the smallest slip, so corrections there end sooner.
    const fade = Math.exp(-dt / (m.mode === 'hang' || m.mode === 'climb' ? 0.04 : 0.1));
    this.off = [this.off[0] * fade, this.off[1] * fade, this.off[2] * fade];
    const p = add(raw, this.off);
    if (this.shown && dt > 1e-4) { const v = sub(p, this.shown); this.vel = len(v) / dt < 80 ? [v[0] / dt, v[1] / dt, v[2] / dt] : [0, 0, 0]; }
    this.shown = p;

    let ledge: V3 | null = null;
    if (m.ledge && (m.mode === 'hang' || m.mode === 'climb')) {
      const other = m === a ? b : a, k = m === a ? f : 1 - f;
      const same = other?.ledge && other.mover === m.mover;
      const l = same ? lerp3(m.ledge, other.ledge!, k) : m.ledge;
      const feet = same && m.local ? lerp3(m.local, other.local!, k) : m.local;
      ledge = (m.mover && feet ? at(m.mover, add(feet, l)) : null) ?? add(same ? lerp3(m.p, other.p, k) : m.p, l);
    }

    let yaw = b ? lerpAngle(a.yaw, b.yaw, f) : a.yaw;
    if (space && a.turn !== null && (!b || b.turn !== null)) {
      const fr = moverFrame(at, space), turn = fr && frameTurn(fr);
      if (turn !== null) yaw = turn + (b ? lerpAngle(a.turn, b.turn!, f) : a.turn);
    }
    const idle = past > 0.35;
    return {
      p, v: idle ? [0, 0, 0] : b ? lerp3(a.v, b.v, f) : [...a.v], yaw, mode: m.mode, modeTime, crouch: m.crouch,
      speed: idle ? 0 : b ? lerp(a.speed, b.speed, f) : a.speed, climb: m.mode === 'climb' ? climb : 0, climbHigh: m.climbHigh, ledge,
      airTime: m.mode === 'air' ? m.airTime + (t - m.t > 0 ? Math.min(t - m.t, 1) : 0) : m.airTime,
      lookYaw: b ? lerpAngle(a.lookYaw, b.lookYaw, f) : a.lookYaw, lookPitch: b ? lerp(a.lookPitch, b.lookPitch, f) : a.lookPitch,
    };
  }
}
const smooth = (x: number) => x * x * (3 - 2 * x);
