// First stretch: the gate, broken stairs, clipped trees, a balustrade over nothing, and a column that came apart in the air.
import type { Builder } from '../../builder.ts';
import { at, balustrade, column, cypress, debris, drum, hedge, islet, IVORY, ivy, P, pier, plaque, steps, topiary, urn, GILT } from './parts.ts';

export function garden(b: Builder): void {
  // ---- the gate ----
  at(b, 188.8, 41, 0.7, () => {
    islet(b, 5.2, 6.2, 1.1, 1, { keepClear: (x, z) => Math.abs(x) < 1.1 && Math.abs(z) < 6 });
    // Gravel walk between two hedges.
    b.slab([0, 0.02, 0], [2, 0.06, 11], 'gravel', { surface: 'dirt', tint: 0xfff0d8, chamfer: 0, solid: false });
    for (const s of [-1, 1]) { b.at([s * 2.5, 0, -2.6], 0, () => hedge(b, 0.8, 0.95, 3.2)); b.at([s * 2.6, 0, 3.4], 0, () => hedge(b, 0.8, 0.95, 2.4)); }
    column(b, [-1.9, 0, 0], 5.2, 0.52, { cap: true, base: true, gold: true });
    column(b, [1.9, 0, 0], 4.1, 0.52, { base: true, snapped: 0.9 });
    // Half of the lintel still holds. The other half lies in the grass.
    b.slab([-1.5, 6, 0], [2.9, 0.8, 1.1], 'marble', { tint: 0xfff3df, rot: [0, 0, 0], chamfer: 0.06 });
    b.slab([-1.7, 6.2, 0], [3.6, 0.2, 1.5], 'marble', { tint: 0xf1e2c6, chamfer: 0.05 });
    b.slab([3.5, 0.55, -0.4], [2.5, 0.8, 1.05], 'marble', { rot: [4, 38, -14], tint: 0xf4e6cd, chamfer: 0.07 });
    ivy(b, [-3.1, 6.1, 0.5], [-1.9, 1.2, 0.6], 0.2, 80, 0.4); ivy(b, [-2.9, 6.0, -0.5], [0, 5.2, -0.5], 0.3, 60, 0.3);
    cypress(b, [-3.9, 0, 0.4], 6.4); cypress(b, [4.1, 0, 2.2], 5.4);
    urn(b, [-1.45, 0, 5.1], 0.8); urn(b, [1.45, 0, 5.1], 0.8);
    plaque(b, [1.35, 0, -4.6], 160);
    b.way([0, 0, -4.9], { note: 'gate' });
    b.way([0, 0, 5.1]);
  });

  // ---- two flights of a staircase, no building ----
  at(b, 199.4, 41, 1.05, () => {
    const [L, H] = steps(b, 12, 2.4);
    b.way([0, 0.48, 0.62], { note: 'stairs' }); b.way([0, H, L - 0.35]);
    b.at([1.5, H - 0.1, L - 0.5], 0, () => urn(b, [0, 0, 0], 0.7, { solid: false }));
    ivy(b, [-1.2, 0.4, 0.6], [-1.25, H - 0.4, L - 0.2], 0.1, 60);
  });
  at(b, 209, 42.2, 4.45, () => {
    const [L, H] = steps(b, 13, 2.2, { tint: 0xfff6ea });
    b.way([0, 0.48, 0.6]); b.way([0, H, L - 0.35]);
    b.at([0, 0, L / 2], 0, () => debris(b, 7, [3, 3.5, 3], 0.5));
  }, 5);

  // ---- a scrap of terrace with trees in pots ----
  at(b, 222.2, 43.2, 8, () => {
    terrace(b, 4.6, 5.2);
    b.at([-1.5, 0, -1.2], 0, () => topiary(b, [0, 0, 0], { r: 0.75, h: 2.3, tiers: true }));
    b.at([1.6, 0, 1.7], 0, () => urn(b, [0, 0, 0], 1.05));
    b.way([0, 0, -1.7], { note: 'terrace' }); b.way([0, 0, 1.9]);
  });
  at(b, 229.1, 43.4, 6.3, () => {
    b.slab([0, 0, 0], [1.6, 0.5, 1.6], 'marble', { tint: 0xfff3df }); b.slab([0, -0.5, 0], [1.2, 0.7, 1.2], 'sandstone', { tint: 0xffecd0 });
    const y = topiary(b, [0, 0, 0], { bounce: 11, r: 1.3, h: 2.1 });
    b.way([0, y, 0], { via: 'bounce', note: 'clipped tree', tol: 1.1 });
  });
  // Another one, a size too large, only for looking at.
  at(b, 226, 50, 5, () => { b.slab([0, 0, 0], [2.2, 0.6, 2.2], 'marble'); topiary(b, [0, 0, 0], { r: 1.6, h: 3.6, tiers: true, bounce: 11 }); });

  // ---- balustrade ----
  at(b, 236, 43.6, 12.1, () => {
    terrace(b, 4.4, 4.6);
    b.way([-0.2, 0, -0.9]);
    // A lower shelf keeps going under the first rail, on the inside only.
    b.slab([-0.95, -0.2, 4.6], [1.6, 0.34, 4.8], 'marble', { tint: 0xf4e6cd });
    b.at([1, 1.2, 1.7], 0, () => pier(b));
    b.way([1, 1.2, 1.7], { note: 'first pier' });
    b.at([1, 1.19, 2.1], 0, () => balustrade(b, 6, { miss: [4, 9, 10] }));
    b.at([1, 1.2, 8.5], 0, () => pier(b));
    b.way([1, 1.2, 8.5], { note: 'rail' });
    b.at([-1.7, 0, -1.4], 0, () => urn(b, [0, 0, 0], 1.1));
    ivy(b, [1.3, 1.1, 2.2], [1.3, 0, 7.8], 0.1, 90, 0.3);
  });
  at(b, 251.2, 44.4, 13.7, () => {
    b.at([0, 0, 0], 0, () => pier(b)); b.way([0, 0, 0], { note: 'over nothing' });
    b.at([0, -0.01, 0.4], 0, () => balustrade(b, 4.8, { miss: [2, 6], w: 0.4 }));
    b.at([0, 0, 5.6], 0, () => pier(b, { w: 0.95 }));
    b.way([0, 0, 5.6]);
    b.at([0, -2.6, 2.6], 0, () => debris(b, 8, [1.6, 1.4, 3.4], 0.5));
  }, -4);

  // ---- a column that came apart ----
  const string: [number, number, number, boolean][] = [[262.4, 43.4, 15.1, false], [267.6, 41.4, 16.7, true], [272.8, 42.8, 18.3, false], [278, 41.2, 19.8, true]];
  string.forEach(([deg, r, y, moves], i) => {
    const size = i === 2 ? 1.05 : 1.25;
    if (moves) {
      const id = b.mover(`drum${i}`, P(deg, r, y), { k: 'all', of: [{ k: 'bob', amp: [0, 0.28, 0], period: 5.2, phase: i * 0.2 }, { k: 'spin', axis: [0, 1, 0], period: i === 1 ? 26 : -22 }] }, () => drum(b, size, 0.95));
      b.way([0, 0, 0], { on: id, tol: 0.8, note: 'loose drum' });
    } else { at(b, deg, r, y, () => drum(b, size, 0.95, { tint: IVORY }), 0); at(b, deg, r, y, () => b.way([0, 0, 0], { tol: 0.8, note: 'drum' })); }
  });
  // The foot of the same column hangs below, pointing the wrong way.
  at(b, 268, 41.5, 9, () => { column(b, [0, 0, 0], 3.4, 1.25, { base: true, snapped: 1.2, tilt: [14, 20, 158] }); debris(b, 9, [4, 3, 6], 0.55); });
}

/** Paved scrap of terrace, torn at the edges. Origin at the middle of the paving. */
export function terrace(b: Builder, w: number, d: number): void {
  b.slab([0, 0, 0], [w, 0.26, d], 'marble', { tint: 0xfff6e6, chamfer: 0.05 });
  b.slab([0, -0.26, 0], [w * 0.9, 0.5, d * 0.92], 'sandstone', { tint: 0xffecd0, chamfer: 0.1 });
  b.slab([w * 0.06, -0.76, -d * 0.04], [w * 0.62, 0.6, d * 0.6], 'sandstone', { rot: 6, tint: 0xeed9b8, chamfer: 0.14, solid: false });
  b.slab([-w * 0.05, -1.36, d * 0.05], [w * 0.3, 0.6, d * 0.34], 'sandstone', { rot: -14, tint: 0xdcc6a2, chamfer: 0.14, solid: false });
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) b.slab([x * (w / 2 - 0.22), 0.02, z * (d / 2 - 0.22)], [0.34, 0.05, 0.34], GILT, { tint: 0xf0aa32, detail: true });
}
