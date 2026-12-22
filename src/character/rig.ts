// The skeleton at rest, shared by the mesh builder in tools/character and by the animation code.
// Object space: metres, origin between the feet, facing -Z, right hand on +X.
import type { V3 } from '../shared/types.ts';

export const BONES = [
  'pelvis', 'spine', 'chest', 'neck', 'head', 'tip', 'eyes', 'satchel',
  'clavL', 'armHL', 'armL', 'elbHL', 'foreL', 'handL', 'fingL',
  'clavR', 'armHR', 'armR', 'elbHR', 'foreR', 'handR', 'fingR',
  'thighL', 'kneeHL', 'shinL', 'footL', 'toeL',
  'thighR', 'kneeHR', 'shinR', 'footR', 'toeR',
  'hem0', 'hem1', 'hem2', 'hem3', 'hem4', 'hem5', 'hem6', 'hem7',
  'tail0', 'tail1', 'tail2', 'tail3', 'tail4', 'tail5', 'tail6', 'tail7', 'tail8',
] as const;
export type Bone = (typeof BONES)[number];
export const B = Object.fromEntries(BONES.map((b, i) => [b, i])) as Record<Bone, number>;

export const HEMS = 8;
export const TAILS = 9;
/** Length of one scarf bone. */
export const TAIL_LEN = 0.078;

/** The scarf tail is modelled hanging free behind the body. */
export const TAIL_ROOT: V3 = [-0.062, 1.135, 0.155];

/** Right side; the left side mirrors x. */
const R: Record<string, V3> = {
  clav: [0.035, 1.085, 0.01], arm: [0.142, 1.07, 0.005], fore: [0.314, 0.925, 0.012], hand: [0.475, 0.79, 0.002], fing: [0.5325, 0.742, 0],
  thigh: [0.082, 0.665, 0], shin: [0.09, 0.37, -0.008], foot: [0.094, 0.092, 0.012], toe: [0.096, 0.03, -0.095],
};
const mirror = (p: V3): V3 => [-p[0], p[1], p[2]];

/** Joint position of every bone at rest. */
export const REST: V3[] = BONES.map((name): V3 => {
  const mid: Partial<Record<Bone, V3>> = {
    pelvis: [0, 0.69, 0], spine: [0, 0.79, 0.005], chest: [0, 0.93, 0.01], neck: [0, 1.13, 0.012], head: [0, 1.19, 0.008], tip: [0, 1.515, 0.09],
    eyes: [0, 1.335, -0.125], satchel: [0.01, 0.97, 0.15],
  };
  const m = mid[name];
  if (m) return m;
  if (name.startsWith('hem')) { const a = hemAngle(+name.slice(3)); return [Math.sin(a) * 0.12, 0.735, -Math.cos(a) * 0.1]; }
  if (name.startsWith('tail')) return [TAIL_ROOT[0], TAIL_ROOT[1] - TAIL_LEN * +name.slice(4), TAIL_ROOT[2]];
  const side = name.endsWith('L') ? mirror : (p: V3): V3 => [...p];
  const key = { armH: 'arm', elbH: 'fore', kneeH: 'shin' }[name.slice(0, -1)] ?? name.slice(0, -1);
  return side(R[key]!);
});
/** 0 is the front, growing toward the right hand. */
export function hemAngle(i: number): number { return (i / HEMS) * Math.PI * 2; }

const len = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const LEN = {
  upper: len(R['arm']!, R['fore']!), lower: len(R['fore']!, R['hand']!), palm: len(R['hand']!, R['fing']!),
  thigh: len(R['thigh']!, R['shin']!), shin: len(R['shin']!, R['foot']!),
};
/** Ankle height, and how far heel and ball sit from the ankle along the foot. */
export const FOOT = { ankle: 0.092, heel: 0.075, ball: 0.107 };
