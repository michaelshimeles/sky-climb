// Lower third: hanging weights, the winding drum, the mainspring barrel, and a cuckoo clock whose cuckoo is a duck.
import { BoxGeometry, TorusGeometry } from 'three';
import type { V3 } from '../../../shared/types.ts';
import type { Builder } from '../../builder.ts';
import { buffer, C, chain, cock, dial, fuse, gear, hand, lamp, lathe, mat4, mid, once, out, P, pillar, prism, RAD, ribbon, rings, screw, screwRing, shaft, TAU, weight } from './parts.ts';

/** Small wheel lying on top of its own staff: a flat, round ledge with teeth. */
export function cog(b: Builder, p: V3, r: number, n: number, o: { t?: number; staff?: number; tint?: number; yaw?: number; win?: boolean } = {}): void {
  const t = o.t ?? 0.4, tint = o.tint ?? C.brass;
  b.at([p[0], p[1] - t / 2, p[2]], o.yaw ?? 0, () => {
    gear(b, { n, r, t, axis: 'y', win: o.win === false ? undefined : [[r * 0.42, r * 0.74, 5, r * 0.2]] }, 'brass', tint);
    rings(b, 'y', [r * 0.82], t, C.brassLight, 0.035);
    b.disc([0, t / 2 + 0.03, 0], r * 0.2, t + 0.3, 'steel', { tint: C.blue, solid: false });
    screwRing(b, 'y', r * 0.3, 3, t, 0.08);
    if (o.staff !== 0) { shaft(b, [0, -t / 2, 0], [0, -t / 2 - (o.staff ?? 4), 0], r * 0.1, C.steel, 3, false); gear(b, { n: 8, r: r * 0.26, t: 0.7, axis: 'y' }, 'steel', C.steel, { p: [0, -t / 2 - 1.1, 0], solid: false }); }
  });
}

