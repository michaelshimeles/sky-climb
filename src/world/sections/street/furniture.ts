// Things found on a street. Every function builds upright at the origin of the current frame: x across, y up, z forward.
// The caller tips the frame over; most of this ends up sideways or upside down.
import { Matrix4 } from 'three';
import type { V3 } from '../../../shared/types.ts';
import type { Builder } from '../../builder.ts';
import type { MatName } from '../../materials.ts';
import { bar, block, bx, cb, cy, draw, fuse, letters, lump, mat4, once, profile, put, sp, torus, type P2, type Part } from './kit.ts';

export const PINK = 0xe8a79c, MINT = 0x9fd0b8, CREAM = 0xf1e4c8, BRICK = 0xb5664a, CYAN = 0x35e0ff, IRON = 0x2b3a3c, INK = 0x15191c;
const WARM = 0xffbe6e;
/** Light, even wall finish. The plaster texture is too dark for painted houses. */
export const STUCCO: MatName = 'stucco';

// ---- cars ----

const wheelsOf = (zs: number[], r: number, half: number): { tyre: Part[]; hub: Part[] } => {
  const tyre: Part[] = [], hub: Part[] = [];
  for (const z of zs) for (const s of [-1, 1]) {
    tyre.push(cy(s * (half - 0.12), r, z, r, 0.22, 'x', 12));
    hub.push(cy(s * (half - 0.005), r, z, r * 0.56, 0.03, 'x', 8));
  }
  return { tyre, hub };
};
const CARS = {
  sedan: {
    body: [[-2.02, 0.32], [-2.12, 0.55], [-2.06, 0.84], [-1.3, 0.93], [0.98, 0.93], [1.9, 0.8], [2.1, 0.62], [2.06, 0.32]] as P2[],
    glass: [[-1.42, 0.88], [-0.92, 1.36], [0.28, 1.38], [1.02, 0.88]] as P2[], roof: [[-1.0, 1.34], [-0.92, 1.42], [0.28, 1.44], [0.4, 1.35]] as P2[],
  },
  hatch: {
    body: [[-1.72, 0.32], [-1.8, 0.6], [-1.74, 0.95], [0.9, 0.95], [1.62, 0.86], [1.84, 0.62], [1.8, 0.32]] as P2[],
    glass: [[-1.7, 0.9], [-1.45, 1.44], [0.2, 1.48], [0.98, 0.9]] as P2[], roof: [[-1.56, 1.42], [-1.46, 1.52], [0.2, 1.55], [0.34, 1.44]] as P2[],
  },
};
/** A small rounded car, 4.2 m long, nose to +z. */
export function car(b: Builder, p: V3, rot: number | V3, tint: number, kind: 'sedan' | 'hatch' = 'sedan', taxi = false): void {
  const c = CARS[kind], w = 1.78, zs = kind === 'sedan' ? [-1.28, 1.3] : [-1.12, 1.14], tail = c.body[1]![0], nose = c.body[c.body.length - 2]![0];
  b.at(p, rot, () => {
    draw(b, 'paint', once(`car-body-${kind}`, () => fuse([
      put(profile(c.body, w, 0.07, zs.map((z) => ({ c: [z, 0.38] as P2, r: 0.4 })), false), [0, 0, 0]), put(profile(c.roof, 1.36, 0.03), [0, 0, 0]),
      // Pillars
      ...[-1, 1].flatMap((s) => [bar([s * 0.74, 0.92, c.glass[0]![0] + 0.06], [s * 0.66, 1.4, c.glass[1]![0] + 0.02], 0.045, 4), bar([s * 0.74, 0.92, c.glass[3]![0] - 0.06], [s * 0.66, 1.4, c.glass[2]![0] + 0.03], 0.045, 4), bar([s * 0.77, 0.92, -0.32], [s * 0.67, 1.4, -0.36], 0.045, 4)]),
    ])), tint);
    draw(b, 'plastic', once(`car-glass-${kind}`, () => fuse([put(profile(c.glass, 1.5, 0.05), [0, 0, 0])])), 0x1d2b33);
    const wh = wheelsOf(zs, 0.34, w / 2);
    draw(b, 'plastic', once(`car-dark-${kind}`, () => fuse([...wh.tyre, ...zs.map((z) => bx(0, 0.4, z, 1.3, 0.3, 0.8)), bx(0, 0.6, nose + 0.005, 0.95, 0.13, 0.05), bx(0, 0.36, 0, 1.5, 0.12, 3.2),
      ...[-1, 1].flatMap((s) => [bx(s * 0.893, 0.68, 0.72, 0.012, 0.5, 0.02), bx(s * 0.893, 0.68, -0.34, 0.012, 0.5, 0.02), bx(s * 0.893, 0.68, -1.0, 0.012, 0.4, 0.02)])])), 0x17191b);
    draw(b, 'steel', once(`car-chrome-${kind}`, () => fuse([...wh.hub, bx(0, 0.47, nose - 0.02, 1.7, 0.11, 0.16), bx(0, 0.47, tail + 0.02, 1.7, 0.11, 0.16),
      ...[-1, 1].flatMap((s) => [bx(s * 0.9, 0.82, 0.16, 0.03, 0.03, 0.16), bx(s * 0.9, 0.82, -0.86, 0.03, 0.03, 0.16), bx(s * 0.98, 1.0, 0.78, 0.18, 0.13, 0.08)])])), 0xd8dcde, true);
    draw(b, 'glow', once(`car-lamp-${kind}`, () => fuse([-1, 1].map((s) => cy(s * 0.62, 0.66, nose - 0.02, 0.13, 0.1, 'z', 14)))), 0xb8a878, true);
    draw(b, 'paint', once(`car-tail-${kind}`, () => fuse([...[-1, 1].map((s) => bx(s * 0.66, 0.68, tail - 0.0, 0.26, 0.12, 0.06))])), 0x9a3a22, true);
    draw(b, 'paint', once(`car-plate-${kind}`, () => fuse([bx(0, 0.62, tail - 0.01, 0.46, 0.12, 0.03)])), CREAM, true);
    if (taxi) { b.box([0, 1.54, -0.3], [0.5, 0.17, 0.2], 'glow', { tint: 0xb98a30, detail: true }); }
    block(b, [0, 0.62, (nose + tail) / 2], [w, 0.6, nose - tail], 'metal');
    const g = c.glass, pts: number[] = [];
    for (const [z, y] of g) for (const s of [-1, 1]) pts.push(s * (y > 1 ? 0.7 : 0.78), y + (y > 1 ? 0.05 : 0), z);
    b.collider({ t: 'hull', pts: new Float32Array(pts) }, [0, 0, 0], 0, 'metal');
  });
}

