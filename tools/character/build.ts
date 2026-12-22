// Sculpts the hero from distance fields, thins the mesh, paints it, binds it to the skeleton and writes src/character/hero.json.
//   npx tsx tools/character/build.ts
import { writeFileSync } from 'node:fs';
import { MeshoptSimplifier } from 'meshoptimizer';
import { B, hemAngle, HEMS, LEN, REST, TAILS, TAIL_LEN, TAIL_ROOT, type Bone } from '../../src/character/rig.ts';
import type { V3 } from '../../src/shared/types.ts';
import { ball, clamp, cone, ellipse2, ellipsoid, grad, mesh, mix, rbox, smax, smin, smooth, type Mesh, type Sdf } from './sdf.ts';

type W = [Bone, number][];
/** Surface kinds understood by the shader in src/character/material.ts. */
const KIND = { skin: 0, coat: 1, leather: 2, knit: 3, paper: 4, metal: 5, cotton: 6, gloss: 7, hair: 8 } as const;
interface Paint { c: number; coat?: number; rough: number; kind: keyof typeof KIND; aux?: number }
interface Layer {
  name: string; sdf: Sdf; lo: V3; hi: V3; cell: number; tris: number;
  paint: (x: number, y: number, z: number, n: V3) => Paint;
  weights: (x: number, y: number, z: number) => W;
  /** Build once on the right and mirror it. */
  pair?: boolean;
  /** Does not darken other layers. */
  noShade?: boolean;
  /** Extra darkening, for example inside the hood. */
  shade?: (x: number, y: number, z: number, n: V3) => number;
}

