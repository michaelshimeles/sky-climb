// The zebra crossing and the street that bends up into a wall.
import type { V3 } from '../../../shared/types.ts';
import type { Builder } from '../../builder.ts';
import { bar, beam, block, bx, cb, cy, draw, letters, clod, lump, mat4, put, ring, torus, type Part } from './kit.ts';
import { bench, bollard, car, CREAM, INK, IRON, lamp, letterBox, meter, MINT, signal, tree, van, walkLight } from './furniture.ts';

const ROAD = 12, PAVE = 2.6;

/** Length of street in its own frame: x across, y out of the surface, z along. Starts at z = 0. */
export function street(b: Builder, len: number, o: { dash?: boolean; dirt?: boolean; road?: number; pave?: number } = {}): void {
  const W = o.road ?? ROAD, P = o.pave ?? PAVE;
  b.slab([0, 0, len / 2], [W, 0.36, len], 'asphalt', { chamfer: 0.02, tint: 0xd6d8dc });
  for (const s of [-1, 1]) if (P > 0) {
    b.slab([s * (W / 2 + P / 2), 0.16, len / 2], [P, 0.52, len], 'concrete', { chamfer: 0.02, tint: 0xfff0d8 });
    const n = Math.max(1, Math.round(len / 1.05));
    draw(b, 'concrete', Array.from({ length: n }, (_, i) => bx(s * (W / 2 + 0.09), 0.02, (i + 0.5) * len / n, 0.2, 0.36, len / n - 0.03)), 0xffffff, true);
    draw(b, 'paint', [bx(s * (W / 2 - 0.28), 0.004, len / 2, 0.1, 0.012, len)], 0xd9b45a, true);
  }
  if (o.dash !== false) draw(b, 'paint', [bx(0, 0.004, len * 0.3, 0.16, 0.012, len * 0.42)], 0xe8e6dd);
  if (o.dirt !== false) {
    draw(b, 'dirt', [cb(0, -0.62, len / 2, W + P * 1.4, 0.55, len - 0.05, 0.08)], 0xcdb8a0);
    block(b, [0, -0.6, len / 2], [W + P * 1.4, 0.55, len - 0.05], 'dirt');
  }
}

/** White stripes with nothing between them. */
export function zebra(b: Builder, entry: V3, from: V3): void {
  const yaw = Math.atan2(from[0] - entry[0], from[2] - entry[2]) * 180 / Math.PI, len = Math.hypot(from[0] - entry[0], from[2] - entry[2]), rise = from[1] - entry[1];
  b.at(entry, yaw, () => {
    // A corner of pavement where people used to wait.
    b.at([0, 0.5, 6.1], [-7, 0, 0], () => {
      b.slab([0, 0, 0], [6.4, 0.4, 4.6], 'concrete', { tint: 0xfff0d8 });
      draw(b, 'dirt', [cb(0.2, -0.62, 0, 5.8, 0.5, 4.1, 0.12), put(clod(5), [-0.6, -0.8, 0], undefined, [2.4, 1.2, 1.7])], 0xcdb8a0);
      draw(b, 'concrete', [0, 1, 2, 3, 4, 5].map((i) => cb(-2.65 + i * 1.06, -0.04, 2.36, 1.03, 0.36, 0.2, 0.03)), 0xffffff, true);
      draw(b, 'paint', Array.from({ length: 30 }, (_, i) => cy(-1.9 + (i % 10) * 0.42, 0.005, 1.4 + Math.floor(i / 10) * 0.24, 0.07, 0.03, 'y', 6)), 0xd9a53a, true);
      walkLight(b, [2.7, 0, 1.6], 180); walkLight(b, [-2.7, 0, 1.6], 180);
      letterBox(b, [-2.3, 0, -1.2], 40);
      // Street name on a post.
      draw(b, 'paint', [cy(2.75, 1.4, -1.6, 0.045, 2.8, 'y', 8)], IRON); block(b, [2.75, 1.4, -1.6], [0.09, 2.8, 0.09], 'metal', 0, { noGrab: true });
      b.at([2.15, 2.62, -1.6], [0, 180, 0], () => { draw(b, 'paint', [cb(0, 0, 0, 2.5, 0.42, 0.05, 0.01)], 0x2d6f86); draw(b, 'paint', [bx(0, 0, 0.028, 2.4, 0.34, 0.01)], CREAM); draw(b, 'paint', letters('UPRIGHT ST', 0.15, 0.035).map(([g, m]): Part => [g, mat4([0, -0.11, 0.04]).multiply(m)]), 0x1d4656); });
    });
    b.way([0.3, 0.7, 7.7]);
    const n = 6;
    for (let i = 0; i < n; i++) {
      const z = 10.9 + i * (len - 3 - 10.9) / (n - 1), y = 1.05 + (rise - 1.25) * i / (n - 1), x = [0, 0.7, -0.5, 0.6, -0.4, 0.5, 0][i]!;
      const stripe = () => {
        b.slab([0, 0, 0], [4.4, 0.12, 1.0], 'paint', { tint: 0xf4f2ea, chamfer: 0.02, surface: 'stone' });
        b.slab([0, -0.12, 0], [4.4, 0.24, 1.0], 'asphalt', { chamfer: 0.04 });
        draw(b, 'gravel', [put(lump(i, 0.3, 1), [0.9, -0.42, 0], undefined, [0.9, 0.22, 0.38]), put(lump(i + 4, 0.3, 1), [-1.1, -0.4, 0.05], undefined, [0.7, 0.18, 0.36])], 0xb8aa98, true);
      };
      b.at([x, y, z], [0, 0, [1.5, -2, 0, 2, 0, -1.5, 0][i]!], stripe); b.way([x, y, z], { tol: 0.7 });
    }
  });
}

