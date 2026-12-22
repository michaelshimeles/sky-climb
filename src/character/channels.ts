// A pose is a flat list of numbers, so that any two poses can be blended channel by channel.
import { LEN, REST, B } from './rig.ts';

export const D = Math.PI / 180;
export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const step = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Pelvis offset from rest, pelvis turn, spine, head. Angles in radians, `lean` forward positive, `yaw` left positive, `roll` right-side-down positive. */
export const enum Ch {
  X, Y, Z, Pitch, Yaw, Roll,
  Lean, Twist, Bend,
  Nod, Look, Tilt,
  Arm, // two arms of 12
}
/** Arm channels. The hand is measured from the shoulder in chest space: out from the body, up, forward. The pole points where the elbow goes. */
export const enum A { Out, Up, Fwd, POut, PUp, PFwd, Bend, Side, Twist, Curl, Shrug, Reach, Size }
/** Leg channels. The ankle is in object space. `Free` 0 keeps the foot flat to the world, 1 lets it follow the shin. */
export const enum L { X, Y, Z, KX, KY, KZ, Pitch, Yaw, Roll, Toe, Free, Size }
export const ARM = (side: number): number => Ch.Arm + side * A.Size;
export const LEG = (side: number): number => Ch.Arm + 2 * A.Size + side * L.Size;
export const N: number = Ch.Arm + 2 * A.Size + 2 * L.Size;
export type P = Float32Array;
export const pose = (): P => new Float32Array(N);

export const SIDE = [-1, 1] as const;
export const HIP_X = REST[B.thighR]![0];
export const ANKLE = REST[B.footR]![1];
export const LEG_LEN = LEN.thigh + LEN.shin;
export const ARM_LEN = LEN.upper + LEN.lower;

export function body(p: P, x: number, y: number, z: number, pitch: number, yaw: number, roll: number): void {
  p[Ch.X] = x; p[Ch.Y] = y; p[Ch.Z] = z; p[Ch.Pitch] = pitch * D; p[Ch.Yaw] = yaw * D; p[Ch.Roll] = roll * D;
}
export function trunk(p: P, lean: number, twist: number, bend: number, nod = 0, look = 0, tilt = 0): void {
  p[Ch.Lean] = lean * D; p[Ch.Twist] = twist * D; p[Ch.Bend] = bend * D; p[Ch.Nod] = nod * D; p[Ch.Look] = look * D; p[Ch.Tilt] = tilt * D;
}
export function arm(p: P, side: number, out: number, up: number, fwd: number, pole: readonly [number, number, number], bend = 0, curl = 25, shrug = 0, twist = 0, reach = 0): void {
  const o = ARM(side);
  p[o + A.Out] = out; p[o + A.Up] = up; p[o + A.Fwd] = fwd;
  p[o + A.POut] = pole[0]; p[o + A.PUp] = pole[1]; p[o + A.PFwd] = pole[2];
  p[o + A.Bend] = bend * D; p[o + A.Side] = 0; p[o + A.Twist] = twist * D; p[o + A.Curl] = curl * D; p[o + A.Shrug] = shrug * D; p[o + A.Reach] = reach * D;
}
/** `x` is measured outward, `fwd` forward. */
export function leg(p: P, side: number, x: number, y: number, fwd: number, knee: readonly [number, number, number], pitch = 0, free = 0, yaw = 6, toe = 0): void {
  const o = LEG(side), s = SIDE[side]!;
  p[o + L.X] = x * s; p[o + L.Y] = y; p[o + L.Z] = -fwd;
  p[o + L.KX] = knee[0] * s; p[o + L.KY] = knee[1]; p[o + L.KZ] = -knee[2];
  p[o + L.Pitch] = pitch * D; p[o + L.Yaw] = -yaw * s * D; p[o + L.Roll] = 0; p[o + L.Toe] = toe * D; p[o + L.Free] = free;
}
export function blend(out: P, to: P, w: number): void {
  if (w <= 0) return;
  if (w >= 1) { out.set(to); return; }
  for (let i = 0; i < N; i++) out[i]! += (to[i]! - out[i]!) * w;
}