export function weights(b: Builder): void {
  cog(b, P(-12.4, 40.4, 805.6), 1.8, 14);
  b.way(P(-12.4, 40.4, 805.6));
  lamp(b, P(-11.4, 42.1, 805.6), 0.18, 0.6, 0.9);
  const w1 = P(-5.2, 42.3, 807.3), w2 = P(1.8, 41.6, 809.0);
  weight(b, w1, 1.45, 3.4, out(-5.2) + 90, 16);
  b.way(w1);
  weight(b, w2, 1.35, 4.2, out(1.8) + 90, 14, C.steel);
  b.way(w2);
  lamp(b, P(1.8, 42.7, 809.0), 0.13, 0.5, 0.45);
  lamp(b, P(-5.2, 43.5, 807.3), 0.13, 0.5, 0.45);
  // Two weights on one chain: one goes up while the other comes down.
  const LOW = 809.0, RISE = 6.6, T = 13, a = 8.4, lift = (id: string, r: number, phase: number) => b.mover(id, P(a, r, LOW), { k: 'path', pts: [[0, 0, 0], [0, RISE, 0]], period: T, hold: 0.16, phase }, () => {
    weight(b, [0, 0, 0], 1.45, 3.0, 0, 0);
    lamp(b, [0, 0, -1.15], 0.13, 0.5, 0.45);
    for (const s of [-1, 1]) b.mesh(once('eye', () => new TorusGeometry(0.2, 0.06, 4, 10)), 'steel', mat4([s * 1.42, 0.12, 0]), { tint: C.steel });
  }, out(a));
  const up = lift('counterweight-a', 42.4, 0.5);
  lift('counterweight-b', 47, 0);
  b.at(P(a, 44.7, 822.6), out(a) + 90, () => {
    b.mover('sheave', [0, 0, 0], { k: 'swing', axis: [0, 0, 1], amp: RISE / 2 / 2.3, period: T, phase: 0.25 }, () => {
      gear(b, { n: 24, r: 2.2, t: 0.5, axis: 'z', add: 0.08, ded: 0.1, win: [[0.8, 1.7, 5, 0.34]] }, 'brass', C.brass, { solid: false });
      rings(b, 'z', [2.1, 0.62], 0.56, C.brassLight, 0.09);
      b.rod([0, 0, -0.9], [0, 0, 0.9], 0.24, 'steel', { tint: C.blue, solid: false });
    });
    for (const s of [-1, 1]) {
      b.box([0, 0.9, s * 0.75], [1.1, 3.4, 0.2], 'brass', { tint: C.brassDark, solid: false });
      chain(b, [s * 2.3, 0, 0], [s * 2.3, -15, 0], 0.14);
    }
    b.box([0, 2.7, 0], [6.4, 0.5, 2.0], 'brass', { tint: C.brass });
  });
  b.way([0, 0, 0], { on: up, tol: 0.9 });

  const rest = P(14, 41, 815.8);
  cock(b, rest, 4.4, 2.8, out(14) + 90, { jewel: true });
  pillar(b, P(14, 43.2, 806.5), 10, 0.34);
  b.box(mid(P(14, 41, 815.35), P(14, 43.2, 815.35)), [0.5, 0.3, 2.6], 'brass', { rot: out(14), tint: C.brassDark, solid: false });
  lamp(b, P(12.4, 42.1, 815.8), 0.2, 0.8, 1.1);
  b.way(rest);

  // Winding drum. It turns, so whoever stands still walks off sideways.
  const step = P(18.4, 41, 817.7);
  cock(b, step, 1.7, 1.5, out(18.4) + 90);
  b.way(step);
  for (const [a, y] of [[18.6, 821.4], [31.6, 821.0]] as const) { pillar(b, P(a, 43.8, 814.5), y - 814.5, 0.24); lamp(b, P(a, 43.8, y + 0.35), 0.24, 0.8); }
  const L = 7.4, R = 2.35, top = 819.8;
  b.mover('drum', P(25, 40.9, top - R), { k: 'spin', axis: [1, 0, 0], period: 34 }, () => {
    const turn: V3 = [0, 0, 90];
    b.shape(lathe([[0, -L / 2], [R + 0.04, -L / 2], [R + 0.04, -L / 2 + 0.4], [R - 0.02, -L / 2 + 0.42], [R - 0.02, L / 2 - 0.42], [R + 0.04, L / 2 - 0.4], [R + 0.04, L / 2], [0, L / 2]], 44), [0, 0, 0], 'brass', { rot: turn, tint: C.brass, collide: 'none' });
    prism(b, [-L / 2, 0, 0], [L / 2, 0, 0], R, 26);
    const g = once(`rope${R}`, () => new TorusGeometry(R, 0.15, 3, 26));
    b.mesh(fuse(Array.from({ length: 14 }, (_, i) => [g, mat4([-1.9 + i * 0.28, 0, 0], [0, 90, 0])])), 'steel', mat4(), { tint: C.steel });
    // Marks around the drum make its turning visible.
    const bar = once('drumbar', () => new BoxGeometry(1, 0.06, 0.16));
    for (const s of [-1, 1]) b.mesh(fuse(Array.from({ length: 12 }, (_, i) => { const q = (i / 12) * TAU; return [bar, mat4([s * 2.75, Math.cos(q) * R, Math.sin(q) * R], [(q / RAD), 0, 0], [0.9, 1, 1])]; })), 'paint', mat4(), { tint: C.enamel });
    gear(b, { n: 26, r: R + 0.72, t: 0.5, axis: 'z', win: [[0.9, 1.9, 6, 0.4]] }, 'brass', C.brassDark, { p: [L / 2 + 0.7, 0, 0], rot: 90, solid: false });
    b.rod([-L / 2 - 0.12, 0, 0], [L / 2 + 1.6, 0, 0], 0.42, 'steel', { tint: C.blue, solid: false });
    b.at([-L / 2 + 0.24, 0, 0], 90, () => { rings(b, 'z', [2.05, 1.0], 0.5, C.brassLight, 0.07); screwRing(b, 'z', 1.52, 8, 0.5, 0.17); });
  }, out(25) + 180);
  b.way(P(21.2, 40.9, top), { tol: 0.8 });
  b.way(P(28.8, 40.9, top), { tol: 0.8 });

  // A cast-off dial below the drum. Falling onto it costs eight metres and some pride.
  const net = P(27.5, 40.6, 811.4);
  dial(b, net, 6.2, 200, { face: 0xd8cdb8 });
  b.at(net, 60, () => hand(b, 0.02, 4.4, 0.5, 0.12, 1.0, C.blue, { solid: false }));
  cog(b, P(15.8, 45.4, 813.6), 1.2, 10, { staff: 3 });
  lamp(b, P(24, 45.4, 811.4), 0.2, 0.8, 1.1);

  const sc = P(34, 40.6, 820.7);
  screw(b, sc, 1.45, 3.2, 20);
  b.way(sc);
}

