// Third stretch: the dry fountain, the hand, and a fallen column that points at the colossus.
import { Matrix4 } from 'three';
import type { V3 } from '../../../shared/types.ts';
import type { Builder } from '../../builder.ts';
import { fluted, lathe, once, turned } from './forms.ts';
import { at, column, cypress, debris, gild, GOLD, goldRing, HAND, hand, hedge, islet, IVORY, ivy, P, SHADE, topiary, GILT } from './parts.ts';

export function water(b: Builder): void {
  // ---- fountain ----
  at(b, 387, 35.4, 34.7, () => {
    islet(b, 6.6, 7, 9.5, 7, { keepClear: (x, z) => Math.hypot(x, z) < 4.4 || Math.abs(x) < 1 });
    b.slab([0, 0.03, -5.4], [2, 0.08, 2.6], 'gravel', { tint: 0xfff0d8, surface: 'dirt', solid: false, chamfer: 0 });
    b.way([0, 0, -5.6], { note: 'fountain garden' });
    fountain(b);
    for (const a of [55, 125, 235, 305]) { const x = Math.sin(a * Math.PI / 180) * 5.4, z = Math.cos(a * Math.PI / 180) * 5.6; b.at([x, 0, z], a, () => hedge(b, 2.8, 1, 0.8)); }
    cypress(b, [5.4, 0, -1.4], 6.2); cypress(b, [-5.3, 0, 1.4], 6.8); b.at([-4.4, 0, -3.8], 0, () => topiary(b, [0, 0, 0], { r: 0.7, h: 2.2, tiers: true })); b.at([4.2, 0, 4.4], 0, () => topiary(b, [0, 0, 0], { r: 0.7, h: 2.2, tiers: true }));
  });

  // ---- the hand ----
  at(b, 402.6, 33.6, 33.4, () => {
    hand(b);
    b.at([0, -0.2, 0], 0, () => debris(b, 9, [2.6, 1.8, 2.6], 0.6));
    b.way(HAND.thumb, { note: 'thumb', tol: 0.65 });
    // Rings worn as ledges.
    b.at([2.32, 8.88, 0.1], [2, 0, -9], () => goldRing(b, 0.66, 1.36, 0.36));
    b.way([2.45, 8.86, -0.95], { note: 'ring', tol: 0.6 });
    b.collider({ t: 'cyl', r: 0.46, hh: 0.2 }, [HAND.index[0], HAND.index[1] - 0.2, HAND.index[2] - 0.05], 0, 'stone');
    b.way(HAND.index, { note: 'first finger', tol: 0.6 });
    b.at([HAND.middle[0], HAND.middle[1] + 0.12, HAND.middle[2] - 0.12], [6, 0, 0], () => thimble(b));
    b.way([HAND.middle[0], HAND.middle[1] + 0.12, HAND.middle[2] - 0.12], { note: 'thimble', tol: 0.7 });
  }, 62);

  // ---- fallen column, leaning inwards ----
  const A = P(410.5, 27.5, 46.4), B = P(417, 18.6, 48.2);
  shaft(b, A, B, 0.85);
  const f = (t: number): V3 => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t];
  b.way(f(0.08), { note: 'fallen column' }); b.way(f(0.93));
  at(b, 409, 24, 42, () => { debris(b, 12, [5, 3, 4], 0.7); column(b, [2, -2, 0], 2.6, 0.8, { cap: true, tilt: [40, 10, 120] }); });
}

/** Column lying between two points of its upper side. Its flutes are worn flat where people walked. */
function shaft(b: Builder, a: V3, c: V3, r: number): void {
  const len = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]), yaw = Math.atan2(c[0] - a[0], c[2] - a[2]) * 180 / Math.PI, pitch = -Math.asin((c[1] - a[1]) / len) * 180 / Math.PI;
  b.at(a, [pitch, yaw, 0], () => {
    b.mesh(once(`fall${len.toFixed(2)}`, () => fluted(r, len, r * 0.88, { flutes: 18, rows: 4 })), 'velvet', new Matrix4().makeRotationX(Math.PI / 2).setPosition(0, -r, 0), { keepUv: true, tint: IVORY });
    b.collider({ t: 'cyl', r: r * 0.93, hh: len / 2 }, [0, -r, len / 2], [90, 0, 0], 'stone');
    b.slab([0, 0.0, len / 2], [0.7, 0.14, len - 0.5], 'velvet', { tint: 0xe6d9bf, surface: 'stone', chamfer: 0.05 });
    b.at([0, -r, 0.3], [90, 0, 0], () => goldRing(b, r * 0.8, r * 1.1, 0.3, { solid: false }));
    ivy(b, [0.6, -0.3, 1], [0.7, -0.6, len - 1], 0.3, 90, 0.4);
  });
}

