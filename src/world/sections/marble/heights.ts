// Last stretch: off the forehead, over the cat, along a cornice with nothing under it, and up the last stairs.
import { Matrix4 } from 'three';
import type { V3 } from '../../../shared/types.ts';
import type { Builder } from '../../builder.ts';
import { SECTIONS } from '../../index.ts';
import { Batch, extrude, lathe, once } from './forms.ts';
import { at, column, cypress, debris, drum, gild, GILT, GOLD, goldRing, islet, ivy, P, plaque, steps, topiary, urn } from './parts.ts';

export function heights(b: Builder): void {
  // ---- stepping off the forehead ----
  const id = b.mover('slider', P(686, 8.6, 74.4), { k: 'path', pts: [[0, 0, 0], [Math.cos(686 * Math.PI / 180) * 4, 0.8, Math.sin(686 * Math.PI / 180) * 4]], period: 8, hold: 0.35 }, () => drum(b, 1.4, 0.9));
  b.way([0, 0, 0], { on: id, tol: 0.85, note: 'sliding drum' });
  at(b, 684, 16.9, 76, () => { drum(b, 1.2, 0.8); b.way([0, 0, 0], { tol: 0.8, note: 'drum' }); });
  at(b, 688.5, 21, 77, () => { drum(b, 1.05, 1.6); b.at([0, -2.4, 0.2], [20, 0, 24], () => drum(b, 1.05, 0.7)); b.way([0, 0, 0], { tol: 0.8 }); });
  at(b, 692.5, 24.9, 78.1, () => { b.at([0, -7, 0], 0, () => column(b, [0, 0, 0], 7, 0.7, { cap: true, capW: 1.9, gold: true })); b.way([0, 0, 0], { note: 'column top', tol: 0.8 }); });

  // ---- the cat ----
  at(b, 703, 30.6, 73, () => {
    b.at([0, -0.5, 0], 0, () => islet(b, 6.4, 7.2, 10, 13));
    b.slab([0, 0, 0], [8, 0.5, 12.4], 'marble', { tint: 0xfff3df, chamfer: 0.06 });
    b.model('cat', [0, 0, 0], { scale: 45 });
    b.way([-0.1, 7.25, -1.8], { note: 'cat, rump', tol: 1 });
    b.way([0.6, 8.35, 0.35], { note: 'cat, shoulders', tol: 0.9 });
    // Collar with a bell.
    b.at([0.75, 10.0, 2.5], [6, 0, 0], () => { goldRing(b, 1.25, 2.0, 0.42); b.ball([0, -0.75, 2.75], 0.5, GILT, { tint: GOLD, solid: false }); b.box([0, -0.95, 3.2], [0.7, 0.07, 0.1], 'paint', { tint: 0x4b3a1c, detail: true }); });
    b.way([0.65, 10.05, 0.85], { note: 'cat, collar', tol: 0.6 });
    b.way([0.7, 11.9, 3.2], { note: 'cat, between the ears', tol: 0.9 });
    b.trigger('odd', [0.6, 8.3, 0.3], 4, 'marble-odd');
    cypress(b, [-4.6, -0.5, 2], 6); cypress(b, [4.9, -0.5, -2.5], 5.4); urn(b, [2.9, 0, 5.2], 1.1); urn(b, [-2.6, 0, 5.2], 1.1); plaque(b, [2.8, 0, -5.4], 180);
  }, 24);

  // ---- a row of columns, tops only ----
  const row: [number, number, number][] = [[715.6, 37.2, 86.3], [721.4, 38.6, 88], [727.4, 38, 89.7]];
  row.forEach(([deg, r, y], i) => at(b, deg, r, y, () => {
    const h = [9, 7, 11][i]!;
    b.at([0, -h, 0], 0, () => column(b, [0, 0, 0], h, 0.74, { cap: true, capW: i === 1 ? 1.6 : 1.8 }));
    if (i !== 1) ivy(b, [0.5, -0.8, 0.5], [0.5, -5, 0.4], 0.1, 70, 0.4);
    b.way([0, 0, 0], { note: 'tall column', tol: 0.7 });
  }));
  at(b, 733.6, 37.6, 88.2, () => {
    b.slab([0, 0, 0], [1.6, 0.5, 1.6], 'marble', { tint: 0xfff3df }); b.slab([0, -0.5, 0], [1.1, 0.9, 1.1], 'sandstone', { tint: 0xffecd0 });
    const y = topiary(b, [0, 0, 0], { bounce: 11, r: 1.25, h: 2.1 });
    b.way([0, y, 0], { via: 'bounce', note: 'clipped tree', tol: 1 });
  });

  // ---- the pediment: a cornice, then the raking edge of a roof with no roof ----
  at(b, 749.6, 37.6, 94, () => {
    cornice(b, [0, 0, -7.6], [0, 0, 0.4], 0.62);
    b.slab([0.1, -0.5, -3.6], [0.9, 0.9, 7.4], 'marble', { tint: 0xf4e6cd, chamfer: 0.05 });
    for (let i = 0; i < 5; i++) { b.at([0.58, -0.92, -6.7 + i * 1.5], 90, () => { for (let k = -1; k <= 1; k++) b.box([k * 0.16, 0, 0], [0.09, 0.74, 0.08], 'velvet', { tint: 0xfff6e6, solid: false }); }); }
    b.way([0, 0, -6.8], { note: 'cornice' }); b.way([0, 0, 0]);
    // Half of a temple front: columns, beam, and the gable whose edge is the way up.
    const z0 = 2.4, z1 = 11.4, y0 = 0.75, y1 = 3.75;
    cornice(b, [0, y0 + 0.15, z0], [0, y1 + 0.15, z1], 0.52);
    b.way([0, y0 + 0.25, z0 + 0.4], { note: 'gable edge' }); b.way([0, y1 + 0.05, z1 - 0.35]);
    b.mesh(once('gable', () => extrude([[z0 + 0.5, 0], [z1, 0], [z1, y1 - 0.2], [z0 + 0.5, y0 - 0.02]], 0.7, 3.2, 0.03)), 'marble', new Matrix4().makeRotationY(-Math.PI / 2), { keepUv: true, tint: 0xf4e6cd });
    b.collider({ t: 'hull', pts: new Float32Array([-1, 1].flatMap((x) => [x * 0.35, 0, z0 + 0.5, x * 0.35, 0, z1, x * 0.35, y1 - 0.2, z1, x * 0.35, y0 - 0.1, z0 + 0.5])) }, [0, 0, 0], 0, 'stone');
    b.slab([0, 0, (z0 + z1) / 2 + 0.2], [1.5, 0.28, z1 - z0], 'marble', { tint: 0xfff3df, chamfer: 0.05 }); b.slab([0, -0.28, (z0 + z1) / 2 + 0.2], [1.1, 0.85, z1 - z0 - 0.3], 'marble', { tint: 0xf1e2c6, chamfer: 0.05 });
    // A gold sun in the gable, with a face that has seen people fall before.
    for (const s of [-1, 1]) b.at([s * 0.38, 1.35, 8.9], [0, s * 90, 0], () => {
      const g = new Batch(); for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283, l = i % 2 ? 0.95 : 1.2, w = 0.11; g.tri([Math.cos(a - w) * 0.66, Math.sin(a - w) * 0.66, 0.03], [Math.cos(a + w) * 0.66, Math.sin(a + w) * 0.66, 0.03], [Math.cos(a) * l, Math.sin(a) * l, 0.02]); }
      b.mesh(g.build(), GILT, new Matrix4(), { tint: GOLD, detail: true });
      b.at([0, 0, 0], [90, 0, 0], () => gild(b, once('sun', () => lathe([[0.66, 0], [0.66, 0.06], [0.58, 0.1], [0.5, 0.08], [0.02, 0.14]], 26))));
      for (const e of [-1, 1]) b.slab([e * 0.2, 0.12, 0.14], [0.16, 0.035, 0.03], GILT, { tint: 0x7a4f14, detail: true }); b.slab([0, -0.16, 0.14], [0.26, 0.035, 0.03], GILT, { tint: 0x7a4f14, detail: true });
    });
    [5.6, 4.4, 7.2].forEach((h, i) => b.at([0, -1.13 - h, z0 + 1.2 + i * 3.4], 0, () => { column(b, [0, 0, 0], h, 0.55, { cap: true, capW: 1.45, gold: true }); }));
    ivy(b, [0.4, -0.2, -7], [0.4, -0.3, 0], 1.6, 130, 0.5);
    b.at([0, -3, 1], 0, () => debris(b, 12, [2, 2, 7], 0.7));
  }, 5);

  // ---- last flight ----
  const exit = SECTIONS.find((s) => s.id === 'fair')!.entry;
  at(b, 772.6, 38.9, 97.35, () => {
    const [L, H] = steps(b, 9, 2.2); b.way([0, 0.48, 0.6], { note: 'last stairs' }); b.way([0, H, L - 0.35]);
  }, 2);
  b.at(exit, -66, () => {
    b.slab([0, 0, 0], [4.6, 0.4, 4.6], 'marble', { tint: 0xfff6e6, chamfer: 0.06 }); b.slab([0, -0.4, 0], [4.1, 0.5, 4.1], 'sandstone', { tint: 0xffecd0, chamfer: 0.08 }); b.slab([0, -0.9, 0], [2.6, 0.8, 2.6], 'sandstone', { tint: 0xeed9b8, chamfer: 0.12, rot: 12, solid: false });
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) b.slab([x * 2.0, 0.02, z * 2.0], [0.4, 0.05, 0.4], GILT, { tint: GOLD, detail: true });
    b.way([0, 0, 0], { note: 'exit' });
  });
}

function cornice(b: Builder, a: V3, c: V3, w: number): void {
  b.plank(a, c, w, 0.22, 'marble', { tint: 0xfff3df, chamfer: 0.04 });
  b.plank([a[0], a[1] - 0.22, a[2] + 0.05], [c[0], c[1] - 0.22, c[2] - 0.05], w * 0.82, 0.16, 'marble', { tint: 0xeadcc0, chamfer: 0.03 });
  b.plank([a[0] + w * 0.46, a[1] - 0.1, a[2] + 0.1], [c[0] + w * 0.46, c[1] - 0.1, c[2] - 0.1], 0.08, 0.06, GILT, { tint: GOLD, solid: false });
}