/** Boxy delivery van with a flat nose, 4.4 m long. The nose is a floor when the van climbs. */
export function van(b: Builder, tint: number): void {
  const L = 4.4, W = 2.1, H = 2.2;
  draw(b, 'paint', [put(profile([[-L / 2, 0.36], [-L / 2, H - 0.1], [-L / 2 + 0.12, H], [L / 2 - 0.15, H], [L / 2, H - 0.15], [L / 2, 0.36]], W, 0.06, [{ c: [-1.35, 0.4], r: 0.46 }, { c: [1.35, 0.4], r: 0.46 }]), [0, 0, 0])], tint);
  draw(b, 'paint', [bx(0, 0.98, 0, W + 0.02, 0.14, L - 0.1)], CREAM);
  const wh = wheelsOf([-1.35, 1.35], 0.4, W / 2 + 0.02);
  draw(b, 'plastic', [...wh.tyre, bx(0, 0.4, 0, 1.6, 0.3, 3.9)], 0x17191b);
  draw(b, 'plastic', [cb(0, 1.55, L / 2, 1.78, 0.72, 0.04, 0.01), ...[-1, 1].map((s) => cb(s * W / 2, 1.55, 1.45, 0.04, 0.6, 0.95, 0.01))], 0x233640);
  draw(b, 'steel', [...wh.hub, cb(0, 0.5, L / 2 + 0.03, 2.0, 0.16, 0.14, 0.03), cb(0, 0.5, -L / 2 - 0.03, 2.0, 0.16, 0.14, 0.03), ...[-1, 1].flatMap((s) => [bar([s * 1.05, 1.3, 1.95], [s * 1.35, 1.35, 2.0], 0.02), cb(s * 1.38, 1.5, 2.0, 0.05, 0.36, 0.22, 0.01)]), bx(0, 0.86, L / 2 + 0.01, 0.9, 0.05, 0.04), bx(0, 0.78, L / 2 + 0.01, 0.9, 0.05, 0.04)], 0xcfd4d6, true);
  draw(b, 'glow', [-1, 1].map((s) => cy(s * 0.78, 0.82, L / 2, 0.15, 0.08, 'z', 16)), 0xc0ae78, true);
  // A loaf on the side: it is a bread van.
  for (const s of [-1, 1]) b.at([s * (W / 2 + 0.02), 1.5, -0.7], s * 90, () => {
    draw(b, 'paint', [cy(0, 0, 0, 0.5, 0.04, 'z', 24)], CREAM, true);
    draw(b, 'paint', [put(lump(3, 0.05, 2), [0, -0.02, 0.02], undefined, [0.36, 0.2, 0.06]), ...[-0.16, 0, 0.16].map((x) => bx(x, 0.06, 0.08, 0.03, 0.2, 0.02, [0, 0, 25]))], 0xb8763a, true);
  });
  block(b, [0, 1.28, 0], [W, 1.84, L], 'metal');
}