const J = (b: Bone): V3 => REST[B[b]]!;
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: V3): V3 => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const lerp3 = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/** Smooth curve through sorted [x, y] keys. */
function curve(keys: [number, number][]) {
  const n = keys.length;
  const m = keys.map((_, i) => {
    if (i === 0 || i === n - 1) return 0;
    const a = (keys[i]![1] - keys[i - 1]![1]) / (keys[i]![0] - keys[i - 1]![0]), b = (keys[i + 1]![1] - keys[i]![1]) / (keys[i + 1]![0] - keys[i]![0]);
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  if (n > 2) { m[0] = (keys[1]![1] - keys[0]![1]) / (keys[1]![0] - keys[0]![0]); m[n - 1] = (keys[n - 1]![1] - keys[n - 2]![1]) / (keys[n - 1]![0] - keys[n - 2]![0]); }
  return (x: number) => {
    if (x <= keys[0]![0]) return keys[0]![1];
    if (x >= keys[n - 1]![0]) return keys[n - 1]![1];
    let i = 0; while (x > keys[i + 1]![0]) i++;
    const h = keys[i + 1]![0] - keys[i]![0], t = (x - keys[i]![0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * keys[i]![1] + (t3 - 2 * t2 + t) * h * m[i]! + (-2 * t3 + 3 * t2) * keys[i + 1]![1] + (t3 - t2) * h * m[i + 1]!;
  };
}

// ---------------------------------------------------------------- coat

const rx = curve([[0.4, 0.272], [0.46, 0.255], [0.54, 0.224], [0.62, 0.196], [0.7, 0.172], [0.78, 0.155], [0.88, 0.158], [0.98, 0.156], [1.05, 0.135], [1.11, 0.1], [1.2, 0.09]]);
const rz = curve([[0.4, 0.245], [0.46, 0.23], [0.54, 0.2], [0.62, 0.172], [0.7, 0.15], [0.78, 0.134], [0.88, 0.134], [0.98, 0.129], [1.05, 0.112], [1.11, 0.095], [1.2, 0.09]]);
const angle = (x: number, z: number) => Math.atan2(x, -z);
const hemLine = (x: number, z: number) => { const a = angle(x, z); return 0.462 - 0.028 * smooth(0.2, 1, -Math.cos(a)) + 0.006 * Math.sin(a * 3 + 1); };

const torsoRaw: Sdf = (x, y, z) => torsoAt(x, y, z, true);
const torsoAt = (x: number, y: number, z: number, outside: boolean) => {
  const a = angle(x, z);
  const f = smooth(0.74, 0.45, y);
  // Folds that open toward the hem.
  const flute = f * (0.013 * Math.cos(6 * a + 0.6) + 0.007 * Math.cos(9 * a + 2.2) + 0.004 * Math.cos(15 * a));
  const k = 1 + flute / 0.2;
  let d = ellipse2(x, z - 0.008, rx(y) * k, rz(y) * k) / (1 + 0.12 * f);
  // Pleat down the middle of the back.
  if (z > 0) d += (outside ? 0.0115 : 0.0095) * Math.exp(-((x / 0.02) ** 2)) * smooth(0.7, 0.52, y);
  // Soft creases where the coat is gathered.
  d += 0.0032 * Math.sin(y * 105 + 2.2 * Math.sin(a * 2 + 0.5)) * smooth(0.68, 0.75, y) * smooth(0.87, 0.79, y);
  return smax(d, y - 1.17, 0.03);
};
const S = J('armR'), E = J('foreR'), P = J('handR');
const foreDir = unit(sub(P, E)), upDir = unit(sub(E, S));
const ARM = LEN.upper + LEN.lower;
/** Position along the arm in metres from the shoulder, and distance from its middle line. */
function arm(x: number, y: number, z: number): [number, number] {
  const p: V3 = [x, y, z];
  const t1 = clamp(dot(sub(p, S), upDir), 0, LEN.upper), t2 = clamp(dot(sub(p, E), foreDir), 0, LEN.lower + 0.03);
  const q1 = Math.hypot(x - S[0] - upDir[0] * t1, y - S[1] - upDir[1] * t1, z - S[2] - upDir[2] * t1);
  const q2 = Math.hypot(x - E[0] - foreDir[0] * t2, y - E[1] - foreDir[1] * t2, z - E[2] - foreDir[2] * t2);
  return q1 < q2 ? [t1, q1] : [LEN.upper + t2, q2];
}
const sleeveR = curve([[0, 0.074], [0.08, 0.072], [0.18, 0.066], [0.225, 0.062], [0.3, 0.061], [0.37, 0.066], [0.44, 0.068]]);
const sleeve: Sdf = (x, y, z) => {
  const [t, r] = arm(x, y, z);
  const cuff = 0.007 * smooth(ARM - 0.052, ARM - 0.044, t);
  const crease = 0.0042 * Math.sin(t * 125 + (z > 0 ? 0.8 : 0) + 9 * z) * smooth(0.1, 0.18, t) * smooth(0.36, 0.26, t);
  let d = r - sleeveR(t) - cuff - crease;
  const end = dot(sub([x, y, z], P), foreDir) + 0.008;
  d = smax(d, end, 0.012);
  return Math.max(d, -Math.max(r - 0.05, ARM - 0.06 - t));
};

const HC: V3 = [0, 1.35, 0.014];
const TIP: V3 = [0, 1.562, 0.196];
const hoodOuter: Sdf = (x, y, z) => {
  let d = ellipsoid(x, y, z, HC, [0.169, 0.18, 0.174]);
  d = smin(d, ellipsoid(x, y, z, [0, 1.275, 0.034], [0.172, 0.115, 0.158]), 0.06);
  d = smin(d, cone(x, y, z, [0, 1.455, 0.055], [0, 1.545, 0.118], 0.098, 0.052), 0.07);
  d = smin(d, cone(x, y, z, [0, 1.545, 0.118], TIP, 0.05, 0.02), 0.04);
  d = smin(d, cone(x, y, z, [0, 1.24, 0.03], [0, 1.1, 0.015], 0.14, 0.12), 0.05);
  // Cloth gathers at the nape.
  const a = angle(x, z);
  d += 0.004 * Math.sin(a * 11) * smooth(1.26, 1.2, y) * smooth(0.4, 1.2, Math.abs(a));
  return d;
};
const opening = (x: number, y: number) => ellipse2(x, y - 1.33, 0.118, 0.142);
const hood: Sdf = (x, y, z) => {
  const o = hoodOuter(x, y, z);
  const cavity = ellipsoid(x, y, z, [0, 1.342, -0.004], [0.15, 0.166, 0.156]);
  let d = smax(o, -cavity, 0.008);
  if (z < 0.05) {
    const op = Math.max(opening(x, y), z + 0.02);
    d = smax(d, -op, 0.006);
    // Rolled edge around the face.
    if (z < 0) d = smin(d, Math.hypot(opening(x, y) - 0.004, o + 0.004) - 0.0125, 0.01);
  }
  return d;
};
const coat: Sdf = (x, y, z) => {
  const ax = Math.abs(x);
  let raw = smin(torsoRaw(x, y, z), sleeve(ax, y, z), y > 0.8 ? 0.055 : 0.01);
  // Closing strip, pocket flaps, and a cape across the shoulders.
  if (z < 0) {
    raw -= 0.005 * smooth(0.027, 0.022, ax) * smooth(1.1, 1.08, y);
    const px = ax - 0.112, py = y - 0.665 + 0.12 * px;
    raw -= 0.007 * smooth(0.049, 0.044, Math.abs(px)) * smooth(0.029, 0.024, Math.abs(py));
  }
  raw -= 0.006 * smooth(0, 0.006, y - (0.955 + 0.25 * ax * ax * 10 * 0.12)) * smooth(0.25, 0.23, ax);
  const under = torsoAt(x, y, z, false);
  let d = raw;
  if (y < 0.7) d = Math.max(raw, -Math.max(under + 0.017, y - 0.62));
  d = smax(d, hemLine(x, z) - y, 0.008);
  // Room for the neck.
  d = Math.max(d, -Math.max(Math.hypot(x, z) - 0.075, 1.1 - y));
  return smin(d, hood(x, y, z), 0.028);
};

const armWeights = (x: number, y: number, z: number): { w: W; k: number } => {
  const side = x < 0 ? 'L' : 'R';
  const p: V3 = [Math.abs(x), y, z];
  const s = dot(sub(p, S), upDir), [, r] = arm(p[0], y, z);
  const near = smooth(0.125, 0.085, r);
  const a = smooth(-0.055, 0.03, s) * near, b = smooth(0.0, 0.085, s) * near;
  const e = arm(p[0], y, z)[0] - LEN.upper;
  const c1 = smooth(-0.055, 0.015, e), c2 = smooth(-0.015, 0.055, e);
  const w: W = [[`armH${side}` as Bone, a - b], [`arm${side}` as Bone, b * (1 - c1)], [`elbH${side}` as Bone, b * (c1 - c2)], [`fore${side}` as Bone, b * c2]];
  return { w, k: a };
};
const spineWeights = (y: number): W => {
  const a = smooth(0.71, 0.83, y), b = smooth(0.84, 0.97, y);
  return [['pelvis', 1 - a], ['spine', a - b], ['chest', b]];
};
const coatWeights = (x: number, y: number, z: number): W => {
  const out: W = [];
  // Hood and collar.
  const h = smooth(1.13, 1.215, y), nk = smooth(1.075, 1.14, y) * smooth(0.17, 0.13, Math.abs(x));
  const tip = smooth(0.17, 0.02, Math.hypot(x - TIP[0], y - TIP[1], z - TIP[2]));
  if (h >= 1) return [['head', 1 - tip], ['tip', tip]];
  const arms = armWeights(x, y, z);
  const body = (1 - arms.k) * (1 - nk);
  const ax = Math.abs(x), clav = smooth(0.045, 0.13, ax) * smooth(0.95, 1.05, y) * 0.8;
  const skirt = smooth(0.725, 0.575, y);
  for (const [b, w] of spineWeights(y)) {
    if (b === 'chest') out.push([b, w * body * (1 - clav)], [x < 0 ? 'clavL' : 'clavR', w * body * clav]);
    else if (b === 'pelvis') {
      out.push([b, w * body * (1 - skirt)]);
      const a = ((angle(x, z) / (Math.PI * 2)) * HEMS + HEMS) % HEMS, i = Math.floor(a), f = a - i;
      out.push([`hem${i % HEMS}` as Bone, w * body * skirt * (1 - f)], [`hem${(i + 1) % HEMS}` as Bone, w * body * skirt * f]);
    } else out.push([b, w * body]);
  }
  for (const [b, w] of arms.w) out.push([b, w * (1 - nk)]);
  out.push(['neck', nk * (1 - h)], ['head', nk * h * (1 - tip)], ['tip', nk * h * tip]);
  return out;
};

// ---------------------------------------------------------------- hands, legs, boots

const hw = P, hd = foreDir;
const hn = unit(cross([0, 0, -1], hd)); // back of the hand
const palmDown: V3 = hn[1] > 0 ? [-hn[0], -hn[1], -hn[2]] : hn;
const hz: V3 = [0, 0, -1]; // thumb side
const H = (a: number, n: number, t: number): V3 => [hw[0] + hd[0] * a + palmDown[0] * n + hz[0] * t, hw[1] + hd[1] * a + palmDown[1] * n + hz[1] * t, hw[2] + hd[2] * a + palmDown[2] * n + hz[2] * t];
const hand: Sdf = (x, y, z) => {
  const q = sub([x, y, z], hw), a = dot(q, hd), n = dot(q, palmDown), t = dot(q, hz);
  let d = rbox(a - 0.043, n - 0.002, t, [0.036, 0.0165, 0.034], 0.015);
  d = smin(d, cone(x, y, z, H(-0.045, 0, 0), H(0.02, 0, 0), 0.026, 0.024), 0.02);
  for (let i = 0; i < 4; i++) {
    const s = 0.0262 - i * 0.0175, l = [0.047, 0.053, 0.049, 0.037][i]!;
    const k = H(0.07, 0.001, s), m = H(0.07 + l * 0.6, 0.006, s * 1.06), e = H(0.07 + l, 0.02, s * 1.03);
    d = smin(d, Math.min(cone(x, y, z, k, m, 0.0108, 0.0102), cone(x, y, z, m, e, 0.0102, 0.0092)), 0.007);
  }
  const t0 = H(0.018, 0.008, 0.024), t1 = H(0.05, 0.018, 0.05), t2 = H(0.078, 0.022, 0.055);
  d = smin(d, Math.min(cone(x, y, z, t0, t1, 0.0145, 0.0118), cone(x, y, z, t1, t2, 0.0118, 0.0098)), 0.014);
  return d;
};
const K = J('shinR'), A = J('footR'), HIP = J('thighR');
const leg: Sdf = (x, y, z) => {
  let d = cone(x, y, z, [HIP[0], 0.5, 0], K, 0.062, 0.05);
  d = smin(d, cone(x, y, z, [K[0], K[1], K[2] + 0.004], [K[0] + 0.001, 0.285, 0.012], 0.047, 0.047), 0.03);
  d = smin(d, cone(x, y, z, [K[0] + 0.001, 0.285, 0.012], [A[0], 0.16, 0.01], 0.047, 0.037), 0.03);
  d = smin(d, ball(x, y, z, [K[0], K[1] + 0.004, K[2] - 0.026], 0.028), 0.022); // kneecap
  return Math.max(d, y - 0.5, 0.2 - y);
};
const shorts: Sdf = (x, y, z) => {
  const ax = Math.abs(x);
  let r = cone(ax, y, z, [HIP[0] - 0.012, 0.66, 0], [K[0], 0.44, -0.002], 0.076, 0.066);
  r -= 0.0035 * Math.sin(y * 90 + 14 * z) * smooth(0.48, 0.55, y);
  // Rolled cuff.
  r = smin(r, Math.max(Math.hypot(ax - K[0] + 0.002, z + 0.002) - 0.07, Math.abs(y - 0.466) - 0.015) - 0.004, 0.008);
  let d = smax(r, 0.449 - y, 0.008);
  d = Math.max(d, -Math.max(Math.hypot(ax - K[0], z) - 0.058, y - 0.49));
  return Math.max(d, y - 0.63);
};
const sock: Sdf = (x, y, z) => {
  const px = x - (K[0] + 0.0015), pz = z - 0.012, r = Math.hypot(px, pz), a = Math.atan2(px, pz);
  const rib = 0.0018 * Math.cos(a * 16);
  let d = Math.max(r - 0.0545 - rib, Math.abs(y - 0.24) - 0.05);
  d = smin(d, Math.hypot(r - 0.0535, (y - 0.288) * 0.72) - 0.0125 - rib, 0.006);
  return Math.max(d, y - 0.306, 0.19 - y);
};
/** Outline of the foot seen from above, positive outside. */
const sole2 = (x: number, z: number, grow: number) => {
  const cx = A[0] + 0.004 + 0.012 * smooth(0, -0.18, z);
  const w = curveSole(z) + grow;
  const front = Math.max(-0.128 - z, 0), back = Math.max(z - 0.042, 0);
  const rr = w;
  return (Math.hypot((x - cx) / rr, front / (0.062 + grow), back / (0.05 + grow)) - 1) * Math.min(rr, 0.05);
};
const curveSole = curve([[-0.18, 0.052], [-0.12, 0.054], [-0.06, 0.05], [0, 0.043], [0.05, 0.046], [0.1, 0.046]]);
const bootSole: Sdf = (x, y, z) => {
  let d = smax(sole2(x, z, 0.004), Math.abs(y - 0.018) - 0.018, 0.008);
  // Heel block and tread.
  d = Math.max(d, -Math.max(Math.abs(z - 0.012) - 0.013, y - 0.011));
  for (const t of [-0.05, -0.085, -0.12, -0.153]) d = Math.max(d, -Math.max(Math.abs(z - t) - 0.005, y - 0.007));
  return d;
};
const boot: Sdf = (x, y, z) => {
  const shaft = curveShaft(y);
  let d = Math.max(ellipse2(x - A[0], z - 0.014, shaft, shaft * 1.05), y - 0.232, 0.05 - y);
  d = smin(d, ellipsoid(x, y, z, [A[0] + 0.001, 0.07, 0.03], [0.049, 0.062, 0.058]), 0.03);
  d = smin(d, cone(x, y, z, [A[0] + 0.002, 0.105, -0.015], [A[0] + 0.008, 0.062, -0.1], 0.048, 0.043), 0.04);
  d = smin(d, ellipsoid(x, y, z, [A[0] + 0.013, 0.055, -0.128], [0.053, 0.05, 0.058]), 0.025);
  // Toe cap seam, ankle creases, padded collar.
  d += 0.003 * Math.exp(-(((z + 0.092 + 0.35 * (x - A[0]) ** 2 * 10) / 0.004) ** 2)) * smooth(0.12, 0.08, y);
  d -= 0.0035 * Math.sin(y * 210 + 20 * z) * smooth(0.1, 0.115, y) * smooth(0.165, 0.15, y);
  d = smin(d, Math.hypot(ellipse2(x - A[0], z - 0.014, 0.061, 0.064), (y - 0.226) * 0.8) - 0.0125, 0.008);
  // Two straps over the instep.
  const strap = Math.min(Math.abs(y - 0.185 - 0.12 * z), Math.abs(y - 0.137 - 0.25 * (z + 0.02)));
  d -= 0.0055 * smooth(0.0115, 0.0085, strap) * smooth(0.12, 0.128, y);
  // Pull loop at the back.
  d = Math.max(d, 0.03 - y);
  d = Math.min(d, Math.max(Math.hypot(Math.hypot(y - 0.235, (z - 0.082) * 1.3) - 0.017) - 0.0055, Math.abs(x - A[0]) - 0.011));
  return Math.max(d, -Math.max(Math.hypot(x - A[0], z - 0.013) - 0.05, 0.2 - y));
};
const curveShaft = curve([[0.05, 0.05], [0.1, 0.0505], [0.15, 0.056], [0.23, 0.0635]]);
const legWeights = (y: number): W => { const a = smooth(0.415, 0.36, y), b = smooth(0.375, 0.32, y); return [['thighR', 1 - a], ['kneeHR', a - b], ['shinR', b]]; };
const bootWeights = (_x: number, y: number, z: number): W => {
  const s = smooth(0.09, 0.175, y), t = smooth(-0.07, -0.115, z) * smooth(0.13, 0.1, y);
  return [['shinR', s], ['footR', (1 - s) * (1 - t)], ['toeR', (1 - s) * t]];
};

// ---------------------------------------------------------------- head

const face: Sdf = (x, y, z) => {
  const ax = Math.abs(x);
  let d = ellipsoid(x, y, z, [0, 1.335, -0.014], [0.121, 0.138, 0.121]);
  d = smin(d, ellipsoid(x, y, z, [0, 1.236, -0.07], [0.046, 0.034, 0.042]), 0.06);
  d = smin(d, ellipsoid(ax, y, z, [0.052, 1.288, -0.092], [0.044, 0.038, 0.038]), 0.035);
  d = smin(d, ellipsoid(x, y, z, [0, 1.306, -0.142], [0.0165, 0.0145, 0.017]), 0.014);
  return Math.max(d, z - 0.0);
};
const hair: Sdf = (x, y, z) => {
  const shell = Math.max(ellipsoid(x, y, z, [0, 1.345, -0.012], [0.14, 0.15, 0.142]), z - 0.0);
  // A swept fringe, longer on the right.
  const line = 1.388 + 0.55 * (x + 0.015) ** 2 * 12 * (x < -0.015 ? 0.5 : -0.35) + 0.007 * Math.sin(x * 105 + 0.8);
  let d = smax(shell, line - y, 0.012);
  d += 0.0028 * Math.sin(x * 150 + y * 45);
  for (const [s, len] of [[1, 0.115], [-1, 0.085]] as const) {
    d = smin(d, cone(x, y, z, [s * 0.104, 1.4, -0.075], [s * 0.112, 1.4 - len * 0.6, -0.1], 0.021, 0.018), 0.018);
    d = smin(d, cone(x, y, z, [s * 0.112, 1.4 - len * 0.6, -0.1], [s * 0.098, 1.4 - len * 1.3, -0.118], 0.018, 0.006), 0.012);
  }
  // Locks that fall across the forehead.
  d = smin(d, cone(x, y, z, [0.03, 1.425, -0.13], [-0.052, 1.378, -0.133], 0.02, 0.006), 0.012);
  d = smin(d, cone(x, y, z, [0.03, 1.425, -0.13], [0.075, 1.372, -0.118], 0.02, 0.006), 0.012);
  // Nothing sticks through the hood.
  const inside = Math.max(ellipsoid(x, y, z, [0, 1.342, -0.004], [0.144, 0.16, 0.15]), -0.05), front = Math.max(opening(x, y) + 0.012, z + 0.06);
  return smax(d, Math.min(inside, front), 0.006);
};
const faceZ = (x: number, y: number) => { let z = -0.2; while (face(x, y, z) > 0 && z < 0) z += 0.0005; return z; };

// ---------------------------------------------------------------- satchel and scarf

const SC: V3 = [0.012, 0.862, 0.19];
const tilt = -0.13, lean = 0.07;
/** Object space to satchel space. */
const sat = (x: number, y: number, z: number): V3 => {
  const px = x - SC[0], py = y - SC[1], pz = z - SC[2];
  const c = Math.cos(tilt), s = Math.sin(tilt), c2 = Math.cos(lean), s2 = Math.sin(lean);
  const qx = c * px + s * py, qy = -s * px + c * py;
  return [qx, c2 * qy + s2 * pz, -s2 * qy + c2 * pz];
};
const unsat = (p: V3): V3 => {
  const c = Math.cos(tilt), s = Math.sin(tilt), c2 = Math.cos(lean), s2 = Math.sin(lean);
  const qy = c2 * p[1] - s2 * p[2], qz = s2 * p[1] + c2 * p[2];
  return [c * p[0] - s * qy + SC[0], s * p[0] + c * qy + SC[1], qz + SC[2]];
};
const bag: Sdf = (x, y, z) => {
  const [a, b, c] = sat(x, y, z);
  const bulge = 0.012 * (1 - clamp((a / 0.15) ** 2)) * (1 - clamp((b / 0.11) ** 2));
  let d = rbox(a, b, c, [0.138, 0.098, 0.038 + bulge], 0.022);
  d -= 0.004 * smooth(0.0045, 0.002, Math.abs(Math.abs(c) - 0.03)) * smooth(0, 0.02, Math.abs(a) - 0.11);
  return d;
};
const flapLine = (a: number) => -0.028 - 0.02 * Math.cos((a / 0.15) * 1.5);
const flap: Sdf = (x, y, z) => {
  const [a, b, c] = sat(x, y, z);
  const bulge = 0.013 * (1 - clamp((a / 0.16) ** 2)) * (1 - clamp((b / 0.13) ** 2));
  let d = rbox(a, b - 0.004, c, [0.149, 0.107, 0.0475 + bulge], 0.026);
  d = Math.max(d, -rbox(a, b - 0.002, c - 0.0005, [0.2, 0.1, 0.0405 + bulge], 0.022));
  d = smax(d, flapLine(a) - b, 0.005);
  return Math.max(d, -c - 0.03);
};
const straps: Sdf = (x, y, z) => {
  const [a, b, c] = sat(x, y, z);
  const bulge = 0.013 * (1 - clamp((a / 0.16) ** 2)) * (1 - clamp((b / 0.13) ** 2));
  const skin = Math.abs(rbox(a, b - 0.004, c, [0.149, 0.107, 0.0475 + bulge], 0.026) - 0.0035) - 0.0035;
  return Math.max(skin, Math.abs(Math.abs(a) - 0.075) - 0.0135, -0.078 - b, -c - 0.028);
};
const buckles: Sdf = (x, y, z) => {
  const [a, b, c] = sat(x, y, z);
  const q = Math.abs(a) - 0.075, r = b + 0.052;
  const frame = Math.max(Math.abs(q) - 0.0205, Math.abs(r) - 0.016), hole = Math.max(Math.abs(q) - 0.0125, Math.abs(r) - 0.0085);
  return Math.max(Math.max(frame, -hole), Math.abs(c - 0.0665) - 0.005) - 0.0015;
};
/** The strap runs from the right shoulder, over the chest, to the left hip. */
const strapN = unit([0.36, -0.28, 0]);
const body: Sdf = (x, y, z) => { const ax = Math.abs(x); return smin(smin(torsoRaw(x, y, z), sleeve(ax, y, z), 0.055), cone(x, y, z, [0, 1.24, 0.03], [0, 1.1, 0.015], 0.13, 0.118), 0.03); };
const bg: V3 = [0, 0, 0];
const belt: Sdf = (x, y, z) => {
  const off = body(x, y, z);
  if (Math.abs(off) > 0.05) return Math.abs(off) - 0.02;
  // Measured along the cloth, so the strap keeps its width where it runs round the side.
  grad(body, x, y, z, 0.004, bg);
  const slant = Math.sqrt(Math.max(0.12, 1 - dot(bg, strapN) ** 2));
  const across = ((x - 0.095) * strapN[0] + (y - 1.09) * strapN[1]) / slant;
  return Math.max(smax(Math.abs(across) - 0.0185, Math.abs(off - 0.0115) - 0.0065, 0.006), Math.hypot(x, z) - 0.24, 0.68 - y, Math.abs(x) > 0.2 ? 0.02 : -1);
};
const T0 = unsat([0.075, 0.0, 0.0]), T1: V3 = [0.206, 1.262, 0.168];
const tubeDir = unit(sub(T1, T0));
const tube: Sdf = (x, y, z) => {
  const q = sub([x, y, z], T0), t = dot(q, tubeDir), l = LENT;
  const r = Math.hypot(q[0] - tubeDir[0] * t, q[1] - tubeDir[1] * t, q[2] - tubeDir[2] * t);
  let d = Math.max(r - 0.035 - 0.0015 * smooth(l - 0.02, l, t), -t, t - l);
  d = Math.max(d - 0.002, -Math.max(r - 0.0235, l - 0.02 - t));
  return smin(d, Math.max(r - 0.0125, -t, t - l - 0.004), 0.002);
};
const LENT = Math.hypot(...sub(T1, T0));
const ribbon: Sdf = (x, y, z) => {
  const q = sub([x, y, z], T0), t = dot(q, tubeDir);
  const r = Math.hypot(q[0] - tubeDir[0] * t, q[1] - tubeDir[1] * t, q[2] - tubeDir[2] * t);
  return Math.max(Math.abs(r - 0.0385) - 0.0032, Math.abs(t - LENT + 0.062) - 0.0125) - 0.001;
};
const loop = (x: number, y: number, z: number, cy: number, tx: number, tz: number, r: number, h: number, w: number, ph: number) => {
  const a = angle(x, z);
  const ring = ellipse2(x, z - 0.004, r, r * 0.97), yy = y - cy - tx * x - tz * z - 0.005 * Math.sin(a * 2 + ph);
  return Math.hypot(ring / w, yy / h) * Math.min(w, h) - Math.min(w, h) - 0.0024 * Math.sin(a * 9 + yy * 60 + ph * 3);
};
const wrap: Sdf = (x, y, z) => {
  let d = loop(x, y, z, 1.128, -0.1, 0.16, 0.137, 0.037, 0.029, 0.4);
  d = smin(d, loop(x, y, z, 1.172, 0.12, 0.2, 0.126, 0.034, 0.027, 2.4), 0.012);
  // Knot where the tail starts.
  d = smin(d, ellipsoid(x, y, z, [-0.062, 1.137, 0.148], [0.047, 0.04, 0.03]), 0.014);
  return d;
};

// ---------------------------------------------------------------- paint and assembly

const C = { skin: 0xd39a72, hair: 0x4a2a1b, sock: 0xefe5cd, boot: 0x33404b, sole: 0xd8c39a, shorts: 0x3d4a5c, bag: 0x96562a, flap: 0xa8642f, strap: 0x6d3d1f, brass: 0xe0ae4c, paper: 0xf2e6c6, scarf: 0xf6ecd4, dark: 0x23170f, ribbon: 0x2f7f86, wood: 0xb98a55 };
const mixHex = (a: number, b: number, t: number) => [16, 8, 0].reduce((v, s) => v | (Math.round(mix((a >> s) & 255, (b >> s) & 255, clamp(t))) << s), 0);
const bagW = (): W => [['satchel', 1]];

const layers: Layer[] = [
  { name: 'coat', sdf: coat, lo: [-0.56, 0.4, -0.3], hi: [0.56, 1.64, 0.34], cell: 0.0085, tris: 4750,
    paint: (x, y, z) => {
      const inner = y < 0.64 && torsoAt(x, y, z, false) < -0.009;
      const inHood = y > 1.17 && hoodOuter(x, y, z) < -0.01 && opening(x, y) < 0.03;
      const inCuff = Math.abs(x) > 0.3 && arm(Math.abs(x), y, z)[1] < 0.056;
      const dark = inner || inHood || inCuff;
      return { c: dark ? 0x8c8c8c : 0xffffff, coat: 1, rough: dark ? 0.8 : 0.5, kind: 'coat', aux: clamp((y - hemLine(x, z)) / 0.5) };
    },
    weights: coatWeights, shade: (x, y, z) => (y > 1.17 && hoodOuter(x, y, z) < -0.012 ? 0.6 : 1) },
  { name: 'hand', sdf: hand, lo: [0.42, 0.62, -0.09], hi: [0.62, 0.84, 0.07], cell: 0.0042, tris: 460, pair: true,
    paint: () => ({ c: C.skin, rough: 0.62, kind: 'skin' }),
    weights: (x, y, z) => { const a = dot(sub([x, y, z], hw), hd), t = dot(sub([x, y, z], hw), hz); const f = smooth(0.062, 0.082, a) * smooth(0.043, 0.036, t); return [['handR', 1 - f], ['fingR', f]]; } },
  { name: 'leg', sdf: leg, lo: [0, 0.18, -0.09], hi: [0.18, 0.52, 0.09], cell: 0.0075, tris: 230, pair: true,
    paint: (_x, y, z) => ({ c: mixHex(C.skin, 0xc97f5e, smooth(0.035, 0.01, Math.abs(y - 0.374)) * smooth(-0.03, -0.05, z)), rough: 0.62, kind: 'skin' }), weights: (_x, y) => legWeights(y) },
  { name: 'shorts', sdf: shorts, lo: [-0.2, 0.4, -0.13], hi: [0.2, 0.78, 0.13], cell: 0.0085, tris: 430,
    paint: () => ({ c: C.shorts, rough: 0.92, kind: 'cotton' }),
    weights: (x, y) => { const a = smooth(0.68, 0.56, y) * smooth(-0.004, 0.03, Math.abs(x)); const k = smooth(0.44, 0.4, y) * 0.3; const s = x < 0 ? 'L' : 'R'; return [['pelvis', 1 - a], [`thigh${s}` as Bone, a * (1 - k)], [`kneeH${s}` as Bone, a * k]]; } },
  { name: 'sock', sdf: sock, lo: [0.02, 0.17, -0.07], hi: [0.17, 0.32, 0.1], cell: 0.0055, tris: 200, pair: true,
    paint: () => ({ c: C.sock, rough: 0.95, kind: 'knit' }), weights: () => [['shinR', 1]] },
  { name: 'boot', sdf: boot, lo: [0.02, 0.02, -0.21], hi: [0.19, 0.27, 0.12], cell: 0.0056, tris: 680, pair: true,
    paint: () => ({ c: C.boot, rough: 0.55, kind: 'leather' }), weights: bootWeights },
  { name: 'sole', sdf: bootSole, lo: [0.02, -0.01, -0.22], hi: [0.19, 0.05, 0.12], cell: 0.0056, tris: 200, pair: true,
    paint: () => ({ c: C.sole, rough: 0.85, kind: 'cotton' }), weights: bootWeights },
  { name: 'face', sdf: face, lo: [-0.15, 1.18, -0.18], hi: [0.15, 1.49, 0.02], cell: 0.0065, tris: 460,
    paint: (x, y, z) => ({ c: mixHex(mixHex(C.skin, 0xd77f66, 0.55 * smooth(0.042, 0.012, Math.hypot(Math.abs(x) - 0.068, y - 1.288))), 0xd07a62, 0.5 * smooth(0.024, 0.01, Math.hypot(x, y - 1.303, z + 0.158))), rough: 0.58, kind: 'skin' }),
    weights: () => [['head', 1]] },
  { name: 'hair', sdf: hair, lo: [-0.17, 1.2, -0.19], hi: [0.17, 1.52, 0.02], cell: 0.0065, tris: 460,
    paint: () => ({ c: C.hair, rough: 0.6, kind: 'hair' }), weights: () => [['head', 1]] },
  { name: 'bag', sdf: bag, lo: [-0.2, 0.7, 0.08], hi: [0.22, 1.03, 0.3], cell: 0.0075, tris: 200,
    paint: () => ({ c: C.bag, rough: 0.6, kind: 'leather' }), weights: bagW },
  { name: 'flap', sdf: flap, lo: [-0.2, 0.7, 0.08], hi: [0.22, 1.03, 0.3], cell: 0.0052, tris: 420,
    paint: (x, y, z) => { const [a, b] = sat(x, y, z); return { c: C.flap, rough: 0.52, kind: 'leather', aux: clamp((b - flapLine(a)) / 0.2) }; }, weights: bagW },
  { name: 'straps', sdf: straps, lo: [-0.2, 0.7, 0.08], hi: [0.22, 1.03, 0.3], cell: 0.0048, tris: 190, noShade: true,
    paint: () => ({ c: C.strap, rough: 0.55, kind: 'leather' }), weights: bagW },
  { name: 'buckles', sdf: buckles, lo: [-0.12, 0.76, 0.2], hi: [0.14, 0.87, 0.3], cell: 0.004, tris: 160, noShade: true,
    paint: () => ({ c: C.brass, rough: 0.3, kind: 'metal' }), weights: bagW },
  { name: 'belt', sdf: belt, lo: [-0.26, 0.64, -0.24], hi: [0.24, 1.2, 0.26], cell: 0.0052, tris: 330, noShade: true,
    paint: () => ({ c: C.strap, rough: 0.55, kind: 'leather' }), weights: (x, y, z) => coatWeights(x, y, z).filter(([b]) => !b.startsWith('hem')) },
  { name: 'tube', sdf: tube, lo: [0, 0.82, 0.1], hi: [0.3, 1.33, 0.27], cell: 0.0055, tris: 300,
    paint: (x, y, z) => { const q = sub([x, y, z], T0), t = dot(q, tubeDir), r = Math.hypot(q[0] - tubeDir[0] * t, q[1] - tubeDir[1] * t, q[2] - tubeDir[2] * t); return { c: t > LENT - 0.021 && r < 0.03 && r > 0.0145 && t < LENT - 0.004 ? 0x8a7650 : C.paper, rough: 0.8, kind: 'paper' }; }, weights: bagW },
  { name: 'ribbon', sdf: ribbon, lo: [0, 1.0, 0.1], hi: [0.3, 1.33, 0.27], cell: 0.005, tris: 110, noShade: true,
    paint: () => ({ c: C.ribbon, rough: 0.7, kind: 'cotton' }), weights: bagW },
  { name: 'wrap', sdf: wrap, lo: [-0.21, 1.04, -0.21], hi: [0.21, 1.26, 0.22], cell: 0.0072, tris: 720,
    paint: (x, y, z) => ({ c: C.scarf, rough: 0.95, kind: 'knit', aux: 0.01 + (Math.abs(angle(x, z)) / Math.PI) * 0.98 }),
    weights: (_x, y) => { const n = smooth(1.08, 1.2, y); return [['chest', 0.75 * (1 - n)], ['neck', 1 - 0.75 * (1 - n) - 0.35 * n], ['head', 0.35 * n]]; } },
];

interface Out { pos: number[]; nor: number[]; col: number[]; mat: number[]; aux: number[]; si: number[]; sw: number[]; idx: number[] }
const out: Out = { pos: [], nor: [], col: [], mat: [], aux: [], si: [], sw: [], idx: [] };

function pushVertex(p: V3, n: V3, paint: Paint, ao: number, w: W): void {
  out.pos.push(...p); out.nor.push(...n);
  out.col.push((paint.c >> 16) & 255, (paint.c >> 8) & 255, paint.c & 255, Math.round(clamp(ao) * 255));
  out.mat.push(Math.round((paint.coat ?? 0) * 255), Math.round(paint.rough * 255), KIND[paint.kind], 0);
  out.aux.push(paint.aux ?? 0);
  const m = new Map<number, number>();
  for (const [b, v] of w) if (v > 0.004) m.set(B[b], (m.get(B[b]) ?? 0) + v);
  const top = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4);
  const sum = top.reduce((a, b) => a + b[1], 0) || 1;
  const q = top.map(([b, v]) => [b, Math.round((v / sum) * 255)] as [number, number]);
  if (!q.length) q.push([0, 255]);
  q[0]![1] += 255 - q.reduce((a, b) => a + b[1], 0);
  for (let i = 0; i < 4; i++) { out.si.push(q[i]?.[0] ?? 0); out.sw.push(q[i]?.[1] ?? 0); }
}

await MeshoptSimplifier.ready;
const flipBone = (b: Bone): Bone => (/[a-z]R$|HR$/.test(b) ? `${b.slice(0, -1)}L` : /[a-z]L$|HL$/.test(b) ? `${b.slice(0, -1)}R` : b) as Bone;

function thin(m: Mesh, l: Layer): { m: Mesh; nor: V3[] } {
  const n = m.pos.length / 3;
  const nor: V3[] = [];
  const names: Bone[] = [];
  const ws: Map<Bone, number>[] = [];
  for (let i = 0; i < n; i++) {
    const g: V3 = [0, 0, 0];
    grad(l.sdf, m.pos[i * 3]!, m.pos[i * 3 + 1]!, m.pos[i * 3 + 2]!, 0.0018, g);
    nor.push(g);
    const w = new Map<Bone, number>();
    for (const [b, v] of l.weights(m.pos[i * 3]!, m.pos[i * 3 + 1]!, m.pos[i * 3 + 2]!)) if (v > 0.01) { w.set(b, (w.get(b) ?? 0) + v); if (!names.includes(b)) names.push(b); }
    ws.push(w);
  }
  const used = names.slice(0, 29), stride = 3 + used.length;
  const at = new Float32Array(n * stride);
  for (let i = 0; i < n; i++) { at.set(nor[i]!, i * stride); used.forEach((b, j) => { at[i * stride + 3 + j] = ws[i]!.get(b) ?? 0; }); }
  const [idx] = MeshoptSimplifier.simplifyWithAttributes(m.idx, m.pos, 3, at, stride, [0.32, 0.32, 0.32, ...used.map(() => 0.55)], null, l.tris * 3, 0.6, []);
  const map = new Map<number, number>();
  const pos: number[] = [], nn: V3[] = [], ii: number[] = [];
  for (const v of idx) {
    let k = map.get(v);
    if (k === undefined) { map.set(v, (k = pos.length / 3)); pos.push(m.pos[v * 3]!, m.pos[v * 3 + 1]!, m.pos[v * 3 + 2]!); nn.push(nor[v]!); }
    ii.push(k);
  }
  return { m: { pos: Float32Array.from(pos), idx: Uint32Array.from(ii) }, nor: nn };
}

// Coarse grid of the whole figure, used to darken creases.
const GC = 0.0125, GL: V3 = [-0.62, -0.06, -0.36], GN = [100, 140, 60] as const;
const shadow = new Float32Array(GN[0] * GN[1] * GN[2]);
{
  const solid = layers.filter((l) => !l.noShade);
  let i = 0;
  for (let k = 0; k < GN[2]; k++) for (let j = 0; j < GN[1]; j++) for (let a = 0; a < GN[0]; a++, i++) {
    const x = GL[0] + a * GC, y = GL[1] + j * GC, z = GL[2] + k * GC;
    let d = y + 0.02 > 0.3 ? 0.3 : y + 0.02; // a hint of the ground
    for (const l of solid) {
      const px = l.pair ? Math.abs(x) : x;
      const bx = Math.max(l.lo[0] - px, px - l.hi[0], l.lo[1] - y, y - l.hi[1], l.lo[2] - z, z - l.hi[2]);
      if (bx > 0.06) { d = Math.min(d, bx); continue; }
      d = Math.min(d, Math.max(l.sdf(px, y, z), bx));
    }
    shadow[i] = d;
  }
}
const field = (x: number, y: number, z: number): number => {
  const a = clamp((x - GL[0]) / GC, 0, GN[0] - 1.01), b = clamp((y - GL[1]) / GC, 0, GN[1] - 1.01), c = clamp((z - GL[2]) / GC, 0, GN[2] - 1.01);
  const i = a | 0, j = b | 0, k = c | 0, fx = a - i, fy = b - j, fz = c - k;
  const v = (p: number, q: number, r: number) => shadow[i + p + GN[0] * (j + q + GN[1] * (k + r))]!;
  return mix(mix(mix(v(0, 0, 0), v(1, 0, 0), fx), mix(v(0, 1, 0), v(1, 1, 0), fx), fy), mix(mix(v(0, 0, 1), v(1, 0, 1), fx), mix(v(0, 1, 1), v(1, 1, 1), fx), fy), fz);
};
const DIRS: V3[] = Array.from({ length: 64 }, (_, i) => { const y = 1 - ((i + 0.5) / 64) * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
function occlusion(p: V3, n: V3): number {
  let open = 0, all = 0;
  for (const d of DIRS) {
    const c = dot(d, n);
    if (c < 0.08) continue;
    const w = c * (0.7 + 0.3 * d[1]);
    all += w;
    let t = 0.02, hit = 1;
    while (t < 0.34) {
      const f = field(p[0] + n[0] * 0.008 + d[0] * t, p[1] + n[1] * 0.008 + d[1] * t, p[2] + n[2] * 0.008 + d[2] * t);
      if (f < 0.001) { hit = smooth(0, 0.34, t) * 0.9; break; }
      t += Math.max(0.01, f * 0.9);
    }
    open += w * hit;
  }
  return all ? open / all : 1;
}

for (const l of layers) {
  const t0 = Date.now();
  const raw = mesh(l.sdf, l.lo, l.hi, l.cell);
  const { m, nor } = thin(raw, l);
  const sides = l.pair ? [1, -1] : [1];
  for (const s of sides) {
    const base = out.pos.length / 3;
    for (let i = 0; i < nor.length; i++) {
      const p: V3 = [m.pos[i * 3]!, m.pos[i * 3 + 1]!, m.pos[i * 3 + 2]!], n = nor[i]!;
      const ao = occlusion(p, n) * (l.shade?.(...p, n) ?? 1);
      const w = l.weights(...p);
      pushVertex([p[0] * s, p[1], p[2]], [n[0] * s, n[1], n[2]], l.paint(...p, n), ao, s > 0 ? w : w.map(([b, v]) => [flipBone(b), v]));
    }
    for (let i = 0; i < m.idx.length; i += 3) {
      const [a, b, c] = [m.idx[i]!, m.idx[i + 1]!, m.idx[i + 2]!];
      const P3 = (v: number): V3 => [m.pos[v * 3]!, m.pos[v * 3 + 1]!, m.pos[v * 3 + 2]!];
      const g = cross(sub(P3(b), P3(a)), sub(P3(c), P3(a)));
      const good = dot(g, nor[a]!) + dot(g, nor[b]!) + dot(g, nor[c]!) > 0;
      if (good === (s > 0)) out.idx.push(base + a, base + b, base + c); else out.idx.push(base + a, base + c, base + b);
    }
  }
  console.log(l.name.padEnd(8), 'raw', raw.idx.length / 3, 'kept', (m.idx.length / 3) * sides.length, `${Date.now() - t0}ms`);
}

// ---- small parts made directly ----

function blob(c: V3, r: V3, seg: number, rings: number, paint: Paint, w: W, turn: (p: V3) => V3 = (p) => p): void {
  const base = out.pos.length / 3;
  for (let j = 0; j <= rings; j++) for (let i = 0; i < seg; i++) {
    const v = (j / rings) * Math.PI, u = (i / seg) * Math.PI * 2;
    const n: V3 = [Math.sin(v) * Math.cos(u), Math.sin(v) * Math.sin(u), Math.cos(v)];
    const q = turn([n[0] * r[0], n[1] * r[1], n[2] * r[2]]);
    pushVertex([c[0] + q[0], c[1] + q[1], c[2] + q[2]], unit(turn([n[0] / r[0], n[1] / r[1], n[2] / r[2]])), paint, 0.95, w);
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
    const a = base + j * seg + i, b = base + j * seg + ((i + 1) % seg), c2 = a + seg, d = b + seg;
    if (j > 0) out.idx.push(a, c2, b); if (j < rings - 1) out.idx.push(b, c2, d);
  }
}
/** Thin rounded stroke that follows the face. */
function stroke(pts: [number, number][], r: number, lift: number, paint: Paint, w: W): void {
  const base = out.pos.length / 3, n = pts.length;
  pts.forEach(([x, y], i) => {
    const z = faceZ(x, y) - lift, a = pts[Math.max(0, i - 1)]!, b = pts[Math.min(n - 1, i + 1)]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l;
    const k = r * (i === 0 || i === n - 1 ? 0.35 : 1);
    pushVertex([x - ty * k, y + tx * k, z + 0.0015], [0, 0, -1], paint, 1, w); pushVertex([x, y, z - k * 0.5], [0, 0, -1], paint, 1, w); pushVertex([x + ty * k, y - tx * k, z + 0.0015], [0, 0, -1], paint, 1, w);
  });
  for (let i = 0; i < n - 1; i++) for (const k of [0, 1]) {
    const a = base + i * 3 + k, b = a + 1, c = a + 3, d = a + 4;
    const P3 = (v: number): V3 => [out.pos[v * 3]!, out.pos[v * 3 + 1]!, out.pos[v * 3 + 2]!];
    const g = cross(sub(P3(b), P3(a)), sub(P3(c), P3(a)));
    if (g[2] < 0) out.idx.push(a, b, c, b, d, c); else out.idx.push(a, c, b, b, c, d);
  }
}
const ink: Paint = { c: C.dark, rough: 0.12, kind: 'gloss' };
for (const s of [-1, 1]) {
  const ex = 0.045 * s, ey = 1.335, ez = faceZ(ex, ey);
  blob([ex, ey, ez + 0.001], [0.0155, 0.0225, 0.009], 12, 6, ink, [['eyes', 1]]);
  blob([ex + 0.005, ey + 0.009, ez - 0.0075], [0.0046, 0.0052, 0.0025], 6, 4, { c: 0xffffff, rough: 0.4, kind: 'cotton' }, [['eyes', 1]]);
  stroke([0, 1, 2, 3, 4].map((i) => { const u = i / 4; return [s * mix(0.024, 0.07, u), 1.374 + 0.009 * Math.sin(u * 2.6)]; }), 0.0046, 0.0028, { c: C.hair, rough: 0.8, kind: 'hair' }, [['head', 1]]);
}
stroke([0, 1, 2, 3, 4, 5, 6].map((i) => { const u = i / 3 - 1; return [u * 0.025 + 0.002, 1.263 + 0.0095 * u * u]; }), 0.0032, 0.002, { c: 0x7a3529, rough: 0.7, kind: 'cotton' }, [['head', 1]]);
for (const y of [0.985, 0.875, 0.765, 0.65]) {
  let z = -0.4; while (coat(0, y, z) > 0) z += 0.001;
  blob([0.004, y, z - 0.004], [0.024, 0.0085, 0.0085], 8, 6, { c: C.wood, rough: 0.5, kind: 'gloss' }, coatWeights(0, y, z), (p) => p);
}

// Scarf tail: a soft strip with a fringe, hanging free behind the body.
{
  const rows = 27, L = TAIL_LEN * TAILS, cols = 6;
  const paint = (v: number): Paint => ({ c: C.scarf, rough: 0.95, kind: 'knit', aux: 0.02 + v * 0.9 });
  const wAt = (t: number): W => {
    const s = clamp(t / TAIL_LEN, 0, TAILS), w: W = [];
    // Smooth hand-over from bone to bone.
    for (let i = 0; i < TAILS; i++) { const d = Math.abs(s - i - 0.5); const k = d < 0.5 ? 0.75 - d * d : d < 1.5 ? 0.5 * (1.5 - d) ** 2 : 0; if (k > 0) w.push([`tail${i}` as Bone, k]); }
    return w;
  };
  const grid: number[][] = [];
  const sect = (u: number, v: number): { p: V3; n: V3 } => {
    // u goes once round the flat cross-section.
    const w = (0.042 + 0.013 * smooth(0, 0.35, v) + 0.006 * v) * (v < 0.02 ? 0.85 : 1), th = 0.0085;
    const a = u * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    const px = Math.sign(c) * Math.abs(c) ** 0.65 * w, pz = Math.sign(s) * Math.abs(s) ** 0.9 * th + 0.012 * Math.cos((px / w) * 2.2) * (1 - 0.5 * v) - 0.006;
    return { p: [TAIL_ROOT[0] + px, TAIL_ROOT[1] - v * L, TAIL_ROOT[2] + pz], n: unit([c * 0.35, 0, s]) };
  };
  for (let j = 0; j <= rows; j++) {
    const v = j / rows, row: number[] = [];
    for (let i = 0; i < cols * 2; i++) { const { p, n } = sect((i + 0.5) / (cols * 2), v); row.push(out.pos.length / 3); pushVertex(p, n, paint(v), 1, wAt(v * L)); }
    grid.push(row);
  }
  const n2 = cols * 2;
  for (let j = 0; j < rows; j++) for (let i = 0; i < n2; i++) { const a = grid[j]![i]!, b = grid[j]![(i + 1) % n2]!, c = grid[j + 1]![i]!, d = grid[j + 1]![(i + 1) % n2]!; out.idx.push(a, b, c, b, d, c); }
  for (const j of [0, rows]) for (let i = 1; i < n2 - 1; i++) { const r = grid[j]!; if (j === 0) out.idx.push(r[0]!, r[i + 1]!, r[i]!); else out.idx.push(r[0]!, r[i]!, r[i + 1]!); }
  for (let f = 0; f < 7; f++) {
    const x = TAIL_ROOT[0] + mix(-0.053, 0.053, f / 6), y = TAIL_ROOT[1] - L, z = TAIL_ROOT[2] + 0.002, base = out.pos.length / 3, l = 0.05 + 0.006 * Math.sin(f * 2.3);
    for (const [t, r] of [[0, 0.0085], [0.35, 0.0065], [0.6, 0.0085], [1, 0.0045]] as const) for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2; pushVertex([x + Math.cos(a) * r, y - t * l + 0.004, z + Math.sin(a) * r], [Math.cos(a), 0, Math.sin(a)], { c: C.scarf, rough: 0.95, kind: 'knit', aux: 0.99 }, 1, [[`tail${TAILS - 1}` as Bone, 1]]);
    }
    for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) { const a = base + j * 4 + i, b = base + j * 4 + ((i + 1) % 4); out.idx.push(a, b, a + 4, b, b + 4, a + 4); }
    out.idx.push(base + 12, base + 13, base + 14, base + 12, base + 14, base + 15);
  }
}

const SCALE = 1.7;
const b64 = (a: ArrayBufferView) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
const vertices = out.pos.length / 3;
writeFileSync(new URL('../../src/character/hero.json', import.meta.url), JSON.stringify({
  vertices, triangles: out.idx.length / 3, scale: SCALE,
  position: b64(Int16Array.from(out.pos, (v) => Math.round((v / SCALE) * 32767))),
  normal: b64(Int8Array.from(out.nor, (v) => Math.round(v * 127))),
  tint: b64(Uint8Array.from(out.col)), surf: b64(Uint8Array.from(out.mat)), along: b64(Uint16Array.from(out.aux, (v) => Math.round(clamp(v) * 65535))),
  skinIndex: b64(Uint8Array.from(out.si)), skinWeight: b64(Uint8Array.from(out.sw)), index: b64(Uint16Array.from(out.idx)),
}));
console.log('total', out.idx.length / 3, 'triangles', vertices, 'vertices');
