// Second stretch: the elephant, the aqueduct, the horse, and two columns that will not lie still.
import { Matrix4 } from 'three';
import type { V3 } from '../../../shared/types.ts';
import type { Builder } from '../../builder.ts';
import { fluted, lathe, once } from './forms.ts';
import { at, bay, cypress, deadTree, debris, gild, GOLD, goldRing, hedge, islet, IVORY, ivy, P, recarve, urn, GILT } from './parts.ts';

export function beasts(b: Builder): void {
  // ---- elephant ----
  at(b, 287.6, 41, 12.6, () => {
    b.at([0.4, -0.6, 0.6], 0, () => islet(b, 5, 7.6, 9, 3));
    b.slab([0, 0, 0], [5.4, 0.6, 10.4], 'marble', { tint: 0xfff3df, chamfer: 0.06 });
    b.slab([0, -0.15, 0], [6, 0.45, 11], 'marble', { tint: 0xeadcc0, chamfer: 0.06 });
    recarve(b, 'elephant', 100, 90);
    // Saddle cloth: marks the way and gives sure footing over the spine.
    cloth(b);
    b.at([3.6, -0.6, 4.2], 0, () => hedge(b, 1, 1, 3)); cypress(b, [3.9, -0.6, -4.6], 6.5); cypress(b, [-3.4, -0.6, 5.4], 5.2);
    b.at([-3.3, -0.6, -3], 0, () => hedge(b, 1, 1, 3.4));
    b.way([-0.6, 8.75, -2.3], { note: 'elephant, rump', tol: 0.9 });
    b.way([-0.5, 8.75, 0.9], { note: 'elephant, neck', tol: 0.9 });
    b.way([1.45, 9.5, 3.9], { note: 'elephant, trunk', tol: 0.8 });
    b.trigger('view', [1.4, 9.5, 3.9], 4, 'marble-view');
  });

  // ---- aqueduct: one straight line across the bend ----
  at(b, 316, 42.4, 22.4, () => {
    b.at([0, 0, -13.2], 0, () => bay(b, 7.6, 4.8, [9, 13], 2, 1));
    b.way([0, 0, -16.4], { note: 'aqueduct' }); b.way([0, 0, -10]);
    b.at([0, 0.35, -2.1], 0, () => bay(b, 7.6, 4.8, [15, 11], 2, 2));
    b.way([0, 0.35, -5.2]); b.way([0, 0.35, 1.1]);
    // Only a pier is left of the third bay.
    b.at([0, 0.75, 6.6], 0, () => {
      b.slab([0, 0, 0], [2, 0.32, 1.9], 'marble', { tint: 0xfff3df, chamfer: 0.05 });
      b.slab([0, -0.32, 0], [1.66, 7.4, 1.3], 'sandstone', { tint: 0xffecd0, chamfer: 0.08 }); b.slab([0, -3.2, 0], [1.9, 0.18, 1.5], 'marble', { tint: 0xeadcc0, solid: false });
      b.slab([0.1, -7.6, 0.1], [1.2, 1.5, 0.9], 'sandstone', { tint: 0xeed9b8, rot: 9, solid: false, chamfer: 0.14 });
      b.way([0, 0, 0], { note: 'lone pier' });
    });
    // The last bay has tipped back.
    b.at([0, 1.7, 13.4], [-11, 0, 0], () => bay(b, 6.4, 3.9, [8, 5], 2, 4));
    b.way([0, 1.7 - Math.sin(0.192) * 2.7, 10.7]); b.way([0, 1.7 + Math.sin(0.192) * 2.7, 16.1], { note: 'tipped bay' });
    ivy(b, [1.02, -0.2, -16], [1.02, -0.4, -10], 1.4, 150, 0.5); ivy(b, [-1.02, 0.1, -5], [-1.02, 0, 1.4], 1.7, 150, 0.5); ivy(b, [1.02, 0.2, -5], [1.02, 0, 0], 0.9, 90, 0.5);
    b.at([0, -6, 4], 0, () => debris(b, 14, [3, 6, 7], 0.8));
  });

  // ---- horse ----
  at(b, 346.6, 45, 18, () => {
    b.at([0, -0.5, 0.5], 0, () => islet(b, 5.2, 6.8, 9.5, 5));
    b.slab([0, 0, 0], [6.6, 0.5, 9.6], 'marble', { tint: 0xfff3df, chamfer: 0.06 });
    b.model('horse', [0, 0, 0], { scale: 70, rot: 90, tint: 0xfff4e2 });
    // Gold tack: a saddle to stand on, a collar to climb.
    b.at([0.1, 8.75, -1.75], [6, 0, 0], () => saddle(b));
    b.way([-0.4, 8.95, -2.2], { note: 'horse, saddle', tol: 0.8 });
    b.at([-0.5, 11, 0.8], [3, 0, 0], () => { goldRing(b, 1.0, 2.0, 0.3); for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; b.ball([Math.cos(a) * 1.86, -0.42, Math.sin(a) * 1.86], 0.13, GILT, { tint: 0xffd875, detail: true }); } });
    b.way([-1.65, 11.05, -0.45], { note: 'horse, collar', tol: 0.6 });
    b.at([-0.1, 12.45, 0.75], [3, 0, 0], () => goldRing(b, 0.75, 1.65, 0.26));
    b.way([-1.45, 12.45, 0.5], { note: 'horse, upper collar', tol: 0.6 });
    b.slab([0.12, 14.25, 0.05], [1.0, 0.16, 1.2], GILT, { tint: GOLD, chamfer: 0.05, surface: 'metal' }); b.way([0.1, 14.25, 0.1], { note: 'horse, poll', tol: 0.6 }); b.way([0.25, 13.8, 1.4], { tol: 0.8 });
    deadTree(b, [3.6, -0.5, -4.4], 6.4); b.at([-3.6, -0.5, 2], 0, () => hedge(b, 1, 1, 4)); urn(b, [2.4, 0, 4], 1.1); urn(b, [-2.4, 0, 4], 1.1);
  });

  // ---- rolling columns ----
  roller(b, 'roller1', P(359.2, 43.3, 32.4), -359.2 + 14, 7.4, 0.9, 17);
  roller(b, 'roller2', P(371.6, 39, 33.7), -371.6 + 20, 7.4, 0.8, -15);
}