export function barrel(b: Builder): void {
  // The mainspring lies open in its barrel. Its top edge climbs to the middle.
  const c = P(44.6, 36.6, 0), floor = 819.9, R = 4.7;
  b.at([c[0], 0, c[2]], 0, () => {
    b.disc([0, floor, 0], R, 0.5, 'brass', { tint: C.brassDark, segs: 48 });
    gear(b, { n: 34, r: R + 0.5, t: 0.9, axis: 'y' }, 'brass', C.brass, { p: [0, floor - 0.48, 0], solid: false });
    b.at([0, floor, 0], 0, () => rings(b, 'y', [4.35, 3.1], 0, C.brassLight, 0.05));
    b.shape(lathe([[R - 0.06, floor], [R + 0.22, floor], [R + 0.22, floor + 0.34], [R - 0.06, floor + 0.34], [R - 0.06, floor]], 56), [0, 0, 0], 'brass', { tint: C.brassLight, collide: 'none' });
    b.mesh(fuse([1.2, 2.4, 3.6].map((r) => [once(`br${r}`, () => new TorusGeometry(r, 0.06, 3, 32)), mat4([0, floor - 0.98, 0], [90, 0, 0])])), 'brass', mat4(), { tint: C.brassLight, detail: true });
    shaft(b, [0, floor - 0.4, 0], [0, floor - 7, 0], 0.4, C.steel, 3, false);
    const a0 = 6, turn = 292, y0 = 821.35, y1 = 823.7, r0 = 4.05, r1 = 1.55;
    const at = (f: number): V3 => { const q = (a0 + turn * f) * RAD, r = r0 + (r1 - r0) * f; return [Math.cos(q) * r, y0 + (y1 - y0) * f, Math.sin(q) * r]; };
    ribbon(b, (f) => { const p = at(f); return { p: [p[0], p[1] - 0.07, p[2]], depth: p[1] - floor }; }, 40, 0.5, 'paint', C.blue);
    // Polished edge, which is the path.
    ribbon(b, (f) => ({ p: at(f), depth: 0.1 }), 40, 0.58, 'paint', 0xcfdcf6);
    // Inner coils, wound tight around the arbor.
    ribbon(b, (f) => { const q = (a0 + turn + 700 * f) * RAD, r = 1.42 - 0.6 * f; return { p: [Math.cos(q) * r, 823.6, Math.sin(q) * r], depth: 3.6 }; }, 44, 0.1, 'paint', C.blue, false);
    for (const f of [0.0, 0.15, 0.3, 0.45, 0.61, 0.79, 0.99]) b.way(at(f), { tol: 0.45 });
    b.disc([0, 823.95, 0], 1.15, 4.1, 'steel', { tint: C.steel });
    b.disc([0, 823.99, 0], 0.8, 0.06, 'brass', { tint: C.brassLight, solid: false });
    b.box([0, 824.0, 0], [0.62, 0.08, 0.62], 'steel', { tint: C.blue, solid: false });
    b.way([0, 823.95, 0], { tol: 0.7 });
    for (const q of [70, 190, 310]) lamp(b, [Math.cos(q * RAD) * (R + 0.08), floor + 0.3, Math.sin(q * RAD) * (R + 0.08)], 0.17, 0.7, 0.55);
  });

  const pad = P(54.2, 35.2, 823.3);
  buffer(b, pad, 1.5, 3.2, 11);
  b.way(pad, { via: 'bounce', tol: 1 });
  const ledge = P(61.4, 33.4, 826.9);
  cock(b, ledge, 4.2, 3.2, out(61.4) + 90, { tint: C.brass, jewel: true });
  b.way(ledge);
  lamp(b, P(58.4, 34.6, 826.9), 0.2, 0.8, 1.2);
}

