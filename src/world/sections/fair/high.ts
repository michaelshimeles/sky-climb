// Second half: the tightrope over its net, the big wheel, paper lanterns, two wagons, candy floss, a barbell, a teacup and the helter-skelter.
import { Matrix4, Vector3 } from 'three';
import type { V3 } from '../../../shared/types.ts';
import { basis, type Builder } from '../../builder.ts';
import { SECTIONS } from '../../index.ts';
import { Batch, finish, lathe, once } from '../marble/forms.ts';
import {
  at, balloons, barbell, bulbs, bunting, candyFloss, canopy, CREAM, DARK, deck, GOLD, gores, lampPost, lantern, line, mast, P, PINK, PLUM, popcornCart, ring, sign, TEAL, teacup, wagon, WHEEL, wheelCar, wheelFrame, wheelRim, WOOD, Y0, rod, globe,
} from './parts.ts';

const D = Math.PI / 180;
/** Builds along the line from a to c: origin at a, +z toward c. */
const along = (b: Builder, a: V3, c: V3, fn: (len: number) => void) => b.at(a, Math.atan2(c[0] - a[0], c[2] - a[2]) / D, () => fn(Math.hypot(c[0] - a[0], c[2] - a[2])));
const W = (x: number, y: number, z: number): V3 => [x, Y0 + y, z];

export function high(b: Builder): void {
  tightrope(b);
  bigWheel(b);
  lanternsAndWagons(b);
  sweets(b);
  helter(b);
}

function tightrope(b: Builder): void {
  const A = P(400.2, 41, 50.15), B = P(415.6, 40.2, 49.7);
  // Webbing pulled tight, with a white edge so that the eye finds it.
  const mid: V3 = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2 - 0.22, (A[2] + B[2]) / 2];
  for (const [p, q] of [[A, mid], [mid, B]] as const) { b.plank(p, q, 0.36, 0.07, 'cloth', { tint: CREAM, chamfer: 0.01 }); b.plank([p[0], p[1] + 0.006, p[2]], [q[0], q[1] + 0.006, q[2]], 0.16, 0.07, 'cloth', { tint: PLUM, solid: false, chamfer: 0.01 }); }
  const f = (t: number): V3 => (t < 0.5 ? [A[0] + (mid[0] - A[0]) * t * 2, A[1] + (mid[1] - A[1]) * t * 2, A[2] + (mid[2] - A[2]) * t * 2] : [mid[0] + (B[0] - mid[0]) * (t * 2 - 1), mid[1] + (B[1] - mid[1]) * (t * 2 - 1), mid[2] + (B[2] - mid[2]) * (t * 2 - 1)]);
  b.way(f(0.12), { note: 'tightrope', tol: 0.35 }); b.way(f(0.5), { tol: 0.35 }); b.way(f(0.93), { tol: 0.4 });
  for (const t of [0.22, 0.4, 0.6, 0.78]) { const p = f(t); b.cable([p[0], p[1] - 0.07, p[2]], [p[0], p[1] - 0.8, p[2]], 0, 0.01, 0x241a22); b.ball([p[0], p[1] - 1.0, p[2]], 0.22, 'glow', { tint: 0xe07a30, solid: false }); }
  // Net underneath. It gives you back, a little to the side of where you wanted to be.
  at(b, 408, 40.6, 43.4, () => {
    const w = 7, d = 9.5, g = new Batch(), bar = once('netbar', () => lathe([[0.018, 0], [0.018, 1]], 4));
    for (let i = 0; i <= 14; i++) g.add(bar, [(i / 14 - 0.5) * w, 0, -d / 2], [90, 0, 0], [1, d, 1]);
    for (let i = 0; i <= 19; i++) g.add(bar, [-w / 2, 0, (i / 19 - 0.5) * d], [0, 0, -90], [1, w, 1]);
    b.mesh(g.build(), 'paint', new Matrix4(), { tint: 0xe8dcc0 });
    b.collider({ t: 'box', h: [w / 2, 0.06, d / 2] }, [0, -0.05, 0], 0, 'cloth', { bounce: 9 });
    for (const s of [-1, 1]) { rod(b, [s * w / 2, 0, -d / 2], [s * w / 2, 0, d / 2], 0.07, 'paint', { tint: TEAL }); rod(b, [-w / 2, 0, s * d / 2], [w / 2, 0, s * d / 2], 0.07, 'paint', { tint: TEAL }); }
    for (const x of [-1, 1]) for (const z of [-1, 1]) { rod(b, [x * w / 2, 1.1, z * d / 2], [x * w / 2, -2.6, z * d / 2], 0.09, 'paint', { tint: CREAM, solid: false }); globe(b, [x * w / 2, 1.24, z * d / 2], 0.14, 0xffc070); }
  });
  at(b, 416.4, 40.1, 49.7, () => {
    b.slab([0, 0, 0], [2, 0.16, 2], 'planks', { tint: 0xe9cdb4 }); b.slab([0, -0.16, 0], [2.1, 0.16, 2.1], 'paint', { tint: TEAL }); b.at([0, -0.3, 0], 0, () => mast(b, 10.7, 0.15));
    bulbs(b, [-1, 1].flatMap((s) => line([-1, -0.24, s * 1.07], [1, -0.24, s * 1.07], 6)), 0.055);
    b.way([0, 0, 0], { note: 'pole platform' });
  });
}

