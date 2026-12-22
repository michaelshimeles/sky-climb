// What is left of the attic floor. It is off the route: a chain of broken rafts that catches falls and leads back to the window.
import type { Builder } from '../../builder.ts';
import { bar, block, bx, cb, cy, draw, ring, sp, torus } from '../street/kit.ts';
import { book, BRASS, GREEN, matchbox, MUSTARD, PAPER, TEAL } from './parts.ts';

/** Raft of wide boards along z. `gaps` lists missing boards. */
function raft(b: Builder, a: number, r: number, y: number, w: number, l: number, gaps: number[]): void {
  ring(b, a, r, y, () => {
    const n = Math.round(w / 2), bw = w / n, nails: ReturnType<typeof cy>[] = [];
    for (let i = 0; i < n; i++) {
      if (gaps.includes(i)) continue;
      const x = -w / 2 + (i + 0.5) * bw, z0 = -l / 2 + ((i * 7) % 5) * 0.32, z1 = l / 2 - ((i * 11) % 6) * 0.3;
      b.slab([x, -(i % 3) * 0.025, (z0 + z1) / 2], [bw - 0.08, 0.3, z1 - z0], 'planks', { tint: [0xe2b88c, 0xf0cca0, 0xd8ae84][i % 3], chamfer: 0.03 });
      for (const f of [-0.32, 0.32]) for (const k of [-0.28, 0.28]) nails.push(cy(x + bw * k, 0.005, l * f, 0.07, 0.02, 'y', 6));
    }
    draw(b, 'steel', nails, 0x6f6a62, true);
    for (const f of [-0.32, 0.32]) b.box([0, -0.5, l * f], [w * 1.04, 0.5, 0.42], 'beam', { tint: 0xd8b48c });
  });
}

export function attic(b: Builder): void {
  // Clockwise under the clock, the sewing things and the bed, down to the window.
  raft(b, 128, 27, 504.8, 18, 13, [3]); raft(b, 163, 27, 504.5, 18, 15.5, [6]); raft(b, 200, 27.5, 504.8, 18, 14, [1]); raft(b, 236, 27, 504.4, 18, 14.5, [5]); raft(b, 269.5, 25.5, 503.4, 9, 12.5, []);
  // Under the table and across to the armchair.
  raft(b, 35.7, 27, 508.35, 18, 16, [7]); raft(b, 4, 30, 504.9, 13, 13, [1]);
  // More boards beside the window, so that the walk round ends on the first floor again.
  ring(b, 284.74, 39.29, 500, () => { for (const [x, z0, z1] of [[-4.5, 2.7, 9.6], [-6.4, 1.2, 8.2], [-8.3, 0.4, 7.0], [-10.2, 1.0, 5.6]] as const) b.slab([x, -0.03, (z0 + z1) / 2], [1.82, 0.3, z1 - z0], 'planks', { tint: x < -7 ? 0xe2b88c : 0xf0cca0, chamfer: 0.03 }); b.box([-7.2, -0.45, 4.2], [8.2, 0.44, 0.4], 'beam', { tint: 0xd8b48c }); });
  // Things nobody has moved in years.
  ring(b, 163, 27, 504.5, () => {
    b.model('suitcase', [5.6, 0, 2.6], { scale: 3.2, rot: 66, collide: 'box', surface: 'cloth' });
    b.at([4.6, 1.6, -4.0], 22, () => matchbox(b, 2.6, 1.6, 4.2, 1.2, 0xb98a5a));
    b.at([-6.2, 0.7, -2.4], 40, () => { book(b, 2.2, 0.7, 3.0, 0x54708a); b.at([0.2, 0.62, 0.1], -14, () => book(b, 1.9, 0.62, 2.6, 0x9a6a4a)); });
  });
  ring(b, 200, 27.5, 504.8, () => {
    // The other rug, still rolled up.
    draw(b, 'velvet', [bar([-5.6, 0.75, -4.6], [-4.2, 0.75, 4.8], 0.74, 20)], GREEN); draw(b, 'velvet', [bar([-5.61, 0.75, -4.68], [-4.19, 0.75, 4.88], 0.6, 18)], PAPER, true); draw(b, 'cloth', [torus(-5.2, 0.75, -2, 0.77, 0.05, [0, 8.5, 0], 22, 5), torus(-4.65, 0.75, 1.9, 0.77, 0.05, [0, 8.5, 0], 22, 5)], MUSTARD, true);
    block(b, [-4.9, 0.72, 0.1], [1.3, 1.44, 9.4], 'cloth', 8.5);
    // A tin of buttons.
    draw(b, 'steel', [cy(5.4, 0.8, 1.2, 1.5, 1.6, 'y', 30), torus(5.4, 1.6, 1.2, 1.5, 0.07, [90, 0, 0], 32, 5)], 0x7fa89c); draw(b, 'plastic', Array.from({ length: 9 }, (_, i) => cy(5.4 + Math.cos(i * 2.2) * 0.8, 1.62 + (i % 3) * 0.05, 1.2 + Math.sin(i * 2.2) * 0.8, 0.4, 0.1, 'y', 14)), TEAL, true); b.collider({ t: 'cyl', r: 1.55, hh: 0.83 }, [5.4, 0.83, 1.2], 0, 'metal');
  });
  ring(b, 236, 27, 504.4, () => {
    // One marble the size of a cartwheel, and a needle case.
    b.ball([4.8, 1.3, 1.6], 1.3, 'crystal', { tint: 0x9fd8d0, segs: 24, surface: 'glass' }); draw(b, 'glass', [sp(4.8, 1.3, 1.6, [0.5, 1.0, 0.35], 14)], TEAL);
    b.at([-5.4, 1.0, 1.2], -30, () => { draw(b, 'brass', [cy(0, -0.5, 0, 0.5, 4.4, 'z', 20), cy(0, -0.5, 2.3, 0.53, 0.3, 'z', 20), cy(0, -0.5, -0.4, 0.53, 0.12, 'z', 20)], BRASS); block(b, [0, -0.5, 0.1], [0.9, 0.95, 4.7], 'metal'); });
  });
  ring(b, 35.7, 27, 508.35, () => { b.at([6.6, 1.1, -4.8], 12, () => matchbox(b, 1.9, 1.1, 3.2, 1.0, TEAL)); draw(b, 'paper', [cb(-6.0, 0.03, -4.4, 2.6, 0.03, 3.4, 0, [0, 24, 0]), cb(-6.9, 0.05, -2.6, 2.6, 0.03, 3.4, 0, [0, -10, 0])], PAPER, true); draw(b, 'paint', [bx(-6.0, 0.05, -4.4, 1.9, 0.01, 0.06, [0, 24, 0]), bx(-6.1, 0.05, -4.9, 1.9, 0.01, 0.06, [0, 24, 0])], 0x3a3a3c, true); });
}