function fountain(b: Builder): void {
  // Basin: a ring wall with a floor a step above the lawn.
  const wall: [number, number][] = [[3.75, 0], [4.1, 0], [4.1, 0.12], [3.92, 0.2], [3.9, 0.55], [4.12, 0.66], [4.12, 0.8], [3.6, 0.8], [3.56, 0.66], [3.6, 0.2]];
  b.mesh(once('basin', () => lathe(wall, 40, 0.8)), 'velvet', new Matrix4(), { keepUv: true, tint: IVORY });
  const n = 18;
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; b.collider({ t: 'box', h: [0.25, 0.4, Math.tan(Math.PI / n) * 4.1] }, [Math.cos(a) * 3.86, 0.4, Math.sin(a) * 3.86], -(i / n) * 360, 'stone'); }
  b.disc([0, 0.16, 0], 3.7, 0.2, 'marble', { tint: 0xe9e2c4, segs: 40 });
  b.disc([0, 0.175, 0], 1.7, 0.02, 'moon', { tint: 0xa9b07a, solid: false, detail: true });
  // Coins nobody dared to take.
  for (let i = 0; i < 46; i++) { const a = b.rand() * 6.283, r = 1.1 + b.rand() * 2.3; b.disc([Math.cos(a) * r, 0.18 + b.rand() * 0.02, Math.sin(a) * r], 0.07, 0.015, GILT, { tint: GOLD, detail: true, segs: 8, rot: [b.range(-8, 8), 0, b.range(-8, 8)] }); }
  const bowl = (y: number, R: number, d: number) => {
    const pr: [number, number][] = [[0.34, 0], [R * 0.55, d * 0.18], [R * 0.86, d * 0.52], [R * 0.97, d * 0.82], [R * 1.03, d * 0.88], [R * 1.03, d], [R * 0.86, d], [R * 0.82, d * 0.84], [R * 0.5, d * 0.6], [0.2, d * 0.55]];
    b.mesh(once(`bowl${R}`, () => lathe(pr, 40, 0.8, { lobes: 16, lobe: 0.045 })), 'velvet', new Matrix4().makeTranslation(0, y, 0), { keepUv: true, tint: IVORY });
    const g = lathe(pr, 18).getAttribute('position');
    b.collider({ t: 'mesh', pos: new Float32Array(g.array), idx: Uint32Array.from({ length: g.count }, (_, i) => i) }, [0, y, 0], 0, 'stone');
    gild(b, once(`lip${R}`, () => lathe([[R * 1.05, 0], [R * 1.07, 0.03], [R * 1.05, 0.07]], 40)), [0, y + d * 0.89, 0]);
  };
  const stem = (y: number, h: number, r: number) => { b.mesh(once(`stem${h},${r}`, () => lathe(turned([[r * 1.5, 0], [r * 1.5, h * 0.08], [r, h * 0.16], [r * 0.72, h * 0.36], [r * 1.1, h * 0.6], [r * 1.05, h * 0.7], [r * 0.75, h * 0.86], [r * 1.15, h]]), 22, 0.8)), 'velvet', new Matrix4().makeTranslation(0, y, 0), { keepUv: true, tint: SHADE }); b.collider({ t: 'cyl', r: r * 1.1, hh: h / 2 }, [0, y + h / 2, 0], 0, 'stone'); };
  stem(0.16, 1.5, 0.75); bowl(1.6, 2.75, 0.72);
  stem(2, 1.75, 0.5); bowl(3.7, 1.32, 0.66);
  stem(4.05, 1.0, 0.26); gild(b, once('pine', () => lathe([[0.1, 0], [0.34, 0.12], [0.42, 0.36], [0.34, 0.66], [0.14, 0.92], [0.02, 1.02]], 14, 1, { lobes: 7, lobe: 0.14 })), [0, 5.0, 0]);
  b.way([0, 0.8, -3.86], { note: 'basin wall' }); b.way([0.3, 0.16, -3.25]);
  b.way([0, 2.32, -2.6], { note: 'second bowl', tol: 0.6 }); b.way([0.1, 4.36, -1.12], { note: 'top bowl', tol: 0.6 }); b.way([-0.55, 4.36, 1.1], { tol: 0.6 });
}

function thimble(b: Builder): void {
  gild(b, once('thimble', () => lathe([[0.86, -0.95], [0.92, -0.9], [0.86, -0.82], [0.8, -0.2], [0.76, -0.03], [0.7, 0], [0, 0]], 24)));
  b.collider({ t: 'cyl', r: 0.78, hh: 0.42 }, [0, -0.42, 0], 0, 'metal');
  for (let j = 0; j < 3; j++) for (let i = 0; i < 14; i++) { const a = ((i + (j % 2) / 2) / 14) * 6.283, r = 0.8 + j * 0.012; b.ball([Math.cos(a) * r, -0.25 - j * 0.17, Math.sin(a) * r], 0.035, GILT, { tint: 0xb9771c, detail: true, segs: 5 }); }
}
