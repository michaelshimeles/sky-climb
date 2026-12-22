// The Waterworks, 95 to 190 m: somebody's plumbing, far too large and no longer attached to anything.
import { Matrix4 } from 'three';
import type { V3 } from '../../../shared/types.ts';
import type { Builder } from '../../builder.ts';
import { sign, text } from '../tintown/parts.ts';
import { D2R, facing, group, merged, mix, prefab, put, surf } from '../tintown/prefab.ts';
import {
  along, arcPlate, bend, bits, BRASS, COPPER, CREAM, DEEP, flange, gauge, handWheel, lathe, MOSS, OLD, P, pipe, smallTap, torus, tray, tunnel, valve, VERDI, vessel, water,
} from './parts.ts';

export function build(b: Builder): void {
  merged(b, (g) => {
    start(g);
    sink(g);
    boiler(g);
    pistons(g);
    bath(g);
    engine(g);
    bigTap(g);
    shower(g);
    highPipes(g);
    lastPipes(g);
    risers(g);
    gutters(g);
  });
}

/** Rain gutters slung under the worst parts. They catch about half of all falls, and each one climbs back to the route. */
function gutters(b: Builder): void {
  const run = (key: string, pts: V3[]) => {
    const R = 3;
    for (let i = 0; i + 1 < pts.length; i++) along(b, [pts[i]![0], pts[i]![1] + R, pts[i]![2]], [pts[i + 1]![0], pts[i + 1]![1] + R, pts[i + 1]![2]], (L) => {
      tunnel(b, R, L, { open: 206, nu: 14, nv: 2, skin: ['paint', 0xa9cdbf] });
      const n = Math.round(L / 4.5);
      group(b, `${key}${i}`, [0, 0, 0], 0, (g) => {
        for (const s of [-1, 1]) g.rod([s * R * 0.975, -R * 0.225, 0], [s * R * 0.975, -R * 0.225, L], 0.12, 'paint', { tint: P.deep, solid: false, segs: 8 });
        for (let k = 0; k <= n; k++) { const q = Math.min(L - 0.1, Math.max(0.1, (L * k) / n)); g.mesh(surf('strap', 12, 1, (u, v) => { const a = Math.PI * (1.5 - 0.43 + u * 0.86); return [Math.cos(a) * (R + 0.12), Math.sin(a) * (R + 0.12), (v - 0.5) * 0.24]; }, 0.05), 'brass', new Matrix4().makeTranslation(0, 0, q), { tint: P.brass }); }
        for (let k = 0; k < L * 0.8; k++) { const a = g.range(-0.5, 0.5); g.box([Math.sin(a) * (R - 0.1), -Math.cos(a) * (R - 0.1), g.range(0.3, L - 0.3)], [0.22, 0.012, 0.13], 'paper', { tint: k % 3 ? 0x9a7a3e : P.moss, detail: true, chamfer: 0, rot: [g.range(-14, 14), g.range(0, 180), (a / D2R)] }); }
        g.mesh(surf(`rill${L.toFixed(1)}`, 1, 10, (u, v) => [(u - 0.5) * (0.55 + 0.22 * Math.sin(v * 17)), 0, v * L], 0.004, true), 'glass', new Matrix4().makeTranslation(0, -R + 0.1, 0), { tint: P.water, detail: true });
      });
    });
    const e = pts[pts.length - 1]!; b.rod([e[0], e[1] + 0.2, e[2]], [e[0], e[1] - 3.4, e[2]], 0.42, 'paint', { tint: 0xa9cdbf, segs: 14 });
  };
  run('gutA', [[-7.6, 124.9, 37.8], [-23.6, 123.4, 26.4], [-39.2, 121.2, 8.4]]);
  run('gutB', [[24.4, 164.6, -13.0], [31.3, 163.0, 3.6], [25.8, 161.4, 18.8]]);
  run('gutC', [[15.2, 176.4, 22.2], [-2.8, 174.8, 17.2], [-14.6, 173.0, 1.4]]);
}

/** Three tall risers through the middle, tying the loose ends together. Nothing here is part of the climb. */
function risers(b: Builder): void {
  const at: [number, number, number, number, 'paint' | 'rust'][] = [[2.4, 1.0, 0.75, 172, 'rust'], [-1.6, 2.2, 0.5, 163, 'paint'], [-0.9, -2.4, 0.36, 178, 'paint']];
  at.forEach(([x, z, r, top, m], i) => {
    const foot = 97 + i * 2.5;
    pipe(b, [x, foot, z], [x, top, z], r, { every: 9.5, skin: i === 1 ? COPPER : [m, i ? 0xf0e6cc : P.verdigris], segs: 14 });
    for (let k = 0; k < 3; k++) { const y = foot + 14 + k * 22 + i * 5; if (y < top - 4) b.at([x, y, z], [90, i * 120 + 40, 0], () => put(b, valve(Math.min(0.62, r)), [0, 0, 0], 0)); }
    b.tube([[x, top, z], [x + 0.2, top + 1.2, z], [x + 1.2 * (i - 1), top + 2.1, z + 0.6], [x + 2.4 * (i - 1), top + 1.7, z + 1.2]], r, m, { tint: i === 1 ? COPPER[1] : i ? 0xf0e6cc : P.verdigris, solid: false, segs: 12 });
  });
  for (const y of [108, 126, 144, 160]) { b.box([0, y, 0.2], [6.6, 0.3, 0.3], 'paint', { tint: P.deep, solid: false, rot: 25 }); b.box([0, y, 0.2], [0.3, 0.3, 6.6], 'paint', { tint: P.deep, solid: false, rot: 25 }); }
  // Feeds: from the boiler, and to the foot of the tap.
  bend(b, [[14.7, 113.4, 34.8], [12.6, 113.2, 32.0], [10.0, 112.4, 24.0], [6.0, 111.6, 12.0], [3.4, 111.6, 4.0], [2.6, 111.6, 1.6]], 0.36, { skin: COPPER });
  bend(b, [[-17.5, 137.9, -22], [-17.5, 134.6, -22], [-15.6, 132.4, -19.4], [-9, 131.6, -11], [-2.6, 131.6, -2.6], [1.4, 131.6, 0.4]], 0.95, { skin: OLD });
}

/** Upright pipe with a capped top to stand on. `top` is the centre of the cap. */
function post(b: Builder, top: V3, r: number, h: number, o: { mouth?: number; copper?: boolean } = {}): void {
  b.disc(top, r, 0.16, 'brass', { tint: P.brass, segs: 20, surface: 'metal' });
  b.disc([top[0], top[1] - 0.16, top[2]], r * 0.9, h - 0.16, o.copper ? COPPER[0] : VERDI[0], { tint: o.copper ? COPPER[1] : VERDI[1], segs: 18, surface: 'metal' });
  b.at([top[0], top[1] - h, top[2]], [90, 0, 0], () => put(b, flange(r * 0.9), [0, 0, 0], 0));
  if (o.mouth !== undefined) b.at([top[0], top[1] - h * 0.62, top[2]], o.mouth, () => { b.box([0, 0, r * 0.84], [r * 1.1, 0.42, 0.14], 'paint', { tint: P.dark, solid: false, chamfer: 0 }); b.box([0, -0.34, r * 0.92], [r * 1.25, 0.3, 0.08], 'brass', { tint: P.brass, solid: false, rot: [-20, 0, 0] }); });
}

