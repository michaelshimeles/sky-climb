// From the attic window to the chess table: floorboards, a rug, dominoes, a footstool, the armchair and a folding rule.
import type { V3 } from '../../../shared/types.ts';
import type { Builder } from '../../builder.ts';
import { bar, block, bx, cy, draw, sp, torus } from '../street/kit.ts';
import { book, BRASS, domino, floorboards, foldingRule, footstool, GREEN, INKY, matchbox, MUSTARD, PAPER, pillow, TEAL } from './parts.ts';
import type { Track } from './track.ts';

export function parlour(b: Builder, t: Track): void {
  // Floor just inside the window, broken off a few steps in.
  t.at(500, () => {
    floorboards(b, 7, [[2.74, 7.4], [2.74, 9.1], [2.74, 8.3], [2.74, 9.4], [2.74, 8.8], [2.74, 7.7], [2.74, 6.4]]);
    b.model('suitcase', [2.5, 0, 5.0], { scale: 2.4, rot: 78, collide: 'box', surface: 'cloth' });
    b.at([-2.7, 0.9, 5.4], -14, () => matchbox(b, 1.5, 0.9, 2.6, 0.9, 0x7fa89c));
    // A thread of cobweb light: bare bulb on its flex.
    draw(b, 'paint', [bar([-1.6, 8.5, 6.6], [-1.6, 4.1, 6.6], 0.03, 5), cy(-1.6, 3.95, 6.6, 0.16, 0.4, 'y', 12)], INKY); draw(b, 'glow', [sp(-1.6, 3.5, 6.6, [0.3, 0.38, 0.3], 14)], 0xffce86); b.light([-1.6, 3.5, 6.6], 0xffc787, 1.6, 0.8);
    b.way([0.3, 0, 7.8], { tol: 0.8, note: 'floorboards' });
  });
  // The rug has decided to fly.
  t.go(12.6);
  const rug = b.mover('rug', t.p(500.55), { k: 'all', of: [{ k: 'bob', amp: [0, 0.28, 0], period: 5 }, { k: 'swing', axis: [0, 0, 1], amp: 0.045, period: 7 }] }, () => {
    b.slab([0, 0, 0], [3.7, 0.14, 3.9], 'velvet', { tint: GREEN, chamfer: 0.04 });
    draw(b, 'velvet', [bx(0, 0.004, 1.55, 3.3, 0.012, 0.16), bx(0, 0.004, -1.55, 3.3, 0.012, 0.16), bx(1.45, 0.004, 0, 0.16, 0.012, 3.1), bx(-1.45, 0.004, 0, 0.16, 0.012, 3.1), bx(0, 0.004, 0, 1.0, 0.012, 1.0, [0, 45, 0]), ...[-1, 1].flatMap((x) => [-1, 1].map((z) => bx(x * 0.95, 0.004, z * 0.95, 0.34, 0.012, 0.34, [0, 45, 0])))], PAPER);
    draw(b, 'velvet', [bx(0, 0.009, 0, 0.6, 0.012, 0.6, [0, 45, 0])], MUSTARD, true);
    draw(b, 'cloth', [-1, 1].flatMap((s) => Array.from({ length: 19 }, (_, i) => bx(-1.77 + i * 0.197, -0.17 - (i % 3) * 0.02, s * 2.02, 0.07, 0.3, 0.05, [s * -24, 0, 0]))), PAPER, true);
  }, -t.a);
  b.way([0, 0, 0], { on: rug, tol: 1.4, note: 'rug' });

  // Dominoes on a shelf that lost one bracket. The shelf catches whoever misses.
  t.go(8.85);
  t.at(502.8, () => {
    const faces = [[1, 3], [6, 2], [4, 4], [5, 1], [2, 6]] as const, H = 4.4;
    b.plank([0, -H - 1.55 + 0.02, -6.4], [0, -H + 1.8 + 0.02, 8.0], 3.9, 0.34, 'darkwood', { tint: 0xffd0a8 });
    draw(b, 'brass', [-1, 1].map((s) => bar([s * 1.2, -H - 1.6, -5.4], [s * 1.2, -H - 3.4, -6.2], 0.09, 8)), BRASS);
    faces.forEach(([u, v], i) => { const z = -4.7 + i * 2.35, y = -1.1 + i * 0.55; b.at([[0, 0.35, -0.3, 0.3, 0][i]!, y, z], [[0, 0, 0, 0, 0][i]!, [2, -5, 4, -3, 2][i]!, 0], () => domino(b, H, u, v)); b.way([[0, 0.35, -0.3, 0.3, 0][i]!, y + 0.01, z], { tol: 0.42, note: 'domino' }); });
    // Two that have already gone over, and a box to climb back up on.
    b.at([1.0, -H - 1.0, -6.9], [84, 12, 0], () => domino(b, H, 3, 5));
    b.at([0, -H + 1.75 + 0.95, 6.9], 90, () => matchbox(b, 1.7, 0.95, 2.7, 0.7, MUSTARD));
    b.at([0.9, -H + 1.75 + 1.9, 6.75], 84, () => matchbox(b, 1.5, 0.95, 1.0, 0, TEAL));
  });

  // Footstool and armchair on their own piece of floor.
  t.go(8.7);
  t.at(503.4, () => {
    footstool(b, 1.5, 2.0, 0x8a5a34, 11);
    floorboards(b, 10.5, [[-1.9, 9.2], [-2.6, 10.6], [-2.2, 9.9], [-3.0, 10.8], [-2.4, 11.0], [-2.9, 10.2], [-2.0, 9.6]], -2.1);
    b.at([-2.6, -1.05, -0.4], 30, () => book(b, 1.9, 1.05, 2.7, 0x7a5a78)); b.at([2.7, -1.35, 0.4], -18, () => book(b, 2.0, 0.75, 2.8, 0x3f7f86, 'TIDES'));
    b.way([0, 0.05, 0], { via: 'bounce', tol: 1.0, note: 'footstool' });
  });
  t.go(5.9);
  t.at(503.4, () => {
    b.model('armchair', [0, 0, 0], { scale: 9, rot: 180, tint: 0x3d9468, surface: 'cloth' });
    for (const [x, z] of [[-2.9, -2.3], [2.9, -2.3], [-2.6, 2.6], [2.6, 2.6]] as const) { b.at([x, -0.02, z], x * 9, () => book(b, 1.9, 0.72, 2.3, [0x9a6a4a, 0x54708a, 0x6f8a5a, 0xb0894a][(x > 0 ? 1 : 0) + (z > 0 ? 2 : 0)]!)); b.at([x * 1.03, -0.74, z], x * -6, () => book(b, 2.1, 0.7, 2.5, [0x54708a, 0xb0894a, 0x9a6a4a, 0x6f5a78][(x > 0 ? 1 : 0) + (z > 0 ? 2 : 0)]!)); b.at([x, -1.44, z], x * 4, () => book(b, 2.0, 0.62, 2.4, [0x6f8a5a, 0x7a4a4a, 0x54708a, 0x9a6a4a][(x > 0 ? 1 : 0) + (z > 0 ? 2 : 0)]!)); }
    b.at([0.5, 5.15, 0.75], [-6, 12, 0], () => pillow(b, [2.7, 0.9, 2.5], 0xe2b25a, { bounce: 12.2, stripe: 0xf0dcae, button: true }));
    // Honest footing along the carved crest of the back.
    for (const [x, y, a] of [[0, 9.3, 0], [-1.6, 9.05, 7], [1.6, 9.05, -7]] as const) block(b, [x, y - 0.14, 3.12], [1.75, 0.3, 0.72], 'wood', [0, 0, a]);
    b.way([-0.6, 4.45, -1.5], { tol: 0.9, note: 'armchair' }); b.way([0.5, 5.15, 0.75], { via: 'bounce', tol: 0.9, note: 'cushion' });
    b.way([0, 9.32, 3.1], { tol: 0.6, note: 'top of the armchair' });
    // Folding rule, half unfolded.
    const z = [5.5, 9.0, 12.5, 16.0, 19.3], x = [-1.4, 1.9, -1.9, 1.8, -0.6], y = [9.45, 10.8, 12.2, 13.6, 14.8];
    const pts = z.map((zz, i): V3 => [x[i]! - (zz * zz) / 62, y[i]!, zz]);
    foldingRule(b, pts);
    pts.forEach((p) => b.way([p[0], p[1] + 0.05, p[2]], { tol: 0.5, note: 'folding rule' }));
  });

  // Tripod table with a chess board: a wide, calm place.
  t.go(19.3 + 2.3 + 7.5);
  t.at(518.9, () => {
    b.disc([0, 0, 0], 7.7, 0.4, 'finewood', { tint: 0xffd8ae, segs: 48 });
    draw(b, 'darkwood', [torus(0, -0.2, 0, 7.7, 0.22, [90, 0, 0], 56, 8), cy(0, -0.7, 0, 3.2, 0.6, 'y', 28, 2), cy(0, -4.6, 0, 0.75, 7.4, 'y', 20, 0.8), sp(0, -4.2, 0, [1.15, 1.0, 1.15], 20), torus(0, -6.4, 0, 0.95, 0.22, [90, 0, 0], 24, 8), sp(0, -8.0, 0, [1.2, 0.9, 1.2], 20)], 0xffc8a0);
    for (const a of [30, 150, 270]) { const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180); b.tube([[c * 0.6, -7.7, s * 0.6], [c * 2.4, -8.0, s * 2.4], [c * 3.9, -9.6, s * 3.9], [c * 5.0, -10.2, s * 5.0]], 0.32, 'darkwood', { tint: 0xffc8a0 }); }
    b.model('chess', [0, 0, 0], { scale: 20, rot: [0, 84, 0], collide: 'none' });
    b.at([0, 0, 0], 84, () => {
      block(b, [0, 0.16, 0], [11, 0.33, 11], 'wood');
      // The men stand in two rows on each side; the way between them is free.
      for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const x = (i - 3.5) * 1.19; b.collider({ t: 'cyl', r: 0.32, hh: 0.45 }, [x, 0.75, s * 2.98], 0, 'wood', { noGrab: true }); b.collider({ t: 'cyl', r: 0.4, hh: [0.65, 0.75, 0.75, 1.1, 1.0, 0.75, 0.75, 0.65][i]! }, [x, 0.3 + [0.65, 0.75, 0.75, 1.1, 1.0, 0.75, 0.75, 0.65][i]!, s * 4.17], 0, 'wood', { noGrab: true }); }
    });
    // Tea gone cold, and a lamp.
    b.model('teaset', [-5.0, 0, -4.4], { scale: 6, rot: 35, surface: 'glass', collide: 'hull' });
    b.way([0.2, 0.36, -4.6], { tol: 0.9, note: 'chess board' });
    b.trigger('view', [0, 0.4, 0], 4, 'attic-view');
    b.way([0.2, 0.02, 7.0], { tol: 0.7, note: 'table edge' });
  });
}