function bigWheel(b: Builder): void {
  const { R, cars, period, hang, out } = WHEEL, cy = 63;
  at(b, 437.4, 34, cy, () => {
    b.mover('wheel', [0, 0, 0], { k: 'spin', axis: [1, 0, 0], period }, () => wheelRim(b));
    for (let i = 0; i < cars; i++) b.mover(`car${i}`, [out, 0, 0], { k: 'orbit', axis: 'x', radius: R, period, phase: i / cars }, () => wheelCar(b, i));
    wheelFrame(b);
    // Boarding stage on the way up, leaving stage past the top. Both stand beside the ring of cars, a short step away.
    const a0 = 226 * D, z0 = Math.sin(a0) * R, y0 = Math.cos(a0) * R - hang;
    b.at([out + 3.3, y0, z0 - 0.4], 0, () => {
      deck(b, 3, 4.6); b.trigger('view', [0, 0, 0], 4, 'fair-view'); b.trigger('hard', [0, 0, -1.5], 3, 'fair-hard');
      b.way([0.2, 0, -1.4], { note: 'wheel, boarding stage' }); b.way([-0.6, 0, 0.3], { tol: 0.5 });
      lampPost(b, [1.3, 0, 2.0], 2.8, 0.8);
      b.at([1.2, 0, -2.0], 0, () => { rod(b, [0, 0, 0], [0, 1.9, 0], 0.05, 'paint', { tint: DARK, solid: false }); b.box([0, 2.0, 0], [1.5, 0.5, 0.08], 'paint', { tint: PLUM, solid: false }); b.at([0, 2.0, -0.07], 180, () => { sign(b, 'UP', 0.32, 0xffc36a); }); });
    });
    // The nodes hang in the air where a car will pass; whoever stands in one is carried through them.
    for (const a of [236, 268, 300, 332, 352]) b.way([out, Math.cos(a * D) * R - hang, Math.sin(a * D) * R], { note: 'wheel car', tol: 1, via: a > 240 ? 'walk' : undefined });
    const a1 = 11 * D;
    b.at([out + 3.35, Math.cos(a1) * R - hang, Math.sin(a1) * R + 0.8], 0, () => {
      deck(b, 3.1, 5); lampPost(b, [1.35, 0, -2.2], 2.8, 0.8); b.way([-0.4, 0, -0.4], { note: 'wheel, top stage', tol: 1 }); b.way([0, 0, 1.6]);
      for (const s of [-1, 1]) b.at([s * 1.4, -0.3, 2.3], 0, () => balloons(b, 7, 4.4, 1.2, 0.55));
    });
  });
}