// ---- lamps and signals ----

/** Street lamp whose post has a flat upper side, so that it makes a beam when it lies level. */
export function lamp(b: Builder, h = 6, arm = 1.3, o: { power?: number; tint?: number; solid?: boolean } = {}): void {
  const t = o.tint ?? IRON;
  draw(b, 'paint', once(`lamp${h},${arm}`, () => fuse([cb(0, 0.09, 0, 0.72, 0.18, 0.72, 0.04), cy(0, 0.55, 0, 0.27, 0.8, 'y', 12, 0.8), cy(0, 0.98, 0, 0.25, 0.09, 'y', 10), cy(0, h / 2, 0, 0.19, h, 'y', 8), cy(0, h * 0.5, 0, 0.23, 0.08, 'y', 10), sp(0, h + 0.06, 0, 0.23, 8),
    bar([0, h - 0.12, 0], [0, h + 0.25, arm * 0.5], 0.07, 8), bar([0, h + 0.25, arm * 0.5], [0, h + 0.2, arm], 0.07, 8), bar([0, h - 0.7, 0], [0, h + 0.14, arm * 0.45], 0.035), cy(0, h + 0.12, arm, 0.2, 0.2, 'y', 12, 0.5), cy(0, h - 0.02, arm, 0.36, 0.12, 'y', 14, 0.5)])), t);
  draw(b, 'glow', once(`lampglow${h},${arm}`, () => fuse([sp(0, h - 0.14, arm, [0.25, 0.2, 0.25], 12)])), 0xffd9a0);
  b.light([0, h - 0.2, arm], 0xffc787, 1.1, o.power ?? 0);
  if (o.solid === false) return;
  block(b, [0, h / 2, 0], [0.35, h, 0.35], 'metal');
  block(b, [0, 0.09, 0], [0.72, 0.18, 0.72], 'metal');
  block(b, [0, h + 0.12, arm * 0.62], [0.2, 0.3, arm * 1.2], 'metal');
}

/** Three-lamp signal head, front to +z, centred on the origin. `on` is the lit lamp from the top. */
export function signal(b: Builder, on: 0 | 1 | 2, scale = 1, solid = true): void {
  const s = scale, Y = [0.38, 0, -0.38];
  draw(b, 'paint', [cb(0, 0, 0, 0.42 * s, 1.24 * s, 0.32 * s, 0.05 * s)], 0x27403c);
  draw(b, 'paint', [bx(0, 0, -0.1 * s, 0.72 * s, 1.5 * s, 0.03 * s)], CREAM, true);
  draw(b, 'paint', [bx(0, 0, -0.08 * s, 0.64 * s, 1.42 * s, 0.03 * s), ...Y.map((y) => put(once('hood', () => fuse([torus(0, 0, 0, 1, 0.12, undefined, 12, 4, 180)])), [0, y * s, 0.27 * s], undefined, [0.15 * s, 0.15 * s, 0.5 * s]))], 0x1a2624, true);
  const cols = [0xff5a3c, 0xffb02e, 0x35f0a0];
  Y.forEach((y, i) => draw(b, i === on ? 'glow' : 'plastic', [cy(0, y * s, 0.165 * s, 0.135 * s, 0.04 * s, 'z', 16)], i === on ? cols[i] : [0x3a1712, 0x3a2c10, 0x123a2a][i], true));
  b.light([0, Y[on]! * s, 0.3 * s], cols[on]!, 0.5 * s);
  if (solid) block(b, [0, 0, 0], [0.42 * s, 1.24 * s, 0.32 * s], 'metal');
}