export const WALL = { a: 92, r: 40, y: 406.5, bend: 6, top: 20.5 };
/** The street, flat at first, then bent up into a wall with everything still parked on it. Faces the arriving player (-z). */
export function uprightRoad(b: Builder): void {
  const R = WALL.bend, H = WALL.top;
  ring(b, WALL.a, WALL.r, WALL.y, () => {
    /** Frame of the road surface at bend angle `t` degrees (0 flat, 90 upright). */
    const surf = (t: number, fn: () => void) => { const s = Math.sin(t * Math.PI / 180), c = Math.cos(t * Math.PI / 180); b.at([0, -R * c, -R + R * s], [-t, 0, 0], fn); };
    const wall = (y: number, fn: () => void) => b.at([0, y, 0], [-90, 0, 0], fn);

    // Flat street.
    for (let i = 0; i < 3; i++) b.at([i === 0 ? 0.25 : 0, -R + (i === 0 ? -0.05 : 0), -R - 4 * (i + 1) + 0.02], [0, i === 2 ? 1.2 : 0, 0], () => street(b, 3.96));
    draw(b, 'dirt', [put(clod(9, 2), [2, -R - 0.8, -13], undefined, [5.6, 2.6, 4.2]), put(clod(12), [-4, -R - 0.8, -9], undefined, [4, 1.9, 3])], 0xb9a48c);
    // Bend.
    const seg = 9, step = 90 / seg, l = 2 * R * Math.tan(step * Math.PI / 360) + 0.1;
    for (let i = 0; i < seg; i++) surf((i + 0.5) * step, () => b.at([0, 0, -l / 2], 0, () => street(b, l, { dash: i % 3 === 1 })));
    // Wall, in slabs that have started to part.
    const slabs = 5, sl = H / slabs;
    for (let i = 0; i < slabs; i++) wall(i * sl, () => b.at([0, [0, -0.05, 0.03, -0.06, 0.02][i]!, 0.03], [0, 0, 0], () => street(b, sl - 0.07)));
    wall(0, () => {
      // Cracks and patches.
      draw(b, 'asphalt', [cb(2.2, 0.005, 7.4, 2.2, 0.02, 1.7, 0.005), cb(-3.6, 0.005, 16.2, 1.6, 0.02, 2.4, 0.005)], 0x8f9094, true);
      draw(b, 'paint', [[3.4, 12.2], [3.65, 13.1], [3.3, 13.9], [3.6, 14.6], [-1.6, 6.4], [-1.35, 7.1], [-1.7, 7.9]].map(([x, z], i) => bx(x!, 0.006, z!, 0.05, 0.012, 1, [0, i % 2 ? 24 : -18, 0])), INK, true);
      // Zigzag school-crossing lines and an arrow pointing up.
      draw(b, 'paint', [bx(3, 0.006, 16.5, 0.26, 0.012, 2.2), bx(2.62, 0.006, 17.4, 0.22, 0.012, 1.1, [0, 40, 0]), bx(3.38, 0.006, 17.4, 0.22, 0.012, 1.1, [0, -40, 0])], 0xe8e6dd);
      // Drains and utility covers.
      draw(b, 'rust', [cb(5.5, 0.01, 6, 0.5, 0.05, 0.7, 0.01), cb(-5.5, 0.01, 11, 0.5, 0.05, 0.7, 0.01), cy(0.9, 0.01, 1.6, 0.36, 0.04, 'y', 20)], 0x8a8078, true);
      // Shop side of the pavement: low walls, so the edge of the road has a shape from the side.
      for (const s of [-1, 1]) draw(b, 'brick', [cb(s * 8.7, 0.55, H / 2, 0.24, 1.0, H - 0.2, 0.02)], 0xf0d8c8);
      for (const s of [-1, 1]) block(b, [s * 8.7, 0.55, H / 2], [0.24, 1.0, H - 0.2], 'stone');
    });

    // Way up the bend.
    b.way([-1.0, -R, -8.6], { note: 'street' });
    surf(17, () => { car(b, [-0.6, 0, 0], 74, 0xd9b04a, 'sedan'); b.way([-0.75, 1.42, -0.1], { tol: 0.6, note: 'car roof' }); });
    surf(53, () => car(b, [3.6, 0.12, 0], 0, 0x7fb9ab, 'hatch'));
    surf(86, () => letterBox(b, [6.45, 0.16, 0], 0));
    // Gantry: legs out from the wall, a level beam across the road and a road sign that has become a floor.
    const gy = 1.55, gz = -6;
    for (const s of [-1, 1]) {
      const x = s * 7.5;
      draw(b, 'paint', [cy(x, gy - 0.18, gz / 2, 0.18, -gz, 'z', 8), cy(x, gy - 0.18, -0.35, 0.3, 0.5, 'z', 12), torus(x, gy - 0.18, -2.4, 0.2, 0.035, undefined, 16, 5), bar([x, gy - 0.18, gz + 1.2], [x - s * 1.1, gy - 0.2, gz], 0.06)], IRON);
      block(b, [x, gy - 0.16, gz / 2 - 0.1], [0.36, 0.32, -gz + 0.2], 'metal');
    }
    draw(b, 'paint', [cb(0, gy - 0.09, gz, 15.4, 0.18, 0.44, 0.03), cb(0, gy - 0.6, gz, 15.4, 0.1, 0.14, 0.02), ...Array.from({ length: 14 }, (_, i) => bar([-7 + i, gy - (i % 2 ? 0.16 : 0.58), gz], [-6 + i, gy - (i % 2 ? 0.58 : 0.16), gz], 0.03, 4))], IRON);
    block(b, [0, gy - 0.09, gz], [15.4, 0.18, 0.44], 'metal');
    b.at([1.1, gy + 0.16, gz], 0, () => {
      b.slab([0, 0, 0], [5.0, 0.1, 2.3], 'paint', { tint: 0x1f6d6b, chamfer: 0.02 });
      draw(b, 'paint', [bx(0, 0.004, 1.08, 4.84, 0.012, 0.05), bx(0, 0.004, -1.08, 4.84, 0.012, 0.05), bx(2.4, 0.004, 0, 0.05, 0.012, 2.2), bx(-2.4, 0.004, 0, 0.05, 0.012, 2.2),
        ...letters('UP', 0.62, 0.15).map(([g, m]): Part => [g, mat4([0.95, 0.006, 0.45], [-90, 180, 0]).multiply(m)]), bx(-1.35, 0.006, 0, 0.18, 0.012, 1.2), bx(-1.62, 0.006, 0.38, 0.16, 0.012, 0.7, [0, 45, 0]), bx(-1.08, 0.006, 0.38, 0.16, 0.012, 0.7, [0, -45, 0])], 0xf2efe4);
      draw(b, 'steel', [-1.8, 0, 1.8].map((x) => cb(x, -0.12, 0, 0.1, 0.14, 2.0, 0.01)), 0x9aa3a5);
    });
    b.at([-4.4, gy - 0.32, gz + 0.95], [90, 180, 0], () => signal(b, 2, 1.1)); b.at([5.4, gy - 0.32, gz + 0.95], [90, 180, 0], () => signal(b, 1, 1.1));
    b.way([3.6, -1.9, -1.5], { tol: 0.8, note: 'bonnet' });
    b.way([6.45, 0.0, -1.2], { tol: 0.5, note: 'letter box' });
    b.way([7.5, gy, -1.5], { note: 'gantry leg', tol: 0.45 }); b.way([7.5, gy, -5.9], { tol: 0.5 });
    b.way([-0.7, gy + 0.16, gz], { tol: 0.7, note: 'road sign' });
    wall(1.95, () => car(b, [-2.6, 0, 0], -90, 0xa9c9d8, 'hatch'));
    b.way([-2.2, 2.85, -0.95], { tol: 0.8, note: 'car on its side' });

    // The bread van still does its round.
    const id = b.mover('van', [1.5, 0.9, -0.05], { k: 'path', pts: [[0, 0, 0], [0, 0, 9.3]], period: 9, hold: 0.3 }, () => van(b, 0xf0cf8a), [-90, 0, 0]);
    b.way([0, 1.25, 2.2], { on: id, tol: 0.85, note: 'bread van' });

    wall(13.4, () => car(b, [-2.6, 0, 0], 90, 0xe0a63c, 'sedan', true));
    b.way([-2.4, 14.28, -0.95], { tol: 0.9, note: 'taxi' });
    b.trigger('odd', [1.5, 3, -2], 4.5, 'street-odd');
    // Bollards as pegs.
    wall(0, () => { for (const [x, z] of [[-6.4, 15.3], [-7.9, 16.5], [-6.4, 17.7]] as const) bollard(b, [x, 0.14, z], 0.24, 1.15); for (const z of [2.6, 5.4, 8.2, 11]) bollard(b, [-6.5, 0.14, z], 0.18, 0.95); });
    b.way([-6.4, 15.54, -0.75], { tol: 0.4, note: 'bollard' }); b.way([-7.9, 16.74, -0.75], { tol: 0.4 }); b.way([-6.4, 17.94, -0.75], { tol: 0.4 });
    // An open manhole, its lid standing out as a step.
    wall(18.5, () => {
      draw(b, 'paint', [cy(-3.4, 0.012, 0.7, 0.62, 0.03, 'y', 26)], 0x0c0f10);
      draw(b, 'rust', [torus(-3.4, 0.02, 0.7, 0.66, 0.06, [90, 0, 0], 28, 6)], 0x9a8a7a);
    });
    b.disc([-3.4, 18.75, -0.72], 0.78, 0.12, 'plate', { tint: 0xb9b0a4 });
    draw(b, 'rust', [torus(-3.4, 18.72, -0.72, 0.78, 0.035, [90, 0, 0], 28, 5), cb(-3.4, 18.62, -0.05, 0.5, 0.14, 0.2, 0.02)], 0x9a8a7a);
    b.way([-3.4, 18.75, -0.75], { tol: 0.5, note: 'manhole lid' });

    // Parked and planted along the way, off the route.
    wall(0, () => {
      b.at([7.2, 0.1, 6.6], 0, () => tree(b, 3.4, 1.7, 3)); b.at([-7.3, 0.1, 6.9], 0, () => tree(b, 3.0, 1.5, 8, 0xb0c46a));
      b.at([7.2, 0.1, 13.6], [0, -90, 0], () => lamp(b, 5.4, 1.4));
      b.at([-7.4, 0.1, 12.2], [0, 90, 0], () => lamp(b, 5.0, 1.4));
      car(b, [4.9, 0, 10.6], 180, 0xb7a6c9, 'hatch'); car(b, [4.9, 0, 17.6], 0, MINT, 'sedan');
      meter(b, [6.5, 0.14, 9.2], -90); meter(b, [6.5, 0.14, 16.0], -90); bench(b, [7.7, 0.14, 2.9], -90);
      b.model('trashcan', [7.6, 0.14, 17.6], { scale: 1, rot: 70, collide: 'hull', surface: 'metal' });
      b.model('hydrant', [-7.5, 0.14, 9.6], { scale: 1, rot: 90, tint: 0xf0d060, collide: 'hull', surface: 'metal' });
    });

    // Broken top edge: pipes, cable ducts and roots.
    const top = H;
    b.box([0, top - 0.32, 0.72], [13.6, 0.5, 0.7], 'dirt', { tint: 0xcdb8a0, chamfer: 0.14 });
    draw(b, 'asphalt', Array.from({ length: 9 }, (_, i) => cb(-5.4 + i * 1.35, top - 0.14 + ((i * 5) % 3) * 0.05, 0.14, 1.1, 0.4, 0.38, 0.08, [((i * 7) % 5) * 3 - 6, 0, ((i * 11) % 7) * 2 - 6])), 0xd6d8dc, true);
    draw(b, 'rust', [cy(-4.6, top + 0.2, 0.75, 0.13, 1.3, 'y', 12), cy(-5.0, top + 0.05, 0.8, 0.09, 1.1, 'y', 12), cy(5.6, top + 0.3, 0.75, 0.16, 1.5, 'y', 12)], 0xb08a70, true);
    b.way([-2.6, top, 0.4], { tol: 0.8, note: 'top of the street' });
  });
}

