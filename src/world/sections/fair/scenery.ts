// What the route does not touch: attractions further out and the strings of light that tie the fair together.
import type { Builder } from '../../builder.ts';
import { at, balloons, booth, bulbs, bunting, chairs, CREAM, DARK, deck, GOLD, lampPost, lampString, loop, P, PLUM, sign, TEAL, tent, Y0, rod } from './parts.ts';

export function scenery(b: Builder): void {
  // A loop in the middle, with the track climbing round it.
  at(b, 40, 2, 20.5, () => loop(b, 6.6, -62, 402));

  // Chair ride, still turning for nobody.
  at(b, 232, 48, 24, () => {
    rod(b, [0, -9.5, 0], [0, 0, 0], 0.4, 'paint', { tint: CREAM, r2: 0.3 }); for (let i = 0; i < 8; i++) b.disc([0, -1.2 - i * 1.1, 0], 0.42, 0.5, 'paint', { tint: i % 2 ? TEAL : PLUM, solid: false });
    b.disc([0, -9.4, 0], 4.4, 0.3, 'planks', { tint: 0xe9cdb4 }); b.disc([0, -9.7, 0], 3.6, 0.9, 'darkwood', { rBottom: 1.6, solid: false }); bulbs(b, Array.from({ length: 30 }, (_, i) => [Math.cos(i * 0.2094) * 4.45, -9.5, Math.sin(i * 0.2094) * 4.45]), 0.09);
    b.mover('chairs', [0, 0, 0], { k: 'spin', axis: [0, 1, 0], period: 9 }, () => chairs(b, 3.6, 12));
    b.light([0, -1.8, 0], 0xffb258, 2.6, 0);
  });

  // Tents that drifted off on their own. Their roofs throw people too.
  const tents: [number, number, number, number, number, number][] = [[206, 21, 5, 3.9, PLUM, 9], [290, 21.5, 10.6, 3.2, TEAL, 7], [342, 50, 21, 4.0, PLUM, 9], [440, 24, 37, 4.4, TEAL, 10], [610, 44, 72, 3.0, TEAL, 7]];
  for (const [deg, r, y, R, tint, v] of tents) at(b, deg, r, y, () => { tent(b, R, R * 0.66, R * 0.66, { bounce: v, colors: [CREAM, tint], n: 12, far: true }); b.light([0, R * 0.4, -R * 1.1], 0xffa24a, 1.6, 0); });

  // The big top. It hangs under the last third and catches a good part of what falls out of it.
  b.at([-9.5, Y0 + 61, -4.5], 40, () => {
    tent(b, 7.6, 4, 4.6, { bounce: 10, colors: [CREAM, PLUM], n: 24 });
    b.box([0, 2.75, -7.62], [6.4, 1.15, 0.12], 'paint', { tint: DARK, solid: false }); b.box([0, 2.75, -7.58], [6.6, 1.35, 0.1], 'paint', { tint: GOLD, solid: false });
    b.at([0, 2.75, -7.72], 180, () => { sign(b, 'BIG TOP', 0.8, 0xffc36a); }); b.light([0, 1.6, -8.4], 0xffa24a, 2.4, 0.8);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.283 + 0.78; b.at([Math.cos(a) * 8.2, 4, Math.sin(a) * 8.2], 0, () => balloons(b, 8, 5, 1.8, 0.8)); }
  });

  // Two stalls with their lamps on.
  at(b, 262, 40, 12, () => { deck(b, 5, 5); b.at([0.6, 0, 0.5], 30, () => booth(b, 'TOFFEE')); lampPost(b, [-1.9, 0, -1.9], 3, 0); b.at([-2.3, 0, 2.3], 0, () => balloons(b, 7, 4, 1.2, 0.5)); });
  at(b, 545, 40, 74, () => { deck(b, 5, 5, { trim: [CREAM, PLUM] }); b.at([-0.4, 0, 0.4], 200, () => booth(b, 'TICKETS')); lampPost(b, [2, 0, 2], 3, 0); });

  // Light strings from one ride to the next.
  const S: [[number, number, number], [number, number, number], number][] = [[[88, 41, 12], [99.6, 37, 12.2], 1.6], [[99.6, 37, 12.2], [119.6, 36, 8.6], 2], [[119.6, 36, 8.6], [138.6, 31.6, 11.7], 1.6], [[138.6, 31.6, 11.7], [147, 30.5, 15.4], 0.8], [[397.8, 42, 50], [430, 37, 62], 3.2], [[374, 29, 37], [397.8, 42.6, 50], 3], [[666, 28, 100], [694, 38, 100.8], 2.4]];
  for (const [p, q, sag] of S) lampString(b, P(...p), P(...q), sag, 1.0, 0xffb04a, 0.1);
  for (const [p, q, sag] of [[[352, 24.5, 31.8], [366, 27, 36.4], 0.8], [[416.4, 40, 51.6], [424, 40, 53], 0.5], [[560, 16, 84], [572, 14, 84.6], 0.4]] as [[number, number, number], [number, number, number], number][]) bunting(b, P(...p), P(...q), sag);
}