// ---- 95 to 104 m: an easy pipe, a drip tray, an organ ----
function start(b: Builder): void {
  const a: V3 = [30.9, 94.52, -17.0], z: V3 = [37.2, 96.2, -8.2];
  pipe(b, a, z, 0.55, { every: 3.6 });
  along(b, a, z, () => { b.at([0, 0, 7.4], [0, 0, 90], () => put(b, valve(0.4), [0, -0.1, 0], 0)); });
  bend(b, [[37.2, 96.2, -8.2], [38.0, 96.3, -7.0], [38.2, 95.4, -6.4], [38.2, 93.9, -6.4]], 0.55, { solid: false });
  b.way([31.7, 95.27, -15.9], { note: 'first pipe' });
  b.way([36.7, 96.62, -8.9], { note: 'end of the first pipe' });
  b.at([40.2, 97.2, -4.9], 35, () => { tray(b, 4.2, 3.6, { puddle: true }); });
  b.way([40.2, 97.2, -4.9], { note: 'drip tray' });
  sign(b, [38.6, 98.5, -2.6], 145, ['PLEASE TURN', 'IT OFF'], { size: 0.3, board: P.cream, ink: P.deep }); b.rod([38.6, 97.2, -2.6], [38.6, 98.2, -2.6], 0.05, 'brass', { tint: P.brass, solid: false });

  // Organ pipes: each one a step higher.
  const org: V3[] = [[43.0, 98.2, -1.3], [44.6, 99.3, 2.0], [45.0, 100.4, 5.6], [44.6, 101.5, 9.2], [43.6, 102.6, 12.6]];
  org.forEach((p, i) => { post(b, p, 0.82, 5 + i * 1.25, { mouth: facing(p, [0, 0, 0]), copper: i % 2 === 1 }); b.way(p, { note: `organ pipe ${i + 1}` }); });
  bend(b, [[43.0, 94.6, -1.3], [44.6, 94.5, 2.0], [45.0, 94.5, 5.6], [44.6, 94.5, 9.2], [43.6, 94.6, 12.6]].map((p) => [p[0]!, p[1]! + 0.2, p[2]!] as V3), 0.4, { skin: DEEP });
  bits(b, 'start', [36, 100, 0], 3.2, 9);
}

// ---- 104 to 110 m: round the rim of a sink, up a trap, over a valve ----
function sink(b: Builder): void {
  const c: V3 = [41.4, 102.95, 17.2], rot = -36;
  b.at(c, rot, () => {
    vessel(b, 'sink', 2.6, 1.9, 1.5, { lip: 0.55 });
    lathe(b, 'pedestal', [[1.3, -4.6], [1.35, -4.3], [0.95, -4.0], [0.62, -2.8], [0.62, -1.4], [1.0, -0.4], [1.5, 0.05]], CREAM, { segs: 24 });
    b.collider({ t: 'cyl', r: 0.8, hh: 2.2 }, [0, -2.3, 0], 0, 'glass');
    b.disc([0, 0.12, 0], 0.32, 0.05, 'brass', { tint: P.brass, segs: 16, detail: true }); b.disc([0, 0.13, 0], 0.2, 0.05, 'paint', { tint: P.dark, segs: 12, detail: true });
    b.box([3.15, 1.62, 0], [0.9, 0.24, 3.4], 'porcelain', { tint: P.cream, chamfer: 0.06 });
    for (const [z, w] of [[-0.95, 'HOT'], [0.95, 'ALSO HOT']] as const) put(b, smallTap(w), [3.1, 1.74, z], -90);
    b.mesh(surf('drip', 6, 1, (u, v) => { const a = -u * Math.PI * 2; return [Math.cos(a) * 0.05, -v * 1.6, Math.sin(a) * 0.05]; }, 0.004, true), 'glass', new Matrix4().makeTranslation(1.85, 2.2, -0.95), { tint: P.water, detail: true });
    b.way([0.2, 1.5, -2.16], { note: 'sink rim' });
    b.way([-2.88, 1.5, 0], { note: 'side of the sink' });
    b.way([-0.3, 1.5, 2.16], { note: 'far rim' });
  });
  // Trap: two runs of thick pipe folded over each other.
  const u: V3 = [-0.73, 0, 0.68], n: V3 = [-0.68, 0, -0.73], r = 0.56;
  const at = (s: number, o: number, y: number): V3 => [38.1 + u[0] * s + n[0] * o, y - r, 22.4 + u[2] * s + n[2] * o];
  pipe(b, at(-1.6, 0, 106.4), at(2.2, 0, 106.4), r, { every: 9, ends: true, skin: OLD });
  bend(b, [at(2.2, 0, 106.4), at(3.4, 0.2, 106.5), at(3.8, 0.75, 107.45), at(3.3, 1.3, 108.4), at(2.2, 1.5, 108.5)], r, { solid: true, ends: false, skin: OLD });
  pipe(b, at(2.2, 1.5, 108.5), at(-0.4, 1.5, 108.5), r, { every: 9, skin: OLD });
  pipe(b, at(-0.4, 1.5, 108.5), at(-1.4, 1.5, 108.5), r, { every: 9, ends: false, skin: BRASS });
  bend(b, [at(-1.6, 0, 106.4), at(-2.5, 0, 106.1), at(-2.8, 0, 105.2), at(-2.8, 0, 103.6)], r, { solid: false, skin: OLD });
  b.at(at(0.6, 0, 106.4 - 0.3), [180, 0, 0], () => { b.disc([0, 0.55, 0], 0.3, 0.5, 'brass', { tint: P.brass, segs: 6, solid: false }); });
  const top = (p: V3): V3 => [p[0], p[1] + r, p[2]];
  b.way(top(at(-0.9, 0, 106.4)), { note: 'trap, lower run' });
  b.way(top(at(1.0, 0, 106.4)), { note: 'along the trap' });
  b.way(top(at(0.9, 1.5, 108.5)), { note: 'trap, upper run' });
  b.way(top(at(2.6, 1.42, 108.45)), { note: 'end of the trap', tol: 0.8 });

  // Hand wheel on a tall stem, turning by itself.
  const w: V3 = [30.4, 109.0, 28.6];
  b.rod([w[0], 103, w[2]], [w[0], 108.4, w[2]], 0.34, 'brass', { tint: P.brass, segs: 16 });
  lathe(b, 'gland', [[0, -7.2], [1.5, -7.2], [1.5, -6.7], [0.9, -6.4], [1.3, -5.4], [1.3, -4.4], [0.7, -3.4], [0.7, -2.6], [0.45, -2.4], [0.45, -1.6]], VERDI, { at: [w[0], 109, w[2]], segs: 22 });
  b.collider({ t: 'cyl', r: 1.1, hh: 1.9 }, [w[0], 104, w[2]], 0, 'metal');
  const id = b.mover('wheel', w, { k: 'spin', axis: [0, 1, 0], period: 30 }, () => bigWheel(b, 2.55));
  b.way([0, 0.06, 0], { on: id, note: 'valve wheel', tol: 1.5 });
  // Tray that catches falls from the trap, the wheel and the boiler. A stub leads back to the sink.
  b.at([27.6, 100.4, 28.2], 37, () => { tray(b, 11, 9, { skin: ['paint', 0x7fb3a6], puddle: true, lip: 0.24 }); });
  post(b, [34.4, 101.7, 22.0], 0.95, 3.6); post(b, [36.5, 102.1, 18.0], 0.95, 4.2, { copper: true }); post(b, [39.3, 102.4, 14.3], 0.95, 4.6);
  bend(b, [[34.4, 98.3, 22.0], [36.5, 98.0, 18.0], [39.3, 97.9, 14.3]], 0.36, { skin: DEEP });
  bits(b, 'sink', [35, 111, 20], 3, 8);
}

/** Yellow hand wheel with a dished centre plate, so that only its outer half has holes. */
function bigWheel(b: Builder, R: number, web = 0.52): void {
  put(b, prefab(`bigwheel${R}`, (g) => {
    handWheel(g, R, P.yellow, { solid: true, spokes: 6, thick: R * 0.085 });
    g.disc([0, 0.02, 0], R * web, 0.14, 'paint', { tint: P.yellow, segs: 30 });
    for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6) * Math.PI * 2; g.disc([Math.cos(a) * R * web * 0.7, 0.03, Math.sin(a) * R * web * 0.7], R * web * 0.14, 0.03, 'paint', { tint: 0xc99a18, segs: 12, detail: true }); }
    g.at([0, 0.075 + R * 0.05, 0], [-90, 0, 0], () => { text(g, 'OPEN', [0, R * 0.34, -R * 0.05 + 0.01], R * 0.11, P.dark); });
  }), [0, 0, 0], 0);
}

