// The upside-down apartment block: roof at the bottom, front door at the top, everything on it hanging the wrong way.
import type { V3 } from '../../../shared/types.ts';
import type { Builder } from '../../builder.ts';
import { bar, block, bx, cb, cy, draw, letters, lump, mat4, polar, put, sp, torus, type Part } from './kit.ts';
import { aircon, awning, balcony, bollard, car, chimney, CREAM, CYAN, INK, IRON, lamp, MINT, PINK, planter, STUCCO, tree } from './furniture.ts';
import { house } from './facade.ts';

export const BLOCK = { a: 335, r: 27, y: 453.4, h: 37.2, w: 11 };
const RECTS: Record<string, (w: number, h: number, s: number) => [number, number, number, number][]> = {
  H: (w, h, s) => [[0, 0, s, h], [w - s, 0, s, h], [s, (h - s) / 2, w - 2 * s, s]],
  O: (w, h, s) => [[0, 0, s, h], [w - s, 0, s, h], [s, 0, w - 2 * s, s], [s, h - s, w - 2 * s, s]],
  T: (w, h, s) => [[0, h - s, w, s], [(w - s) / 2, 0, s, h - s]],
  E: (w, h, s) => [[0, 0, s, h], [s, 0, w - s, s], [s, (h - s) / 2, w - s - 0.2, s], [s, h - s, w - s, s]],
  L: (w, h, s) => [[0, 0, s, h], [s, 0, w - s, s]],
};
/** Box letter with a neon line on its face (+z), hung upside down with its top edge centred on `p`. */
function signLetter(b: Builder, ch: string, p: V3, w = 1.6, h = 2.3, d = 0.85, s = 0.44): void {
  b.at([p[0], p[1] - h / 2, p[2]], [0, 0, 180], () => {
    const rects = RECTS[ch]!(w, h, s), body: Part[] = [], face: Part[] = [];
    for (const [x, y, rw, rh] of rects) {
      const c: V3 = [x - w / 2 + rw / 2, y - h / 2 + rh / 2, 0];
      body.push(cb(...c, rw + 0.01, rh + 0.01, d, 0.03)); face.push(bx(c[0], c[1], d / 2 + 0.006, rw - 0.08, rh - 0.08, 0.02));
      block(b, c, [rw, rh, d], 'metal');
    }
    draw(b, 'paint', body, 0x1f5560); draw(b, 'paint', face, CREAM);
    draw(b, 'glow', letters(ch, w - s, 0.045, true).map(([g, m]): Part => [g, mat4([0, -h / 2 + s / 2, d / 2 + 0.08], undefined, [1, (h - s) / ((w - s) * 1.5), 1]).multiply(m)]), CYAN);
    b.light([0, 0, d / 2 + 0.25], CYAN, 1.5, ch === 'T' ? 0.8 : 0);
  });
}