/** The broken water main that leads away from the top of the wall. */
export function waterMain(b: Builder): void {
  ring(b, WALL.a, WALL.r, WALL.y + WALL.top, () => {
    const a: V3 = [2.2, -0.45, -0.1], c: V3 = [1.2, 0.75, 11.2];
    b.rod(a, c, 0.42, 'rustcorr', { tint: 0x8fb8b0, solid: false });
    beam(b, [a[0], a[1] + 0.42, a[2]], [c[0], c[1] + 0.42, c[2]], 0.52, 0.7, 'metal');
    const at = (f: number): V3 => [a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f, a[2] + (c[2] - a[2]) * f];
    for (const f of [0.02, 0.26, 0.52, 0.78, 0.985]) { const p = at(f), q = at(f + 0.014); draw(b, 'rust', [bar(p, q, 0.52, 18)], 0xc9b09a); }
    draw(b, 'paint', [bar(at(0.985), at(1.001), 0.36, 18)], 0x10181a);
    // Valve wheel and a drip.
    const v = at(0.62); draw(b, 'rust', [cy(v[0] - 0.62, v[1] - 0.1, v[2], 0.05, 0.5, 'x', 8)], 0xc9b09a, true); draw(b, 'paint', [torus(v[0] - 0.9, v[1] - 0.1, v[2], 0.28, 0.035, [0, 90, 0], 18, 6), bx(v[0] - 0.9, v[1] - 0.1, v[2], 0.03, 0.52, 0.04), bx(v[0] - 0.9, v[1] - 0.1, v[2], 0.03, 0.04, 0.52)], 0x3f7f86, true);
    draw(b, 'glass', [bar([c[0], c[1] - 0.3, c[2]], [c[0], c[1] - 3.4, c[2] + 0.5], 0.09, 8, 0.3)], 0xbfe8f4, true);
    b.way([2.1, 0.07, 0.9], { tol: 0.5, note: 'water main' }); b.way([1.25, 1.12, 10.6], { tol: 0.5 });
  });
}