function lanternsAndWagons(b: Builder): void {
  const spots: [number, number, number, number, boolean][] = [[-1.2, 74.3, 38.9, 1.08, false], [-5.7, 75.3, 37, 1.0, true], [-9.9, 76.3, 34.1, 1.08, false], [-13.4, 77.2, 30.4, 1.0, true]];
  const tints = [0x9a4a16, 0x8a2f50, 0x99601a, 0x2d6f62];
  spots.forEach(([x, y, z, r, moves], i) => {
    if (moves) { const id = b.mover(`lantern${i}`, W(x, y, z), { k: 'bob', amp: [0, 0.35, 0], period: 4.6 + i * 0.4, phase: i * 0.3 }, () => lantern(b, r, tints[i]!)); b.way([0, 0, 0], { on: id, note: 'paper lantern', tol: 0.6 }); }
    else { b.at(W(x, y, z), 0, () => lantern(b, r, tints[i]!)); b.way(W(x, y, z), { note: 'paper lantern', tol: 0.6 }); }
    b.light(W(x, y - 0.9, z), [0xff9a4a, 0xff7fa6, 0xffb04a, 0x7fe6cf][i]!, 1.5, 0.7);
  });
  const hung = (a: V3, c: V3, tint: number, name: string) => along(b, a, c, (len) => b.at([0, 0, len / 2], 0, () => {
    wagon(b, len, tint);
    b.way([0, 0.03, -len / 2 + 0.6], { note: name }); b.way([0, 0.03, len / 2 - 0.5]);
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.at([x * 1.25, -0.6, z * (len / 2 + 0.1)], 0, () => { b.cable([0, 0, 0], [x * 1.5, 3.6, z * 0.6], 0, 0.011, 0xd8cbb8); b.at([x * 1.5, 3.6, z * 0.6], 0, () => balloons(b, 6, 1.6, 0.9, 0.55)); });
  }));
  hung(W(-15.6, 78.3, 26.4), W(-18.2, 78.3, 19.7), TEAL, 'wagon roof');
  hung(W(-19.4, 79.5, 16.4), W(-18.9, 79.5, 9.4), PLUM, 'second wagon');
  bunting(b, W(-17.4, 81.6, 19.0), W(-20.4, 82.8, 16.6), 0.3);
}

