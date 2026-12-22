// A house front lying on its back, two houses with awnings and a fire escape, and the garden on the second roof.
import type { V3 } from '../../../shared/types.ts';
import type { Builder } from '../../builder.ts';
import { bar, block, bx, cb, cy, draw, letters, clod, lump, mat4, polar, put, ring, sp, torus, type Part } from './kit.ts';
import { aircon, awning, balcony, bench, chimney, CREAM, CYAN, INK, IRON, MINT, neon, PINK, planter, STUCCO, tree, washing } from './furniture.ts';
import { frameGeom, front, house } from './facade.ts';

/** A house front that fell over backwards. The windows are holes now. */
export function floorFront(b: Builder): void {
  b.at(polar(122, 44, 429.6), [-8, -122, 0], () => {
    // In here z runs along the climb, y is up, and the front lies in y = 0.
    const lay = (z: number, fn: () => void) => b.at([0, 0, z], [-90, 180, 0], fn);
    const W = 10.2, FH = 3.2, wall = { w: W, bays: 3, fh: FH, win: [1.6, 1.9] as [number, number], sill: 0.75, mat: STUCCO, tint: PINK, deep: 0.5, open: true, solid: true };
    lay(-9.8, () => {
      front(b, { ...wall, floors: 2, shutters: 0x5f9c8c });
      // Broken edge toward the gap.
      draw(b, STUCCO, Array.from({ length: 10 }, (_, i) => cb(-4.6 + i * 1.02, 6.4 + ((i * 7) % 4) * 0.07, -0.26, 0.9, 0.3 + ((i * 5) % 3) * 0.14, 0.42, 0.07, [0, 0, ((i * 13) % 9) * 4 - 16])), PINK, true);
    });
    // Sashes that swung open and now stand up.
    for (const [x, z, a] of [[2.55, -7.95, 12], [-0.85, -4.7, -8], [-4.25, -7.95, 5]] as const) b.at([x, 0.5, z], [0, 90, a], () => { b.mesh(frameGeom(1.8, 1.0, 0.09, 0.07), 'paint', mat4([0, 0, 0]), { tint: CREAM, detail: true }); draw(b, 'glass', [bx(0, 0, 0, 1.6, 0.8, 0.02)], 0xcfeaf0); });
    // A balcony is a wall to climb over.
    b.at([1.7, 0, -5.2], [-90, 180, 0], () => { b.box([0, 0, 0.62], [3.0, 0.24, 1.24], STUCCO, { tint: CREAM, chamfer: 0.05, surface: 'stone' }); draw(b, STUCCO, [-1, 1].map((s) => cb(s * 1.1, -0.26, 0.32, 0.2, 0.3, 0.6, 0.04)), CREAM, true); planter(b, [-0.75, 0.12, 1.0], 180, 1.2, 4); });
    b.way([1.7, 0.02, -8.6], { note: 'fallen front', tol: 0.8 });
    b.way([1.5, 1.24, -5.2], { tol: 0.5, note: 'balcony' });
    
    // Loose window frames, drifting apart.
    const frame = (p: V3, w: number, l: number, rot: V3, glassy: number) => b.at(p, rot, () => {
      const t = 0.36, h = 0.3;
      for (const s of [-1, 1]) { b.slab([s * (w - t) / 2, 0, 0], [t, h, l], 'paint', { tint: CREAM, chamfer: 0.04, surface: 'wood' }); b.slab([0, 0, s * (l - t) / 2], [w - t * 2, h, t], 'paint', { tint: CREAM, chamfer: 0.04, surface: 'wood' }); }
      draw(b, 'paint', [bx(0, -0.14, 0, 0.09, 0.09, l - t), bx(0, -0.14, l * 0.1, w - t, 0.09, 0.09)], CREAM, true);
      draw(b, STUCCO, [cb(w * 0.3, -0.36, l * 0.42, w * 0.5, 0.4, 0.5, 0.12), cb(-w * 0.42, -0.34, -l * 0.3, 0.4, 0.36, l * 0.34, 0.1)], PINK, true);
      if (glassy) draw(b, 'glass', [bx(glassy * w * 0.21, -0.12, -l * 0.17, w * 0.38, 0.02, l * 0.5)], 0xcfeaf0);
    });
    frame([1.1, 0.35, -0.9], 2.7, 2.9, [0, 14, 3], 1);
    frame([-1.9, 0.85, 1.7], 2.5, 3.0, [2, -20, -4], -1);
    frame([1.2, 1.35, 3.6], 2.6, 2.8, [-3, 9, 2], 1);
    b.way([0.95, 0.38, -2.15], { tol: 0.4, note: 'window frame' }); b.way([-0.2, 0.3, -1.0], { tol: 0.45 });
    b.way([-0.95, 0.82, 1.15], { tol: 0.45, note: 'window frame' });
    b.way([-0.2, 1.33, 3.65], { tol: 0.45, note: 'window frame' }); b.way([1.35, 1.42, 4.85], { tol: 0.45 });
    // Upper floors with a door, still attached to each other.
    lay(6.7, () => {
      front(b, { ...wall, floors: 1, skip: (i) => i === 0 });
      draw(b, STUCCO, [cb(0, 3.35, -0.2, W + 0.4, 0.34, 0.6, 0.06), ...Array.from({ length: 12 }, (_, i) => cb(-4.7 + i * 0.855, 3.08, 0.08, 0.3, 0.24, 0.3, 0.03))], CREAM);
      aircon(b, [3.45, 0.9, 0], 0, 1.2, 0.8, 0.6);
    });
    block(b, [0, -0.2, 6.7 + 3.35], [W + 0.4, 0.6, 0.34], 'stone');
    b.way([1.7, 0.12, 9.2], { tol: 0.7 });
    draw(b, 'paint', [bar([-4.4, 0.05, 10.1], [-4.4, 0.05, 6.8], 0.06, 8), bar([4.7, 0.06, -3.6], [4.7, 0.06, -9.7], 0.06, 8)], IRON, true);
  });
}