// ---- 110 to 120 m: round the outside of the boiler ----
function boiler(b: Builder): void {
  b.at([25.4, 110.1, 32.8], 62, () => { tray(b, 3.8, 3.6, {}); });
  b.way([25.4, 110.1, 32.8], { note: 'tray by the boiler' });
  const c: V3 = [17.5, 109, 36.5], R = 3;
  b.at(c, 0, () => {
    b.collider({ t: 'cyl', r: R, hh: 5 }, [0, 5, 0], 0, 'metal');
    lathe(b, 'boiler', [[0, -1.3], [1.2, -1.25], [2.3, -0.7], [R, 0.2], [R, 10]], MOSS, { segs: 40 });
    lathe(b, 'boilertop', [[R, 10], [R + 0.1, 10], [R + 0.1, 10.1], [R - 0.3, 10.2], [1.6, 10.62], [0, 10.75]], CREAM, { segs: 40 });
    b.collider({ t: 'cyl', r: R + 0.08, hh: 0.06 }, [0, 10.04, 0], 0, 'metal');
    const dome = surf('domec', 20, 3, (u, v) => { const a = -u * Math.PI * 2, r = 2.75 * v; return [Math.cos(a) * r, 0.62 * (1 - v * v), Math.sin(a) * r]; }, 0.03);
    b.collider({ t: 'mesh', pos: new Float32Array(dome.getAttribute('position').array), idx: Uint32Array.from(dome.index!.array) }, [0, 10.12, 0], 0, 'metal');
    for (const y of [0.35, 2.1, 4.4, 6.8, 9.2]) b.disc([0, y + 0.13, 0], R + 0.07, 0.26, 'brass', { tint: P.brass, segs: 40, solid: false });
    group(b, 'rivets', [0, 0, 0], 0, (g) => { for (const y of [0.35, 2.1, 4.4, 6.8, 9.2]) for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; g.box([Math.cos(a) * (R + 0.09), y, Math.sin(a) * (R + 0.09)], [0.07, 0.07, 0.07], 'brass', { tint: 0xf0cf85, detail: true, chamfer: 0, rot: -a / D2R }); } });
    for (const a of [20, 110, 200, 290]) { const x = Math.cos(a * D2R) * 2.3, z = Math.sin(a * D2R) * 2.3; b.rod([x, -0.8, z], [x * 1.25, -3.2, z * 1.25], 0.2, 'brass', { tint: P.brass, solid: false, segs: 10 }); b.ball([x * 1.25, -3.2, z * 1.25], 0.34, 'brass', { tint: P.brass, solid: false, segs: 10 }); }
    // Furnace door and gauge face the way the player comes from.
    b.at([0, 1.3, 0], 116, () => b.at([0, 0, R], 0, () => {
      b.rod([0, 0, -0.1], [0, 0, 0.16], 0.78, 'paint', { tint: P.dark, segs: 26, solid: false }); b.rod([0, 0, 0.1], [0, 0, 0.2], 0.56, 'glow', { tint: 0xff9a3c, segs: 22, solid: false });
      for (let i = 0; i < 5; i++) b.box([-0.44 + i * 0.22, 0, 0.23], [0.07, 1.12, 0.05], 'paint', { tint: P.dark, chamfer: 0, solid: false }); b.light([0, 0, 0.7], 0xff9540, 1.6, 0.8);
    }));
    b.at([0, 5.7, 0], 108, () => b.at([0, 0, R + 0.5], [90, 0, 0], () => gauge(b, 1.15, 200, { word: 'ENOUGH' })));
    // Walkway in pieces: angles in degrees, heights above the foot of the boiler.
    for (const [y, a0, a1] of [[2.3, -50, 30], [3.6, 52, 121], [5.9, 125, 198], [8.1, 203, 262]] as const) b.at([0, y, 0], 0, () => arcPlate(b, R + 0.05, R + 1.25, a0, a1));
    // Chimney, whistle and feed pipes.
    lathe(b, 'stack', [[0.42, 0], [0.42, 2.6], [0.62, 2.7], [0.62, 2.95], [0.5, 3.0]], COPPER, { segs: 18, at: [-0.9, 10.5, -1.3] }); b.collider({ t: 'cyl', r: 0.45, hh: 1.5 }, [-0.9, 12, -1.3], 0, 'metal');
    lathe(b, 'whistle', [[0, 0], [0.16, 0], [0.16, 0.5], [0.24, 0.56], [0.24, 1.0], [0.1, 1.15], [0, 1.2]], BRASS, { segs: 12, at: [1.5, 10.5, -1.5] });
    bend(b, [[2.6, 8.8, -1.8], [4.4, 8.9, -3.0], [4.9, 7.4, -3.3], [4.9, 4.0, -3.3], [4.0, 0.4, -2.7], [2.4, 0.2, -1.6]], 0.26, { skin: COPPER, solid: false });
  });
  const at = (a: number, y: number, r = R + 0.68): V3 => [c[0] + Math.cos(a * D2R) * r, c[1] + y, c[2] + Math.sin(a * D2R) * r];
  b.way(at(-22, 2.3), { note: 'boiler walkway' });
  b.way(at(4, 2.3), { note: 'round the boiler' });
  b.way(at(62, 3.6), { note: 'second plate' });
  b.way(at(88, 3.6), { note: 'round the back' });
  b.way(at(112, 3.6), { note: 'under the third plate' });
  b.way(at(133, 5.9), { note: 'third plate' });
  b.way(at(164, 5.9), { note: 'past the gauge' });
  b.way(at(190, 5.9), { note: 'end of the third plate' });
  b.way(at(212, 8.1), { note: 'fourth plate' });
  b.way(at(240, 8.1), { note: 'below the crown' });
  b.way([c[0] - 0.2, c[1] + 10.72, c[2] + 0.4], { note: 'top of the boiler', tol: 1.2 });
  b.trigger('view', [c[0], c[1] + 10.7, c[2]], 3.5, 'waterworks-view');
  bits(b, 'boiler', [22, 121, 42], 3, 7);
}

// ---- 120 to 129 m: a thin pipe and two pistons ----
function pistons(b: Builder): void {
  const a: V3 = [13.6, 119.3, 37.5], z: V3 = [4.6, 121.1, 41.0], r = 0.34;
  pipe(b, a, z, r, { every: 5, skin: COPPER });
  b.way([a[0] - 0.7, a[1] + r + 0.14, a[2] + 0.27], { note: 'copper pipe' });
  b.way([z[0] + 0.6, z[1] + r - 0.12, z[2] - 0.23], { note: 'end of the copper pipe' });
  bend(b, [z, [3.9, 121.2, 41.3], [3.6, 120.4, 41.4], [3.6, 118.6, 41.4]], r, { skin: COPPER, solid: false });
  const one = (id: string, at: V3, phase: number) => {
    const travel = 3.7, base = at[1] - 0.6;
    b.at([at[0], base, at[2]], 0, () => {
      lathe(b, 'pistonbody', [[0, -6.2], [1.5, -6.2], [1.5, -5.8], [1.12, -5.6], [1.12, -0.9], [1.42, -0.7], [1.42, -0.25], [0.6, -0.15], [0.6, 0], [0.4, 0.02]], VERDI, { segs: 26 });
      for (const y of [-4.4, -3.0, -1.6]) b.disc([0, y, 0], 1.2, 0.2, 'brass', { tint: P.brass, segs: 26, solid: false });
      b.collider({ t: 'cyl', r: 1.4, hh: 3.0 }, [0, -3.15, 0], 0, 'metal');
    });
    const m = b.mover(id, at, { k: 'path', pts: [[0, 0, 0], [0, travel, 0]], period: 8, hold: 0.36, phase }, () => {
      put(b, prefab('pistonhead', (g) => {
        g.disc([0, 0, 0], 1.35, 0.34, 'plate', { tint: 0xe8f2ea, segs: 28 }); g.disc([0, -0.03, 0], 1.42, 0.2, 'brass', { tint: P.brass, segs: 28, solid: false });
        for (let i = 0; i < 24; i++) { const q = (i / 24) * Math.PI * 2; if (i % 2) g.box([Math.cos(q) * 1.22, 0.004, Math.sin(q) * 1.22], [0.2, 0.012, 0.16], 'paint', { tint: P.yellow, detail: true, chamfer: 0, rot: -q / D2R }); }
        g.rod([0, -0.3, 0], [0, -5.4, 0], 0.32, 'steel', { tint: 0xdfe6e4, segs: 16, solid: false }); g.collider({ t: 'cyl', r: 0.32, hh: 1.9 }, [0, -2.2, 0], 0, 'metal', { noGrab: true });
      }), [0, 0, 0], 0);
    });
    b.way([0, 0, 0], { on: m, note: id, tol: 0.8 });
  };
  one('piston-a', [1.2, 121.9, 41.7], 0);
  one('piston-b', [-3.0, 125.5, 40.8], 0.5);
  bend(b, [[1.2, 114.9, 41.7], [0.6, 113.2, 41.6], [-2.2, 113.2, 41.0], [-3.0, 116.2, 40.9], [-3.0, 118.6, 40.8]], 0.5, { skin: DEEP });
  b.at([-8.3, 129.2, 38.1], -58, () => { tray(b, 4.4, 3.6, {}); });
  b.way([-8.3, 129.2, 38.1], { note: 'tray before the bath' });
}