export function upsideDownBlock(b: Builder): void {
  const { a, r, y, h: H, w: W } = BLOCK, h2 = W / 2;
  b.at(polar(a, r, y), [3.2, -a, -2.6], () => {
    // The building, turned over.
    b.at([0, H, 0], [0, 0, 180], () => {
      house(b, W, W, { bays: [4, 4], floors: 11, fh: 3.2, win: [1.35, 1.7], sill: 0.85, mat: STUCCO, tint: PINK, trim: CREAM, lit: 0.5, skip: (i, f) => f === 0 && (i === 1 || i === 2) });
      // Street door with steps, now above everybody's head.
      for (const q of [0, 180]) b.at([0, 0, 0], q, () => b.at([0, 0, h2], 0, () => {
        draw(b, STUCCO, [cb(0, 1.45, 0.08, 2.6, 2.9, 0.24, 0.04)], CREAM); draw(b, 'bluewood', [cb(-0.55, 1.25, 0.2, 0.95, 2.3, 0.1, 0.02), cb(0.55, 1.25, 0.2, 0.95, 2.3, 0.1, 0.02)], 0x9fd8c8);
        draw(b, 'glow', [bx(0, 2.62, 0.21, 2.0, 0.3, 0.04)], 0xc98a42); draw(b, 'brass', [sp(-0.14, 1.2, 0.3, 0.06, 8), sp(0.14, 1.2, 0.3, 0.06, 8)], 0xd8b060, true);
      }));
    });
    block(b, [0, (H + 1.6) / 2, 0], [W, H - 1.6, W], 'stone');
    // Roof end: the cornice is a ledge all the way round, and catches people.
    b.box([0, 1.0, 0], [W - 0.4, 1.4, W - 0.4], STUCCO, { tint: PINK, surface: 'stone' });
    for (const q of [0, 90, 180, 270]) b.at([0, 0, 0], q, () => {
      b.slab([0, 1.9, h2 + 0.62], [W + 2.6, 0.42, 1.5], STUCCO, { tint: CREAM, surface: 'stone', chamfer: 0.08 });
      draw(b, STUCCO, [cb(0, 1.38, h2 + 0.34, W + 1.5, 0.3, 0.8, 0.06), ...Array.from({ length: 12 }, (_, i) => bx(-5.6 + i * 1.018, 1.5, h2 + 0.95, 0.3, 0.34, 0.5))], CREAM, true);
    });
    // Roof things, hanging.
    b.at([0, 0.35, 0], [0, 0, 180], () => {
      chimney(b, [-3.2, 0, 2.6], 1.8, 0.9, 1.9, 2); chimney(b, [3.4, 0, -3], 0.9, 0.9, 1.5, 1);
      draw(b, 'planks', [cy(1.6, 2.6, 1.6, 1.35, 2.4, 'y', 22)], 0xd8b080); draw(b, 'rust', [0.5, 1.4, 2.3].map((k) => torus(1.6, 1.4 + k, 1.6, 1.37, 0.035, [90, 0, 0], 26, 5)), 0x9a8a7a, true);
      draw(b, 'paint', [[cy(0, 0, 0, 1, 1, 'y', 22, 0.05)[0], mat4([1.6, 4.3, 1.6], undefined, [1.5, 1, 1.5])], ...[-1, 1].flatMap((x) => [-1, 1].map((z) => bar([1.6 + x * 1.0, 0, 1.6 + z * 1.0], [1.6 + x * 0.85, 1.5, 1.6 + z * 0.85], 0.07, 6)))], IRON);
      b.collider({ t: 'cyl', r: 1.4, hh: 2.3 }, [1.6, 2.4, 1.6], 0, 'wood');
      for (const [x, z, k] of [[-1, -2.5, 2.6], [-4.4, -3.8, 3.2]] as const) draw(b, 'steel', [cy(x, k / 2, z, 0.03, k, 'y', 6), ...[0.6, 0.75, 0.9].map((f, i) => bar([x - 0.6 + i * 0.12, k * f, z], [x + 0.6 - i * 0.12, k * f, z], 0.018, 4))], 0xaab2b4, true);
      draw(b, 'plaster', [bx(0, 0.02, 0, 10, 0.1, 10)], 0xb0a898);
    });

    // Balconies nobody uses, railings down, plants down.
    const spare: [number, number, number, number][] = [[0, -2.6, 13.4, 1], [0, 2.8, 19.8, 2], [0, -2.6, 26.2, 3], [0, 2.7, 32.4, 4], [90, -3.2, 23.0, 5], [180, -3.4, 10.2, 7], [270, 3.4, 12.4, 8], [270, 2.7, 19.8, 9]];
    for (const [q, x, yy, s] of spare) b.at([0, 0, 0], q + 180, () => b.at([x, yy, h2], 0, () => { balcony(b, [0, 0, 0], 0, 2.6, 1.15, CREAM, true); if (s % 2) planter(b, [0.4, -0.95, 1.0], 0, 1.4, s, true); }));
    // Drainpipes.
    draw(b, 'paint', [[h2 + 0.1, -4.9], [-h2 - 0.1, 5.0], [4.9, h2 + 0.1]].flatMap(([x, z]) => [cy(x!, H / 2, z!, 0.09, H - 3, 'y', 8), ...[6, 13, 20, 27, 33].map((k) => cb(x!, k, z!, 0.28, 0.1, 0.28, 0.02))]), 0x7fa89c, true);
    for (const [q, x, yy] of [[0, 0.1, 9.4], [0, 4.4, 24], [90, 1.0, 17.2], [180, -4.2, 17.6], [270, 4.4, 14.6], [180, 4.3, 30.4]] as const) b.at([0, 0, 0], q + 180, () => b.at([x, yy, h2 - 0.02], [0, 0, 180], () => aircon(b, [0, 0, 0], 0, 1.15, 0.78, 0.62)));

    route(b, H, h2);
    top(b, H, h2);
  });
}

