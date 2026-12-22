// From the clock to the snow globe: a swinging lamp, thread reels, buttons, a needle, the brass bed, a shelf and a ukulele.
import type { Builder } from '../../builder.ts';
import { bar, beam, block, bx, cb, cy, draw, mat4, put, sp, torus, type Part } from '../street/kit.ts';
import { BLUE, book, BRASS, button, GREEN, INKY, MUSTARD, pillow, reel, snowGlobe, TEAL } from './parts.ts';
import type { Track } from './track.ts';

export function sewing(b: Builder, t: Track): void {
  // Pendant lamp on a long flex.
  t.go(6.3);
  const lamp = b.mover('lamp', t.p(548.5), { k: 'swing', axis: [0, 0, 1], amp: 0.2, period: 5.6, pivot: [0, 10, 0] }, () => {
    draw(b, 'cloth', [[cy(0, 0, 0, 1, 1, 'y', 32, 0.72)[0], mat4([0, -0.98, 0], undefined, [2.15, 1.9, 2.15])]], 0xf3dfae); draw(b, 'cloth', [cy(0, -0.03, 0, 1.56, 0.08, 'y', 32)], 0xf7ecd0);
    draw(b, 'velvet', [torus(0, -0.04, 0, 1.57, 0.07, [90, 0, 0], 36, 6), torus(0, -1.92, 0, 2.14, 0.08, [90, 0, 0], 40, 6)], GREEN); draw(b, 'cloth', Array.from({ length: 40 }, (_, i) => bx(Math.cos(i * 0.157) * 2.14, -2.14, Math.sin(i * 0.157) * 2.14, 0.07, 0.36, 0.07)), GREEN, true);
    draw(b, 'glow', [sp(0, -1.7, 0, [0.42, 0.52, 0.42], 16), cy(0, -1.94, 0, 1.9, 0.02, 'y', 28)], 0xd89a4a); draw(b, 'paint', [cy(0, 5, 0, 0.04, 10, 'y', 6)], 0x3a2f26); draw(b, 'brass', [cy(0, 0.14, 0, 0.22, 0.3, 'y', 14, 0.6), cy(0, 9.9, 0, 0.5, 0.3, 'y', 18, 0.5)], BRASS);
    b.light([0, -1.9, 0], 0xffc787, 3.4, 0.9);
    b.collider({ t: 'cyl', r: 1.6, hh: 0.12 }, [0, -0.1, 0], 0, 'cloth'); b.collider({ t: 'cyl', r: 1.85, hh: 0.75 }, [0, -1.1, 0], 0, 'cloth', { noGrab: true });
  }, -t.a);
  b.way([0, 0.03, 0], { on: lamp, tol: 1.3, note: 'lamp shade' });

  // Thread reels.
  t.go(5.3); t.at(549.6, () => { reel(b, 1.35, 3.3, TEAL, 3); b.way([0, 0, 0], { tol: 0.8, note: 'thread reel' }); }, 0, -0.4);
  t.go(4.4); t.at(550.7, () => { reel(b, 1.15, 2.5, MUSTARD); b.way([0, 0, 0], { tol: 0.7, note: 'thread reel' }); }, 0, 1.1);
  t.go(4.1); t.at(551.9, () => { reel(b, 1.05, 3.8, 0xe8dcc0, 2); b.way([0, 0, 0], { tol: 0.6, note: 'thread reel' }); }, 0, -0.6);
  // Buttons sewn to nothing.
  ([[3.9, 552.7, 0.7, 1.1, BLUE, 6], [3.7, 553.5, -0.5, 1.0, 0xf0e4cc, -7], [3.7, 554.4, 0.5, 1.05, GREEN, 5]] as const).forEach(([d, y, dx, r, c, tilt]) => { t.go(d); t.at(y, () => { b.at([0, 0, 0], [tilt, 0, tilt * 0.6], () => button(b, r, c)); b.way([0, 0.01, 0], { tol: 0.55, note: 'button' }); }, 0, dx); });
  b.trigger('hard', t.p(554.4), 3.2, 'attic-hard');

  // The needle, threaded, pushed through the air.
  t.go(3.1);
  t.at(555.0, () => {
    const L = 9.6, a: [number, number, number] = [0.3, 0, 0], c: [number, number, number] = [-1.2, 2.2, L], at = (f: number): [number, number, number] => [a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f - 0.13, a[2] + (c[2] - a[2]) * f];
    draw(b, 'steel', [bar(at(0.09), at(0.93), 0.16, 12), bar(at(0.93), at(1.09), 0.16, 12, 0.05), bar(at(0.0), at(0.02), 0.2, 12), bar([at(0.01)[0] - 0.16, at(0.01)[1], at(0.01)[2]], [at(0.1)[0] - 0.14, at(0.1)[1], at(0.1)[2]], 0.07, 8), bar([at(0.01)[0] + 0.16, at(0.01)[1], at(0.01)[2]], [at(0.1)[0] + 0.14, at(0.1)[1], at(0.1)[2]], 0.07, 8)], 0xe4e8ea);
    beam(b, a, c, 0.32, 0.24, 'metal');
    b.tube([[at(0.05)[0], at(0.05)[1] + 0.9, at(0.05)[2] + 0.2], at(0.05), [-0.6, -1.6, -0.6], [-1.8, -2.6, 0.8], [-1.2, -4.6, 1.6], [-2.4, -6.2, 0.6]], 0.06, 'cloth', { tint: TEAL, solid: false });
    b.way([0.22, 0.12, 0.5], { tol: 0.4, note: 'needle' }); b.way([-0.42, 1.06, L * 0.48], { tol: 0.4 }); b.way([-1.1, 2.06, L * 0.93], { tol: 0.4 });
  });
}