// ---- 129 to 136 m: a bath, somebody's duck, a bar of soap ----
function bath(b: Builder): void {
  const c: V3 = [-15.6, 128.6, 33.2], rot = 142.3, A = 4.4, B = 2.15, H = 2.7, lip = 0.45;
  let duck = '';
  b.at(c, rot, () => {
    vessel(b, 'bath', A, B, H, { lip, foot: 0.6 });
    b.at([0, 1.95, 0], 0, () => water(b, A * 0.97, B * 0.97));
    // Claw feet.
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.at([x * 2.7, 0.25, z * 1.35], facing([0, 0, 0], [x * 0.5, 0, z]), () => {
      b.tube([[0, 0.25, -0.2], [0, 0, 0.3], [0, -0.6, 0.42], [0, -1.0, 0.2]], 0.17, 'brass', { tint: P.brass, solid: false, segs: 8 }); b.ball([0, -1.15, 0.25], 0.27, 'brass', { tint: P.brass, segs: 12, solid: false });
      for (const s of [-0.16, 0, 0.16]) b.rod([s, -0.95, 0.36], [s * 1.2, -1.22, 0.56], 0.055, 'brass', { tint: 0xf0cf85, detail: true });
    });
    for (const [z, w] of [[-0.6, 'COLD'], [0.6, 'COLDER']] as const) b.at([A + 0.1, H - 0.1, z], 0, () => put(b, smallTap(w), [0, 0, 0], -90));
    b.way([-A - 0.25, H, 0], { note: 'rim of the bath' });
    // Foam.
    group(b, 'foam', [0, 1.95, 0], 0, (g) => { for (let i = 0; i < 22; i++) { const q = g.range(0, 6.28), k = g.range(0.7, 0.93); g.ball([Math.cos(q) * A * k, 0.02, Math.sin(q) * B * k], g.range(0.12, 0.34), 'porcelain', { tint: 0xf6fbf8, segs: 8, detail: i % 2 === 0, solid: false }); } });
  });
  b.trigger('odd', [c[0], c[1] + 2.6, c[2]], 5, 'waterworks-odd');
  // The duck bobs and throws you: its back is the pad.
  duck = b.mover('duck', [c[0] - 0.25, c[1] + 1.85, c[2] - 0.2], { k: 'all', of: [{ k: 'bob', amp: [0, 0.1, 0], period: 4 }, { k: 'swing', axis: [1, 0, 0], amp: 0.05, period: 6 }] }, () => {
    b.model('duck', [0, 0, 0], { scale: 8.5, collide: 'none' });
    b.collider({ t: 'cyl', r: 0.95, hh: 0.62 }, [0, 0.62, -0.1], 0, 'plastic', { bounce: 11, noGrab: true });
  }, 232);
  b.way([0, 1.25, -0.2], { on: duck, via: 'bounce', note: 'the duck', tol: 0.8 });
  // Shelf over the taps.
  b.at([-20.6, 134.0, 29.4], 142.3, () => {
    b.slab([0, 0, 0], [2.2, 0.16, 4.2], 'glass', { tint: 0xbfe4dc, surface: 'glass' }); b.slab([0, -0.02, 0], [2.1, 0.06, 4.1], 'porcelain', { tint: 0xd3efe6, surface: 'glass', solid: false });
    for (const z of [-1.7, 1.7]) { b.rod([1.0, -0.2, z], [1.0, 0.75, z], 0.07, 'brass', { tint: P.brass, solid: false }); b.box([0, -0.2, z], [2.2, 0.16, 0.14], 'brass', { tint: P.brass, solid: false }); }
    b.rod([1.0, 0.72, -1.8], [1.0, 0.72, 1.8], 0.05, 'brass', { tint: P.brass, solid: false });
    group(b, 'bottles', [0.55, 0, 0], 0, (g) => {
      lathe(g, 'bottle1', [[0, 0], [0.34, 0], [0.36, 0.1], [0.36, 0.95], [0.14, 1.2], [0.14, 1.4], [0.2, 1.4], [0.2, 1.65], [0, 1.65]], ['plastic', 0x4f9c8e], { at: [0.1, 0, -1.3], segs: 14 }); text(g, 'SHAM', [0.1 - 0.37, 0.62, -1.3], 0.2, P.cream, { rot: -90 }); text(g, 'POO', [0.1 - 0.37, 0.34, -1.3], 0.2, P.cream, { rot: -90 });
      lathe(g, 'bottle2', [[0, 0], [0.26, 0], [0.26, 0.7], [0.1, 0.78], [0.1, 0.95], [0, 0.95]], ['plastic', P.yellow], { at: [0.05, 0, 1.35], segs: 14 });
      g.collider({ t: 'cyl', r: 0.36, hh: 0.8 }, [0.1, 0.8, -1.3], 0, 'plastic');
    });
  });
  b.way([-20.5, 134.0, 29.5], { note: 'bathroom shelf' });
  b.at([-24.6, 135.0, 26.0], -40, () => {
    b.slab([0, 0, 0], [2.7, 0.5, 1.9], 'plastic', { tint: 0xe9d9a6, chamfer: 0.12, surface: 'plastic' }); b.at([0, 0.006, 0], [-90, 0, 0], () => text(b, 'SOAP', [0, 0, 0], 0.5, 0xc9b478));
    lathe(b, 'soapdish', [[0, -1.0], [0.9, -1.0], [1.5, -0.62], [1.62, -0.45], [1.5, -0.45], [1.2, -0.6], [0, -0.7]], CREAM, { segs: 26 });
    for (const [x, y, z, q] of [[1.5, 0.3, 1.1, 0.28], [1.9, 0.7, 0.9, 0.16], [-1.6, 0.2, -1.2, 0.22], [1.2, 0.9, 1.5, 0.12]] as const) b.ball([x, y, z], q, 'glass', { tint: 0xe6fff8, solid: false, segs: 10, detail: true });
  });
  b.way([-24.6, 135.0, 26.0], { note: 'soap' });
}

