// A roundabout under everything else. It is off the route: it catches people who fall, and one of its exits leads back to the start.
import type { V3 } from '../../../shared/types.ts';
import type { Builder } from '../../builder.ts';
import { block, bx, cb, clod, cy, draw, lump, polar, put, torus, type Part } from './kit.ts';
import { bench, car, CREAM, IRON, lamp, letterBox, signal } from './furniture.ts';

const Y = 397.4, R = 13.2;
/** Exits: angle, where the road breaks off, width, and how far the end sags. */
const EXITS: [number, number, number, number][] = [[10, 28.5, 9, 0.9], [127, 53, 10, 0], [176, 45, 9, -1.2], [226, 44, 12, 0.8], [329, 39, 14, -0.6]];

export function roundabout(b: Builder): void {
  b.at([0, Y, 0], 0, () => {
    b.disc([0, 0, 0], R, 0.4, 'asphalt', { segs: 40, tint: 0xe2e4e8 });
    draw(b, 'dirt', [cy(0, -0.65, 0, R * 0.97, 0.5, 'y', 32, 1.03), put(clod(101, 2), [0, -0.9, 0], undefined, [11.5, 6.5, 11.5])], 0xcdb8a0);
    b.disc([0, 0.34, 0], 5.4, 0.5, 'concrete', { segs: 32, tint: 0xfff0d8 }); b.disc([0, 0.44, 0], 4.9, 0.3, 'grass', { segs: 28, tint: 0xc8dc98 });
    // Lane marks and give-way lines.
    draw(b, 'paint', Array.from({ length: 20 }, (_, i): Part => { const a = i * 18; return bx(Math.cos(a * Math.PI / 180) * 9.2, 0.006, Math.sin(a * Math.PI / 180) * 9.2, 0.14, 0.012, 1.4, [0, -a, 0]); }), 0xe8e6dd);
    // Somebody important on a horse, facing the wrong way.
    b.box([0, 1.5, 0], [1.9, 2.2, 1.5], 'concrete', { tint: CREAM, chamfer: 0.08 }); b.box([0, 0.6, 0], [2.6, 0.5, 2.2], 'concrete', { tint: CREAM, chamfer: 0.08 });
    b.model('horse', [0, 2.6, 0], { scale: 15, rot: 130, tint: 0x9cc4b0, collide: 'hull', surface: 'metal' });
    draw(b, 'grass', Array.from({ length: 12 }, (_, i) => put(lump(110 + i, 0.25), [Math.cos(i * 0.5236) * 3.5, 0.6, Math.sin(i * 0.5236) * 3.5], [0, i * 50, 0], [0.62, 0.4, 0.62])), 0xa8cc80, true);
    draw(b, 'paint', Array.from({ length: 30 }, (_, i) => cy(Math.cos(i * 0.2094) * (3.2 + (i % 3) * 0.32), 0.98, Math.sin(i * 0.2094) * (3.2 + (i % 3) * 0.32), 0.09, 0.08, 'y', 6)), 0xffd76a, true);
    // Chevron boards.
    for (const a of [40, 150, 262]) b.at([0, 0, 0], -a, () => b.at([5.0, 0.34, 0], 90, () => { b.box([0, 0.8, 0], [2.2, 0.8, 0.12], 'paint', { tint: 0x24505c }); draw(b, 'paint', [-0.7, 0, 0.7].flatMap((x) => [bx(x, 0.94, 0.07, 0.42, 0.13, 0.02, [0, 0, -45]), bx(x, 0.66, 0.07, 0.42, 0.13, 0.02, [0, 0, 45])]), CREAM); draw(b, 'paint', [-0.8, 0.8].map((x) => bx(x, 0.2, 0, 0.1, 0.5, 0.1)), IRON, true); }));
    EXITS.forEach(([a, r1, w, sag], i) => b.at([0, 0, 0], 90 - a, () => {
      const r0 = R - 0.9, L = r1 - r0, half = w / 2, p = Math.asin(sag / L) * 180 / Math.PI;
      b.at([0, 0, r0], [p, 0, 0], () => {
        b.slab([0, 0.0, L / 2], [w - 2.4, 0.4, L], 'asphalt', { tint: 0xe2e4e8 }); for (const s of [-1, 1]) b.slab([s * (half - 0.6), 0.15, L / 2 + 0.4], [1.3, 0.5, L - 0.8], 'concrete', { tint: 0xfff0d8, chamfer: 0.04 });
        b.box([0, -0.62, L / 2], [w - 0.8, 0.55, L - 0.6], 'dirt', { tint: 0xcdb8a0, chamfer: 0.12 });
        draw(b, 'dirt', [put(clod(120 + i), [0.4, -0.86, L * 0.42], undefined, [w * 0.44, 3.0, L * 0.4])], 0xcdb8a0);
        draw(b, 'paint', [...Array.from({ length: Math.floor(L / 4) }, (_, k) => bx(0, 0.006, 3 + k * 4, 0.14, 0.012, 2)), ...Array.from({ length: 5 }, (_, k) => bx(-(half - 1.9) + k * (half - 1.9) / 2, 0.006, 1.0, 0.5, 0.012, 0.28))], 0xe8e6dd);
        // Torn end.
        draw(b, 'asphalt', Array.from({ length: Math.round(w / 1.5) }, (_, k) => cb(-half + 1.8 + k * 1.4, -0.12, L + 0.12, 1.2, 0.36, 0.7 + ((k * 5) % 3) * 0.3, 0.08, [((k * 7) % 5) * 3 - 6, ((k * 11) % 7) * 4 - 12, 0])), 0xe2e4e8, true);
        if (i === 1) { car(b, [2.0, 0, L * 0.62], 176, 0x7fb9ab, 'sedan'); b.at([-half + 0.7, 0.15, L * 0.35], 90, () => lamp(b, 4.8, 1.2)); }
        if (i === 2) { bench(b, [half - 0.7, 0.15, L * 0.4], -90); letterBox(b, [-half + 0.7, 0.15, L * 0.6], 90); }
        if (i === 3) { car(b, [-2.6, 0, L * 0.4], -4, 0xb7a6c9, 'hatch'); b.at([half - 0.7, 0.15, L * 0.7], -90, () => lamp(b, 4.8, 1.2)); }
        if (i === 4) { car(b, [3.2, 0, L * 0.72], 20, 0xe0a63c, 'sedan', true); b.at([-half + 0.8, 0.15, 1.6], 180, () => { draw(b, 'paint', [cy(0, 1.6, 0, 0.07, 3.2, 'y', 8)], IRON); block(b, [0, 1.6, 0], [0.14, 3.2, 0.14], 'metal', 0, { noGrab: true }); b.at([0, 2.85, 0.2], 0, () => signal(b, 1)); }); }
      });
    }));
  });
  // Last stone before the start platform, for the walk of shame.
  const S: V3 = polar(12.5, 34.2, 396.1); b.at(S, -20, () => { b.slab([0, 0, 0], [6.6, 0.4, 6.4], 'concrete', { tint: 0xfff0d8 }); draw(b, 'dirt', [cb(0, -0.6, 0, 6.0, 0.5, 5.8, 0.12), put(clod(131), [0, -0.8, 0], undefined, [2.8, 2, 2.8])], 0xcdb8a0); draw(b, 'paint', [torus(-1.2, 0.01, 0.8, 0.9, 0.06, [90, 0, 0], 24, 4), bx(-1.2, 0.012, 0.8, 0.12, 0.012, 1.2), bx(-1.43, 0.012, 1.15, 0.12, 0.012, 0.6, [0, 45, 0]), bx(-0.97, 0.012, 1.15, 0.12, 0.012, 0.6, [0, -45, 0])], 0xe8e6dd, true); });
  // Still looking for the right exit.
  b.mover('lost', [0, Y, 0], { k: 'all', of: [{ k: 'orbit', axis: 'y', radius: 8.6, period: 13 }, { k: 'spin', axis: [0, 1, 0], period: -13 }] }, () => { car(b, [0, 0, 0], 0, 0xe6c06a, 'hatch'); b.light([-0.62, 0.66, 1.8], 0xffe2b0, 0.6); b.light([0.62, 0.66, 1.8], 0xffe2b0, 0.6); });
}