export function cuckoo(b: Builder): void {
  // Wheel below the cuckoo clock, with a step back to the barrel.
  const under = P(67, 34.5, 816.4);
  b.at([under[0], under[1] - 0.4, under[2]], 0, () => {
    gear(b, { n: 26, r: 6.2, t: 0.8, axis: 'y', win: [[1.5, 2.6, 6, 0.6]] }, 'brass', C.brassDark);
    rings(b, 'y', [5.4, 3.4, 1.1], 0.8, C.brassLight, 0.06); screwRing(b, 'y', 4.4, 8, 0.8, 0.2);
    shaft(b, [0, -0.4, 0], [0, -6, 0], 0.4, C.steel, 3, false);
    lamp(b, [2.2, 0.4, 4.6], 0.2, 0.8, 1.1);
  });
  cock(b, P(55.8, 39.4, 818.3), 2.2, 1.8, out(55.8) + 90, { tint: C.brassDark });
  // House faces back along the route. Local +X is outward, local -Z is the front.
  const A = 71.6, base = 826.4;
  const o = P(A, 33.2, base);
  b.at(o, out(A) - 90, () => {
    const W = 3.6, D = 2.8, H = 3.9;
    const wall = 'finewood' as const, tint = 0xffe2bd;
    b.box([0, H / 2 + 0.2, D / 2 - 0.12], [W, H, 0.24], wall, { tint });
    for (const s of [-1, 1]) b.box([s * (W / 2 - 0.12), H / 2 + 0.2, 0], [0.24, H, D], wall, { tint });
    b.box([-W / 2 + 0.45, H / 2 + 0.2, -D / 2 + 0.12], [0.9, H, 0.24], wall, { tint }); b.box([W / 2 - 0.45, H / 2 + 0.2, -D / 2 + 0.12], [0.9, H, 0.24], wall, { tint });
    b.box([0, 1.05, -D / 2 + 0.12], [1.9, 1.7, 0.24], wall, { tint });
    b.slab([0, 1.9, 0], [W, 0.2, D], 'planks');
    b.slab([0, 0.2, 0], [W + 0.4, 0.3, D + 0.4], 'finewood');
    // Doors, folded open.
    for (const s of [-1, 1]) b.box([s * 1.35, 3.0, -D / 2 - 0.42], [0.1, 1.9, 0.85], 'finewood', { rot: s * -24, tint: 0xf0c890, solid: false });
    // Carved leaves around the opening.
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.box([s * (1.05 + 0.12 * (i % 2)), 2.2 + i * 0.52, -D / 2 - 0.06], [0.34, 0.5, 0.1], 'finewood', { rot: [0, 0, s * (28 - i * 8)], tint: 0x8fae6a, detail: true });
    // Small dial under the door.
    b.at([0, 1.02, -D / 2 - 0.02], [-90, 0, 0], () => {
      b.disc([0, 0.03, 0], 0.62, 0.08, 'porcelain', { tint: C.ivory, solid: false });
      b.box([0.05, 0.06, 0.18], [0.06, 0.03, 0.42], 'paint', { tint: C.ink, solid: false, rot: 20 }); b.box([-0.12, 0.06, 0.02], [0.32, 0.03, 0.06], 'paint', { tint: C.ink, solid: false, rot: 40 });
    });
    // Roof: two slopes along the depth of the house, so the outer eave is a ledge.
    const eave = H + 0.35, ridge = 1.5;
    for (const s of [-1, 1]) b.plank([s * (W / 2 + 0.34), eave, 0], [0, eave + ridge, 0], D + 1.0, 0.24, 'rooftile', { tint: 0xc6d2ff });
    b.box([0, eave + ridge + 0.0, 0], [0.3, 0.3, D + 1.1], 'finewood', { tint: 0xf0c890 });
    for (const z of [-D / 2 + 0.05, D / 2 - 0.05]) for (let i = 0; i < 5; i++) b.box([0, eave + 0.1 + i * 0.26, z], [(W - 0.2) * (1 - i / 5.2), 0.28, 0.2], wall, { tint, solid: false });
    // Pine-cone weights.
    for (const s of [-1, 1]) { chain(b, [s * 0.7, 0, -0.4], [s * 0.7, -2.6 - s, -0.4], 0.07, C.brass); b.ball([s * 0.7, -3.0 - s, -0.4], 0.34, 'brass', { tint: C.brassDark, solid: false, segs: 10 }); }
    // Porch along the outer side.
    b.slab([W / 2 + 0.85, 2.5, -0.2], [1.5, 0.2, 3.2], 'planks');
    for (const z of [-1.5, 0, 1.2]) b.plank([W / 2 + 1.4, 2.32, z], [W / 2, 1.2, z], 0.14, 0.14, 'beam', { solid: false });
    const duck = b.mover('duck', [0, 2.35, -1.6], { k: 'path', pts: [[0, 0, 0], [0, 0, -1.3]], period: 7, hold: 0.3 }, () => {
      b.slab([0, 0, 0.6], [1.6, 0.16, 2.8], 'planks');
      b.box([0, -0.06, -0.82], [1.7, 0.2, 0.08], 'finewood', { tint: 0xf0c890, solid: false });
      b.model('duck', [0, 0, 1.05], { scale: 3.3, rot: 180, collide: 'hull', surface: 'plastic', tint: 0xffffff });
      b.light([0.5, 1.5, -0.1], 0xffe2b0, 0.35, 0.7);
    });
    // Light in the window.
    b.box([0, 3.1, 0.9], [1.9, 1.9, 0.06], 'glow', { tint: 0x7a4d1c, solid: false }); b.light([0, 3.1, 0.2], 0xffa850, 1.6, 0.9);
    b.model('lantern', [W / 2 + 1.35, 2.5, 1.0], { scale: 2.2, collide: 'none' }); b.light([W / 2 + 1.35, 2.85, 1.0], 0xffc470, 0.9, 0.5);
    b.trigger('odd', [0, 1.5, -4.5], 4, 'escapement-odd');
    b.way([0, 0, -0.35], { on: duck, tol: 0.7 });
    b.way([W / 2 + 0.95, 2.5, -0.9]);
    b.way([1.3, eave + 0.72, -0.4]);
    b.way([0, eave + ridge + 0.15, 0.3]);
  });
}