// ---- 136 to 143 m: a rolling pipe, a beam engine, the inside of a main ----
function engine(b: Builder): void {
  const a: V3 = [-27.5, 135.0, 22.6], z: V3 = [-33.9, 135.0, 15.0], yaw = facing(a, z), L = Math.hypot(z[0] - a[0], z[2] - a[2]), c = mix(a, z, 0.5);
  b.mover('roller', c, { k: 'spin', axis: [0, 0, 1], period: 20 }, () => {
    put(b, prefab('roller', (g) => {
      g.rod([0, 0, -L / 2], [0, 0, L / 2], 1.1, 'paint', { tint: 0x86b9a6, segs: 30, surface: 'metal' });
      for (let i = 0; i < 8; i++) { const q = (i / 8) * Math.PI * 2; g.at([0, 0, 0], [0, 0, q / D2R], () => g.box([1.1, 0, 0], [0.05, 0.13, L - 0.5], i % 2 ? 'paint' : 'brass', { tint: i % 2 ? P.yellow : P.brass, solid: false, chamfer: 0 })); }
      for (const s of [-1, 1]) { g.rod([0, 0, s * (L / 2 - 0.2)], [0, 0, s * (L / 2 + 0.06)], 1.16, 'brass', { tint: P.brass, segs: 30, solid: false }); g.rod([0, 0, s * (L / 2)], [0, 0, s * (L / 2 + 0.6)], 0.3, 'steel', { tint: P.steel, segs: 14, solid: false }); }
    }), [0, 0, 0], 0);
  }, yaw);
  b.at(c, yaw, () => { for (const s of [-1, 1]) { b.box([0, -0.1, s * (L / 2 + 0.45)], [0.9, 0.9, 0.3], 'paint', { tint: P.deep, solid: false }); for (const x of [-1, 1]) b.box([x * 0.75, -1.3, s * (L / 2 + 0.45)], [0.26, 2.5, 0.26], 'paint', { tint: P.deep, solid: false, rot: [0, 0, x * 28] }); b.box([0, -2.35, s * (L / 2 + 0.45)], [3.2, 0.24, 0.5], 'paint', { tint: P.deep, solid: false }); } });
  b.way([-28.2, 136.1, 21.75], { note: 'rolling pipe' });
  b.way([-33.3, 136.1, 15.7], { note: 'end of the rolling pipe' });
  b.at([-36.6, 137.2, 11.4], 20, () => { tray(b, 4.2, 3.8, { puddle: true }); });
  b.way([-36.6, 137.2, 11.4], { note: 'tray before the engine' });

  // Beam engine: the beam rocks, you walk its length.
  const e: V3 = [-39.8, 139.0, 2.8], ey = facing([-38.8, 0, 7.8], [-40.8, 0, -2.2]);
  const id = b.mover('beam', e, { k: 'swing', axis: [1, 0, 0], amp: 0.17, period: 8 }, () => {
    put(b, prefab('enginebeam', (g) => {
      g.slab([0, 0, 0], [0.95, 0.16, 10.4], 'plate', { tint: 0xe4efe6 });
      for (const s of [-1, 1]) { g.at([s * 0.42, -0.5, 0], 0, () => { g.box([0, 0, 0], [0.12, 0.9, 3.6], 'paint', { tint: P.deep, solid: false }); for (const q of [-1, 1]) g.box([0, 0.12, q * 3.4], [0.12, 0.62, 3.4], 'paint', { tint: P.deep, solid: false, rot: [q * 5, 0, 0] }); }); }
      g.rod([-0.9, -0.5, 0], [0.9, -0.5, 0], 0.26, 'brass', { tint: P.brass, segs: 16, solid: false }); for (const q of [-1, 1]) { g.rod([-0.7, -0.35, q * 4.9], [0.7, -0.35, q * 4.9], 0.16, 'brass', { tint: P.brass, segs: 12, solid: false }); g.rod([0, -0.4, q * 4.9], [0, -4.6, q * 4.7], 0.09, 'steel', { tint: P.steel, segs: 8, solid: false }); }
      for (let i = 0; i < 9; i++) g.box([0, 0.005, -4.4 + i * 1.1], [0.95, 0.012, 0.1], 'paint', { tint: P.yellow, chamfer: 0, detail: true });
      g.collider({ t: 'box', h: [0.5, 0.45, 5.0] }, [0, -0.6, 0], 0, 'metal', { noGrab: true });
    }), [0, 0, 0], 0);
  }, ey);
  b.at(e, ey, () => {
    for (const s of [-1, 1]) { for (const q of [-1, 1]) b.rod([s * 0.95, -0.5, 0], [s * 1.35, -5.6, q * 1.9], 0.16, 'paint', { tint: P.deep, solid: false, segs: 10 }); b.box([s * 1.35, -5.6, 0], [0.4, 0.3, 4.4], 'paint', { tint: P.deep, solid: false }); }
    for (const q of [-1, 1]) lathe(b, 'enginecyl', [[0, -8.4], [0.9, -8.4], [0.9, -5.2], [1.05, -5.1], [1.05, -4.8], [0.3, -4.7], [0.2, -4.4], [0, -4.4]], q < 0 ? COPPER : VERDI, { at: [0, 0, q * 4.7], segs: 20 });
    b.at([-1.7, -1.4, 0], [0, 0, 90], () => handWheel(b, 1.9, P.deep, { spokes: 8 }));
  });
  b.way([0, 0.0, -4.0], { on: id, note: 'engine beam', tol: 0.8 });
  b.way([0, 0.0, 4.2], { on: id, note: 'far end of the beam', tol: 0.8 });

  // Inside the big main. A slot in the crown lets the light in.
  const t0: V3 = [-41.3, 142.0, -5.9], t1: V3 = [-31.2, 144.6, -17.9], r = 2;
  along(b, t0, t1, (D) => {
    tunnel(b, r, D, { open: 84, skin: OLD });
    for (const q of [0.1, D / 2, D - 0.1]) { b.at([0, 0, q], 0, () => undefined); arch(b, r, q); }
    group(b, 'main', [0, 0, 0], 0, (g) => {
      for (let i = 0; i < 5; i++) { const q = 1.6 + i * (D - 3) / 4; g.rod([1.98, -0.4, q], [2.7, -0.7, q], 0.28, 'rust', { tint: P.moss, segs: 12, solid: false }); }
      g.at([1.8, 0.3, D * 0.3], -90, () => { text(g, 'NO DIVING', [0, 0, 0], 0.4, P.cream); }); g.at([-1.8, 0.3, D * 0.7], 90, () => { text(g, 'EXIT', [0, 0, 0], 0.46, P.yellow); });
      g.mesh(surf('stream', 1, 8, (u, v) => [(u - 0.5) * (0.7 + 0.2 * Math.sin(v * 9)), -1.9 + 0.02 * Math.sin(v * 20), v * (D - 0.2) + 0.1], 0.004, true), 'glass', new Matrix4(), { tint: P.water, detail: true });
    });
    b.way([0, -r + 0.1, 0.8], { note: 'mouth of the main' });
    b.way([0, -r + 0.1, D / 2], { note: 'inside the main' });
    b.way([0, -r + 0.1, D - 0.7], { note: 'end of the main' });
  });
}
/** Bolted collar that follows an open-topped main. */
function arch(b: Builder, r: number, z: number): void {
  const half = 40 * D2R, n = 22, f = (u: number, v: number): V3 => { const a = Math.PI / 2 + half + u * (Math.PI * 2 - half * 2), k = [r + 0.02, r + 0.3, r + 0.3, r + 0.02, r + 0.02][Math.round(v * 4)]!, q = [-0.16, -0.16, 0.16, 0.16, -0.16][Math.round(v * 4)]!; return [Math.cos(a) * k, Math.sin(a) * k, q]; };
  b.mesh(surf(`arch${r}`, n, 4, f, 0.01), 'brass', new Matrix4().makeTranslation(0, 0, z), { tint: P.brass });
  for (let i = 1; i < 14; i++) { const a = Math.PI / 2 + half + (i / 14) * (Math.PI * 2 - half * 2); b.rod([Math.cos(a) * (r + 0.16), Math.sin(a) * (r + 0.16), z - 0.24], [Math.cos(a) * (r + 0.16), Math.sin(a) * (r + 0.16), z + 0.24], 0.06, 'steel', { tint: P.steel, segs: 6, detail: true }); }
}

/** Hexagonal nut lying flat, top at `p`. */
function nut(b: Builder, p: V3, r: number, h: number, rot = 0): void {
  b.disc(p, r, h, 'brass', { tint: P.brass, segs: 6, rot, surface: 'metal' });
  b.disc([p[0], p[1] + 0.006, p[2]], r * 0.84, 0.02, 'brass', { tint: 0xf0cf85, segs: 28, detail: true });
  b.disc([p[0], p[1] + 0.012, p[2]], r * 0.46, 0.03, 'paint', { tint: P.dark, segs: 22, detail: true });
  b.disc([p[0], p[1] - h, p[2]], r * 1.12, 0.1, 'steel', { tint: P.steel, segs: 28, solid: false });
}