/** Pedestrian light on a short post, with a green walker. */
export function walkLight(b: Builder, p: V3, yaw: number): void {
  b.at(p, yaw, () => {
    draw(b, 'paint', [cy(0, 1.3, 0, 0.07, 2.6, 'y', 8), cy(0, 0.05, 0, 0.18, 0.1), cb(0, 2.75, 0.1, 0.42, 0.8, 0.26, 0.04), bx(0, 1.05, 0.1, 0.16, 0.24, 0.12)], IRON);
    draw(b, 'glow', [sp(0, 2.86, 0.24, 0.05, 8), bx(0, 2.7, 0.24, 0.07, 0.17, 0.02), bx(0.05, 2.56, 0.24, 0.04, 0.18, 0.02, [0, 0, 22]), bx(-0.05, 2.56, 0.24, 0.04, 0.18, 0.02, [0, 0, -22]), bx(0.07, 2.72, 0.24, 0.03, 0.14, 0.02, [0, 0, 40])], 0x35f0a0);
    b.light([0, 2.7, 0.35], 0x35f0a0, 0.6);
    block(b, [0, 1.3, 0], [0.16, 2.6, 0.16], 'metal'); block(b, [0, 2.75, 0.1], [0.42, 0.8, 0.26], 'metal');
  });
}

// ---- small furniture ----

