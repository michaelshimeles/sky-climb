// Everything the route does not touch: ruins and islets that give the garden depth. Some of it catches people who fall.
import { Matrix4 } from 'three';
import type { Builder } from '../../builder.ts';
import { islandRock } from './forms.ts';
import { at, brazier, column, cypress, deadTree, debris, hedge, islet, ivy, P, recarve, urn } from './parts.ts';

export function scenery(b: Builder): void {
  colonnade(b);
  // A lion on a plinth, looking at the balustrade and disapproving.
  at(b, 252, 54, 9.5, () => {
    islet(b, 4.6, 5.2, 7, 21, { grass: 20 });
    b.slab([0, 1.5, 0], [4.4, 1.5, 5.6], 'marble', { tint: 0xf4e6cd, chamfer: 0.08 }); b.slab([0, 1.75, 0], [4.9, 0.25, 6.1], 'marble', { tint: 0xfff3df });
    b.at([0, 1.7, 0], 0, () => recarve(b, 'lion', 20, -90));
    cypress(b, [2.4, 0, -4], 6); cypress(b, [2.4, 0, 4], 6.6);
  });
  // Sunken garden under the loose drums: soft landing, dull pool, and stepping stones back to the terrace.
  at(b, 262, 43.4, 3.2, () => {
    islet(b, 5.6, 7.2, 2.8, 23, { keepClear: (x, z) => Math.abs(x) < 2.4 && Math.abs(z) < 3.6 });
    b.slab([0, 0.05, 0], [4.2, 0.2, 6.6], 'marble', { tint: 0xf4e6cd, chamfer: 0.06 }); b.slab([0, 0.08, 0], [3, 0.06, 5.4], 'porcelain', { tint: 0x4f7f78, surface: 'glass', chamfer: 0 });
    for (const x of [-1, 1]) for (const z of [-1, 1]) { b.disc([x * 0.8 * z, 0.1, z * 1.4 + x * 0.3], 0.42, 0.03, 'paper', { tint: 0x7d9a4a, solid: false, detail: true, segs: 12 }); b.at([x * 4, 0, z * 3.4], x * 40, () => hedge(b, 0.8, 0.9, 2.2)); }
    deadTree(b, [3.9, 0, 0.4], 6); urn(b, [-2.9, 0, 0], 1.1);
  });
  for (const [deg, r, y, s] of [[249.6, 45.8, 4.5, 1.9], [243.2, 46.8, 5.7, 1.7], [236.8, 47.2, 6.6, 1.8], [230.4, 47.4, 7.4, 1.6]] as const) at(b, deg, r, y, () => { b.slab([0, 0, 0], [s, 0.3, s], 'marble', { rot: deg * 3, tint: 0xfff3df, chamfer: 0.06 }); b.slab([0, -0.3, 0], [s * 0.7, 0.5, s * 0.7], 'sandstone', { rot: deg * 3 + 12, tint: 0xeed9b8, chamfer: 0.12 }); });
  // Small islets drifting further out.
  const small: [number, number, number, number][] = [[212, 55.5, 14, 2.6], [300, 54.5, 31, 2.8], [333, 24, 14, 3], [398, 55, 24, 3.2], [432, 50, 36, 2.8], [470, 53, 50, 3.4], [548, 50, 60, 3], [610, 47, 74, 2.6], [655, 52, 58, 3.2], [757, 55, 82, 3]];
  small.forEach(([deg, r, y, size], i) => at(b, deg, r, y, () => {
    islet(b, size, size * b.range(0.9, 1.25), size * 2.2, 30 + i, { grass: Math.round(size * 6) });
    if (i % 3 === 0) { column(b, [0, 0, 0], b.range(3.5, 5), 0.5, { base: true, snapped: 0.8 }); cypress(b, [size * 0.5, 0, -size * 0.3], 4.6); b.at([-size * 0.45, 0, 0.4], 30, () => hedge(b, 1.6, 0.8, 0.7)); }
    else if (i % 3 === 1) { deadTree(b, [0, 0, 0], 5.4); urn(b, [size * 0.5, 0, 0.6], 0.8); b.slab([-size * 0.4, 0.3, 0.7], [1.3, 0.6, 0.8], 'marble', { rot: [6, 34, 8], tint: 0xf4e6cd, chamfer: 0.07 }); }
    else { cypress(b, [-0.5, 0, 0], 6.2); cypress(b, [size * 0.4, 0, size * 0.4], 4.8); cypress(b, [size * 0.3, 0, -size * 0.45], 5.4); }
  }));
}

/** Half a ring of columns with its architrave, hanging under the temple. A fall from above can end here, at half the price. */
function colonnade(b: Builder): void {
  const y = 24, r = 21, from = 452, step = 17, n = 9, h = 8.6;
  for (let i = 0; i < n; i++) {
    const deg = from + i * step, gone = i === 3 || i === 7;
    at(b, deg, r, y - h, () => {
      if (gone) column(b, [0, h * 0.62, 0], 2.8, 0.78, { snapped: 1, base: true, tilt: [18, 0, -12] });
      else column(b, [0, 0, 0], h, 0.78, { base: true, cap: true, capW: 2.1, gold: i % 2 === 0 });
      if (!gone) { b.slab([0, 0, 0], [2.6, 0.7, 2.6], 'sandstone', { tint: 0xffecd0, chamfer: 0.1 }); b.mesh(islandRock(1.7, 1.7, 3.2 + (i % 3), 60 + i), 'moon', new Matrix4().makeTranslation(0, -0.6, 0), { keepUv: true, tint: 0xffe6c4 }); }
      if (i % 2) ivy(b, [0.5, h - 0.4, 0.4], [0.5, 1, 0.6], 0.2, 70, 0.4);
    });
    if (i < n - 1 && i !== 2 && i !== 6 && i !== 3) {
      const A = P(deg - (i === 0 || i === 4 ? 3 : 0), r, y + 0.95), B = P(deg + step + (i === 5 ? 4 : 0), r, y + 0.95);
      b.plank(A, B, 1.7, 0.95, 'marble', { tint: 0xfff3df, chamfer: 0.06 });
      b.plank([A[0], A[1] + 0.3, A[2]], [B[0], B[1] + 0.3, B[2]], 2.1, 0.3, 'marble', { tint: 0xf1e2c6, chamfer: 0.05 });
    }
  }
  at(b, from + step * 0.5, r, y + 1.25, () => brazier(b, [0, 0, 0], 1.2, 0));
  at(b, from + step * 5.5, r, y + 1.25, () => brazier(b, [0, 0, 0], 1.2, 0));
  at(b, from + step * 3.4, r, y - 5, () => debris(b, 14, [3, 4, 5], 0.9));
}
