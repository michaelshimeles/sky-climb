// The last stretch: chimneys, a billboard edge, a stretched bed sheet, a television aerial, a traffic jam, and the roof with the attic window.
import type { V3 } from '../../../shared/types.ts';
import type { Builder } from '../../builder.ts';
import { bar, beam, block, bx, cb, cy, draw, letters, clod, mat4, polar, profile, put, ring, torus, type Part } from './kit.ts';
import { car, chimney, CREAM, IRON, PINK, signal, STUCCO, washing } from './furniture.ts';
import { frameGeom } from './facade.ts';
import { pigeon } from './houses.ts';

const mix = (a: V3, c: V3, f: number): V3 => [a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f, a[2] + (c[2] - a[2]) * f];

export function overTheRoofs(b: Builder): void {
  // Chimney stacks that kept their pots and lost their houses.
  ([[366, 22.2, 491.7, 0], [380.5, 19, 492.6, 14], [395.5, 16.4, 493.4, -10]] as const).forEach(([a, r, y, t], i) => {
    ring(b, a, r, y, () => {
      chimney(b, [0, -2.8 - i * 0.6, 0], 2.7, 1.25, 2.55 + i * 0.6, 0);
      // One pot at the end leaves room to land.
      for (const [x, k] of i === 1 ? [[-1.05, 1], [-0.62, 0.7]] as const : [[1.05, 1]] as const) { draw(b, 'paint', [cy(x, 0.18 * k, 0, 0.21, 0.62 * k, 'y', 14, 0.8), torus(x, 0.5 * k, 0, 0.18, 0.045, [90, 0, 0], 14, 6)], 0xc97b55); block(b, [x, 0.2, 0], [0.34, 0.6, 0.34], 'stone', 0, { noGrab: true }); }
      draw(b, 'brick', [cb(0, -2.9 - i * 0.6, 0, 1.9, 0.6, 0.9, 0.12), cb(-0.4, -3.3 - i * 0.6, 0.1, 1.0, 0.5, 0.6, 0.1)]);
      draw(b, 'rooftile', [cb(0, -2.1 - i * 0.6, 0.9, 2.4, 0.08, 0.9, 0.01, [38, 0, 0]), cb(0, -2.1 - i * 0.6, -0.9, 2.4, 0.08, 0.9, 0.01, [-38, 0, 0])]);
      if (i === 2) pigeon(b, [1.05, 0.52, 0], 120);
      b.way([i === 1 ? 0.45 : -0.3, 0, 0], { tol: 0.7, note: 'chimney' });
    }, t);
  });

  // Billboard: a narrow walk along its upper edge.
  const A = polar(408, 14.8, 493.9), C = polar(449, 14, 494.7), yaw = Math.atan2(C[0] - A[0], C[2] - A[2]) * 180 / Math.PI, L = Math.hypot(C[0] - A[0], C[2] - A[2]);
  b.at(A, [-Math.atan2(C[1] - A[1], L) * 180 / Math.PI, yaw, 0], () => {
    b.slab([0, 0, L / 2], [0.36, 0.2, L], 'paint', { tint: IRON, surface: 'metal' });
    b.box([0, -2.4, L / 2], [0.22, 4.4, L - 0.2], 'paint', { tint: 0x8fc9d6, surface: 'metal', chamfer: 0.02 });
    // The advert, on both sides: hills, a sun and good advice.
    for (const s of [1, -1]) b.at([s * 0.115, -2.4, L / 2], s * 90, () => {
      draw(b, 'paint', [bx(0, 2.12, 0.01, L - 0.1, 0.14, 0.05), bx(0, -2.12, 0.01, L - 0.1, 0.14, 0.05), bx(L / 2 - 0.12, 0, 0.01, 0.14, 4.2, 0.05), bx(-L / 2 + 0.12, 0, 0.01, 0.14, 4.2, 0.05)], CREAM);
      draw(b, 'paint', [bx(0, -1.55, 0.012, L - 0.4, 1.0, 0.03), ...[-3.4, -1.2, 1.4, 3.3].map((x, i) => bx(x, -1.15, 0.014, 1.5 + i * 0.2, 1.5 + i * 0.2, 0.03, [0, 0, 45]))], 0x5f9f7a);
      draw(b, 'paint', [bx(0, -2.25, 0.03, L - 0.2, 0.3, 0.05)], CREAM);
      draw(b, 'paint', [cy(3.2, 1.0, 0.02, 0.62, 0.04, 'z', 28)], 0xf0b84a);
      draw(b, 'paint', letters('LOOK UP', 0.78, 0.2, false, 0.4).map(([g, m]): Part => [g, mat4([-0.7, -0.35, 0.06]).multiply(m)]), 0x1f4650);
      draw(b, 'paint', [-3, 0, 3].flatMap((x) => [bar([x, -2.3, 0.02], [x, -2.6, 0.9], 0.03, 5), cb(x, -2.55, 1.0, 0.5, 0.14, 0.2, 0.03, [-30, 0, 0])]), IRON, true);
      draw(b, 'glow', [-3, 0, 3].map((x) => bx(x, -2.48, 0.97, 0.42, 0.02, 0.14, [-30, 0, 0])), 0xffe2b0, true);
    });
    draw(b, 'paint', [0.12, 0.5, 0.88].flatMap((f) => [bar([0, -0.2, L * f], [0, -8.5 - f * 2, L * f + 0.3], 0.12, 8, 1), bar([0, -4.6, L * f], [0, -7.5, L * f + 1.5], 0.05, 5)]), IRON);
    b.model('cat', [0, 0, L * 0.62], { scale: 1.0, rot: 90, collide: 'none' });
    block(b, [0, 0.14, L * 0.62], [0.2, 0.28, 0.24], 'stone', 0, { noGrab: true });
    b.way([0, 0.02, 0.7], { tol: 0.45, note: 'billboard' }); b.way([0, 0.02, L - 0.4], { tol: 0.45, note: 'past the cat' });
  });

  // A bed sheet pegged out flat between four poles. It throws you.
  ring(b, 465.5, 14.2, 493.9, () => {
    b.slab([0, 0, 0], [3.4, 0.05, 3.2], 'cloth', { tint: 0xf4f1e8, bounce: 11.5, noGrab: true, chamfer: 0 });
    draw(b, 'cloth', [-1.2, -0.4, 0.4, 1.2].map((x) => bx(x, 0.003, 0, 0.22, 0.05, 3.2)), 0x8fcfc0); draw(b, 'cloth', [-1, 1].map((z) => bx(0, -0.12, z * 1.6, 3.4, 0.22, 0.02)), 0xf4f1e8, true);
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { draw(b, 'beam', [bar([x * 2.0, 0.6, z * 1.95], [x * 1.95, -4.5, z * 1.9], 0.08, 8)], 0xc8a888); draw(b, 'paint', [bar([x * 2.0, 0.42, z * 1.95], [x * 1.68, 0, z * 1.58], 0.02, 4), torus(x * 2, 0.45, z * 1.95, 0.1, 0.02, [90, 0, 0], 10, 4)], CREAM, true); b.collider({ t: 'cyl', r: 0.09, hh: 2.4 }, [x * 2, -1.8, z * 1.95], 0, 'wood', { noGrab: true }); }
    washing(b, [2.0, 0.55, -1.95], [2.0, 0.55, 1.95], 3, 0.1);
    b.way([0, 0.02, 0], { via: 'bounce', tol: 1.2, note: 'bed sheet' });
  });

  // Television aerial, level, wide enough for one foot.
  const P = polar(482, 14.6, 497.4), Q = polar(508, 15.4, 497.9);
  beam(b, P, Q, 0.3, 0.16, 'metal');
  draw(b, 'steel', [bar([P[0], P[1] - 0.08, P[2]], [Q[0], Q[1] - 0.08, Q[2]], 0.1, 8)], 0xc4ccd0);
  const dx = Q[0] - P[0], dz = Q[2] - P[2], dl = Math.hypot(dx, dz), nx = dz / dl, nz = -dx / dl, el: Part[] = [];
  for (let i = 0; i < 8; i++) {
    const c = mix(P, Q, 0.05 + i * 0.128), w = 1.65 - i * 0.12;
    const u: V3 = [c[0] + nx * w, c[1] - 0.08, c[2] + nz * w], v: V3 = [c[0] - nx * w, c[1] - 0.08, c[2] - nz * w];
    el.push(bar(u, v, 0.045, 6), cb(c[0], c[1] - 0.1, c[2], 0.2, 0.16, 0.2, 0.02)); beam(b, [u[0], u[1] + 0.05, u[2]], [v[0], v[1] + 0.05, v[2]], 0.1, 0.09, 'metal');
    if (i === 0) { const k: V3 = [c[0], c[1] - 9, c[2]]; draw(b, 'steel', [bar([c[0], c[1] - 0.1, c[2]], k, 0.07, 8)], 0x9aa3a5); b.cable([c[0], c[1] - 0.2, c[2]], [c[0] + 1.6, c[1] - 6, c[2] + 0.4], 0.3, 0.02); }
  }
  draw(b, 'steel', el, 0xd4dade);
  b.way(mix(P, Q, 0.12), { tol: 0.45, note: 'aerial' }); b.way(mix(P, Q, 0.96), { tol: 0.4 });

  // Rush hour, going nowhere, along a bend toward the attic roof.
  const M: V3 = [-21, 0, -17], F: V3 = [-1.4, 0, -41], bend = (t: number): V3 => { const u = 1 - t; return [u * u * Q[0] + 2 * u * t * M[0] + t * t * F[0], 0, u * u * Q[2] + 2 * u * t * M[2] + t * t * F[2]]; };
  const len: number[] = [0]; for (let i = 1; i <= 100; i++) { const u = bend((i - 1) / 100), v = bend(i / 100); len.push(len[i - 1]! + Math.hypot(u[0] - v[0], u[2] - v[2])); }
  const along = (d: number): V3 => bend(Math.max(0, len.findIndex((l) => l >= d)) / 100);
  const heading = (d: number) => { const u = along(d - 1), v = along(d + 1); return Math.atan2(v[0] - u[0], v[2] - u[2]) * 180 / Math.PI; };
  const cols = [0xe0a63c, 0xf0ece0, 0x6fa9c0, 0xb7a6c9];
  for (let i = 0; i < 4; i++) {
    const d = 5.0 + i * 6.6, p = along(d);
    b.at([p[0], [495.9, 496.3, 495.9, 496.2][i]!, p[2]], [[-2, 1, -3, 2][i]!, heading(d) + [4, -5, 3, -4][i]!, [2, -3, 0, 2][i]!], () => {
      b.slab([0, 0, 0], [2.7, 0.3, 5.0], 'asphalt', { tint: 0xe2e4e8, chamfer: 0.06 }); draw(b, 'dirt', [put(clod(80 + i), [0, -0.28, 0], undefined, [1.2, 0.9, 2.3])], 0xcdb8a0);
      draw(b, 'paint', [bx(-1.2, 0.004, 0, 0.1, 0.012, 4.8), bx(1.2, 0.004, 0.8, 0.1, 0.012, 1.8)], 0xe8e6dd, true);
      car(b, [0, 0, 0], 0, cols[i]!, i % 2 ? 'hatch' : 'sedan', i === 0);
      b.light([-0.62, 0.66, 2.3], 0xffe2b0, 0.5); b.light([0.62, 0.66, 2.3], 0xffe2b0, 0.5);
      b.way([0, i % 2 ? 1.54 : 1.43, -0.35], { tol: 0.65, note: 'traffic jam' });
      if (i === 2) b.at([2.3, 0, 1.4], 180, () => { draw(b, 'paint', [cy(0, 0.7, 0, 0.07, 4.4, 'y', 8)], IRON); b.at([0, 2.7, 0.2], 0, () => signal(b, 0)); block(b, [0, 0.7, 0], [0.14, 4.4, 0.14], 'metal', 0, { noGrab: true }); b.disc([0, -1.5, 0], 0.7, 0.3, 'concrete', { tint: 0xfff0d8 }); });
    });
  }
  // One driver has seen a parking space.
  const s0 = along(32.4), s1 = along(45.2), hd = Math.atan2(s1[0] - s0[0], s1[2] - s0[2]) * 180 / Math.PI;
  const parking = b.mover('parking', [s0[0], 495.8, s0[2]], { k: 'path', pts: [[0, 0, 0], [0, 0, Math.hypot(s1[0] - s0[0], s1[2] - s0[2])]], period: 9, hold: 0.24 }, () => {
    car(b, [0, 0, 0], 0, 0x8fc6b2, 'sedan'); b.light([-0.62, 0.66, 2.1], 0xffe2b0, 0.7); b.light([0.62, 0.66, 2.1], 0xffe2b0, 0.7, 0.6);
  }, hd);
  b.way([0, 1.45, -0.35], { on: parking, tol: 0.8, note: 'looking for a space' });

  atticRoof(b);
}