function sweets(b: Builder): void {
  b.at(W(-17.3, 79.5, 4.9), 0, () => { candyFloss(b, 1.55, 11); b.way([0, 0, 0], { via: 'bounce', note: 'candy floss', tol: 1 }); });
  b.at(W(-21.8, 77, 2.2), 0, () => candyFloss(b, 1.2, 11, 0x9fd4cf));
  // Sweet stall roof: striped, flat, with a sign.
  along(b, W(-14.4, 83.3, -1.4), W(-12, 83.3, -4.6), () => {
    for (let i = 0; i < 8; i++) b.slab([(i + 0.5) * 0.4 - 1.6, 0, 0], [0.4, 0.14, 3], 'cloth', { tint: i % 2 ? PINK : CREAM, solid: false, chamfer: 0.01 });
    b.collider({ t: 'box', h: [1.6, 0.07, 1.5] }, [0, -0.07, 0], 0, 'cloth'); b.slab([0, -0.14, 0], [3.1, 0.12, 2.9], 'paint', { tint: GOLD });
    for (const x of [-1, 1]) for (const z of [-1, 1]) rod(b, [x * 1.45, -0.2, z * 1.35], [x * 1.45, -2.9, z * 1.35], 0.055, 'paint', { tint: CREAM, solid: false });
    b.slab([0, -1.9, -0.7], [3, 0.1, 1.2], 'finewood', { tint: WOOD, solid: false }); b.slab([0, -2.0, -0.7], [2.9, 0.9, 1.05], 'paint', { tint: TEAL, solid: false }); b.slab([0, -2.9, 0], [3.4, 0.2, 3.3], 'planks', { tint: 0xd9b9a0 });
    for (let i = 0; i < 7; i++) { b.ball([-1.2 + i * 0.4, -1.72, -0.8 + (i % 2) * 0.25], 0.15, 'plastic', { tint: [PINK, 0xffc15a, 0x9fd4cf, 0xb58ac0][i % 4]!, solid: false, detail: true }); rod(b, [-1.2 + i * 0.4, -1.9, -0.8 + (i % 2) * 0.25], [-1.2 + i * 0.4, -1.75, -0.8 + (i % 2) * 0.25], 0.02, 'paper', { solid: false, detail: true }); }
    bulbs(b, [-1, 1].flatMap((s) => line([-1.6, -0.2, s * 1.52], [1.6, -0.2, s * 1.52], 11)), 0.055); b.box([0, -0.5, -1.5], [2.4, 0.5, 0.06], 'paint', { tint: DARK, solid: false }); b.at([0, -0.5, -1.55], 180, () => { sign(b, 'FUDGE', 0.32, 0xffc36a); });
    b.light([0, -1.0, 0], 0xffb258, 1.1, 0.8); b.way([0, 0, 0], { note: 'sweet stall', tol: 0.9 });
  });
  // Barbell: over a weight, along the bar, over the other weight.
  along(b, W(-10.9, 83.3, -5.9), W(-4.0, 83.3, -11.7), (len) => b.at([0, 0, len / 2], 0, () => {
    const R = 1.0, bar = len - R * 3.4, top = barbell(b, bar, R), z = bar / 2 + R * 0.8;
    b.way([0, top, -z], { note: 'barbell', tol: 0.45 }); b.way([0, 0, -bar / 2 + 0.75], { tol: 0.4 }); b.way([0, 0, bar / 2 - 0.75], { tol: 0.4, note: 'barbell, far end' }); b.way([0, top, z], { tol: 0.45 });
    for (const s of [-1, 1]) b.at([0, 0.9, s * z], 0, () => { for (const x of [-1, 1]) { b.cable([x * 0.9, -1.1, 0], [x * 2.2, 3.4, 0], 0, 0.011, 0xd8cbb8); b.at([x * 2.2, 3.4, 0], 0, () => balloons(b, 5, 1.5, 0.8, 0.5)); } });
  }));
  // Teacup, slowly turning.
  b.mover('teacup', W(-0.4, 84.5, -14.6), { k: 'spin', axis: [0, 1, 0], period: 18 }, () => teacup(b, 2.1));
  b.way(W(-1.9, 84.5, -13.9), { note: 'teacup, saucer', tol: 0.6 }); b.way(W(0.6, 84.5, -16.1), { tol: 0.6 });
  const id = b.mover('cart2', W(4.9, 85.5, -18.3), { k: 'bob', amp: [0, 0.3, 0], period: 5.4, phase: 0.4 }, () => { popcornCart(b); for (const x of [-1, 1]) { rod(b, [x * 1.16, -0.05, 1.0], [x * 1.16, 1.2, 1.35], 0.02, 'paint', { tint: 0xd8cbb8, solid: false }); b.at([x * 1.16, 1.2, 1.35], 0, () => balloons(b, 7, 4.2, 1.4, 0.65)); } }, 125);
  b.way([0, 0, 0], { on: id, note: 'second cart', tol: 0.8 });
}