/** Zigzag stair on a wall at z = 0, coming out along +z. Landings at the given heights, flights between them. */
function fireEscape(b: Builder, w: number, levels: number[], d = 1.15): void {
  const L = 1.5;
  levels.forEach((y, i) => {
    const s = i % 2 ? 1 : -1;
    b.slab([0, y, d * 0.55], [w, 0.08, d * 1.1], 'plate', { tint: 0x8fa5a2 });
    draw(b, 'paint', [bar([-w / 2, y - 0.04, 0], [-w / 2, y - 0.7, 0], 0.03), bar([-w / 2, y - 0.65, 0], [-w / 2, y - 0.05, d], 0.03), bar([w / 2, y - 0.65, 0], [w / 2, y - 0.05, d], 0.03), cb(0, y - 0.05, d * 1.12, w, 0.12, 0.05, 0.01)], IRON, true);
    const up = levels[i + 1];
    if (up !== undefined) {
      const x0 = -s * (w / 2 - L + 0.3), x1 = s * (w / 2 - 0.25);
      b.stairs([x0, y, d * 1.55], [x1, up, d * 1.55], 0.85, 'plate', { tint: 0x9fb2ae, open: true });
      for (const k of [-1, 1]) draw(b, 'paint', [bar([x0, y - 0.1, d * 1.55 + k * 0.45], [x1, up - 0.1, d * 1.55 + k * 0.45], 0.05, 4), ...(k > 0 ? [bar([x0, y + 0.9, d * 1.55 + k * 0.45], [x1, up + 0.9, d * 1.55 + k * 0.45], 0.025, 5), ...[0, 0.33, 0.66, 1].map((f) => bar([x0 + (x1 - x0) * f, y + (up - y) * f - 0.1, d * 1.55 + 0.45], [x0 + (x1 - x0) * f, y + (up - y) * f + 0.9, d * 1.55 + 0.45], 0.018, 4))] : [])], IRON);
      // Little bridges from the landings to the stair foot and head.
      b.slab([x0 - s * 0.45, y, d * 1.4], [0.95, 0.08, d * 1.3], 'plate', { tint: 0x8fa5a2 });
      b.slab([x1 + s * 0.42, up, d * 1.4], [0.9, 0.08, d * 1.3], 'plate', { tint: 0x8fa5a2 });
    }
  });
}