function route(b: Builder, H: number, h2: number): void {
  // Front face: cornice, air conditioner, balcony, round the corner.
  b.way([-1.9, 1.92, -h2 - 0.75], { tol: 0.9, note: 'cornice' });
  b.at([-3.3, 3.92, -h2], [0, 180, 0], () => aircon(b, [0, -1.0, 0], 0, 1.7, 1.0, 0.95));
  b.way([-3.3, 3.94, -h2 - 0.55], { tol: 0.5, note: 'air conditioner' });
  b.at([1.6, 6.05, -h2], 180, () => { balcony(b, [0, 0, 0], 0, 4.4, 1.5, CREAM, true); planter(b, [-0.8, -1.0, 1.3], 0, 2.0, 11, true); });
  b.way([0.4, 6.07, -h2 - 0.8], { tol: 0.7, note: 'balcony' });
  b.way([3.3, 6.07, -h2 - 0.85], { tol: 0.6 });
  b.at([h2, 7.3, -2.7], 90, () => { balcony(b, [0, 0, 0], 0, 3.4, 1.5, CREAM, true); planter(b, [0.6, -1.0, 1.3], 0, 1.4, 14, true); });
  b.way([h2 + 0.8, 7.32, -3.2], { tol: 0.7, note: 'round the corner' });
  // Window cleaner's cradle on the outward face.
  const cr = b.mover('cradle', [h2 + 1.0, 7.3, 1.9], { k: 'path', pts: [[0, 0, 0], [0, 7.9, 0]], period: 9, hold: 0.3 }, () => {
    b.slab([0, 0, 0], [1.3, 0.14, 3.6], 'planks', { tint: 0xe8c898 });
    draw(b, 'paint', [...[-1, 1].flatMap((z) => [bar([0.62, 0, z * 1.75], [0.62, 1.0, z * 1.75], 0.03, 5), bar([-0.62, 0, z * 1.75], [-0.62, 1.0, z * 1.75], 0.03, 5)]), bar([0.62, 1.0, -1.75], [0.62, 1.0, 1.75], 0.035, 6), bar([0.62, 0.5, -1.75], [0.62, 0.5, 1.75], 0.025, 5), cb(0, -0.16, 0, 1.36, 0.1, 3.66, 0.02)], 0xd9a53a);
    draw(b, 'steel', [-1, 1].map((z) => bar([0, 0, z * 1.6], [0, 2.4, z * 1.6], 0.02, 4)), 0xaab2b4, true); draw(b, 'steel', [-1, 1].map((z) => cb(0, 0.32, z * 1.55, 0.34, 0.5, 0.3, 0.04)), 0x8a9698);
    draw(b, 'paint', [cy(0.36, 0.17, 0.9, 0.15, 0.32, 'y', 14, 1.2)], 0x3f8fb0); draw(b, 'paint', [torus(0.36, 0.33, 0.9, 0.17, 0.02, [90, 0, 0], 16, 5), bar([0.1, 0.05, 1.3], [0.45, 1.15, 1.55], 0.018, 5), cb(0.45, 1.16, 1.55, 0.32, 0.05, 0.06, 0.01)], INK, true);
    block(b, [0.62, 0.5, 0], [0.06, 1.0, 3.5], 'metal', 0, { noGrab: true });
  });
  b.way([-0.1, 0.02, -0.7], { on: cr, tol: 1.2, note: 'cleaner cradle' });
  draw(b, 'steel', [-1, 1].map((z) => bar([h2 + 1.0, 8, 1.9 + z * 1.6], [h2 + 1.0, H - 0.6, 1.9 + z * 1.6], 0.015, 4)), 0xaab2b4, true);
  // Belt course: half a metre of stone, round the corner to the back.
  b.slab([h2 + 0.3, 15.7, 4.75], [0.62, 0.3, 2.74], STUCCO, { tint: CREAM, surface: 'stone' });
  b.slab([3.55, 15.7, h2 + 0.3], [5.14, 0.3, 0.62], STUCCO, { tint: CREAM, surface: 'stone' });
  draw(b, STUCCO, [...Array.from({ length: 5 }, (_, i) => cb(1.4 + i * 1.05, 15.3, h2 + 0.2, 0.24, 0.5, 0.36, 0.03)), ...[3.9, 5.0].map((z) => cb(h2 + 0.2, 15.3, z, 0.36, 0.5, 0.24, 0.03))], CREAM, true);
  b.way([h2 + 0.32, 15.72, 4.4], { tol: 0.45, note: 'belt course' });
  b.way([h2 + 0.25, 15.72, h2 + 0.3], { tol: 0.35 });
  b.way([3.9, 15.72, h2 + 0.32], { tol: 0.4 });
  // HOTEL, climbed from the wrong end.
  const Z = h2 + 0.62;
  'HOTEL'.split('').forEach((ch, i) => {
    const x = 2.0 - i * 2.05, yy = 17.5 + i * 1.95;
    signLetter(b, ch, [x, yy, Z]);
    draw(b, 'paint', [bar([x - 0.4, yy - 0.5, Z], [x - 0.4, yy - 0.5, h2], 0.05, 6), bar([x + 0.4, yy - 1.8, Z], [x + 0.4, yy - 1.8, h2], 0.05, 6)], IRON, true);
    const at = ch === 'H' ? x + 0.55 : x;
    b.way([at, yy + 0.02, Z], { tol: 0.42, note: `letter ${ch}` });
    if (ch === 'H') b.way([x - 0.55, yy + 0.02, Z], { tol: 0.35 });
  });
  // Lift on the inner face: landing, open cage, top stop.
  b.at([-h2, 26.9, 3.4], -90, () => balcony(b, [0, 0, 0], 0, 3.0, 2.0, CREAM, true));
  b.way([-h2 - 1.05, 26.92, 3.9], { tol: 0.7, note: 'lift landing' });
  const lx = -h2 - 1.35, lz = 0.5, travel = H - 26.9 + 0.15;
  const lift = b.mover('lift', [lx, 26.9, lz], { k: 'path', pts: [[0, 0, 0], [0, travel, 0]], period: 9, hold: 0.3 }, () => {
    const s = 1.15;
    b.slab([0, 0, 0], [2.4, 0.2, 2.4], 'darkwood', { tint: 0xffd8b0 });
    draw(b, 'velvet', [bx(0, 0.006, 0, 1.9, 0.012, 1.9)], 0x2f7a70, true);
    draw(b, 'brass', [...[-1, 1].flatMap((x) => [-1, 1].map((z) => cb(x * s, 1.35, z * s, 0.1, 2.7, 0.1, 0.02))), ...[-1, 1].flatMap((k) => [cb(0, 2.7, k * s, 2.4, 0.12, 0.12, 0.02), cb(k * s, 2.7, 0, 0.12, 0.12, 2.4, 0.02)]),
      ...Array.from({ length: 9 }, (_, i) => bar([-s, 0, -s + (i + 0.5) * 2.3 / 9], [-s, 2.7, -s + (i + 0.5) * 2.3 / 9], 0.018, 4)), ...Array.from({ length: 9 }, (_, i) => bar([-s + (i + 0.5) * 2.3 / 9, 0, -s], [-s + (i + 0.5) * 2.3 / 9, 2.7, -s], 0.018, 4)),
      cb(-s, 1.0, 0, 0.07, 0.08, 2.3, 0.01), cb(0, 1.0, -s, 2.3, 0.08, 0.07, 0.01)], 0xd8b060);
    draw(b, 'glow', [...[1.25, 1.42, 1.59].map((y) => cy(-0.86, y, -s + 0.1, 0.045, 0.03, 'z', 10)), cy(0, 2.62, 0, 0.16, 0.1)], 0xffd9a0); draw(b, 'brass', [cb(-0.86, 1.42, -s + 0.06, 0.24, 0.6, 0.05, 0.01), bar([0, 2.66, -s], [0, 2.66, s], 0.03, 5)], 0xc09a50, true);
    b.light([0, 2.45, 0], 0xffc787, 1.1, 0.8);
    block(b, [-s, 1.35, 0], [0.1, 2.7, 2.4], 'metal', 0, { noGrab: true }); block(b, [0, 1.35, -s], [2.4, 2.7, 0.1], 'metal', 0, { noGrab: true });
    for (const x of [-1, 1]) block(b, [x * s, 1.35, s], [0.1, 2.7, 0.1], 'metal', 0, { noGrab: true });
  });
  b.way([0.2, 0.02, 0.1], { on: lift, via: 'walk', tol: 0.95, note: 'lift' });
  // Shaft: rails, braces, wheel.
  const Y0 = 24, Y1 = H + 4.2, sh: Part[] = [];
  for (const [x, z] of [[-1.36, -1.36], [-1.36, 1.36]] as const) sh.push(cb(lx + x, (Y0 + Y1) / 2, lz + z, 0.12, Y1 - Y0, 0.12, 0.02));
  for (let k = 0; k < 9; k++) { const y0 = Y0 + 0.2 + k * 1.9; sh.push(bar([lx - 1.36, y0, lz - 1.36], [lx - 1.36, y0 + 1.9, lz + 1.36], 0.03, 4), bar([lx - 1.36, y0, lz + 1.36], [lx - 1.36, y0 + 1.9, lz - 1.36], 0.03, 4), bar([lx - 1.36, y0, lz - 1.36], [lx - 1.36, y0, lz + 1.36], 0.04, 4)); }
  sh.push(cb(lx - 0.6, Y1, lz, 1.7, 0.2, 2.9, 0.04), torus(lx, Y1 + 0.55, lz, 0.5, 0.07, undefined, 26, 6), bar([lx - 0.7, Y1 + 0.55, lz], [lx + 0.5, Y1 + 0.55, lz], 0.05, 6));
  draw(b, 'paint', sh, IRON);
  draw(b, 'steel', [bar([lx, 30, lz], [lx, Y1 + 0.5, lz], 0.02, 4)], 0xaab2b4, true);
}

