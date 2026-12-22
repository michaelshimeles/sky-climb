// Two paper planes gliding in a ring, and the grandfather clock, climbed on the outside.
import type { Builder } from '../../builder.ts';
import { bar, block, bx, cb, cy, draw, letters, mat4, polar, sp, torus, type Part } from '../street/kit.ts';
import { book, BRASS, floorboards, INKY, matchbox, mousePortrait, MUSTARD, paperPlane, pencil, picture, pin, TEAL } from './parts.ts';
import { radiusAt, type Track } from './track.ts';

const R = 7;
export function planes(b: Builder, t: Track): void {
  t.go(7.6 + 1.6 + 1.3 + R);
  const T = 14, ids = [0, 0.5].map((phase, i) => b.mover(`plane${i}`, t.p(521.9), { k: 'all', of: [{ k: 'orbit', axis: 'y', radius: R, period: T, phase }, { k: 'bob', amp: [0, 3, 0], period: T, phase }, { k: 'spin', axis: [0, 1, 0], period: -T, phase }] }, () => {
    b.at([0, 0, 0], [0, 0, 7], () => paperPlane(b));
  }, -t.a));
  b.way([0, 0.05, -0.9], { on: ids[0]!, tol: 1.7, note: 'paper plane' });
}

/** Scan scaled to 29 m. In here +z is the front of the clock, which faces the arriving player; -x is the outer side. */
export function clock(b: Builder, t: Track): void {
  t.go(R + 1.3 + 1.7 + 2.8);
  const S = 14, W = 3.34;
  b.at(polar(t.a, radiusAt(t.a), 518.6), 180 - t.a, () => {
    b.model('grandclock', [0, 0, 0], { scale: S, collide: 'none', tint: 0xffe6cc });
    // Clean boxes in place of the rough scan.
    block(b, [0, 2.95, -0.1], [7.6, 5.9, 5.1], 'wood'); block(b, [0, 13.2, -0.45], [W * 2, 14.8, 4.15], 'wood'); block(b, [0, 20.6, -0.35], [7.7, 0.5, 5.0], 'wood'); block(b, [0, 24.2, -0.35], [7.25, 7.0, 4.55], 'wood');
    for (const [x, y, w, h, a] of [[0, 29.0, 3.4, 1.0, 0], [-2.35, 28.55, 1.7, 1.0, 17], [2.35, 28.55, 1.7, 1.0, -17], [-3.75, 27.95, 1.5, 0.9, 6], [3.75, 27.95, 1.5, 0.9, -6]] as const) block(b, [x, y, -0.1], [w, h, 5.4], 'wood', [0, 0, a]);
    // Books by the door: the way back up for anyone who lands on the boards.
    b.at([4.75, 2.1, 4.1], 12, () => { book(b, 1.9, 1.05, 1.7, 0x54708a, 'TIDES'); b.at([0.1, -1.05, 0], -9, () => book(b, 2.0, 1.05, 1.8, 0x9a6a4a)); });
    b.at([2.6, 4.35, 4.0], 90, () => { for (let i = 0; i < 4; i++) b.at([0, -i * 1.09, 0], [4, -7, 5, -3][i]!, () => book(b, 1.5 + (i % 2) * 0.14, 1.09, 1.9, [0x6f8a5a, 0xb0894a, 0x7a5a78, 0x3f7f86][i]!)); });
    floorboards(b, 11.5, [[-4.2, 5.4], [-4.8, 6.0], [-4.0, 5.2], [-5.0, 6.4], [-4.4, 5.6], [-4.9, 6.1], [-4.1, 4.9]], 0);
    // Plinth rail: first foothold.
    b.slab([0, 6.55, 2.2], [7.9, 0.3, 1.3], 'darkwood', { tint: 0xffc8a0, chamfer: 0.08 }); draw(b, 'brass', [cb(0, 6.42, 2.88, 7.9, 0.12, 0.06, 0.02)], BRASS, true);
    b.way([-0.4, 6.57, 2.3], { tol: 1.6, note: 'clock plinth' });
    b.trigger('odd', [0, 7, 3], 6, 'attic-odd');

    // Brass key in the door.
    b.at([1.9, 8.55, 1.6], 0, () => {
      draw(b, 'brass', [cy(0, 0, 0.75, 0.17, 1.5, 'z', 14), torus(0, 0, 0.15, 0.24, 0.07, undefined, 18, 6), torus(0, 0, 1.2, 0.22, 0.06, undefined, 18, 6), torus(0, 0, 2.05, 0.5, 0.13, [0, 90, 0], 26, 8), cb(0, 0, 0.02, 0.8, 1.5, 0.08, 0.03)], 0xf0c870); draw(b, 'paint', [cy(0, -0.42, 0.07, 0.1, 0.03, 'z', 12), bx(0, -0.62, 0.07, 0.09, 0.34, 0.03)], INKY, true);
      block(b, [0, 0.0, 0.8], [0.46, 0.34, 1.6], 'metal'); block(b, [0, 0, 2.05], [0.26, 1.2, 1.2], 'metal', 0, { noGrab: true });
      draw(b, 'cloth', [bar([0, -0.5, 2.05], [0.1, -1.9, 2.15], 0.05, 6), bar([0.1, -1.9, 2.15], [-0.1, -3.0, 2.1], 0.16, 8, 0.3)], TEAL, true);
    });
    b.way([1.9, 8.74, 2.3], { tol: 0.4, note: 'clock key' });
    // Family portrait, hung on the door.
    b.at([-0.6, 10.7, 2.2], [0, 180, 0], () => picture(b, 2.5, 3.0, () => mousePortrait(b, 2.5, 3.0), 0.56, 0));
    draw(b, 'steel', [bar([-1.4, 10.65, 2.0], [-0.6, 11.7, 1.66], 0.025, 4), bar([0.2, 10.65, 2.0], [-0.6, 11.7, 1.66], 0.025, 4)], 0x8a8478, true); draw(b, 'brass', [sp(-0.6, 11.72, 1.7, 0.09, 8)], BRASS, true);
    b.way([-0.4, 10.72, 2.25], { tol: 0.5, note: 'portrait' });
    // Drawing pins round the outer corner, up to a pencil that went right through.
    pin(b, [-2.6, 12.5, 1.62], 0, 0.55, 1.0); b.way([-2.6, 12.52, 2.35], { tol: 0.4, note: 'drawing pin' });
    pin(b, [-W, 14.2, 0.7], -90, 0.55, 1.0, 0x9fd0c0); b.way([-W - 0.75, 14.22, 0.7], { tol: 0.4, note: 'drawing pin' });
    pin(b, [-W, 15.9, -1.1], -90, 0.55, 1.0); b.way([-W - 0.75, 15.92, -1.1], { tol: 0.4, note: 'drawing pin' });
    pencil(b, [-W - 4.6, 17.6, 0.85], [W + 3.4, 17.25, 0.55], 0.36, MUSTARD);
    draw(b, 'gravel', [torus(-W + 0.02, 17.2, 0.85, 0.44, 0.1, [0, 90, 0], 14, 5)], 0x6a4a34, true);
    b.way([-W - 1.1, 17.58, 0.82], { tol: 0.5, note: 'pencil' });
    b.at([-W, 19.3, -0.9], 0, () => pin(b, [0, 0, 0], -90, 0.55, 1.0, 0xd99a8c)); b.way([-W - 0.75, 19.32, -0.9], { tol: 0.4, note: 'drawing pin' });
    // Ledge under the hood, round to the dial.
    b.slab([-4.35, 21.1, 1.6], [1.25, 0.3, 2.6], 'darkwood', { tint: 0xffc8a0, chamfer: 0.08 }); b.slab([-0.6, 21.1, 2.35], [8.7, 0.3, 1.1], 'darkwood', { tint: 0xffc8a0, chamfer: 0.08 });
    draw(b, 'brass', [cb(-4.98, 20.98, 1.6, 0.06, 0.12, 2.6, 0.02), cb(-0.6, 20.98, 2.92, 8.7, 0.12, 0.06, 0.02)], BRASS, true);
    draw(b, 'darkwood', [-3.8, -1.2, 1.4].map((x) => cb(x, 20.6, 2.2, 0.3, 0.8, 0.7, 0.05)), 0xffc8a0, true);
    b.way([-4.35, 21.12, 1.4], { tol: 0.5, note: 'under the hood' }); b.way([-4.1, 21.12, 2.4], { tol: 0.45 });
    dial(b);
    // Way off the dial: a bracket shelf on the inner side, then over the shoulder.
    b.slab([4.4, 26.35, 0.7], [1.7, 0.22, 2.3], 'finewood', { tint: 0xffd8ae }); draw(b, 'brass', [bar([3.7, 25.0, 0.0], [4.9, 26.2, 0.0], 0.07, 8), bar([3.7, 25.0, 1.4], [4.9, 26.2, 1.4], 0.07, 8), bar([3.7, 24.9, 0], [3.7, 26.2, 0], 0.07, 8), bar([3.7, 24.9, 1.4], [3.7, 26.2, 1.4], 0.07, 8)], BRASS);
    b.at([4.85, 27.0, -0.05], 0, () => matchbox(b, 0.7, 0.62, 0.5, 0, TEAL));
    b.way([4.65, 26.37, 0.9], { tol: 0.55, note: 'bracket' });
    b.way([3.5, 28.5, 0.2], { tol: 0.7, note: 'shoulder of the clock' });
    b.way([0, 29.52, -1.6], { tol: 0.9, note: 'top of the clock' });
  });
  // The pendulum hangs through the floor and still keeps time.
  b.mover('pendulum', t.p(518.2), { k: 'swing', axis: [0, 0, 1], amp: 0.17, period: 6, pivot: [0, 0, 0] }, () => {
    draw(b, 'brass', [cy(0, -5.4, 0, 0.13, 10.8, 'y', 10), cy(0, -11.4, 0, 1.9, 0.34, 'z', 44), sp(0, -11.4, 0.1, [1.75, 1.75, 0.34], 28), sp(0, -11.4, -0.1, [1.75, 1.75, 0.34], 28), torus(0, -11.4, 0, 1.92, 0.12, undefined, 44, 8), cy(0, -13.6, 0, 0.12, 0.9, 'y', 8), torus(0, -9.3, 0, 0.3, 0.09, undefined, 18, 6)], 0xe6bd66);
    block(b, [0, -5.4, 0], [0.26, 10.4, 0.26], 'metal', 0, { noGrab: true }); block(b, [0, -11.4, 0], [2.7, 2.7, 0.6], 'metal', 0, { noGrab: true });
  }, -t.a);
}

