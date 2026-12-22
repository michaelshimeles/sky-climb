// Middle: two flat wheels in mesh. The big one turns around the tower's own axis and is crossed on its rim, over fixed click levers.

import type { Builder } from '../../builder.ts';
import { arbor, C, cock, gear, lamp, lathe, mesh, out, P, pillar, RAD, rings, screwRing, shaft, spinY, TAU } from './parts.ts';
import { cog } from './weights.ts';

export const GREAT = { y: 837.8, n: 40, r: 15.5, t: 1.1, period: 66 };
/** Height of the clock's base plates. */
export const FOOT = 842.1;
const THIRD = { y: 838.0, n: 16, r: 6.2, at: 84 };

export function train(b: Builder): void {
  const a = P(77.6, 30.6, 834.1), c = P(82.4, 30.9, 836.2);
  cog(b, a, 1.45, 12, { staff: 5 });
  b.way(a);
  lamp(b, P(76, 31.6, 834.1), 0.16, 0.5, 0.8);
  cock(b, c, 3.0, 2.2, out(82.4) + 90);
  pillar(b, P(82.4, 32.6, 828), 8, 0.28);
  lamp(b, P(80.4, 31.4, 836.2), 0.2, 0.8, 1.1);
  b.way(c);

  // The great wheel. Seen from above, its angle runs against ours, so a negative period turns it along the route.
  b.mover('great-wheel', [0, GREAT.y - GREAT.t / 2, 0], spinY(-GREAT.period), () => {
    gear(b, { n: GREAT.n, r: GREAT.r, t: GREAT.t, axis: 'y', win: [[8.0, 11.2, 8, 1.7], [3.4, 6.2, 5, 1.3]] }, 'brass', C.brass);
    rings(b, 'y', [14.2, 11.6, 7.4, 2.9], GREAT.t, C.brassLight, 0.06);
    screwRing(b, 'y', 6.85, 10, GREAT.t, 0.22);
    b.shape(lathe([[1.0, 0], [2.6, 0], [2.6, 0.18], [1.9, 0.5], [1.5, 1.4], [1.7, 1.55], [1.7, 2.0], [0, 2.0]], 36), [0, GREAT.t / 2, 0], 'brass', { tint: C.brassLight, collide: 'hull' });
    gear(b, { n: 12, r: 1.9, t: 2.2, axis: 'y' }, 'steel', C.steel, { p: [0, -GREAT.t / 2 - 1.1, 0] });
    for (let i = 0; i < 4; i++) { const q = (i / 4) * TAU + 0.4; lamp(b, [Math.cos(q) * 7.1, GREAT.t / 2, Math.sin(q) * 7.1], 0.2, 0.7, 0.9); }
    rings(b, 'y', [12.9], GREAT.t, C.brassLight, 0.32); rings(b, 'y', [2.2], GREAT.t, C.steel, 0.12, 'steel');
    screwRing(b, 'y', 14.55, 20, GREAT.t, 0.16);
  });
  const m = mesh(GREAT.n, -GREAT.period, 0, -THIRD.at * RAD, THIRD.n);
  const hub = P(THIRD.at, GREAT.r + THIRD.r, THIRD.y);
  b.mover('third-wheel', [hub[0], THIRD.y - 0.5, hub[2]], spinY(m.period, m.phase), () => {
    gear(b, { n: THIRD.n, r: THIRD.r, t: 1.0, axis: 'y', win: [[1.7, 3.6, 5, 0.9]] }, 'brass', C.brassDark);
    rings(b, 'y', [5.0, 4.1, 1.3], 1.0, C.brassLight, 0.05);
    screwRing(b, 'y', 4.55, 8, 1.0, 0.18);
    b.disc([0, 0.62, 0], 0.75, 0.2, 'steel', { tint: C.blue, solid: false });
    b.collider({ t: 'cyl', r: 0.75, hh: 0.1 }, [0, 0.56, 0], 0, 'metal');
    shaft(b, [0, -0.5, 0], [0, -8, 0], 0.4, C.steel, 4, false);
    gear(b, { n: 10, r: 1.4, t: 1.6, axis: 'y' }, 'steel', C.steel, { p: [0, -2.4, 0], solid: false });
  });
  b.way(P(80.2, 26.0, THIRD.y), { tol: 0.9 });
  b.way(P(81.5, 14.2, GREAT.y), { tol: 0.9 });

  // Fixed click levers reach over the rim. The wheel slides by underneath.
  const lever = (deg: number, h: number, thick: number, wide: number) => {
    b.at(P(deg, 0, 0), out(deg), () => {
      pillar(b, [0, GREAT.y - 6, 18.3], 6 + h + 0.35, 0.36);
      b.box([0, GREAT.y + h - thick / 2, 14.0], [wide, thick, 8.6], 'steel', { tint: C.blue, chamfer: 0.06 });
      b.box([0, GREAT.y + h - thick / 2, 9.9], [wide * 1.25, thick * 1.1, 0.7], 'brass', { tint: C.brassLight });
      b.disc([0, GREAT.y + h + 0.36, 18.3], 0.62, 0.34, 'brass', { tint: C.brassLight, solid: false });
      lamp(b, [0, GREAT.y + h + 1.0, 18.3], 0.34, 1);
    });
  };
  lever(121, 0.78, 0.34, 0.6);
  lever(188, 1.5, 0.95, 1.5);
  lever(254, 0.8, 0.34, 0.6);
  for (const d of [105, 137]) b.way(P(d, 13.9, GREAT.y), { tol: 0.9 });
  b.way(P(172, 13.9, GREAT.y), { tol: 0.9 });
  b.way(P(188, 13.6, GREAT.y + 1.5), { tol: 0.6 });
  for (const d of [208, 239, 270, 295]) b.way(P(d, 13.9, GREAT.y), { tol: 0.9 });

  // Out again along two bare arbors with nothing below.
  const k0 = P(312, 18.4, 838.0);
  cock(b, k0, 2.8, 2.2, out(312));
  b.way(k0);
  lamp(b, P(309.4, 18.6, 838.0), 0.2, 0.8, 1.1);
  const k1 = P(312, 28.6, 838.4);
  cog(b, k1, 1.3, 10, { staff: 3 });
  arbor(b, k0, k1, 0.13, 0.88, 0.22, C.steel, 0.02);
  b.way(k1);
  lamp(b, P(310.2, 29.3, 838.4), 0.16, 0.6, 0.8);
  // The foot of the escapement's frame.
  const k2 = P(315.2, 37.4, FOOT);
  arbor(b, k1, k2, 0.12, 0.86, 0.2, C.blueLight, 0.04);
  b.way(k2, { tol: 0.8 });
}