// ---- 143 to 157 m: up the outside of the giant tap ----
function bigTap(b: Builder): void {
  nut(b, [-29.2, 143.4, -20.1], 1.5, 1.0, 12); b.way([-29.2, 143.4, -20.1], { note: 'nut' });
  nut(b, [-26.1, 144.3, -22.9], 1.35, 0.9, 40); b.way([-26.1, 144.3, -22.9], { note: 'second nut' });
  const c: V3 = [-17.5, 145.2, -22], T = 145.2;
  b.at(c, 0, () => {
    const S = 48;
    lathe(b, 'tapbody', [
      [0, -7.5], [1.5, -7.5], [1.5, -1.9], [2.8, -1.6], [5.9, -0.75], [6.05, -0.1], [5.95, 0], [2.9, 0.05], [2.05, 0.6], [2.0, 1.6], [4.5, 1.7], [4.65, 1.8], [4.65, 2.1], [4.55, 2.2], [2.3, 2.25], [1.95, 2.8], [1.95, 3.85], [3.4, 3.98], [3.55, 4.1], [3.55, 4.32], [3.45, 4.4],
      [2.0, 4.46], [1.8, 5.0], [1.6, 6.1], [1.9, 6.22], [2.0, 6.3], [2.0, 6.52], [1.9, 6.6], [1.5, 6.7], [1.3, 7.4], [0.9, 8.0], [0.62, 8.2], [0.62, 11.5], [0, 11.5],
    ], BRASS, { segs: S });
    for (const [y0, y1, r] of [[-0.6, 0, 6.0], [1.75, 2.2, 4.63], [4.02, 4.4, 3.53], [6.24, 6.6, 1.98]] as const) b.collider({ t: 'cyl', r, hh: (y1 - y0) / 2 }, [0, (y0 + y1) / 2, 0], 0, 'metal');
    b.collider({ t: 'cyl', r: 1.95, hh: 2.5 }, [0, 2.5, 0], 0, 'metal'); b.collider({ t: 'cyl', r: 1.68, hh: 0.8 }, [0, 5.7, 0], 0, 'metal'); b.collider({ t: 'cyl', r: 1.2, hh: 0.8 }, [0, 7.2, 0], 0, 'metal'); b.collider({ t: 'cyl', r: 0.62, hh: 2.1 }, [0, 9.5, 0], 0, 'metal'); b.collider({ t: 'cyl', r: 1.5, hh: 3 }, [0, -4.4, 0], 0, 'metal');
    // Verdigris bands and base bolts.
    b.disc([0, 1.5, 0], 2.09, 0.3, 'rust', { tint: P.verdigris, segs: S, solid: false }); b.disc([0, 3.8, 0], 2.0, 0.4, 'rust', { tint: P.verdigris, segs: S, solid: false }); b.disc([0, -3.6, 0], 1.7, 0.5, 'rust', { tint: P.verdigris, segs: 32, solid: false });
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; b.disc([Math.cos(a) * 5.65, 0.1, Math.sin(a) * 5.65], 0.19, 0.14, 'steel', { tint: P.steel, segs: 6, solid: false }); }
    // Enamel plate.
    b.at([0, 5.5, 0], 100, () => b.at([0, 0, 1.76], 0, () => { b.rod([0, 0, 0], [0, 0, 0.1], 0.5, 'porcelain', { tint: P.cream, segs: 26, solid: false }); text(b, 'C', [0, 0, 0.115], 0.55, P.deep); }));
  });
  const on = (a: number, y: number, r: number): V3 => [c[0] + Math.cos(a * D2R) * r, T + y, c[2] + Math.sin(a * D2R) * r];
  b.way(on(186, 0, 5.3), { note: 'foot of the giant tap' });
  b.way(on(158, 0, 5.45), { note: 'round the foot' });
  b.way(on(142, 2.2, 4.1), { note: 'first collar' });
  b.way(on(96, 2.2, 4.2), { note: 'round the first collar' });
  b.way(on(76, 4.4, 3.0), { note: 'second collar' });
  b.way(on(34, 4.4, 3.2), { note: 'round the second collar' });
  b.way(on(10, 6.6, 1.7), { note: 'third collar' });
  // Spout.
  const sp: V3[] = [[-16.6, 149.7, -22.2], [-14.6, 151.4, -22.6], [-12.0, 152.7, -23.1], [-9.0, 153.0, -23.7], [-6.4, 151.8, -24.2], [-5.4, 149.4, -24.4]];
  b.tube(sp, 1.08, 'brass', { tint: P.brass, segs: 22, surface: 'metal' });
  b.at([-5.38, 148.6, -24.41], 0, () => { lathe(b, 'nozzle', [[1.0, -1.0], [1.3, -1.0], [1.34, -0.6], [1.34, 0.3], [1.22, 0.4], [1.06, 0.5]], BRASS, { segs: 30 }); b.collider({ t: 'cyl', r: 1.3, hh: 0.7 }, [0, -0.3, 0], 0, 'metal'); lathe(b, 'spoutwater', [[0, 0], [0.8, -0.9], [0.62, -2.2], [0.5, -7.0], [0.55, -8.0]], ['glass', P.water], { segs: 16 }); });
  b.way([-13.6, 152.95, -22.8], { note: 'back of the spout' });
  b.way([-12.7, 153.45, -22.95], { note: 'top of the spout' });
  // The knob that sends the water to the shower.
  b.at([-10.4, 154.9, -23.4], 0, () => {
    lathe(b, 'knob', [[0, -1.5], [0.36, -1.5], [0.36, 0.25], [0.6, 0.38], [1.12, 0.6], [1.22, 0.76], [1.14, 0.92], [0, 0.95]], BRASS, { segs: 28 }); b.collider({ t: 'cyl', r: 1.17, hh: 0.16 }, [0, 0.79, 0], 0, 'metal'); b.collider({ t: 'cyl', r: 0.36, hh: 0.9 }, [0, -0.3, 0], 0, 'metal');
    b.disc([0, 0.965, 0], 0.7, 0.02, 'porcelain', { tint: P.cream, segs: 24, solid: false }); b.at([0, 0.97, 0], [-90, 0, 0], () => text(b, 'RAIN', [0, 0, 0], 0.3, P.deep));
  });
  b.way([-10.3, 155.86, -23.4], { note: 'the rain knob' });
  // Wheel on top: the one yellow thing you can see from the ground.
  const w = b.mover('tapwheel', [c[0], 156.6, c[2]], { k: 'spin', axis: [0, 1, 0], period: -36 }, () => bigWheel(b, 3.7, 0.84));
  b.way([0, 0.08, 0], { on: w, note: 'the big wheel', tol: 2.6 });
  // Drip tray, wide enough to be kind. A drum stands under the foot of the tap.
  b.at([-12.2, 141.5, -22.8], 0, () => {
    lathe(b, 'bigtray', [[0, -0.5], [5.6, -0.5], [7.0, -0.1], [7.3, 0.35], [7.15, 0.38], [6.8, 0.02], [0, 0]], CREAM, { segs: 48 });
    b.collider({ t: 'cyl', r: 6.9, hh: 0.25 }, [0, -0.25, 0], 0, 'metal'); b.at([0, 0.36, 0], 0, () => b.mesh(torus(7.24, 0.1, 48, 6), 'paint', new Matrix4(), { tint: P.deep }));
    for (let i = 0; i < 20; i++) { const a = ((i + 0.5) / 20) * Math.PI * 2; b.collider({ t: 'box', h: [0.16, 0.24, 1.16] }, [Math.cos(a) * 7.1, 0.2, Math.sin(a) * 7.1], -a / D2R, 'metal'); }
    b.at([6.8, 0.02, -1.6], 0, () => water(b, 0.01, 0.01));
    b.mesh(surf('ripples', 24, 5, (u, v) => { const a = -u * Math.PI * 2, q = 3.6 * v; return [Math.cos(a) * q, 0.03 * Math.sin(v * 14), Math.sin(a) * q]; }, 0.004, true), 'glass', new Matrix4().makeTranslation(5.4, 0.05, -1.6), { tint: P.water });
  });
  post(b, [-16.2, 143.4, -14.8], 0.95, 3.2, { copper: true });
  bits(b, 'tap', [-24, 150, -27], 3, 8);
}