function dial(b: Builder): void {
  const y = 24.35, z = 1.95, r = 2.55, ang = (h: number) => (90 - h * 30) * Math.PI / 180;
  draw(b, 'paper', [cy(0, y, z - 0.06, r, 0.12, 'z', 48)], 0xf6ecd2); draw(b, 'brass', [torus(0, y, z, r, 0.1, undefined, 56, 8), torus(0, y, z + 0.01, r * 0.72, 0.03, undefined, 48, 5)], BRASS);
  const N = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'], num: Part[] = [];
  N.forEach((n, h) => { const a = ang(h), c = r * 0.86; letters(n, n.length > 2 ? 0.13 : 0.17, 0.05, false, n.length > 1 ? 0.12 : 0.4).forEach(([g, m]) => num.push([g, mat4([Math.cos(a) * c, y + Math.sin(a) * c, z + 0.02], [0, 0, -h * 30]).multiply(mat4([0, -0.14, 0], undefined, [1, 1.2, 1])).multiply(m)])); });
  draw(b, 'paint', num, INKY); draw(b, 'paint', Array.from({ length: 60 }, (_, i) => { const a = i * Math.PI / 30, c = r * 0.965; return bx(Math.cos(a) * c, y + Math.sin(a) * c, z + 0.012, i % 5 ? 0.09 : 0.16, 0.025, 0.02, [0, 0, i * 6]); }), INKY, true);
  // Half past nothing: both hands lie level, a quarter to three, wide enough to walk on.
  b.at([0, y, z], 0, () => {
    draw(b, 'steel', [cb(-0.95, 0, 0.42, 2.5, 0.2, 0.42, 0.05), cb(-2.1, 0, 0.42, 0.55, 0.42, 0.42, 0.08), cb(1.3, 0.0, 0.42, 3.3, 0.2, 0.42, 0.05), [cy(0, 0, 0, 1, 1, 'x', 4)[0], mat4([3.0, 0, 0.42], [0, 0, -90], [0.24, 0.7, 0.24])]], 0x3f5a78); draw(b, 'brass', [cy(0, 0, 0.35, 0.3, 0.8, 'z', 20), sp(0, 0, 0.76, 0.24, 14)], BRASS);
    block(b, [0.5, 0, 0.42], [5.4, 0.22, 0.46], 'metal'); block(b, [0, 0, 0.38], [0.5, 0.42, 0.76], 'metal', 0, { noGrab: true });
  });
  // Winding crank in one of the two winding holes.
  draw(b, 'brass', [torus(-1.5, 22.85, z + 0.02, 0.2, 0.05, undefined, 16, 6), torus(1.5, 22.85, z + 0.02, 0.2, 0.05, undefined, 16, 6), cy(-1.5, 22.85, z + 0.4, 0.13, 0.8, 'z', 12), cb(-2.35, 22.85, z + 0.55, 2.0, 0.3, 0.5, 0.06), cy(-3.05, 22.85, z + 0.9, 0.15, 0.7, 'z', 12), sp(-3.05, 22.85, z + 1.25, 0.2, 10)], 0xf0c870); draw(b, 'paint', [cy(1.5, 22.85, z + 0.01, 0.15, 0.03, 'z', 14)], INKY, true);
  block(b, [-2.35, 22.85, z + 0.55], [2.0, 0.3, 0.5], 'metal');
  b.way([-3.0, 23.02, z + 0.55], { tol: 0.4, note: 'winding crank' });
  b.way([-0.95, y + 0.13, z + 0.42], { tol: 0.45, note: 'hour hand' }); b.way([2.5, y + 0.13, z + 0.42], { tol: 0.45, note: 'minute hand' });
}
