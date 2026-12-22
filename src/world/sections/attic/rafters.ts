// The roof that used to be over all this: a ring of leaning rafters around the climb, well outside the route.
import type { V3 } from '../../../shared/types.ts';
import type { Builder } from '../../builder.ts';
import { bar, bx, cb, cy, draw, mat4, polar, sp, torus, type Part } from '../street/kit.ts';
import { BRASS, INKY } from './parts.ts';

/** Rafter centre line: radius at a height. Leans in as it rises. */
const lean = (y: number) => 58.5 - Math.max(0, y - 512) * 0.13 - Math.max(0, y - 575) * 0.16;
const RIBS: [number, number, number][] = [[18, 520, 598], [47, 506, 603], [76, 531, 589], [139, 512, 604], [168, 524, 596], [197, 505, 585], [231, 536, 603], [263, 517, 599], [318, 543, 604], [347, 510, 592]];

export function rafters(b: Builder): void {
  const at = (a: number, y: number, dr = 0): V3 => polar(a, lean(y) + dr, y);
  for (const [a, y0, y1] of RIBS) {
    // Two lengths, joined with an iron strap where the roof bends.
    const ym = 574; b.plank(at(a, y0), at(a, ym), 1.3, 2.1, 'beam', { tint: 0xf0d0a8, chamfer: 0.12 });
    b.plank(at(a, ym - 0.8), at(a, y1), 1.3, 2.1, 'beam', { tint: 0xe4c298, chamfer: 0.12 });
    const p = at(a, ym - 0.4, 0.9); draw(b, 'rust', [[cb(0, 0, 0, 2.5, 2.4, 1.6, 0.05)[0], mat4(p, [0, -a, 8])]], 0x9a8a80);
    // Splintered ends.
    for (const [y, s] of [[y0, -1], [y1, 1]] as const) draw(b, 'finewood', [[-0.4, -0.5, 1.7], [0.35, 0.1, 2.3], [-0.1, 0.7, 1.2], [0.4, -0.8, 0.9]].map(([u, v, l]) => { const n: V3 = [-Math.sin(a * Math.PI / 180) * u!, 0, Math.cos(a * Math.PI / 180) * u!], e = at(a, y - s * 1.6, 1.0 + v!), f = at(a, y + s * l!, 1.0 + v!); return bar([e[0] + n[0], e[1], e[2] + n[2]], [f[0] + n[0], f[1], f[2] + n[2]], 0.3, 4, 0.15); }), 0xf0d0a0, true);
  }
  // Purlins that still tie the rafters together, most of them sound, some snapped halfway.
  const purlin = (i: number, y: number, f0 = -0.06, f1 = 1.06) => {
    const a0 = RIBS[i]![0], a1 = RIBS[i + 1]![0], p = at(a0, y, 2.4), q = at(a1, y, 2.4), m = (f: number): V3 => [p[0] + (q[0] - p[0]) * f, p[1], p[2] + (q[2] - p[2]) * f];
    b.plank(m(f0), m(f1), 0.8, 0.95, 'beam', { tint: 0xd8b48c, chamfer: 0.06 });
    if (f1 < 1) draw(b, 'finewood', [[-0.2, 0.05], [0.12, 0.08], [0.02, 0.035]].map(([v, l]) => { const e = m(f1 - 0.02), f = m(f1 + l!); return bar([e[0], e[1] - 0.45 + v!, e[2]], [f[0], f[1] - 0.45 + v! * 1.4, f[2]], 0.17, 4, 0.2); }), 0xf0d0a0, true);
  };
  purlin(0, 541); purlin(0, 563); purlin(0, 586); purlin(1, 552); purlin(1, 583, -0.06, 0.6); purlin(2, 563, -0.06, 0.35); purlin(3, 548); purlin(3, 571); purlin(3, 590); purlin(4, 536); purlin(4, 560); purlin(4, 582); purlin(5, 548, -0.06, 0.5); purlin(6, 552); purlin(6, 574); purlin(6, 594); purlin(7, 566, -0.06, 0.4); purlin(8, 560); purlin(8, 581);
  // Patches of battens and tiles, course over course.
  for (const [i, y, n] of [[0, 543, 8], [1, 556, 5], [3, 572, 9], [4, 538, 10], [6, 553, 7], [6, 576, 8]] as const) {
    const a0 = RIBS[i]![0], a1 = RIBS[i + 1]![0];
    for (let r = 0; r < n; r++) {
      const yy = y + r * 1.75, f0 = 0.03 + ((r * 7 + i) % 4) * 0.08, f1 = 0.97 - ((r * 5 + i) % 4) * 0.09, p = at(a0, yy, 3.0), q = at(a1, yy, 3.0), m = (f: number): V3 => [p[0] + (q[0] - p[0]) * f, p[1], p[2] + (q[2] - p[2]) * f];
      b.plank(m(f0), m(f1), 0.2, 2.2, 'rooftile', { tint: r % 2 ? 0xffd8c0 : 0xffe8d8, chamfer: 0.02, roll: 12, solid: false });
    }
  }
  // The round window of the gable, still in its piece of boarded wall.
  b.at(at(302, 557), [0, -302 - 90, 0], () => {
    const boards: Part[] = [];
    for (let i = 0; i < 10; i++) { const x = -6.75 + i * 1.5, top = 6.9 - Math.abs(x) * 0.35 + Math.sin(i * 2.3) * 0.7, low = -6.4 + Math.abs(x) * 0.2 - Math.sin(i * 1.7) * 0.8, e = Math.abs(x) - 0.4 < 3.7 ? Math.sqrt(Math.max(0.5, 3.7 ** 2 - (Math.abs(x) - 0.4) ** 2)) - 0.25 : 0; if (e) boards.push(cb(x, (top + e) / 2, 0, 1.44, top - e, 0.34, 0.04), cb(x, (low - e) / 2, 0, 1.44, -e - low, 0.34, 0.04)); else boards.push(cb(x, (top + low) / 2, 0, 1.44, top - low, 0.34, 0.04)); }
    draw(b, 'planks', boards, 0xf4d8b4); draw(b, 'beam', [cb(0, 5.4, 0.35, 15, 0.5, 0.4, 0.06), cb(0, -5.2, 0.35, 15, 0.5, 0.4, 0.06)], 0xe0bc94);
    draw(b, 'finewood', [torus(0, 0, 0, 3.7, 0.42, undefined, 40, 8), bx(0, 0, 0, 7.2, 0.3, 0.3), bx(0, 0, 0, 0.3, 7.2, 0.3)], 0xffe4c4); draw(b, 'glass', [cy(0, 0, 0, 3.6, 0.05, 'z', 36)], 0xf4e6b8);
  });
  // Three bare bulbs on long flex, for depth and warmth.
  for (const [a, r, y, l] of [[120, 46, 562, 18], [215, 44, 578, 14], [20, 45, 534, 22]] as const) { const p = polar(a, r, y); draw(b, 'paint', [bar([p[0], p[1] + l, p[2]], [p[0], p[1] + 0.5, p[2]], 0.05, 5), cy(p[0], p[1] + 0.35, p[2], 0.3, 0.7, 'y', 12)], INKY); draw(b, 'brass', [cy(p[0], p[1] - 0.05, p[2], 0.32, 0.2, 'y', 14)], BRASS); draw(b, 'glow', [sp(p[0], p[1] - 0.75, p[2], [0.62, 0.78, 0.62], 16)], 0xffce86); b.light([p[0], p[1] - 0.75, p[2]], 0xffc787, 3.2); }
}