/** Smaller wheels stacked on the centre arbor, all on one shaft. They fill the middle of the works and catch a few unlucky climbers. */
export function centre(b: Builder): void {
  shaft(b, [0, 808, 0], [0, 836.4, 0], 0.7, C.steel, 6);
  b.mover('centre-arbor', [0, 862, 0], spinY(48), () => {
    const wheel = (y: number, n: number, r: number, t: number, tint: number, k: number) => b.at([0, y, 0], 0, () => {
      for (let i = 0; i < 3; i++) { const q = (i / 3) * TAU; lamp(b, [Math.cos(q) * r * 0.87, t / 2, Math.sin(q) * r * 0.87], 0.2, 0.6, 0.8); }
      gear(b, { n, r, t, axis: 'y', win: [[r * 0.3, r * 0.76, k, r * 0.12]] }, 'brass', tint, { plain: true });
      rings(b, 'y', [r * 0.87, r * 0.24], t, C.brassLight, 0.05);
      screwRing(b, 'y', r * 0.82, k * 2, t, 0.14);
    });
    wheel(-11, 28, 7.4, 0.7, C.brassDark, 5);
    wheel(4, 22, 5.2, 0.6, C.brass, 6);
    wheel(18.5, 32, 9.0, 0.7, C.brass, 6);
    for (const y of [-14, -7, 1, 9, 15.6]) gear(b, { n: 9, r: 1.25, t: 1.8, axis: 'y' }, 'steel', C.steel, { p: [0, y, 0], solid: false });
    shaft(b, [0, -22, 0], [0, 27, 0], 0.6, C.steel, 9);
  });
}