/** A whole column on its side, turning about its own length. Origin is the middle of its upper face. */
function roller(b: Builder, id: string, p: V3, yaw: number, len: number, r: number, period: number): void {
  b.at(p, yaw, () => {
    b.mover(id, [0, -r, 0], { k: 'spin', axis: [0, 0, 1], period }, () => {
      const lie = new Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 0, -len / 2);
      b.mesh(once(`roll${r},${len}`, () => fluted(r, len, r * 0.96, { flutes: 20, rows: 1 })), 'velvet', lie, { keepUv: true, tint: IVORY });
      b.collider({ t: 'cyl', r: r * 0.985, hh: len / 2 }, [0, 0, 0], [90, 0, 0], 'stone');
      for (const s of [-1, 1]) {
        gild(b, once(`hoop${r}`, () => lathe([[r * 0.9, -0.16], [r * 1.05, -0.12], [r * 1.05, 0.12], [r * 0.9, 0.16]], 30)), [0, 0, s * (len / 2 - 0.35)], [90, 0, 0]);
        b.box([0, 0, s * (len / 2 + 0.02)], [0.3, 0.3, 0.1], 'paint', { tint: 0x4b4238, solid: false, detail: true });
      }
    });
    b.way([0, 0, -len / 2 + 0.7], { note: 'turning column' }); b.way([0, 0, len / 2 - 0.7]);
  });
}

function cloth(b: Builder): void {
  // Local +z is forward. The spine runs a little left of the middle.
  b.slab([-0.62, 8.86, -1.35], [2.5, 0.16, 3.3], 'velvet', { tint: 0x7d5f8c, rot: [-1.5, 0, 0], chamfer: 0.06, surface: 'cloth' });
  for (const s of [-1, 1]) {
    b.box([-0.62 + s * 1.62, 8.05, -1.35], [0.1, 1.75, 3.3], 'velvet', { tint: 0x7d5f8c, rot: [0, 0, s * 24], solid: false });
    b.rod([-0.62 + s * 1.98, 7.28, -2.95], [-0.62 + s * 1.98, 7.28, 0.25], 0.07, GILT, { tint: GOLD, solid: false });
    for (let i = 0; i < 9; i++) b.rod([-0.62 + s * 1.98, 7.25, -2.85 + i * 0.37], [-0.62 + s * 1.99, 6.92, -2.85 + i * 0.37], 0.045, GILT, { tint: 0xffd875, detail: true });
  }
  for (const z of [-2.95, 0.25]) b.slab([-0.62, 8.9 - z * 0.02, z], [2.56, 0.12, 0.14], GILT, { tint: GOLD, solid: false });
}

function saddle(b: Builder): void {
  b.slab([0, 0.2, -0.4], [1.9, 0.2, 2.2], 'velvet', { tint: 0x7d5f8c, chamfer: 0.08, surface: 'cloth' });
  b.slab([0, 0.05, -0.4], [2.2, 0.14, 2.5], GILT, { tint: GOLD, chamfer: 0.05, solid: false });
  for (const s of [-1, 1]) {
    b.box([s * 1.15, -0.6, -0.3], [0.1, 1.3, 1.4], 'velvet', { tint: 0x7d5f8c, rot: [0, 0, s * 14], solid: false });
    b.rod([s * 1.32, -1.2, -0.2], [s * 1.34, -2.1, -0.2], 0.05, GILT, { tint: GOLD, solid: false });
    b.at([s * 1.34, -2.4, -0.2], [90, 90, 0], () => goldRing(b, 0.26, 0.34, 0.1, { solid: false }));
  }
}