/** Slatted bench facing +z, 1.9 m wide. Its back makes a shelf when the bench lies on its back. */
export function bench(b: Builder, p: V3, rot: number | V3, w = 2.1): void {
  b.at(p, rot, () => {
    draw(b, 'planks', [...[-0.2, -0.05, 0.1, 0.25].map((z) => cb(0, 0.46, z, w, 0.05, 0.12, 0.012)), ...[0.62, 0.78, 0.94].map((y) => cb(0, y, -0.3 - (y - 0.62) * 0.18, w, 0.12, 0.05, 0.012))], 0xd9b98c);
    draw(b, 'paint', [-1, 1].flatMap((s) => { const x = s * (w / 2 - 0.2); return [bar([x, 0, 0.26], [x, 0.44, 0.22], 0.035), bar([x, 0, -0.26], [x, 0.44, -0.24], 0.035), bar([x, 0.44, -0.27], [x, 1.02, -0.4], 0.035), bar([x, 0.43, -0.27], [x, 0.43, 0.3], 0.03), bar([x, 0.66, -0.3], [x, 0.66, 0.24], 0.028), bar([x, 0.66, 0.24], [x, 0.44, 0.28], 0.028)]; }), IRON);
    block(b, [0, 0.45, 0.02], [w, 0.1, 0.6], 'wood');
    block(b, [0, 0.78, -0.33], [w, 0.46, 0.1], 'wood', [-10, 0, 0]);
  });
}
/** Round-topped iron post. */
export function bollard(b: Builder, p: V3, r = 0.2, h = 1): void {
  b.at(p, 0, () => {
    draw(b, 'paint', once(`bollard${r},${h}`, () => fuse([cy(0, h / 2, 0, r, h, 'y', 14), cy(0, 0.06, 0, r * 1.4, 0.12, 'y', 14), cy(0, h * 0.78, 0, r * 1.12, 0.05, 'y', 14), cy(0, h + 0.04, 0, r, 0.08, 'y', 14, 0.55)])), 0x34484a);
    draw(b, 'paint', once(`bollardband${r},${h}`, () => fuse([cy(0, h * 0.62, 0, r * 1.02, h * 0.16, 'y', 16)])), CREAM, true);
    b.collider({ t: 'cyl', r, hh: h / 2 + 0.03 }, [0, h / 2 + 0.03, 0], 0, 'metal');
  });
}
export function meter(b: Builder, p: V3, rot: number | V3 = 0): void {
  b.at(p, rot, () => {
    draw(b, 'steel', [cy(0, 0.6, 0, 0.05, 1.2, 'y', 8)], 0x8f9a9c);
    draw(b, 'paint', [cb(0, 1.32, 0, 0.24, 0.3, 0.16, 0.04), cy(0, 1.47, 0, 0.12, 0.16, 'z', 16)], 0x3f7f86);
    draw(b, 'paint', [bx(0, 1.44, 0.085, 0.14, 0.09, 0.01), bx(0, 1.3, 0.085, 0.03, 0.08, 0.01)], CREAM, true);
    block(b, [0, 0.8, 0], [0.24, 1.6, 0.16], 'metal');
  });
}
/** Letter box with a domed cap. Painted mint, since red belongs to the string. */
export function letterBox(b: Builder, p: V3, rot: number | V3 = 0): void {
  b.at(p, rot, () => {
    draw(b, 'paint', [cy(0, 0.72, 0, 0.36, 1.3, 'y', 22), cy(0, 0.08, 0, 0.42, 0.16, 'y', 22), cy(0, 1.4, 0, 0.43, 0.1, 'y', 22), sp(0, 1.43, 0, [0.4, 0.16, 0.4], 18)], 0x4fa392);
    draw(b, 'paint', [bx(0, 1.18, 0.33, 0.36, 0.05, 0.1), bx(0, 0.92, 0.35, 0.24, 0.2, 0.03)], INK, true);
    draw(b, 'paint', [bx(0, 0.92, 0.355, 0.2, 0.16, 0.035)], CREAM, true);
    b.collider({ t: 'cyl', r: 0.41, hh: 0.77 }, [0, 0.77, 0], 0, 'metal');
  });
}
export function phoneBox(b: Builder, p: V3, yaw = 0): void {
  b.at(p, yaw, () => {
    const w = 1.5, h = 2.5;
    draw(b, 'paint', [cb(0, 0.12, 0, w, 0.24, w, 0.04), cb(0, h - 0.18, 0, w + 0.06, 0.36, w + 0.06, 0.06), cb(0, h + 0.02, 0, w - 0.2, 0.12, w - 0.2, 0.04), ...[-1, 1].flatMap((x) => [-1, 1].map((z) => cb(x * (w / 2 - 0.07), h / 2, z * (w / 2 - 0.07), 0.14, h, 0.14, 0.03))),
      ...[-1, 1].flatMap((s) => [0.75, 1.22, 1.7].flatMap((y) => [bx(s * (w / 2 - 0.06), y, 0, 0.05, 0.05, w - 0.2), bx(0, y, s * (w / 2 - 0.06), w - 0.2, 0.05, 0.05)])), ...[-1, 1].flatMap((s) => [bx(s * (w / 2 - 0.06), 1.2, 0, 0.05, 1.9, 0.05), bx(0, 1.2, s * (w / 2 - 0.06), 0.05, 1.9, 0.05)])], 0x5cae9c);
    draw(b, 'glass', [bx(0, 1.25, 0, w - 0.2, 1.9, w - 0.2)], 0xbfe8e4);
    draw(b, 'glow', [...[0, 180].map((a): Part => { const g = fuse(letters('PHONE', 0.13, 0.028)); return [g, mat4([0, 0, 0], [0, a, 0]).multiply(mat4([0, h - 0.27, w / 2 + 0.04]))]; })], 0xffe9b8, true);
    draw(b, 'paint', [cb(0, 1.35, -0.45, 0.4, 0.6, 0.2), cy(-0.12, 1.4, -0.32, 0.04, 0.3)], INK, true);
    b.light([0, 1.9, 0], WARM, 1.2, 0.5);
    block(b, [0, (h + 0.08) / 2, 0], [w, h + 0.08, w], 'metal');
  });
}
/** Street tree: trunk and a crown of leaf clumps. The crown catches falling players gently. */
export function tree(b: Builder, h: number, r: number, seed: number, tint = 0x9fc27a, soft = true): void {
  draw(b, 'beam', [bar([0, 0, 0], [0.1, h * 0.55, 0.05], 0.2, 10, 0.8), bar([0.1, h * 0.54, 0.05], [-0.05, h, 0], 0.16, 10, 0.6), bar([0.08, h * 0.6, 0.05], [0.8, h * 0.95, 0.3], 0.09, 8, 0.6), bar([0.05, h * 0.7, 0.05], [-0.7, h * 1.02, -0.4], 0.08, 8, 0.6)], 0x8a7058);
  const at: V3[] = [[0, h + r * 0.35, 0], [r * 0.62, h, r * 0.2], [-r * 0.55, h + 0.1, -r * 0.35], [0.1, h - 0.1, r * 0.62], [-0.2, h + 0.15, -r * 0.7], [r * 0.3, h + r * 0.55, -r * 0.4], [-r * 0.35, h + r * 0.5, r * 0.35]];
  at.forEach((p, i) => b.mesh(lump(seed + i, 0.2, 2), 'grass', mat4(p, [i * 40, i * 70, 0], [r * 0.62, r * 0.55, r * 0.62]), { tint: i % 2 ? tint : 0xc4d890 }));
  block(b, [0.03, h / 2, 0.02], [0.34, h, 0.34], 'wood');
  if (soft) b.collider({ t: 'ball', r: r * 0.95 }, [0, h + r * 0.2, 0], 0, 'grass', { noGrab: true });
}