export function bedroom(b: Builder, t: Track): void {
  // The brass bed. Head at the far end.
  t.go(9.6 + 2.3 + 7);
  const base = 551.2;
  t.at(base, () => {
    b.model('bed', [0, 0, 0], { scale: 7, rot: 180, collide: 'none', tint: 0xf0d8a0, surface: 'metal' });
    for (const x of [-3.05, 3.05]) for (const z of [-6.85, 6.85]) block(b, [x, z > 0 ? 4.1 : 2.9, z], [0.26, z > 0 ? 8.2 : 5.8, 0.26], 'metal', 0, { noGrab: true });
    block(b, [0, 5.72, -6.85], [6.0, 0.22, 0.24], 'metal'); block(b, [0, 4.2, -6.85], [5.6, 2.8, 0.1], 'metal', 0, { noGrab: true });
    block(b, [0, 8.2, 6.85], [6.0, 0.24, 0.24], 'metal'); block(b, [0, 5.6, 6.85], [5.6, 5.0, 0.1], 'metal', 0, { noGrab: true });
    b.box([0, 3.4, 0], [5.7, 1.1, 13.2], 'cloth', { tint: 0xf3ead6, chamfer: 0.24 });
    draw(b, 'cloth', Array.from({ length: 7 }, (_, i) => bx(-2.4 + i * 0.8, 3.4, 0, 0.14, 1.115, 13.215)), 0x8fb0b8, true);
    // Patchwork quilt, folded back near the pillows.
    const cols = [GREEN, 0xe8d5a6, BLUE, 0xd8a24a, 0x7f9f78, 0xe3bfae, 0x3f7f86]; const cells = new Map<number, Part[]>();
    for (let i = 0; i < 6; i++) for (let k = 0; k < 9; k++) { const c = cols[(i * 3 + k * 5 + ((i * k) % 3)) % cols.length]!; let l = cells.get(c); if (!l) cells.set(c, (l = [])); l.push(put(puffTile(), [-2.55 + i * 1.02, 4.02, -5.9 + k * 1.02], undefined, [1.02, 0.16, 1.02])); }
    for (const [c, l] of cells) draw(b, 'cloth', l, c);
    draw(b, 'cloth', [cb(0, 4.06, 3.45, 6.2, 0.28, 0.9, 0.12)], 0xf3ead6); for (const s of [-1, 1]) draw(b, 'cloth', [cb(s * 3.06, 3.3, -1.7, 0.14, 1.5, 9.4, 0.06)], GREEN);
    block(b, [0, 3.98, -1.5], [6.2, 0.22, 9.8], 'cloth');
    b.at([-1.45, 5.0, 5.2], [-10, 4, 0], () => pillow(b, [2.7, 1.1, 2.1], 0xf6efdf, { mat: 'cloth', bounce: 14, stripe: 0xb9ccd0 })); b.at([1.45, 5.0, 5.2], [-10, -5, 0], () => pillow(b, [2.7, 1.1, 2.1], 0xf6efdf, { mat: 'cloth', bounce: 14, stripe: 0xb9ccd0 }));
    // Bedside things resting on the quilt.
    b.at([2.0, 4.72, -3.4], 24, () => book(b, 1.5, 0.6, 2.1, 0x7a5a78)); b.model('teddyrat', [-2.1, 4.1, -0.6], { scale: 9, rot: 200, collide: 'none' });
    b.way([-0.2, 4.1, -4.6], { tol: 1.2, note: 'bed' }); b.way([-1.0, 4.12, 1.6], { tol: 0.8 });
    b.way([-1.3, 5.02, 5.1], { via: 'bounce', tol: 0.9, note: 'pillow' });
  });

  // Wall shelf without a wall.
  t.go(7 + 2.0 + 5.6);
  t.at(562.6, () => {
    b.slab([0, 0, 0], [3.8, 0.34, 11.2], 'finewood', { tint: 0xf4cfa4, chamfer: 0.06 }); draw(b, 'finewood', [cb(-1.94, 0.02, 0, 0.14, 0.44, 11.3, 0.03), cb(1.94, 0.02, 0, 0.14, 0.44, 11.3, 0.03)], 0xe0b487);
    draw(b, 'brass', [-3.6, 3.6].flatMap((z) => [cb(-1.6, -1.3, z, 0.16, 2.2, 0.3, 0.03), bar([-1.5, -2.3, z], [1.5, -0.35, z], 0.09, 8), torus(-0.4, -1.0, z, 0.42, 0.06, undefined, 20, 6)]), BRASS);
    b.model('books', [-0.95, 0, -2.0], { scale: 10, rot: 90, collide: 'box', surface: 'cloth' });
    b.at([-1.0, 0, 2.2], 150, () => { b.model('alarmclock', [0, 0, 0], { scale: 13, collide: 'box', surface: 'metal' }); clockFace(b, 13); });
    // Candle stub in a dish.
    draw(b, 'brass', [cy(1.35, 0.08, 1.6, 0.55, 0.1, 'y', 24), torus(1.35, 0.14, 1.6, 0.55, 0.05, [90, 0, 0], 26, 6), torus(1.35, 0.2, 2.25, 0.18, 0.05, undefined, 14, 5)], BRASS); draw(b, 'paper', [cy(1.35, 0.6, 1.6, 0.26, 1.0, 'y', 16, 0.94), sp(1.47, 1.04, 1.7, [0.12, 0.2, 0.1], 8)], 0xf6eed8); draw(b, 'glow', [sp(1.35, 1.34, 1.6, [0.09, 0.2, 0.09], 8)], 0xffc05a); b.light([1.35, 1.35, 1.6], 0xffb765, 0.9, 0.35); block(b, [1.35, 0.5, 1.6], [0.5, 1.0, 0.5], 'cloth', 0, { noGrab: true });
    b.way([0.6, 0.02, -4.4], { tol: 0.9, note: 'shelf' }); b.way([0.2, 0.02, 4.7], { tol: 0.7 });
    // Ukulele, propped up as a ramp.
    b.at([0, 0.2, 5.5], [58, 0, 0], () => {
      b.model('ukulele', [0, 0, 0], { scale: 20, rot: 180, collide: 'none' });
      block(b, [0, 0.95, -0.02], [3.0, 1.9, 0.66], 'wood'); block(b, [0, 3.4, -0.02], [2.5, 3.0, 0.66], 'wood'); block(b, [0, 6.7, -0.22], [0.8, 4.2, 0.42], 'wood'); block(b, [0, 9.7, 0.0], [1.8, 1.7, 0.34], 'wood');
      b.way([0, 1.6, -0.36], { tol: 0.7, note: 'ukulele' }); b.way([0, 6.6, -0.44], { tol: 0.5 }); b.way([0, 9.7, -0.2], { tol: 0.6 });
    });
  });

  // Snow globe.
  t.go(5.5 + 9.0 + 2.0 + 3.6);
  t.at(567.7, () => { snowGlobe(b); b.way([0.4, 1.52, -3.05], { tol: 0.4, note: 'snow globe' }); b.way([3.05, 1.52, 0], { tol: 0.4 }); b.way([0, 1.52, 3.05], { tol: 0.4 }); });
}
const puffTile = () => cb(0, 0, 0, 1, 1, 1, 0.12)[0];

/** Paper dial for the scanned alarm clock, whose own face is dark glass. Model frame, front +z. */
export function clockFace(b: Builder, s: number): void {
  const y = 0.0682 * s, z = 0.0315 * s, r = 0.05 * s;
  draw(b, 'paper', [cy(0, y, z, r, 0.02, 'z', 36)], 0xf8efd8);
  draw(b, 'paint', [...Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; return bx(Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82, z + 0.015, r * 0.18, r * 0.05, 0.02, [0, 0, i * 30]); }), bar([0, y, z + 0.03], [-r * 0.36, y + r * 0.34, z + 0.03], r * 0.045, 4), bar([0, y, z + 0.03], [r * 0.2, y + r * 0.7, z + 0.03], r * 0.032, 4), cy(0, y, z + 0.03, r * 0.08, 0.04, 'z', 12)], INKY);
}