/** The pavement the block once stood on, seen from below: soil, pipes and roots. */
function top(b: Builder, H: number, h2: number): void {
  const x0 = -h2 - 0.0, x1 = h2 + 3, z0 = -h2 - 3, z1 = h2 + 3, cx = (x0 + x1) / 2;
  b.slab([cx, H + 0.1, 0], [x1 - x0, 0.45, z1 - z0], 'concrete', { tint: 0xfff0d8, chamfer: 0.05 });
  draw(b, 'concrete', [cb(x1 + 0.1, H - 0.2, 0, 0.24, 0.6, z1 - z0 + 0.4, 0.04), cb(cx, H - 0.2, z0 - 0.1, x1 - x0 + 0.4, 0.6, 0.24, 0.04), cb(cx, H - 0.2, z1 + 0.1, x1 - x0 + 0.4, 0.6, 0.24, 0.04)], 0xffffff, true);
  b.box([cx + 0.6, H + 0.3, 0], [12.6, 0.5, 15.4], 'dirt', { tint: 0xd8c0a4, chamfer: 0.2 });
  for (const [x, z, sx, sz, k, i] of [[3.4, -3.2, 3.2, 3.4, 0.9, 1], [5.6, 2.2, 2.4, 3.4, 1.15, 2], [0.5, -6, 2.8, 1.8, 0.6, 3]] as const) b.shape(lump(60 + i, 0.22), [x, H + 0.4, z], 'dirt', { scale: [sx, k, sz], tint: 0xcdb8a0 });
  draw(b, 'grass', [put(lump(71, 0.2), [2.8, H + 0.62, 5.3], undefined, [2.0, 0.22, 1.5]), put(lump(72, 0.2), [-3.4, H + 0.5, -4.6], undefined, [1.6, 0.2, 1.8])], 0xc4d890);
  // Mains and roots.
  b.rod([-1.4, H + 0.72, -7.9], [-0.6, H + 0.72, 1.6], 0.24, 'rustcorr', { tint: 0x8fb8b0 }); b.rod([-0.6, H + 0.72, 1.6], [4.4, H + 0.8, 3.4], 0.24, 'rustcorr', { tint: 0x8fb8b0 });
  draw(b, 'rust', [bar([-1.38, H + 0.72, -7.7], [-1.36, H + 0.72, -7.5], 0.31, 14), bar([-0.6, H + 0.72, 1.4], [-0.6, H + 0.72, 1.75], 0.33, 14), bar([-0.95, H + 0.72, -2.6], [-0.93, H + 0.72, -2.4], 0.31, 14)], 0xb0a090, true);
  b.tube([[4.6, H + 0.5, -1.2], [4.9, H + 1.7, -0.4], [6.2, H + 2.1, 0.4], [6.9, H + 1.2, 1.4]], 0.13, 'beam', { tint: 0x9a8068, solid: false }); b.tube([[4.6, H + 0.6, -1.2], [3.9, H + 1.5, -1.9], [3.0, H + 1.3, -2.9]], 0.09, 'beam', { tint: 0x9a8068, solid: false });
  // Somebody left instructions.
  b.at([0.7, H + 0.5, 4.6], 172, () => { draw(b, 'planks', [cb(0, 1.35, 0, 3.4, 0.5, 0.08, 0.02), cb(0, 1.9, 0, 3.4, 0.5, 0.08, 0.02), cb(-1.2, 0.8, -0.08, 0.14, 1.9, 0.1, 0.02), cb(1.2, 0.8, -0.08, 0.14, 1.9, 0.1, 0.02)], 0xf4d8b0); draw(b, 'paint', letters('THIS SIDE UP', 0.17, 0.05).map(([g, m]): Part => [g, mat4([0, 1.5, 0.05], undefined, [1, 1.2, 1]).multiply(m)]), INK); draw(b, 'paint', [-1.35, 1.35].flatMap((x) => [bx(x, 1.95, 0.05, 0.07, 0.3, 0.02), bx(x - 0.07, 2.05, 0.05, 0.05, 0.2, 0.02, [0, 0, -45]), bx(x + 0.07, 2.05, 0.05, 0.05, 0.2, 0.02, [0, 0, 45])]), INK, true); block(b, [0, 1.1, 0], [3.4, 2.2, 0.16], 'wood', 0, { noGrab: true }); });
  b.way([-2.6, H + 0.57, 0.9], { tol: 1.2, note: 'under the pavement' });
  b.way([-2.4, H + 0.35, 6.9], { tol: 1.0 });
  // Hanging from the pavement: lamp, tree, parked car, bollards, awning.
  b.at([h2 + 2.2, H - 0.3, -h2 - 1.8], [0, 40, 180], () => lamp(b, 5, 1.2, { power: 0.4 }));
  b.at([h2 + 1.9, H - 0.3, 5.6], [0, 0, 180], () => tree(b, 2.6, 1.5, 23, 0x9fc27a, false));
  b.at([3.0, H - 0.3, -h2 - 1.6], [0, 0, 180], () => { car(b, [0, 0, 0], 90, MINT, 'hatch'); });
  b.at([h2 + 2.4, H - 0.3, 0], [0, 0, 180], () => { for (const z of [-3, -1.6, -0.2]) bollard(b, [0, 0, z], 0.16, 0.9); });
  b.at([0, H, 0], [0, 0, 180], () => b.at([0, 0, h2], 0, () => awning(b, [0, 3.45, 0], 0, 3.2, 1.6, 0x5fae9a, 0, 0.5)));
}