// ---- shops ----

/** Striped cloth awning hanging from a wall at z = 0, reaching out along +z. It bounces. */
export function awning(b: Builder, p: V3, yaw: number, w: number, out: number, tint: number, bounce = 11, drop = 0.75): void {
  b.at(p, yaw, () => {
    const n = Math.round(w / 0.42) | 1, sw = w / n, seg = 5;
    const y = (f: number) => -drop * (0.35 * f + 0.65 * f * f), a: Part[] = [], c: Part[] = [];
    for (let i = 0; i < n; i++) for (let k = 0; k < seg; k++) {
      const x = -w / 2 + sw * (i + 0.5), z0 = out * k / seg, z1 = out * (k + 1) / seg, y0 = y(k / seg), y1 = y((k + 1) / seg);
      const l = Math.hypot(z1 - z0, y1 - y0), part = bx(x, (y0 + y1) / 2 - 0.03, (z0 + z1) / 2, sw, 0.06, l + 0.02, [Math.atan2(y0 - y1, z1 - z0) * 180 / Math.PI, 0, 0]);
      (i % 2 ? c : a).push(part);
      if (k === seg - 1) (i % 2 ? c : a).push(bx(x, y1 - 0.14, out, sw, 0.26, 0.04), cy(x, y1 - 0.27, out, sw / 2, 0.04, 'z', 8));
    }
    draw(b, 'cloth', a, tint); draw(b, 'cloth', c, CREAM);
    draw(b, 'paint', [-1, 1].flatMap((s) => [bar([s * (w / 2 - 0.1), -drop - 0.5, 0], [s * (w / 2 - 0.1), y(1) - 0.08, out - 0.05], 0.03), bar([s * (w / 2 - 0.1), -0.1, 0], [s * (w / 2 - 0.1), y(1) - 0.08, out - 0.05], 0.025)]), IRON, true);
    const ang = Math.atan2(drop, out);
    b.collider({ t: 'box', h: [w / 2, 0.05, Math.hypot(drop, out) / 2] }, [0, -drop / 2 - 0.02, out / 2], [ang * 180 / Math.PI, 0, 0], 'cloth', { bounce, noGrab: true });
  });
}
/** Air conditioner on brackets, back against a wall at z = 0. The top is `h` above the origin. */
export function aircon(b: Builder, p: V3, yaw: number | V3, w = 1.3, h = 0.85, d = 0.75): void {
  b.at(p, yaw, () => {
    draw(b, 'paint', [cb(0, h / 2, d / 2 + 0.08, w, h, d, 0.05)], 0xdedccd);
    draw(b, 'paint', [cy(-w * 0.17, h * 0.5, d + 0.09, h * 0.4, 0.02, 'z', 22), ...[0, 1, 2, 3, 4].map((i) => bx(w * 0.34, h * (0.24 + i * 0.13), d + 0.085, w * 0.2, 0.03, 0.02))], 0x3a4144, true);
    draw(b, 'paint', [torus(-w * 0.17, h * 0.5, d + 0.11, h * 0.4, 0.02, undefined, 16, 4), torus(-w * 0.17, h * 0.5, d + 0.11, h * 0.24, 0.012, undefined, 10, 3), ...[0, 60, 120].map((a) => bx(-w * 0.17, h * 0.5, d + 0.11, h * 0.8, 0.02, 0.015, [0, 0, a])), ...[-1, 1].flatMap((s) => [bar([s * w * 0.36, -0.03, 0], [s * w * 0.36, -0.03, d + 0.08], 0.03, 4), bar([s * w * 0.36, -0.45, 0], [s * w * 0.36, -0.04, d], 0.025, 4)])], 0x8d9490, true);
    block(b, [0, h / 2, d / 2 + 0.04], [w, h, d + 0.08], 'metal');
  });
}