/** Tiled roof that ends at the attic window. The platform top is exactly the next section's entry. */
function atticRoof(b: Builder): void {
  const E: V3 = [10, 500, -38], a = Math.atan2(E[2], E[0]) * 180 / Math.PI;
  b.at(E, -a, () => {
    // Platform: a flat lead roof behind the ridge.
    b.slab([0, 0, 0], [6.4, 0.4, 5.2], 'planks', { tint: 0xffe8c8 });
    draw(b, 'steel', [cb(0, -0.02, -2.62, 6.6, 0.12, 0.3, 0.05), cb(0, -0.22, 2.62, 6.6, 0.4, 0.12, 0.03)], 0x9aa8ac);
    // Slope, from the gutter up to the ridge.
    const rise = 5.0, run = 9.6, W = 11, len = Math.hypot(rise, run), ang = Math.atan2(rise, run) * 180 / Math.PI;
    b.at([0, -rise / 2, -2.6 - run / 2], [-ang, 0, 0], () => {
      b.slab([0, 0, 0], [W, 0.3, len], 'rooftile', { chamfer: 0.02, tint: 0xffd8c0 });
      // Raised tile courses.
      const rows = 15; for (let i = 0; i < rows; i++) draw(b, 'rooftile', [cb(0, 0.02, -len / 2 + (i + 0.5) * len / rows, W + 0.1, 0.07, len / rows * 0.94, 0.012, [2.2, 0, 0])], i % 3 ? 0xffd0b4 : 0xffe4d0, i % 2 === 0);
      draw(b, 'rust', [cy(0, 0.05, -len / 2 - 0.14, 0.17, W + 0.3, 'x', 12)], 0x8fb0a8); block(b, [0, 0.05, -len / 2 - 0.14], [W + 0.3, 0.3, 0.32], 'metal');
      // Skylights, lit from inside.
      for (const [x, z] of [[-2.5, -1.9], [2.6, 0.7], [-2.7, 3.2]] as const) b.at([x, 0.1, z], [-90, 180, 0], () => { draw(b, 'glow', [bx(0, 0, 0.0, 1.5, 1.9, 0.05)], 0xc98a42); b.mesh(frameGeom(1.7, 2.1, 0.14, 0.24), 'paint', mat4([0, 0, 0.04]), { tint: CREAM }); block(b, [0, 0, 0.02], [1.7, 2.1, 0.24], 'glass'); });
    });
    // Lead gutter wide enough to stand in.
    b.slab([0, -5.12, -13.2], [8.4, 0.24, 2.1], 'planks', { tint: 0xffe8c8 }); draw(b, 'steel', [cb(0, -5.1, -14.24, 8.6, 0.34, 0.12, 0.03), ...[-3.6, -1.2, 1.2, 3.6].map((x) => bar([x, -5.3, -14.1], [x, -6.4, -10.1], 0.06, 6))], 0x9aa8ac);
    // Body of the house under it.
    b.shape(profile([[-11.6, -5.9], [-11.6, -5.35], [-2.7, -0.55], [2.3, -0.3], [2.3, -5.9]], W - 1.2, 0.05), [0, 0, 0], STUCCO, { tint: PINK, surface: 'stone', collide: 'hull' });
    for (const s of [-1, 1]) b.at([s * (W / 2 - 0.6), 0, 0], s * 90, () => { for (const [z, y] of [[-0.6, -2.6], [-4.0, -3.9]] as const) { const x = -s * z; draw(b, 'glow', [bx(x, y, 0.02, 1.2, 1.5, 0.04)], 0xd9954a); b.mesh(frameGeom(1.4, 1.7), 'paint', mat4([x, y, 0.05]), { tint: CREAM }); draw(b, STUCCO, [bx(x, y - 0.95, 0.1, 1.8, 0.14, 0.24)], CREAM); } draw(b, STUCCO, [bx(-s * -4.6, -5.75, 0.06, 13.6, 0.3, 0.14)], CREAM); });
    b.at([0, 0, 2.3], 0, () => { for (const x of [-2.6, 2.6]) { draw(b, 'glow', [bx(x, -2.9, 0.02, 1.2, 1.5, 0.04)], 0xd9954a); b.mesh(frameGeom(1.4, 1.7), 'paint', mat4([x, -2.9, 0.05]), { tint: CREAM }); } });
    draw(b, 'dirt', [put(clod(91, 2), [0, -5.58, -4.2], undefined, [5, 2.8, 5.6])], 0xcdb8a0);
    // Gable dormer with the round window the next part starts from.
    b.at([0, 0, 2.75], 0, () => {
      for (const s of [-1, 1]) { b.box([s * 2.75, 1.5, 0.1], [0.9, 3.4, 0.5], STUCCO, { tint: CREAM, surface: 'stone' }); b.box([s * 1.75, 4.05, 0.0], [4.1, 0.24, 1.1], 'rooftile', { rot: [0, 0, -s * 32], tint: 0xffd8c0 }); }
      draw(b, 'bluewood', [cb(-2.05, 1.35, -0.55, 0.1, 2.7, 0.9, 0.02, [0, 25, 0]), cb(2.05, 1.35, -0.55, 0.1, 2.7, 0.9, 0.02, [0, -25, 0])], 0xa8e0d0);
      draw(b, 'glow', [cy(0, 3.95, 0.0, 0.42, 0.06, 'z', 24)], 0xd9a050); draw(b, 'paint', [torus(0, 3.95, -0.05, 0.45, 0.07, undefined, 24, 6), bx(0, 3.95, -0.05, 0.84, 0.05, 0.05), bx(0, 3.95, -0.05, 0.05, 0.84, 0.05)], CREAM, true);
      b.light([0, 3.9, -0.3], 0xffc787, 1.3, 0.5);
    });
    chimney(b, [4.4, -2.2, -4.6], 1.0, 0.9, 3.2, 1); chimney(b, [-4.6, -4.2, -7.6], 0.9, 0.9, 3.4, 1);
    pigeon(b, [2.6, 0, -1.9], 100); pigeon(b, [-2.7, 0, -1.4], 60);
    const s = (z: number): V3 => [0, -rise * (-2.6 - z) / run, z];
    b.way([0.3, -5.1, -13.2], { tol: 0.9, note: 'gutter' }); b.way([0.2, s(-7.2)[1] + 0.12, -7.2], { tol: 0.9 });
    b.way([0, 0, -1.2], { tol: 1, note: 'ridge' });
    b.way([0, 0, 0], { tol: 1, note: 'attic window' });
  });
}