/** Helter-skelter: up the slide, which is not how it was meant. */
function helter(b: Builder): void {
  const C = W(15, 86.2, -22.5), H = 11.2, r = 3.2, w = 1.25, from = 152 * D, turns = 442 * D, y0 = 0.35;
  b.at(C, 0, () => {
    b.disc([0, 0, 0], 5, 0.2, 'planks', { tint: 0xe9cdb4, segs: 44 }); b.mesh(once('helterbase', () => lathe([[3.2, -1.1], [4.9, -0.75], [5.12, -0.5], [5.12, -0.12], [5.0, 0]], 44)), 'paint', new Matrix4(), { tint: TEAL, keepUv: true }); b.disc([0, -1.0, 0], 3.2, 1.2, 'darkwood', { solid: false, rBottom: 1.4 }); bulbs(b, ring(44, 5.16, -0.3), 0.065);
    // Tower in stripes.
    const prof: [number, number][] = [[2.5, 0], [2.42, H * 0.3], [2.3, H * 0.65], [2.2, H]], [a, c] = once('helterwall', () => gores(prof, 18));
    b.mesh(a, 'cloth', new Matrix4(), { tint: CREAM, keepUv: true }); b.mesh(c, 'cloth', new Matrix4(), { tint: TEAL, keepUv: true }); b.collider({ t: 'cyl', r: 2.38, hh: H / 2 }, [0, H / 2, 0], 0, 'wood', { noGrab: true });
    for (const [q, y] of [[260, 3.4], [80, 6.0], [330, 8.6], [190, 9.4]] as const) { const x = Math.cos(q * D), z = Math.sin(q * D), k = 2.5 - (0.3 * y) / H; b.box([x * (k + 0.03), y, z * (k + 0.03)], [0.14, 0.95, 0.62], 'glow', { rot: -q, tint: 0x9a5a20, solid: false }); b.box([x * k, y, z * k], [0.14, 1.15, 0.82], 'paint', { rot: -q, tint: GOLD, solid: false }); }
    // Slide: ribbon with a low lip. A stretch is missing.
    const n = 60, p = (i: number, off = 0, up = 0): V3 => { const f = i / n, q = from + turns * f; return [Math.cos(q) * (r + off), y0 + (H - y0) * f + up, Math.sin(q) * (r + off)]; }, gap = [33, 38];
    const ribbon = (i0: number, i1: number) => {
      const cross: [number, number][] = [[-w / 2, -0.12], [-w / 2, 0.02], [w / 2 - 0.02, 0], [w / 2 + 0.02, 0.2], [w / 2 + 0.12, 0.2], [w / 2 + 0.1, -0.12]], pos: number[] = [], idx: number[] = [], m = cross.length;
      for (let i = i0; i <= i1; i++) for (const [x, y] of cross) pos.push(...p(i, x, y));
      for (let i = 0; i < i1 - i0; i++) for (let k = 0; k < m; k++) { const s = i * m + k, e = i * m + ((k + 1) % m); idx.push(s, s + m, e, e, s + m, e + m); }
      b.mesh(finish(pos, idx, 1.4), 'finewood', new Matrix4(), { tint: 0xffd9b0, keepUv: true });
      const pts: V3[] = []; for (let i = i0; i <= i1; i++) pts.push(p(i, w / 2 + 0.07, 0.27)); bulbs(b, pts, 0.065);
      for (let i = i0; i < i1; i++) { const A = new Vector3(...p(i)), B = new Vector3(...p(i + 1)), d = B.clone().sub(A), q = basis(d), mid = A.add(B).multiplyScalar(0.5).add(new Vector3(0, -0.1, 0).applyQuaternion(q)); b.collider({ t: 'box', h: [w / 2 + 0.05, 0.1, d.length() / 2 + 0.05] }, [mid.x, mid.y, mid.z], q, 'wood'); }
      for (let i = i0 + 2; i < i1; i += 5) { const q = p(i, w / 2 - 0.1, -0.1), e = p(i, -w / 2 - 0.1, -1.0); rod(b, q, e, 0.05, 'paint', { tint: GOLD, solid: false }); }
    };
    ribbon(0, gap[0]!); ribbon(gap[1]!, n);
    b.way([Math.cos(from - 0.42) * 4.1, 0, Math.sin(from - 0.42) * 4.1], { note: 'helter-skelter' });
    for (const i of [2, 8, 14, 20, 26, 31.6, 39.4, 45, 51, 57]) b.way(p(i), { note: 'slide', tol: 0.55 });
    // Top stage, cabin and striped hat.
// The floor leaves out the sector where the slide comes up, so that nobody hits their head.
    const s0 = (from + turns) / D - 360, s1 = 360 + 152, m = 26, pos: number[] = [], idx: number[] = [];
    for (let i = 0; i <= m; i++) { const q = (s0 + ((s1 - s0) * i) / m) * D; for (const [rr, y] of [[1.4, H - 0.16], [1.4, H], [3.75, H], [3.84, H - 0.05], [3.84, H - 0.22], [3.6, H - 0.3]] as const) pos.push(Math.cos(q) * rr, y, Math.sin(q) * rr); }
    for (let i = 0; i < m; i++) for (let k = 0; k < 6; k++) { const s = i * 6 + k, e = i * 6 + ((k + 1) % 6); idx.push(s, e, s + 6, e, e + 6, s + 6); }
    for (const e of [0, m]) for (let k = 1; k < 5; k++) { const s = e * 6; if (e) idx.push(s, s + k, s + k + 1); else idx.push(s, s + k + 1, s + k); }
    b.mesh(finish(pos, idx, 1.6, { flat: true }), 'planks', new Matrix4(), { tint: 0xe9cdb4, keepUv: true });
    for (let i = 0; i < 13; i++) { const q = s0 + ((s1 - s0) * (i + 0.5)) / 13, w = ((s1 - s0) / 13) * D; b.collider({ t: 'box', h: [1.17, 0.12, Math.tan(w / 2) * 3.78] }, [Math.cos(q * D) * 2.6, H - 0.12, Math.sin(q * D) * 2.6], -q, 'wood'); }
    bulbs(b, Array.from({ length: 28 }, (_, i) => { const q = (s0 + ((s1 - s0) * i) / 27) * D; return [Math.cos(q) * 3.9, H - 0.13, Math.sin(q) * 3.9] as V3; }), 0.065);
b.disc([0, H + 1.95, 0], 1.45, 1.95, 'paint', { tint: CREAM, segs: 20 }); for (let i = 0; i < 8; i++) { const q = i * 45 * D; b.box([Math.cos(q) * 1.45, H + 1.0, Math.sin(q) * 1.45], [0.06, 1.0, 0.5], 'glow', { rot: -i * 45, tint: 0x9a5a20, solid: false }); }
    canopy(b, 2.0, 1.4, 16, { y: H + 1.95, valance: 0.3, solid: false }); bulbs(b, ring(24, 2.02, H + 1.97), 0.065); globe(b, [0, H + 3.4, 0], 0.16);
    b.light([0, H + 1.7, 2.3], 0xffb258, 1.6, 0.9); b.light([0, 1.8, 3.6], 0xffb258, 1.3, 0.8); b.light([-3.6, 5.5, 0], 0xffb258, 1.2, 0.7);
for (const q of [s0 + 9, s0 + 62, s0 + 112, s0 + 146]) b.way([Math.cos(q * D) * 3.05, H, Math.sin(q * D) * 3.05], { note: 'helter-skelter, top', tol: 0.6 });
  });

  // ---- last hops ----
  const hops: [number, number, number, number, number][] = [[22.6, 97.9, -19.4, 1.05, 0x9a4a16], [26.7, 98.7, -17.3, 0.95, 0x2d6f62], [30.6, 99.3, -15.8, 1.0, 0x8a2f50]];
  for (const [i, [x, y, z, s, t]] of hops.entries()) {
    if (i === 1) { const id = b.mover('lastlantern', W(x, y, z), { k: 'bob', amp: [0, 0.3, 0], period: 5 }, () => lantern(b, s, t)); b.way([0, 0, 0], { on: id, note: 'paper lantern', tol: 0.6 }); }
    else { b.at(W(x, y, z), 0, () => lantern(b, s, t)); b.way(W(x, y, z), { note: 'paper lantern', tol: 0.6 }); }
    b.light(W(x, y - 0.9, z), [0xff9a4a, 0x7fe6cf, 0xff7fa6][i]!, 1.5, 0.6);
  }
  const exit = SECTIONS.find((s) => s.id === 'escapement')!.entry;
  b.at(exit, 0, () => {
    deck(b, 4.6, 4.6, { trim: [CREAM, PLUM] }); b.way([0, 0, 0], { note: 'exit' });
    for (const [x, z] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) b.at([x * 2.2, -0.3, z * 2.2], 0, () => { rod(b, [0, 0, 0], [0, 1.0, 0], 0.05, 'paint', { tint: GOLD, solid: false }); globe(b, [0, 1.12, 0], 0.14, 0xffc070); });
  });
}