/** Balcony slab against a wall at z = 0 with its top at the origin height. `flip` hangs the railing underneath, as on the upside-down block. */
export function balcony(b: Builder, p: V3, yaw: number, w: number, d: number, tint: number, flip = false, o: { rail?: boolean; mat?: MatName } = {}): void {
  b.at(p, yaw, () => {
    b.slab([0, 0, d / 2], [w, 0.24, d], o.mat ?? STUCCO, { tint, chamfer: 0.05, surface: 'stone' });
    draw(b, STUCCO, [cb(0, -0.12, d - 0.02, w + 0.12, 0.12, 0.16, 0.03), ...[-1, 1].map((s) => cb(s * w * 0.32, -0.34, 0.3, 0.2, 0.3, 0.6, 0.04))], CREAM, true);
    if (o.rail === false) return;
    const s = flip ? -1 : 1, y0 = flip ? -0.24 : 0, H = 0.95, parts: Part[] = [];
    const run = (a: V3, c: V3) => {
      const l = Math.hypot(c[0] - a[0], c[2] - a[2]), n = Math.max(2, Math.round(l / 0.36));
      parts.push(bar([a[0], y0 + s * H, a[2]], [c[0], y0 + s * H, c[2]], 0.035, 5), bar([a[0], y0 + s * 0.12, a[2]], [c[0], y0 + s * 0.12, c[2]], 0.02, 4));
      for (let i = 0; i <= n; i++) { const f = i / n; parts.push(bar([a[0] + (c[0] - a[0]) * f, y0, a[2] + (c[2] - a[2]) * f], [a[0] + (c[0] - a[0]) * f, y0 + s * H, a[2] + (c[2] - a[2]) * f], i % 4 ? 0.014 : 0.024, 3)); }
    };
    const x = w / 2 - 0.06, z = d - 0.06;
    run([-x, 0, 0.05], [-x, 0, z]); run([-x, 0, z], [x, 0, z]); run([x, 0, z], [x, 0, 0.05]);
    draw(b, 'paint', parts, IRON, true);
  });
}
/** Flower box with a few plants; `flip` hangs it head down. */
export function planter(b: Builder, p: V3, yaw: number, w: number, seed: number, flip = false, solid = false): void {
  b.at(p, flip ? [0, yaw, 180] : yaw, () => {
    draw(b, 'paint', [cb(0, 0.14, 0, w, 0.28, 0.3, 0.03)], 0xc98a62, !solid);
    const n = Math.max(2, Math.round(w / 0.34));
    draw(b, 'grass', Array.from({ length: n }, (_, i) => put(lump(seed + i, 0.24, 1), [-w / 2 + (i + 0.5) * w / n, 0.36, 0], [0, i * 50, 0], [0.24, 0.2 + ((i * 7 + seed) % 3) * 0.05, 0.22])), 0xb6d58a, true);
    draw(b, 'paint', Array.from({ length: n * 2 }, (_, i) => sp(-w / 2 + (i + 0.5) * w / n / 2, 0.52 + ((i * 5 + seed) % 3) * 0.05, ((i * 3) % 5 - 2) * 0.05, 0.05, 6)), seed % 2 ? 0xffe08a : 0xf3f0ff, true);
    if (solid) block(b, [0, 0.14, 0], [w, 0.28, 0.3], 'wood');
  });
}
/** Neon word on a dark board, facing +z, centred on the origin. */
export function neon(b: Builder, text: string, size: number, color: number, board: V3 | null = null): void {
  if (board) b.box([0, 0, -0.12], board, 'paint', { tint: 0x1c2a30, solid: false });
  draw(b, 'glow', [...letters(text, size, size * 0.06, true)].map(([g, m]): Part => [g, new Matrix4().makeTranslation(0, -size * 0.75, 0.06).multiply(m)]), color);
  b.light([0, 0, 0.3], color, size * text.length * 0.55, 0.6);
}
/** Washing line with shirts and sheets between two points. */
export function washing(b: Builder, a: V3, c: V3, seed: number, sag = 0.4): void {
  b.cable(a, c, sag, 0.015, 0xd8d2c0);
  const l = Math.hypot(c[0] - a[0], c[2] - a[2]), n = Math.floor(l / 1.05), yaw = -Math.atan2(c[2] - a[2], c[0] - a[0]) * 180 / Math.PI;
  const cols = [CREAM, 0xe7b5a8, 0xa8d4c4, 0xf3f3ee, 0xe9cf8f, 0x9cb9cc];
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n, y = a[1] + (c[1] - a[1]) * f - sag * 4 * f * (1 - f), k = (seed + i * 3) % 4;
    b.at([a[0] + (c[0] - a[0]) * f, y, a[2] + (c[2] - a[2]) * f], [((i * 37 + seed) % 9) - 4, yaw, 0], () => {
      const parts = k === 0 ? [bx(0, -0.36, 0, 0.5, 0.72, 0.02), bx(-0.34, -0.16, 0, 0.26, 0.26, 0.02, [0, 0, 28]), bx(0.34, -0.16, 0, 0.26, 0.26, 0.02, [0, 0, -28])]
        : k === 1 ? [bx(0, -0.55, 0, 0.86, 1.1, 0.02), bx(0, -0.05, 0, 0.86, 0.06, 0.03)] : k === 2 ? [bx(-0.13, -0.42, 0, 0.2, 0.84, 0.02, [0, 0, -3]), bx(0.13, -0.42, 0, 0.2, 0.84, 0.02, [0, 0, 3]), bx(0, -0.08, 0, 0.46, 0.18, 0.025)] : [bx(-0.18, -0.2, 0, 0.13, 0.4, 0.02), bx(-0.13, -0.38, 0, 0.22, 0.1, 0.02), bx(0.22, -0.2, 0, 0.13, 0.4, 0.02), bx(0.27, -0.38, 0, 0.22, 0.1, 0.02)];
      draw(b, 'cloth', parts, cols[(seed * 2 + i) % cols.length], true);
    });
  }
}
/** Chimney stack with clay pots. */
export function chimney(b: Builder, p: V3, w: number, d: number, h: number, pots: number, tint = BRICK): void {
  b.at(p, 0, () => {
    // Cut into blocks wider than tall, so that the brick courses lie level.
    const n = Math.ceil(h / (w * 0.95)); for (let i = 0; i < n; i++) b.slab([0, h * (i + 1) / n, 0], [w, h / n, d], 'brick', { tint: tint === BRICK ? 0xffffff : tint, chamfer: 0.01 });
    b.slab([0, h + 0.16, 0], [w + 0.24, 0.2, d + 0.24], 'concrete', { tint: CREAM });
    for (let i = 0; i < pots; i++) {
      const x = pots === 1 ? 0 : -w / 2 + 0.35 + i * (w - 0.7) / (pots - 1);
      draw(b, 'paint', [cy(x, h + 0.42, 0, 0.2, 0.55, 'y', 14, 0.8), torus(x, h + 0.7, 0, 0.17, 0.045, [90, 0, 0], 14, 6)], 0xc97b55);
      block(b, [x, h + 0.44, 0], [0.32, 0.56, 0.32], 'stone', 0, { noGrab: true });
    }
  });
}