// ---- 157 to 167 m: the shower, the gauges ----
function shower(b: Builder): void {
  const a: V3 = [-12.4, 156.6, -25.0], z: V3 = [-1.6, 160.9, -28.3], r = 0.42;
  pipe(b, a, z, r, { every: 4 });
  bend(b, [a, [-13.0, 156.2, -24.8], [-13.3, 155.2, -24.7], [-13.3, 153.4, -23.9]], r, { solid: false });
  along(b, a, z, (D) => { b.way([0, r, 0.7], { note: 'shower pipe' }); b.way([0, r, D * 0.5], { note: 'up the shower pipe' }); b.way([0, r, D - 0.5], { note: 'top of the shower pipe' }); });
  bend(b, [z, [-0.8, 161.2, -28.5], [-0.2, 160.9, -28.7], [0.6, 160.8, -29.0]], r, { skin: BRASS, solid: false });
  b.at([3.1, 161.9, -29.1], 0, () => {
    lathe(b, 'rose', [[0, -1.5], [2.1, -1.5], [2.5, -1.2], [2.55, -0.9], [2.2, -0.35], [1.7, -0.02], [1.6, 0], [0, 0]], CREAM, { segs: 40 });
    b.collider({ t: 'cyl', r: 2.0, hh: 0.45 }, [0, -0.45, 0], 0, 'glass'); b.collider({ t: 'cyl', r: 2.5, hh: 0.3 }, [0, -1.1, 0], 0, 'glass');
    b.disc([0, 0.01, 0], 1.62, 0.03, 'plate', { tint: 0xe4efe6, segs: 36, solid: false }); b.mesh(torus(2.42, 0.12, 40, 6), 'brass', new Matrix4().makeTranslation(0, -0.8, 0), { tint: P.brass });
    group(b, 'rain', [0, -1.55, 0], 0, (g) => { for (let i = 0; i < 34; i++) { const q = i * 2.4, k = Math.sqrt((i + 0.5) / 34) * 2.0, l = 6 + ((i * 7) % 5) * 0.7; g.rod([Math.cos(q) * k, 0, Math.sin(q) * k], [Math.cos(q) * k * 1.12, -l, Math.sin(q) * k * 1.12], 0.022, 'glass', { tint: P.water, detail: true, segs: 4 }); g.disc([Math.cos(q) * k, 0.02, Math.sin(q) * k], 0.06, 0.05, 'paint', { tint: P.dark, detail: true, segs: 6 }); } });
  });
  b.way([3.1, 161.92, -29.1], { note: 'shower head' });
  const gs: [V3, number, V3][] = [[[8.5, 163.1, -27.7], 1.55, [4, 10, -3]], [[13.0, 164.4, -25.1], 1.42, [-3, 0, 4]], [[17.1, 165.6, -21.5], 1.34, [3, 0, -4]]];
  gs.forEach(([p, R, rot], i) => {
    b.at(p, rot, () => { gauge(b, R, [30, 170, 250][i]!, { word: ['LOW', 'LOWER', 'FINE'][i]! }); b.collider({ t: 'cyl', r: R * 1.05, hh: R * 0.2 }, [0, 0.03 - R * 0.2, 0], 0, 'glass'); });
    b.way([p[0], p[1] + 0.04, p[2]], { note: `gauge ${i + 1}` });
  });
  b.at([21.3, 166.7, -17.3], 48, () => { tray(b, 4.2, 3.8, {}); });
  b.way([21.3, 166.7, -17.3], { note: 'tray by the radiator' });
  // Shower tray below: the soft landing. A slow lift goes back up to the first gauge.
  b.at([10.5, 152.2, -24.4], 0, () => {
    tray(b, 15, 11, { puddle: true, lip: 0.3 }); b.disc([-3.6, 0.02, -2.6], 0.6, 0.04, 'steel', { tint: P.steel, segs: 22, solid: false }); for (let i = 0; i < 6; i++) b.box([-3.6, 0.045, -3.0 + i * 0.16], [0.8, 0.02, 0.05], 'paint', { tint: P.dark, detail: true, chamfer: 0 });
    b.box([0.8, 0.02, 1.2], [3.4, 0.05, 2.2], 'velvet', { tint: 0x7fb8aa, solid: false }); b.at([0.8, 0.05, 1.2], [-90, 0, 0], () => text(b, 'SLIP', [0, 0, 0], 0.7, P.cream));
  });
  lathe(b, 'liftbody', [[0, 0], [1.4, 0], [1.4, 0.4], [1.0, 0.6], [1.0, 6.2], [1.35, 6.4], [1.35, 6.9], [0.4, 7]], VERDI, { at: [11.6, 145.0, -31.4], segs: 24 }); b.collider({ t: 'cyl', r: 1.3, hh: 3.4 }, [11.6, 148.4, -31.4], 0, 'metal');
  b.mover('lift', [11.6, 152.3, -31.4], { k: 'path', pts: [[0, 0, 0], [0, 10.3, 0]], period: 15, hold: 0.22 }, () => {
    put(b, prefab('lift', (g) => { g.disc([0, 0, 0], 1.3, 0.3, 'plate', { tint: 0xe8f2ea, segs: 26 }); g.disc([0, -0.03, 0], 1.36, 0.18, 'brass', { tint: P.brass, segs: 26, solid: false }); g.rod([0, -0.3, 0], [0, -10.8, 0], 0.3, 'steel', { tint: 0xdfe6e4, segs: 14, solid: false }); g.at([0, 0.006, 0], [-90, 0, 0], () => text(g, 'UP', [0, 0, 0], 0.8, P.yellow)); }), [0, 0, 0], 0);
  });
}

// ---- 167 to 178 m: radiator, shelves, heater, and the thin pipe ----
function highPipes(b: Builder): void {
  // Cast iron radiator: you cross on top of its ribs.
  const a: V3 = [23.6, 168.7, -13.7], z: V3 = [27.2, 169.3, -7.9];
  along(b, a, z, (D) => {
    const n = 9;
    group(b, 'radiator', [0, 0, 0], 0, (g) => {
      for (let i = 0; i < n; i++) {
        const q = 0.35 + ((D - 0.7) * i) / (n - 1);
        for (const x of [-0.42, 0.42]) g.rod([x, -2.0, q], [x, -0.3, q], 0.19, 'paint', { tint: P.cream, segs: 10, solid: false });
        for (const y of [-0.24, -2.06]) { g.rod([-0.42, y, q], [0.42, y, q], 0.24, 'paint', { tint: P.cream, segs: 12, solid: y > -1 }); for (const x of [-0.42, 0.42]) g.ball([x, y, q], 0.24, 'paint', { tint: P.cream, segs: 10, solid: false }); }
      }
      for (const y of [-0.3, -2.0]) g.rod([0, y, 0], [0, y, D], 0.11, 'paint', { tint: P.bone, segs: 10, solid: false });
      g.collider({ t: 'box', h: [0.6, 0.9, D / 2 - 0.2] }, [0, -1.25, D / 2], 0, 'metal');
      for (const q of [0.6, D - 0.6]) for (const x of [-0.42, 0.42]) g.rod([x, -2.2, q], [x * 1.2, -2.7, q], 0.1, 'paint', { tint: P.cream, segs: 8, solid: false });
    });
    b.at([0, -1.9, -0.55], [0, 0, 0], () => b.at([0, 0, 0], 0, () => put(b, valve(0.24), [0, 0, 0], 0)));
    b.way([0, 0, 0.9], { note: 'radiator' });
    b.way([0, 0, D - 0.8], { note: 'end of the radiator' });
  });
  const posts: [V3, number, number][] = [[[29.6, 171.3, -5.0], 0.95, 3.4], [[31.6, 172.5, -1.7], 0.72, 5.0], [[29.8, 173.7, 1.8], 0.72, 6.2], [[31.9, 174.9, 5.0], 0.72, 7.6]];
  posts.forEach(([p, r, h], i) => { post(b, p, r, h, { copper: i % 2 === 0 }); b.way(p, { note: `standpipe ${i + 1}` }); });
  bend(b, [[29.6, 167.8, -5.0], [31.6, 167.5, -1.7], [29.8, 167.4, 1.8], [31.9, 167.3, 5.0]], 0.42, { skin: DEEP });
  // Water heater.
  const h: V3 = [29.6, 177.0, 8.8];
  b.at([h[0], h[1] - 4.2, h[2]], 0, () => {
    lathe(b, 'heater', [[0, 0], [1.1, 0], [1.45, 0.25], [1.5, 0.4], [1.5, 3.85], [1.42, 4.05], [1.2, 4.18], [0, 4.2]], CREAM, { segs: 32 }); b.collider({ t: 'cyl', r: 1.42, hh: 2.1 }, [0, 2.1, 0], 0, 'metal');
    for (const y of [0.6, 3.6]) b.disc([0, y, 0], 1.54, 0.12, 'brass', { tint: P.brass, segs: 32, solid: false });
    b.at([0, 2.2, 0], 170, () => b.at([0, 0, 1.52], [90, 0, 0], () => gauge(b, 0.42, 90))); b.at([0, 1.2, 0], 170, () => b.at([0, 0, 1.51], 0, () => { text(b, 'WARMISH', [0, 0, 0.12], 0.36, P.deep); }));
    for (const x of [-0.5, 0.5]) b.rod([x, 0, 0], [x, -1.6, 0], 0.14, 'brass', { tint: x < 0 ? P.brass : P.copper, segs: 10, solid: false });
  });
  b.way(h, { note: 'water heater' });
  b.trigger('hard', h, 3.2, 'waterworks-hard');
  // Ankle-thin pipe over the drop.
  const t0: V3 = [28.3, 177.0, 11.9], t1: V3 = [22.6, 178.0, 20.0], r = 0.17;
  pipe(b, t0, t1, r, { every: 4.6, skin: COPPER });
  bend(b, [t0, [28.7, 176.9, 11.4], [28.8, 176.4, 11.2], [28.9, 175.6, 11.0]], r, { skin: COPPER, solid: false });
  along(b, t0, t1, (D) => { b.way([0, r, 0.5], { note: 'thin pipe' }); b.way([0, r, D * 0.5], { note: 'middle of the thin pipe' }); b.way([0, r, D - 0.4], { note: 'end of the thin pipe' }); });
  bits(b, 'high', [34, 178, 12], 3.4, 9);
}