export const GARDEN = { a: 168, r: 40, y: 446.4, half: 5.5 };
export function houses(b: Builder): void {
  // The café: brick, four floors, a striped awning that throws you to the first balcony.
  ring(b, 145.5, 43.5, 427, () => {
    const W = 8.4, D = 6, fz = -D / 2;
    house(b, W, D, { bays: [3, 2], floors: 3, fh: 3.2, mat: 'brick', trim: CREAM, lit: 0.55, sill: 0.85, skip: (i, f) => f === 0 && i === 1 });
    block(b, [0, 4.8, 0], [W, 9.6, D], 'stone');
    b.slab([0, 9.86, 0], [W + 0.7, 0.3, D + 0.7], 'concrete', { tint: CREAM, chamfer: 0.06 });
    draw(b, STUCCO, Array.from({ length: 11 }, (_, i) => bx(-3.8 + i * 0.76, 9.44, fz - 0.14, 0.2, 0.36, 0.28)), CREAM, true);
    b.slab([0, 0, 0], [W + 2.4, 0.4, D + 2.6], 'concrete', { tint: 0xfff0d8 });
    draw(b, 'dirt', [put(clod(21), [0, -0.38, 0], undefined, [4.8, 2.8, 3.8])], 0xcdb8a0);
    b.at([0, 0, fz], 180, () => {
      // Shop front below, awning above it.
      awning(b, [1.9, 4.95, 0], 0, 3.9, 2.3, 0x5fae9a, 11, 0.8);
      draw(b, 'paint', [cb(1.9, 5.35, 0.08, 3.9, 0.62, 0.14, 0.03)], 0x24504a); draw(b, 'paint', letters('BREAD', 0.36, 0.09).map(([g, m]): Part => [g, mat4([1.9, 5.08, 0.18]).multiply(m)]), CREAM);
      balcony(b, [-2.3, 7.75, 0], 0, 3.4, 1.6, 0xffffff, false, { rail: false });
      // Railing left open where people land.
      draw(b, 'paint', [bar([-3.95, 7.75, 0.05], [-3.95, 8.7, 0.05], 0.025), bar([-3.95, 8.7, 0.05], [-3.95, 8.7, 1.5], 0.035), bar([-3.95, 7.75, 1.5], [-3.95, 8.7, 1.5], 0.03), ...[0.3, 0.55, 0.8, 1.05, 1.3].map((z) => bar([-3.95, 7.75, z], [-3.95, 8.7, z], 0.014, 4))], IRON, true);
      planter(b, [-3.3, 7.75, 1.3], 0, 1.0, 2, false, true);
      aircon(b, [3.3, 7.3, 0], 0, 1.2, 0.8, 0.6);
    });
    // Way: off the fallen front onto the awning, up to the balcony, over the roof edge.
    b.way([-1.9, 4.5, fz - 1.25], { via: 'bounce', tol: 0.9, note: 'bread awning' });
    b.way([2.0, 7.77, fz - 0.9], { tol: 0.8, note: 'café balcony' });
    b.way([1.6, 9.88, fz + 0.4], { tol: 0.9, note: 'café roof' });
    chimney(b, [-2.8, 9.86, 1.4], 1.6, 0.9, 1.7, 2);
    // Tar paper, a skylight, a pigeon.
    b.box([1.9, 10.02, 1.6], [2.0, 0.34, 1.4], 'paint', { tint: IRON }); draw(b, 'glow', [bx(1.9, 10.2, 1.6, 1.8, 0.02, 1.2)], 0xb0783a); draw(b, 'paint', [bx(1.9, 10.22, 1.6, 0.06, 0.05, 1.2), bx(1.9, 10.22, 1.6, 1.8, 0.05, 0.06)], IRON, true);
    pigeon(b, [-2.8, 11.78, 1.0], 40); pigeon(b, [3.6, 9.88, -2.7], 160);
    b.way([-0.6, 9.88, 2.7], { tol: 0.7 });
  });

  // The mint house with a fire escape and a garden on the roof.
  ring(b, GARDEN.a, GARDEN.r, GARDEN.y, () => {
    const W = 11, D = 11, H = 14.4, fz = -D / 2;
    b.at([0, -H - 0.4, 0], 0, () => house(b, W, D, { bays: [3, 3], floors: 4, fh: 3.6, win: [1.5, 2.0], sill: 0.8, mat: STUCCO, tint: MINT, trim: CREAM, lit: 0.45, shutters: 0xd98f7e }));
    block(b, [0, -H / 2 - 0.4, 0], [W, H, D], 'stone');
    b.slab([0, -H - 0.4, 0], [W + 2, 0.5, D + 2], 'concrete', { tint: 0xfff0d8 }); draw(b, 'dirt', [put(clod(31, 2), [0, -H - 0.88, 0], undefined, [5.8, 3.6, 5.8])], 0xcdb8a0);
    b.slab([0, 0, 0], [W + 0.8, 0.4, D + 0.8], 'concrete', { tint: CREAM, chamfer: 0.07 });
    draw(b, STUCCO, [0, 90, 180, 270].flatMap((a) => Array.from({ length: 13 }, (_, i): Part => { const p = bx(0, -0.55, 0.16, 0.22, 0.42, 0.3); return [p[0], mat4([0, 0, 0], [0, a, 0]).multiply(mat4([-4.9 + i * 0.817, 0, D / 2])).multiply(p[1])]; })), CREAM, true);
    b.at([-1.4, 0, fz], 180, () => {
      fireEscape(b, 5.4, [-9.4, -6.2]);
      awning(b, [-5.2, -6.4, 0], 0, 3.2, 2.3, 0xe29a86, 14, 0.7);
    });
    b.at([-5.0, 0, fz], 180, () => { b.at([0, -4.2, 0.9], 90, () => { neon(b, 'CAFE', 0.6, CYAN, [3.6, 1.2, 0.16]); b.at([0, 0, -0.24], 180, () => neon(b, 'CAFE', 0.6, CYAN)); }); draw(b, 'paint', [bar([0.05, -3.5, 0], [0.05, -3.5, 2.6], 0.04), bar([0.05, -4.9, 0], [0.05, -4.9, 2.6], 0.04)], IRON, true); });
    garden(b, fz);
  });
}

export function pigeon(b: Builder, p: V3, yaw: number): void {
  b.at(p, yaw, () => {
    draw(b, 'paint', [sp(0, 0.17, 0, [0.09, 0.1, 0.16], 8), sp(0, 0.31, 0.12, 0.06, 8), bar([0, 0.2, 0.08], [0, 0.31, 0.12], 0.045), bx(0, 0.17, -0.19, 0.1, 0.03, 0.14, [15, 0, 0]), bx(0.03, 0.04, 0.02, 0.012, 0.1, 0.012), bx(-0.03, 0.04, 0.02, 0.012, 0.1, 0.012)], 0x8c97a6, true);
    draw(b, 'paint', [bx(0, 0.3, 0.19, 0.02, 0.02, 0.05)], 0xe0a040, true);
  });
}

function garden(b: Builder, fz: number): void {
  // Way up: along the stair, across the awning, over the edge.
  const X = (x: number) => -1.4 - x; // fire escape frame is turned round
  b.way([X(1.95), -9.38, fz - 1.75], { tol: 0.4, note: 'fire escape' });
  b.way([X(-2.75), -6.18, fz - 1.75], { tol: 0.5, note: 'upper landing' });
  b.way([X(-5.1), -6.8, fz - 1.3], { via: 'bounce', tol: 0.9, note: 'pink awning' });
  b.way([X(-4.2), 0.02, fz + 0.4], { tol: 1.1, note: 'garden' });
  b.trigger('view', [0, 0, 0], 4.5, 'street-view');
  // Lawn, beds, trees.
  b.slab([0.6, 0.05, 0.6], [7.6, 0.1, 7.4], 'grass', { tint: 0xc8dc98, chamfer: 0.02 });
  draw(b, 'cobble', Array.from({ length: 7 }, (_, i) => cy([2.0, 1.4, 0.9, 0.6, 0.2, -0.5, -0.9][i]!, 0.1, -2.6 + i * 1.15, 0.42, 0.04, 'y', 12)), 0xe8dcc8);
  for (const [x, z, w, d, s] of [[-3.0, -0.6, 1.2, 3.4, 1], [3.9, 1.4, 1.1, 3.8, 5]] as const) {
    b.box([x, 0.26, z], [w, 0.44, d], 'planks', { tint: 0xe0c090 }); draw(b, 'dirt', [bx(x, 0.47, z, w - 0.14, 0.04, d - 0.14)], 0xb89a80);
    draw(b, 'grass', Array.from({ length: 10 }, (_, i) => put(lump(s + i, 0.25, 1), [x + (i % 2 ? 0.26 : -0.26), 0.62, z - d / 2 + 0.35 + Math.floor(i / 2) * (d - 0.7) / 4], [0, i * 40, 0], [0.26, 0.24, 0.26])), 0xa8cc80, true);
    draw(b, 'paint', Array.from({ length: 16 }, (_, i) => sp(x - w * 0.4 + ((i * 7) % 11) / 11 * w * 0.8, 0.8 + (i % 3) * 0.04, z - d * 0.44 + i * d * 0.058, 0.06, 6)), s === 1 ? 0xffd76a : 0xf2f0ff, true);
  }
  b.at([-3.6, 0, 3.6], 0, () => { b.disc([0, 0.55, 0], 0.75, 0.55, 'planks', { tint: 0xc89a70 }); b.at([0, 0.5, 0], 0, () => tree(b, 2.2, 1.35, 14)); });
  bench(b, [2.3, 0.1, 4.3], 180);
  // Pigeon loft.
  b.at([4.0, 0, -2.9], -90, () => {
    draw(b, 'paint', [-1, 1].flatMap((x) => [-1, 1].map((z) => cy(x * 0.8, 0.4, z * 0.4, 0.05, 0.8, 'y', 6))), IRON);
    b.box([0, 1.25, 0], [2.0, 0.95, 1.1], 'planks', { tint: 0xf0dcc0 }); b.box([0, 1.82, 0.02], [2.3, 0.1, 1.5], 'bluewood', { rot: [10, 0, 0] });
    draw(b, 'paint', [-0.6, 0, 0.6].flatMap((x) => [cb(x, 1.3, 0.56, 0.32, 0.42, 0.03, 0.01), cy(x, 1.51, 0.56, 0.16, 0.03, 'z', 14)]), INK, true); draw(b, 'planks', [cb(0, 1.02, 0.7, 2.0, 0.05, 0.3, 0.01)], 0xe0c090, true);
    pigeon(b, [-0.55, 1.05, 0.72], 20); pigeon(b, [0.7, 1.05, 0.7], -30); pigeon(b, [0.2, 1.92, 0], 60);
  });
  // String of bulbs over the lawn.
  const poles: V3[] = [[-4.9, 0, -3.2], [4.9, 0, -4.4], [4.9, 0, 4.9], [-4.9, 0, 4.9]];
  draw(b, 'paint', poles.map((p) => cy(p[0], 1.5, p[2], 0.05, 3, 'y', 8)), IRON); for (const p of poles) block(b, [p[0], 1.5, p[2]], [0.1, 3, 0.1], 'metal', 0, { noGrab: true });
  const bulbs: Part[] = [];
  poles.forEach((p, i) => { const q = poles[(i + 1) % 4]!; if (i === 0) return; b.cable([p[0], 2.95, p[2]], [q[0], 2.95, q[2]], 0.5, 0.014); for (let k = 1; k < 9; k++) { const f = k / 9; bulbs.push(sp(p[0] + (q[0] - p[0]) * f, 2.87 - 2 * f * (1 - f), p[2] + (q[2] - p[2]) * f, 0.075, 6)); } });
  draw(b, 'glow', bulbs, 0xffd08a, true); b.light([0, 2.4, 4.6], 0xffc787, 1.2, 0.5);
  washing(b, [-4.9, 2.3, -3.2], [-4.9, 2.3, 4.9], 5, 0.25);
  // Low rim on three sides; the route leaves through the gap in the fourth.
  for (const [p, s] of [[[-5.6, 0.3, 0.3], [0.26, 0.6, 11.0]], [[5.6, 0.3, 0.3], [0.26, 0.6, 11.0]]] as [V3, V3][]) b.box(p, s, STUCCO, { tint: CREAM, surface: 'stone' });
  draw(b, 'paint', [torus(-0.4, 0.14, 1.2, 0.5, 0.035, [90, 0, 0], 20, 6), torus(-0.4, 0.2, 1.2, 0.42, 0.035, [90, 0, 0], 20, 6)], 0x4f8f5a, true);
}