// ---- 178 to 190 m: washer, plunger, cistern, and two long pipes through the middle ----
function lastPipes(b: Builder): void {
  const w: V3 = [18.5, 178.4, 23.9];
  b.at(w, [4, 0, -3], () => { b.disc([0, 0, 0], 1.65, 0.26, 'steel', { tint: P.steel, segs: 36, surface: 'metal' }); b.disc([0, 0.008, 0], 1.66, 0.03, 'steel', { tint: 0xdde5e2, segs: 36, detail: true }); b.disc([0, 0.02, 0], 0.62, 0.03, 'paint', { tint: P.dark, segs: 24, detail: true }); });
  b.way(w, { note: 'washer' });
  // Plunger, cup up.
  const u: V3 = [14.1, 178.7, 27.2];
  b.at(u, 0, () => {
    lathe(b, 'plunger', [[0, -1.5], [0.5, -1.5], [0.55, -1.2], [0.85, -0.9], [1.3, -0.35], [1.38, -0.05], [1.3, 0.02], [1.1, -0.02], [0.9, -0.12], [0, -0.2]], ['plastic', 0xc9733c], { segs: 32 }); b.rod([0, -1.5, 0], [0, -5.2, 0], 0.15, 'finewood', { tint: 0xffe2b8, segs: 12, solid: false }); b.ball([0, -5.25, 0], 0.22, 'finewood', { tint: 0xffe2b8, segs: 10, solid: false });
    b.collider({ t: 'cyl', r: 1.32, hh: 0.4 }, [0, -0.38, 0], 0, 'plastic', { bounce: 11, noGrab: true });
  });
  b.way([u[0], u[1] + 0.02, u[2]], { via: 'bounce', note: 'plunger' });
  // High cistern with a chain nobody should pull.
  const c: V3 = [9.0, 182.0, 29.6];
  b.at(c, 100, () => {
    b.slab([0, 0, 0], [2.3, 0.2, 3.8], 'porcelain', { tint: P.cream, chamfer: 0.06 }); b.box([0, -1.1, 0], [2.0, 1.9, 3.5], 'porcelain', { tint: P.cream, chamfer: 0.12 });
    b.at([1.02, -1.0, 0], 90, () => { text(b, 'THUNDER', [0, 0.2, 0], 0.42, P.deep); text(b, 'NO. 2', [0, -0.36, 0], 0.32, P.deep); });
    b.at([-1.02, -1.0, 0], -90, () => { text(b, 'THUNDER', [0, 0.2, 0], 0.42, P.deep); text(b, 'NO. 2', [0, -0.36, 0], 0.32, P.deep); });
    b.box([0.4, -0.3, 1.95], [0.14, 0.14, 0.9], 'brass', { tint: P.brass, solid: false }); for (let i = 0; i < 16; i++) b.at([0.4, -0.5 - i * 0.2, 2.3], [0, i % 2 ? 90 : 0, 0], () => b.mesh(torus(0.08, 0.02, 8, 4), 'brass', new Matrix4().makeRotationX(Math.PI / 2), { tint: P.brass, detail: true })); lathe(b, 'pull', [[0, -0.5], [0.13, -0.42], [0.16, -0.2], [0.08, 0], [0, 0.05]], CREAM, { at: [0.4, -3.75, 2.3], segs: 12 });
    bend(b, [[0, -2.0, 0], [0, -3.2, 0], [0.2, -4.2, 0.1], [0.2, -5.6, 0.1]], 0.3, { skin: BRASS, solid: false });
  });
  b.way(c, { note: 'cistern' });
  // Copper drum above it.
  const d: V3 = [5.0, 184.2, 28.4];
  b.at(d, 22, () => { b.rod([0, -1.05, -1.7], [0, -1.05, 1.7], 1.05, 'brass', { tint: P.copper, segs: 30 }); for (const z of [-1.5, 0, 1.5]) b.rod([0, -1.05, z - 0.07], [0, -1.05, z + 0.07], 1.1, 'brass', { tint: P.brass, segs: 30, solid: false }); b.rod([0.5, -1.9, 0], [0.8, -3.4, 0.2], 0.12, 'brass', { tint: P.brass, solid: false }); });
  b.way(d, { note: 'copper drum' });

  const r = 0.42, a0: V3 = [3.4, 183.9, 25.5], a1: V3 = [-4.6, 184.6, 14.9], b0: V3 = [-6.3, 184.8, 12.6], b1: V3 = [-13.6, 185.7, 2.9];
  pipe(b, a0, a1, r, { every: 4.4 }); pipe(b, b0, b1, r, { every: 4.1, skin: MOSS });
  along(b, a0, a1, (D) => { b.way([0, r, 0.6], { note: 'long pipe' }); b.way([0, r, D * 0.5], { note: 'over the middle' }); b.way([0, r, D - 0.4], { note: 'broken end' }); for (let i = 0; i < 7; i++) { const q = (i / 7) * Math.PI * 2; b.box([Math.cos(q) * r, Math.sin(q) * r, D + 0.12], [0.16, 0.05, 0.5], 'rust', { tint: P.verdigris, solid: false, chamfer: 0, rot: [Math.sin(q) * 22, -Math.cos(q) * 22, q / D2R + 90] }); } });
  along(b, b0, b1, (D) => { b.way([0, r, 0.9], { note: 'other half' }); b.way([0, r, D - 0.5], { note: 'end of the long pipe' }); put(b, valve(0.36), [0, -0.05, D * 0.55], [0, 0, 100]); });
  b.at([-16.3, 186.6, -0.2], 40, () => { tray(b, 3.8, 3.4, {}); });
  b.way([-16.3, 186.6, -0.2], { note: 'last tray' });
  post(b, [-19.7, 187.8, -4.5], 1.05, 4.4, { copper: true }); b.way([-19.7, 187.8, -4.5], { note: 'last pipe' });
  nut(b, [-22.9, 188.8, -9.0], 1.25, 0.8, 20); b.way([-22.9, 188.8, -9.0], { note: 'loose nut' });
  // Expansion vessel, the round one.
  b.at([-24.6, 189.35, -12.1], 0, () => { b.ball([0, -1.5, 0], 1.55, 'paint', { tint: P.yellow, segs: 26, solid: false }); b.disc([0, 0, 0], 1.1, 0.16, 'brass', { tint: P.brass, segs: 26 }); b.collider({ t: 'cyl', r: 1.4, hh: 1.0 }, [0, -1.4, 0], 0, 'metal'); b.mesh(torus(1.56, 0.07, 30, 6), 'brass', new Matrix4().makeTranslation(0, -1.5, 0), { tint: P.brass }); b.rod([0, -3, 0], [0, -4.2, 0], 0.18, 'brass', { tint: P.brass, solid: false }); });
  b.way([-24.6, 189.35, -12.1], { note: 'round vessel' });
  exit(b);
}

/** The next section starts here: sleepers on two pipes. */
function exit(b: Builder): void {
  const e: V3 = [-30, 190, -18];
  b.slab(e, [5, 0.12, 5], 'beam', { tint: 0xe9ddc8 });
  group(b, 'exitdeck', e, 34, (g) => {
    for (const x of [-1.5, 1.5]) { g.rod([x, -0.44, -3.2], [x, -0.44, 3.2], 0.3, 'rust', { tint: P.verdigris, solid: false, segs: 18 }); for (const z of [-2.7, 2.7]) g.rod([x, -0.44, z - 0.08], [x, -0.44, z + 0.08], 0.42, 'brass', { tint: P.brass, solid: false, segs: 18 }); }
  });
  b.way([-28.4, 190, -16.1], { note: 'end of the line, near edge' });
  b.way(e, { note: 'end of the line' });
}
