// Loose Rails, 190 to 290 m. A railway torn off the ground: a halt, a stopped goods train, a gantry, a trestle, a water tower,
// a locomotive standing on its nose, a turntable, a breakdown crane and the last bent mile to the end of the line.
import { Matrix4, Vector3 } from 'three';
import type { V3 } from '../../../shared/types.ts';
import type { Builder } from '../../builder.ts';
import { SECTIONS } from '../../index.ts';
import { chain, clod, heading, mix, P, path, place, prefab, ring, sweep, weldHere, wire, word, type Path } from './kit.ts';
import { loco, LOCO } from './loco.ts';
import {
  bench, boxcar, brakevan, buffers, C, clock, coalwagon, FLOOR, GAUGE, girder, lamp, lattice, RAIL_H, ROOF, semaphore, sign, tankcar, TANK_TOP, torn, track, VAN, wheel,
} from './stock.ts';

/** World position of a point given in a ring frame. */
const inRing = (b: Builder, deg: number, r: number, y: number) => (x: number, dy: number, z: number): V3 => { let p: V3 = [0, 0, 0]; ring(b, deg, r, y, () => { p = b.point([x, dy, z]); }); return p; };

export function build(b: Builder): void {
  const line = halt(b);
  climbingTrack(b, line.t1, line.after);
  gantry(b);
  trestle(b);
  const crane = highLine(b);
  waterTower(b, crane);
  poles(b);
  const arc = standingLoco(b);
  turntable(b, arc);
  breakdownCrane(b);
  lastMile(b);
  scenery(b, line.t1);
  steam(b);
  goodsYard(b);
  siding(b);
}

// ---- 190 to 198: the halt and the stopped train ----
const S_DEG = 229.5, S_R = 35.5, PLAT = 191.45, RT = PLAT - FLOOR, TX = -3.9;

function halt(b: Builder): { t1: Path; after: number } {
  const S = inRing(b, S_DEG, S_R, 0);
  const t1 = path([S(TX, RT - RAIL_H, -4.9), S(TX, RT - RAIL_H, 0), S(TX, RT - RAIL_H, 12), S(TX, RT - RAIL_H, 23), S(TX + 0.1, 191.95, 30), S(TX + 0.4, 193.6, 36), P(290, 47.5, 196.4), P(302, 47.5, 199), P(314, 46.5, 201.6), P(326, 44.6, 204), P(337, 43, 206), P(344, 42.4, 206.6)]);
  ring(b, S_DEG, S_R, 0, () => {
    // Platform
    b.slab([0, PLAT, -1.1], [4.2, 0.34, 14.2], 'concrete', { tint: 0xd9cfbd });
    for (let i = 0; i < 14; i++) b.slab([-1.92, PLAT + 0.012, -7.6 + i], [0.36, 0.1, 0.98], 'paint', { tint: i % 2 ? C.cream : 0xf4ecd4, solid: false, chamfer: 0.01 });
    for (const z of [-7, -3, 1, 5]) { b.box([0, PLAT - 0.75, z], [3.6, 0.9, 0.5], 'brick', { tint: 0xc9b6a2, solid: false }); }
    clod(b, [0.4, PLAT - 1.05, -1.2], 3.4, 7.6, 1.3, { under: 'dirt', underTint: 0xb89a7c, solid: false });
    // Canopy over the outer half
    weldHere(b, (t) => {
      for (const z of [-5.4, -1.4, 2.6]) {
        t.rod([1.55, PLAT, z], [1.55, PLAT + 3.5, z], 0.09, 'paint', { tint: C.darkgreen, segs: 10 }); t.disc([1.55, PLAT + 0.35, z], 0.15, 0.35, 'paint', { tint: C.darkgreen, solid: false, rBottom: 0.2 });
        for (const s of [-1, 1]) t.tube([[1.55, PLAT + 2.6, z], [1.55 - s * 0.25, PLAT + 3.1, z], [1.55 - s * 0.85, PLAT + 3.42, z]], 0.035, 'paint', { tint: C.darkgreen, solid: false });
        t.tube([[1.55, PLAT + 2.6, z], [1.55, PLAT + 3.1, z + 0.3], [1.55, PLAT + 3.4, z + 0.9]], 0.035, 'paint', { tint: C.darkgreen, solid: false });
      }
      t.box([1.0, PLAT + 3.62, -1.4], [2.5, 0.08, 10.4], 'corrugated', { tint: 0xa9b4a8, rot: [0, 0, 5] }); t.box([-0.22, PLAT + 3.5, -1.4], [0.08, 0.16, 10.5], 'paint', { tint: C.darkgreen, solid: false });
      for (let i = 0; i < 34; i++) t.box([-0.26, PLAT + 3.3, -6.45 + i * 0.306], [0.03, i % 2 ? 0.3 : 0.38, 0.28], 'paint', { tint: i % 2 ? C.cream : C.green, solid: false, chamfer: 0 });
    });
    weldHere(b, (t) => { bench(t, [1.5, PLAT, -3.4], -90, 2.4); bench(t, [1.5, PLAT, 0.6], -90, 2.4); });
    clock(b, [-0.75, PLAT + 2.95, -1.4], 0.42, 0, 10.17); b.rod([-0.22, PLAT + 3.45, -1.4], [-0.75, PLAT + 3.45, -1.4], 0.03, 'paint', { tint: C.darkgreen, solid: false });
    sign(b, 'LOOSE RAILS HALT', [0.75, PLAT + 3.18, -6.72], 180, 0.21); sign(b, 'WAY UP >', [1.98, PLAT + 1.2, 3.9], -90, 0.2, { tint: C.cream, ink: C.darkgreen }); b.box([2.0, PLAT + 0.6, 3.9], [0.08, 1.2, 0.08], 'paint', { tint: C.darkgreen, solid: false });
    sign(b, 'ALL TRAINS LATE', [-0.8, PLAT + 2.72, 3.4], 180, 0.2, { tint: 0x20242a, ink: C.green }); for (const x of [-1.4, -0.2]) b.rod([x, PLAT + 2.9, 3.4], [x, PLAT + 3.45, 3.4], 0.02, 'paint', { tint: C.black, solid: false });
    b.box([0, PLAT + 3.45, 3.4], [3.3, 0.08, 0.08], 'paint', { tint: C.darkgreen, solid: false });
    lamp(b, [1.6, PLAT, 5.2], 3.4); lamp(b, [1.6, PLAT, -6.1], 2.9);
    b.model('suitcase', [1.2, PLAT, -5.6], { rot: 70, scale: 0.62, surface: 'cloth', collide: 'box' }); b.model('suitcase', [1.25, PLAT + 0.35, -5.62], { rot: 95, scale: 0.45, collide: 'none' }); b.model('trashcan', [1.35, PLAT, 2.7], { rot: -90, scale: 0.8, collide: 'box', surface: 'metal' });
    b.model('cat', [1.45, PLAT + 0.48, 0.1], { rot: -70, scale: 1.1, tint: 0xb8b0a6, collide: 'none' });
    // Train. The first van is open at the platform side and has lost its front end.
    const cars = [
      () => boxcar(b2, { tint: C.brown, doorR: 'open', endF: false, text: 'S C 1047', mark: 'FRAGILE' }),
      () => coalwagon(b2, { tint: 0x8fa0ac, text: 'COAL' }), () => tankcar(b2, { tint: 0xf4ecd8, band: C.darkgreen, text: 'MILK' }),
      () => boxcar(b2, { tint: 0xfff2d4, trim: C.darkgreen, text: 'S C 2210', mark: 'THIS WAY UP' }),
    ];
    let b2: Builder = b;
    const put = (i: number, p: V3, rot: number | V3) => place(b, prefab(b.section, (t) => { b2 = t; cars[i]!(); }), p, rot);
    put(0, [TX, RT, 0.5], 0); put(1, [TX, RT, 10.4], 0); put(2, [TX, RT, 19.7], 0);
    b.box([TX - 0.7, PLAT + 0.42, -2.6], [0.9, 0.84, 0.9], 'plywood'); b.box([TX - 0.75, PLAT + 1.2, -2.7], [0.6, 0.6, 0.6], 'plywood', { rot: 20 }); b.box([TX + 0.8, PLAT + 0.3, -3], [0.7, 0.6, 0.9], 'plywood', { rot: -8 });
    b.light([TX, PLAT + 2.4, 0.5], C.glow, 0.5, 0.35); b.rod([TX, PLAT + 2.95, 0.5], [TX, PLAT + 2.45, 0.5], 0.015, 'paint', { tint: C.black, solid: false }); b.ball([TX, PLAT + 2.38, 0.5], 0.09, 'glow', { tint: 0xffe0a0, solid: false });
  });
  // The last van has started to climb the bent track.
  const sD = t1.near(S(TX, 192.3, 31.2)), a = t1.pt(sD - 3.2, 0, RAIL_H), c = t1.pt(sD + 3.2, 0, RAIL_H), mid = mix(a, c, 0.5);
  const pitch = (-Math.asin((c[1] - a[1]) / Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2])) * 180) / Math.PI, yaw = heading(a, c);
  place(b, prefab(b.section, (t) => boxcar(t, { tint: 0xfff2d4, trim: C.darkgreen, text: 'S C 2210', mark: 'THIS WAY UP' })), mid, [pitch, yaw, 0]);
  const roof = (x: number, z: number): V3 => { let p: V3 = [0, 0, 0]; b.at(mid, [pitch, yaw, 0], () => { p = b.point([x, ROOF, z]); }); return p; };

  // Route
  const w = (x: number, y: number, z: number, o = {}) => b.way(S(x, y, z), o);
  w(-0.6, PLAT, -7.3, { via: 'jump', note: 'halt' }); w(-0.7, PLAT, 0.4, { via: 'walk', note: 'beside the open door' }); w(TX, PLAT, 0.6, { note: 'in the van' }); w(TX, PLAT, 7.2, { note: 'over the tailboard' });
  w(TX, PLAT + 1.56, 13.6, { via: 'walk', note: 'top of the coal' }); w(TX, RT + TANK_TOP, 16.3, { note: 'milk tank' }); w(TX, RT + TANK_TOP, 23, { note: 'past the hatch' });
  b.way(roof(0, -3.9), { note: 'last van' }); b.way(roof(0, 4.1), { via: 'walk', note: 'end of its roof' });
  b.trigger('view', S(TX, RT + TANK_TOP, 19), 4, 'rails-view');
  return { t1, after: sD + 5.2 };
}

// ---- 194 to 206: the bent track ----
function climbingTrack(b: Builder, t1: Path, s0: number): void {
  const g1: [number, number] = [s0 + 6.6, s0 + 9.2], single: [number, number] = [s0 + 13.6, s0 + 21.6], g2: [number, number] = [s0 + 26, s0 + 29.6], g3: [number, number] = [s0 + 33, s0 + 40];
  const rest = t1.len;
  track(b, t1, { gaps: [g1, single, g2, g3], noLeft: [[single[0] + 0.4, single[1] - 0.5], g2, [g3[0] + 0.5, g3[1] - 1]], noRight: [g2, [g3[0] + 1.2, g3[1] - 0.4]], loose: 0.16, girders: [[0, 24], [s0 + 1, g1[0] - 0.4], [single[1] + 0.3, g2[0] - 0.4], [g3[1] + 0.3, rest]] });
  // The rail that fell off hangs by one end.
  const h0 = t1.at(single[1] - 0.4), hang = [0, 1.4, 2.8, 4.4].map((k) => { const v = h0.p.clone().addScaledVector(h0.x, -GAUGE / 2 - k * 0.12).addScaledVector(h0.z, -k * (1 - k * 0.12)); v.y -= k * k * 0.24; return [v.x, v.y, v.z] as V3; });
  weldHere(b, (t) => t.mesh(sweep([[-0.13, 0], [0.13, 0], [0.09, 0.2], [-0.09, 0.2]], Array.from({ length: 7 }, (_, i) => path(hang).at((path(hang).len * i) / 6)), new Vector3()), 'rust', new Matrix4(), { tint: C.rust }), false);
  // Three clumps of sleepers left hanging in the last hole, alternating sides.
  const steps: [number, number, number][] = [[1.5, -0.95, 0.1], [3.5, 0.95, 0.35], [5.6, -0.8, 0.3]];
  const stepPts = steps.map(([ds, side, up]) => t1.pt(g3[0] + ds, side, up));
  steps.forEach(([ds], i) => {
    const f = t1.at(g3[0] + ds), p = stepPts[i]!, yaw = (Math.atan2(f.z.x, f.z.z) * 180) / Math.PI;
    b.at(p, yaw, () => {
      for (const z of [-0.45, 0, 0.45]) b.slab([b.range(-0.12, 0.12), 0, z], [1.7, 0.2, 0.36], 'beam', { tint: b.pick([C.sleeper, C.sleeper2, C.sleeper3]), rot: b.range(-3, 3) });
      for (const x of [-0.55, 0.55]) b.slab([x, -0.2, 0], [0.16, 0.12, 1.5], 'rust', { tint: C.iron, solid: false });
    });
  });
  // Lineside
  weldHere(b, (t) => {
    for (const [s, n] of [[s0 + 3, '194'], [single[1] + 2, '201']] as const) { const f = t1.at(s), p = t1.pt(s, 1.75, -0.2); t.at(p, (Math.atan2(f.z.x, f.z.z) * 180) / Math.PI, () => { t.box([0, 0.5, 0], [0.12, 1.2, 0.12], 'beam', { tint: C.sleeper3, solid: false }); t.box([0, 1.05, -0.08], [0.62, 0.42, 0.04], 'paint', { tint: C.cream, solid: false }); word(t, n, [0, 1.05, -0.105], 180, 0.22, C.black); }); }
  }, false);
  const w = (s: number, side: number, lift: number, note: string, o = {}) => b.way(t1.pt(s, side, lift), { note, ...o });
  w(s0 + 3.4, 0, 0, 'on the bent track'); w(g1[0] - 0.5, 0, 0, 'first hole', { via: 'walk' }); w(g1[1] + 1.2, 0, 0, 'over the hole'); w(single[0] - 0.8, GAUGE / 2, RAIL_H, 'one rail left', { tol: 0.2 });
  w((single[0] + single[1]) / 2, GAUGE / 2, RAIL_H, 'on the rail', { via: 'walk', tol: 0.3 }); w(single[1] + 0.6, GAUGE / 2, RAIL_H, 'off the rail', { via: 'walk' }); w(g2[0] - 0.4, 0, 0, 'edge of the gap', { via: 'walk' }); w(g2[1] + 1.2, 0, 0, 'long gap', { via: 'jump' });
  w(g3[0] - 0.4, 0, 0, 'hanging sleepers', { via: 'walk' }); stepPts.forEach((p, i) => b.way(p, { note: `sleepers ${i + 1}`, tol: 0.7 })); w(g3[1] + 0.8, 0, 0, 'back on the track');
}

// ---- 206 to 213: the signal gantry ----
const G_DEG = 337.5, G_R = 43;
function gantry(b: Builder): void {
  const y0 = 206.2, top = y0 + 7, xo = 4.3, xi = -13;
  ring(b, G_DEG, G_R, 0, () => {
    // Posts and bridge
    weldHere(b, (t) => { lattice(t, [xo, y0 - 1.2, 0], 0.7, 8.1); lattice(t, [xi + 0.6, y0 - 1.6, 0], 0.7, 8.5); girder(t, [xo + 0.6, top, 0], [xi, top, 0], 1.3, 0.8, { deck: 'planks' }); });
    for (const x of [xo, xi + 0.6]) clod(b, [x, y0 - 1.0, 0], 1.5, 1.4, 1.5, { solid: x < 0 });
    for (const x of [xo, xi + 0.6]) weldHere(b, (t) => { for (const s of [-1, 1]) t.tube([[x - Math.sign(x) * 0.3, top - 2, s * 0.35], [x - Math.sign(x) * 0.7, top - 1.2, s * 0.35], [x - Math.sign(x) * 1.9, top - 0.72, s * 0.35]], 0.05, 'paint', { tint: C.cream, solid: false }); });
    // Relay cabinet, the first step up
    weldHere(b, (t) => {
      t.box([2.15, y0 + 0.62, -0.95], [1.25, 1.55, 0.95], 'paint', { tint: 0xb9c4bb }); t.box([2.15, y0 + 1.43, -0.95], [1.4, 0.09, 1.1], 'container', { tint: 0xe6dcc4 });
      for (const x of [1.85, 2.45]) { t.box([x, y0 + 0.65, -1.44], [0.55, 1.25, 0.03], 'paint', { tint: 0xa7b4aa, solid: false }); t.box([x, y0 + 1.05, -1.46], [0.36, 0.05, 0.02], 'paint', { tint: 0x55605a, detail: true }); t.box([x, y0 + 0.95, -1.46], [0.36, 0.05, 0.02], 'paint', { tint: 0x55605a, detail: true }); }
      word(t, 'HUMS', [2.15, y0 + 0.45, -1.462], 180, 0.16, C.darkgreen);
      t.tube([[2.7, y0 + 0.2, -0.9], [3.3, y0 - 0.1, -0.6], [3.9, y0 + 1.5, -0.38], [3.95, y0 + 5, -0.38]], 0.04, 'plastic', { tint: C.black, solid: false });
    });
    // Two working arms, going up and down for nobody
    const arm = (id: string, p: V3, rot: number, len: number, phase: number) => b.mover(id, p, { k: 'swing', axis: [0, 0, 1], amp: 0.24, period: 6.4, phase }, () => semaphore(b, len), rot);
    const a1 = arm('arm1', [xo - 0.55, y0 + 3.2, 0], 180, 3, 0), a2 = arm('arm2', [xo, y0 + 5.2, 0.62], -90, 2.6, 0.45);
    for (const [x, y, z] of [[xo - 0.4, y0 + 3.2, 0], [xo, y0 + 5.2, 0.45]] as V3[]) b.box([x, y, z], [0.36, 0.5, 0.36], 'rust', { tint: C.iron, solid: false });
    b.slab([xo - 0.8, top - 0.02, 1.15], [1.9, 0.1, 1.0], 'container', { tint: 0xe6dcc4 });
    // Signals standing on the bridge, to squeeze past
    weldHere(b, (t) => {
      for (const [x, s, n] of [[-1.2, 1, 'A'], [-5.4, -1, 'B'], [-9.6, 1, 'C']] as const) {
        lattice(t, [x, top, s * 0.48], 0.24, 3, { bay: 0.4 }); t.ball([x, top + 3.18, s * 0.48], 0.12, 'paint', { tint: C.green, solid: false }); t.rod([x, top + 3, s * 0.48], [x, top + 3.4, s * 0.48], 0.03, 'paint', { tint: C.cream, solid: false });
        t.at([x, top + 2.55, s * 0.48 + s * 0.2], [0, 0, n === 'B' ? 18 : -14], () => { t.box([-0.75, 0, 0], [1.4, 0.28, 0.05], 'paint', { tint: C.cream, solid: false }); t.box([-1.2, 0, 0], [0.16, 0.285, 0.055], 'paint', { tint: C.darkgreen, solid: false, chamfer: 0 }); t.rod([0.2, 0.05, -0.04], [0.2, 0.05, 0.05], 0.13, 'glow', { tint: 0x52ffa2, solid: false }); });
        t.box([x, top + 1.3, s * 0.48 - s * 0.16], [0.3, 0.3, 0.03], 'paint', { tint: C.black, solid: false }); word(t, n, [x, top + 1.3, s * 0.48 - s * 0.18], s > 0 ? 180 : 0, 0.2);
      }
    });
    b.light([-1, top + 2.6, 0.75], 0x52ffa2, 0.5); b.light([-5.2, top + 2.6, -0.75], 0x52ffa2, 0.5, 0.2);
    lamp(b, [xi + 0.35, top + 0.05, -0.5], 2.5);
    b.way([0.3, y0 - 0.15, -1.6], { note: 'under the gantry', via: 'walk', tol: 0.8 }); b.way([2.15, y0 + 1.48, -0.95], { note: 'relay cabinet' }); b.way([1.7, 0.06, 0], { on: a1, note: 'first arm', via: 'jump' }); b.way([1.9, 0.06, 0], { on: a2, note: 'second arm', via: 'jump' });
    b.way([xo - 1.1, top + 0.0, 1.05], { note: 'signal bridge' }); b.way([-1.2, top + 0.05, -0.28], { note: 'past the signals', via: 'walk', tol: 0.4 }); b.way([-5.4, top + 0.05, 0.3], { via: 'walk', tol: 0.4 });  b.way([-9.6, top + 0.05, -0.28], { via: 'walk', tol: 0.4 }); b.way([xi + 0.45, top + 0.05, 0.1], { note: 'end of the bridge', via: 'walk' });
  });
}

// ---- 212 to 225: the timber trestle ----
const T_DEG = 351, T_R = 26.5, TB = 212.4, ST = 3.1;
function trestle(b: Builder): void {
  const H = 2.5, L = (n: number) => TB + n * ST;
  ring(b, T_DEG, T_R, 0, () => {
    clod(b, [0, TB - 0.35, 0], 4.6, 4.6, 3.4, { top: 'grass' });
    const beam = (a: V3, c: V3, w = 0.42, d = 0.36, tint: number = C.sleeper3) => b.plank(a, c, w, d, 'beam', { tint });
    for (const x of [-H, H]) for (const z of [-H, H]) b.box([x * 1.0, (TB - 0.4 + L(4)) / 2, z], [0.4, L(4) - TB + 0.4, 0.4], 'beam', { tint: C.sleeper });
    // Caps and ledgers at each storey
    for (let n = 1; n <= 4; n++) { for (const s of [-H, H]) { beam([-H - 0.5, L(n), s], [H + 0.5, L(n), s], 0.5); if (!(n === 3 && s === H)) beam([s, L(n), -H - 0.5], [s, L(n), H + 0.5], 0.5); } }
    // Sway bracing, scenery on the two faces that are not climbed
    for (let n = 0; n < 4; n++) for (const s of [-1, 1]) {
      b.plank([-H, L(n) + 0.2, s * (H + 0.24)], [H, L(n + 1) - 0.3, s * (H + 0.24)], 0.1, 0.26, 'beam', { tint: C.sleeper2, solid: false }); b.plank([H, L(n) + 0.2, s * (H + 0.34)], [-H, L(n + 1) - 0.3, s * (H + 0.34)], 0.1, 0.26, 'beam', { tint: C.sleeper2, solid: false });
      for (const x of [-H, H]) for (const k of [-1, 1]) b.rod([x + k * 0.21, L(n + 1) - 0.18, s * H], [x + k * 0.29, L(n + 1) - 0.18, s * H], 0.05, 'steel', { tint: 0x8a8078, detail: true });
    }
    // Ground deck and landing stage toward the gantry
    for (let i = 0; i < 9; i++) b.slab([0, TB, -2.2 + i * 0.55], [5.2, 0.1, 0.5], 'planks', { tint: b.pick([C.sleeper, C.sleeper3, 0xffffff]), solid: false }); b.collider({ t: 'box', h: [2.6, 0.12, 2.6] }, [0, TB - 0.12, 0], 0, 'wood');
    b.slab([1.7, TB + 0.02, -3.5], [2.4, 0.14, 1.9], 'plywood', { tint: 0xffffff }); for (const x of [0.8, 2.6]) b.plank([x, TB - 0.14, -4.3], [x, TB - 1.3, -2.6], 0.16, 0.16, 'beam', { tint: C.sleeper2, solid: false });
    // 1: ramp across the inside
    const ramp = (a: V3, c: V3, w: number) => { b.plank(a, c, w, 0.12, 'plywood', { tint: 0xffffff }); const n = 8; for (let i = 1; i < n; i++) { const q = mix(a, c, i / n); b.at([q[0], q[1] + 0.02, q[2]], [(-Math.atan2(c[1] - a[1], Math.hypot(c[0] - a[0], c[2] - a[2])) * 180) / Math.PI, heading(a, c), 0], () => b.box([0, 0, 0], [w, 0.05, 0.07], 'beam', { tint: C.sleeper2, detail: true })); } };
    ramp([1.9, TB, -1.95], [-1.2, L(1), 1.2], 0.95);
    b.slab([-1.85, L(1), 1.85], [1.5, 0.1, 1.5], 'plywood', { tint: 0xffffff });
    // 2: along the cap, up a hanging sleeper pack, onto the next cap
    b.slab([1.6, L(1), 1.95], [1.7, 0.1, 1.3], 'plywood', { tint: 0xffffff }); for (const x of [1.3, 1.72]) b.slab([x, L(1) + 1.45, -0.1], [0.4, 0.3, 1.6], 'beam', { tint: C.sleeper3 }); for (const z of [-0.7, 0.5]) { b.rod([1.5, L(1) + 1.4, z], [2.4, L(2) - 0.2, z], 0.03, 'steel', { tint: 0x9a9088, solid: false }); b.box([1.5, L(1) + 1.1, z], [0.8, 0.08, 0.08], 'rust', { tint: C.iron, solid: false }); }
    // 3: builder's hoist goes up through the middle, all day
    const hoist = b.mover('hoist', [-0.2, L(2), 0.1], { k: 'path', pts: [[0, 0, 0], [0, ST + 0.05, 0]], period: 8, hold: 0.32 }, () => {
      b.slab([0, 0, 0], [1.7, 0.12, 1.7], 'plywood', { tint: 0xffffff }); for (const s of [-1, 1]) { b.box([s * 0.8, -0.14, 0], [0.12, 0.14, 1.7], 'beam', { tint: C.sleeper2, solid: false }); for (const z of [-0.8, 0.8]) b.rod([s * 0.8, 0, z], [0, 2.9, 0], 0.022, 'steel', { tint: 0x8a8078, solid: false }); }
      b.rod([0, 2.85, 0], [0, 7, 0], 0.03, 'steel', { tint: 0x8a8078, solid: false }); b.ball([0, 2.9, 0], 0.12, 'rust', { tint: C.iron, solid: false });
    });
    beam([-H, L(4) + 0.45, 0.1], [H, L(4) + 0.45, 0.1], 0.3, 0.3); b.rod([-0.45, L(4) + 0.05, 0.1], [0.05, L(4) + 0.05, 0.1], 0.32, 'rust', { tint: C.iron, solid: false, segs: 18 });
    b.slab([-1.9, L(3), -1.55], [1.4, 0.1, 1.9], 'plywood', { tint: 0xffffff }); b.slab([1.66, L(2), -1.4], [1.8, 0.1, 2.2], 'plywood', { tint: 0xffffff });
    // 4: last ramp hangs outside the frame, over nothing
    ramp([-3.35, L(3) - 0.02, -1.0], [-3.35, L(4) + 0.03, 2.7], 0.85); b.slab([-3.3, L(3), -1.6], [1.2, 0.12, 1.5], 'plywood', { tint: 0xffffff }); b.slab([-3.2, L(4) + 0.14, 3.15], [1.6, 0.12, 1.1], 'plywood', { tint: 0xffffff }); b.slab([-1.75, L(4) + 0.15, 3.1], [1.5, 0.1, 0.9], 'plywood', { tint: 0xffffff, rot: 3 });
    for (const [z, y] of [[-1.7, L(3) - 0.1], [3.1, L(4) - 0.1]] as const) b.plank([-3.7, y, z], [-2.5, y - 1.2, z], 0.14, 0.14, 'beam', { tint: C.sleeper2, solid: false });
    lamp(b, [2.4, TB, -4.2], 2.3); sign(b, 'NO CLIMBING', [2.5, TB + 1.75, -2.78], 180, 0.2, { tint: C.cream, ink: C.darkgreen });

    b.way([1.7, TB + 0.02, -3.6], { note: 'landing stage', via: 'jump' }); b.way([1.9, TB, -1.9], { note: 'foot of the ramp', via: 'walk' }); b.way([-1.75, L(1), 1.85], { note: 'first storey', via: 'walk' });
    b.way([1.55, L(1), 2.42], { note: 'along the cap', via: 'walk', tol: 0.35 }); b.way([1.5, L(1) + 1.45, 0.2], { note: 'hanging pack', via: 'jump' }); b.way([1.9, L(2), -1.6], { note: 'second storey' });
    b.way([0, 0, 0], { on: hoist, note: 'hoist', via: 'walk' }); b.way([-1.9, L(3), -1.6], { note: 'third storey' }); b.way([-3.35, L(3), -1.55], { note: 'outside', via: 'walk', tol: 0.35 }); b.way([-3.2, L(4) + 0.14, 3.1], { note: 'top of the trestle', via: 'walk' });
  });
}

// ---- 225 to 227: rails across the gap, with a handcar ----
function highLine(b: Builder): V3 {
  const a = P(T_DEG, T_R, 224.86), e = P(40, 31, 226.2), A = new Vector3(...a), dir = new Vector3(...e).sub(A), len = dir.length(); dir.normalize();
  const q = (s: number): V3 => { const v = A.clone().addScaledVector(dir, s); return [v.x, v.y, v.z]; };
  const t2 = path([q(-4), q(len / 2), q(len + 4)]), hole: [number, number] = [12, 21.5];
  track(b, t2, { gaps: [hole], girders: [[0, 11.7], [21.8, t2.len]] });
  torn(b, t2, 0, -1);
  // Handcar
  const yaw = heading(a, e), pitch = (-Math.asin(dir.y) * 180) / Math.PI, s0 = hole[0] + 0.7, s1 = hole[1] - 0.7, travel = s1 - s0;
  const motion = { k: 'path' as const, pts: [[0, 0, 0], [0, 0, travel]] as V3[], period: 10, hold: 0.26 };
  const car = b.mover('handcar', t2.pt(s0, 0, RAIL_H), motion, () => {
    weldHere(b, (t) => {
      for (const s of [-1, 1]) for (const z of [-0.7, 0.7]) wheel(t, [(s * GAUGE) / 2, 0.27, z], 0.27, 0.12, s, { spokes: 6 });
      for (const z of [-0.7, 0.7]) t.rod([-0.8, 0.27, z], [0.8, 0.27, z], 0.05, 'steel', { tint: 0x9a918a, solid: false });
      for (const s of [-1, 1]) t.box([s * 0.6, 0.42, 0], [0.14, 0.16, 2.3], 'beam', { tint: C.sleeper2, solid: false });
      for (let i = 0; i < 7; i++) t.slab([0, 0.56, -1.02 + i * 0.34], [1.85, 0.08, 0.32], 'planks', { tint: i % 2 ? C.sleeper3 : C.sleeper, solid: false }); t.collider({ t: 'box', h: [0.93, 0.14, 1.2] }, [0, 0.42, 0], 0, 'wood');
      for (const s of [-1, 1]) t.plank([s * 0.62, 0.55, -0.35], [s * 0.62, 1.35, 0], 0.08, 0.08, 'paint', { tint: C.green, solid: false }); for (const s of [-1, 1]) t.plank([s * 0.62, 1.35, 0], [s * 0.62, 0.55, 0.35], 0.08, 0.08, 'paint', { tint: C.green, solid: false });
      t.rod([-0.7, 1.33, 0], [0.7, 1.33, 0], 0.045, 'steel', { tint: C.steel, solid: false });
    });
  }, [pitch, yaw, 0]);
  // The pump handle goes on working by itself.
  b.mover('pump', t2.pt(s0, 0, RAIL_H + 1.33), { k: 'all', of: [motion, { k: 'swing', axis: [1, 0, 0], amp: 0.3, period: 1.5 }] }, () => {
    for (const s of [-1, 1]) b.plank([s * 0.55, 0.03, -1], [s * 0.55, 0.03, 1], 0.06, 0.07, 'beam', { tint: C.sleeper3, solid: false }); for (const z of [-1, 1]) b.rod([-0.72, 0, z], [0.72, 0, z], 0.035, 'finewood', { tint: 0xffe0b8, solid: false });
  }, [pitch, yaw, 0]);
  // Far support: a single bent on a clod
  const m = t2.pt(25, 0, -0.9);
  b.at(m, yaw, () => { b.box([0, -0.2, 0], [3.4, 0.4, 0.5], 'beam', { tint: C.sleeper }); for (const s of [-1, 1]) { b.plank([s * 1, -0.3, 0], [s * 1.5, -3.4, 0], 0.36, 0.36, 'beam', { tint: C.sleeper }); b.plank([s * 1.1, -0.8, s * 0.22], [-s * 1.4, -3.2, s * 0.22], 0.1, 0.24, 'beam', { tint: C.sleeper2, solid: false }); } clod(b, [0, -3.2, 0], 2.7, 1.8, 2.4); });
  b.way(t2.pt(7.2), { note: 'onto the high line', via: 'walk' }); b.way(t2.pt(hole[0] - 1.6), { note: 'handcar stop', via: 'walk' }); b.way([0, 0.56, 0], { on: car, note: 'handcar' }); b.way(t2.pt(hole[1] + 1.3), { note: 'across', via: 'jump' });
  const end = t2.pt(t2.len - 0.7); b.way(end, { note: 'end of the high line', via: 'walk' });
  return t2.pt(t2.len + 0.2);
}

// ---- 226 to 237: water crane and tower ----
const WT: V3 = P(66, 34, 0);
function waterTower(b: Builder, from: V3): void {
  // The crane column stands between the end of the line and the tank.
  const y0 = 226, dir = new Vector3(WT[0] - from[0], 0, WT[2] - from[2]).normalize();
  const col: V3 = [from[0] + dir.x * 4.2 + dir.z * 1.2, 0, from[2] + dir.z * 4.2 - dir.x * 1.2], by = y0 + 3.7, arm = 5.6;
  const toTank = heading(col, WT);
  b.at([col[0], 0, col[2]], toTank, () => {
    clod(b, [0, y0 - 0.1, -0.8], 2.9, 2.6, 2.6, { top: 'grass' });
    weldHere(b, (t) => {
      t.disc([0, y0 + 0.25, 0], 0.72, 0.4, 'concrete'); t.rod([0, y0, 0], [0, by - 0.35, 0], 0.27, 'paint', { tint: C.darkgreen, r2: 0.22, segs: 18 }); for (const y of [0.5, 1.9, 3.1]) t.rod([0, y0 + y, 0], [0, y0 + y + 0.1, 0], 0.34, 'paint', { tint: C.cream, solid: false, segs: 18 });
      t.rod([0, by - 0.4, 0], [0, by + 0.05, 0], 0.4, 'paint', { tint: C.darkgreen, solid: false, segs: 18 }); t.disc([0, by + 2.1, 0], 0.03, 0.4, 'paint', { tint: C.green, solid: false, rBottom: 0.16 });
      // Valve chest: the step up to the arm
      t.box([-1.75, y0 + 0.95, -0.5], [1.3, 1.9, 1.3], 'paint', { tint: 0x5f9a80, chamfer: 0.08 }); t.slab([-1.75, y0 + 1.98, -0.5], [1.5, 0.12, 1.5], 'container', { tint: 0xe6dcc4 }); t.rod([-1.75, y0 + 1.1, -1.15], [-1.75, y0 + 1.1, -1.28], 0.32, 'paint', { tint: C.cream, solid: false, segs: 18 }); t.rod([-1.75, y0 + 1.1, -1.15], [-1.75, y0 + 1.1, -1.4], 0.05, 'steel', { tint: C.steel, solid: false });
      t.tube([[-1.1, y0 + 0.5, -0.3], [-0.6, y0 + 0.4, -0.1], [-0.1, y0 + 0.9, 0]], 0.16, 'rust', { tint: C.iron, solid: false });
    });
    const swing = 48;
    const spout = b.mover('spout', [0, by, 0], { k: 'swing', axis: [0, 1, 0], amp: (swing * Math.PI) / 180, period: 9 }, () => {
      weldHere(b, (t) => {
        t.rod([0, -0.22, -1.1], [0, -0.22, arm], 0.2, 'paint', { tint: C.darkgreen, solid: false, segs: 16 }); t.rod([0, -0.22, -1.5], [0, -0.22, -1.1], 0.42, 'rust', { tint: C.iron, segs: 18, solid: false });
        for (let i = 0; i < 15; i++) t.slab([0, 0.06, -0.75 + i * 0.44], [0.72, 0.06, 0.4], 'planks', { tint: i % 2 ? C.sleeper3 : 0xffffff, solid: false }); t.collider({ t: 'box', h: [0.36, 0.14, arm / 2 + 0.45] }, [0, -0.08, arm / 2 - 0.45], 0, 'wood');
        t.rod([0, 0, 0], [0, 1.9, 0], 0.05, 'paint', { tint: C.cream, solid: false }); for (const z of [arm - 0.4, -1]) t.rod([0, 1.85, 0], [0, 0, z], 0.022, 'steel', { tint: C.steel, solid: false });
        t.rod([0, -0.22, arm], [0, -0.3, arm + 0.25], 0.22, 'paint', { tint: C.cream, solid: false }); t.rod([0, -0.24, arm + 0.2], [0, -0.42, arm + 0.32], 0.24, 'paint', { tint: C.green, solid: false });
      });
    }, -swing);
    b.way([-1.75, y0 + 1.98, -0.5], { note: 'valve chest' }); b.way([0, 0.06, 1.9], { on: spout, note: 'water crane' });
  });
  // Tank on legs
  const R = 3.2;
  { const arm0 = by; tank(b, y0, arm0 - 0.45, R, toTank + 180); }
}
/** The water tank, its roof and the way up. `rot` turns +Z back at the crane. Returns nothing: the roof top is at `ROOF_Y`. */
function tank(b: Builder, y0: number, by: number, R: number, rot: number): void {
  const RB = R + 1.15, y1 = by + 5;
  b.at([WT[0], 0, WT[2]], rot, () => {
    weldHere(b, (t) => {
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.3, x = Math.cos(a) * 2.6, z = Math.sin(a) * 2.6, c = ((i + 1) / 6) * Math.PI * 2 + 0.3; t.plank([x * 1.15, y0 - 0.2, z * 1.15], [x, by - 0.2, z], 0.3, 0.3, 'beam', { tint: C.sleeper }); t.rod([x * 1.1, y0 + 0.5, z * 1.1], [Math.cos(c) * 2.62, by - 0.5, Math.sin(c) * 2.62], 0.035, 'steel', { tint: 0x8a8078, solid: false }); }
      for (let i = 0; i < 28; i++) { const a = (i / 28) * 360; t.at([0, 0, 0], a, () => { t.box([0, (by + y1) / 2, R - 0.06], [(2 * Math.PI * R) / 28 + 0.02, y1 - by, 0.12], 'planks', { tint: i % 5 === 2 ? 0xe8f2ea : 0xffffff, solid: false, chamfer: 0 }); t.slab([0, by, R + 0.56], [0.92, 0.09, 1.16], 'planks', { tint: i % 3 ? C.sleeper3 : C.sleeper, solid: false, chamfer: 0 }); }); }
      for (const y of [0.35, 1.5, 2.8, 4.1, 4.75]) t.rod([0, by + y, 0], [0, by + y + 0.1, 0], R + 0.05, 'rust', { tint: C.iron, solid: false, segs: 36 });
      t.collider({ t: 'cyl', r: R, hh: (y1 - by) / 2 }, [0, (y1 + by) / 2, 0], 0, 'wood'); t.disc([0, by - 0.1, 0], R + 1.05, 0.2, 'beam', { tint: C.sleeper2, solid: false }); t.collider({ t: 'cyl', r: RB - 0.2, hh: 0.1 }, [0, by - 0.1, 0], 0, 'wood');
    });
    clod(b, [0, y0 - 0.1, 0], 4.2, 4.2, 3.6, { top: 'grass' });
    // Roof
    const cone = 2.35; const pts: number[] = []; for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; pts.push(Math.cos(a) * (R + 0.35), 0, Math.sin(a) * (R + 0.35), Math.cos(a) * (R + 0.35), -0.12, Math.sin(a) * (R + 0.35)); } pts.push(0, cone, 0);
    b.disc([0, y1 + cone, 0], 0.02, cone, 'rooftile', { rBottom: R + 0.35, solid: false, segs: 24, tint: 0xdff0e4 }); b.disc([0, y1, 0], R + 0.36, 0.14, 'paint', { tint: C.cream, solid: false, segs: 24 }); b.collider({ t: 'hull', pts: new Float32Array(pts) }, [0, y1, 0], 0, 'stone');
    b.rod([0, y1 + cone - 0.1, 0], [0, y1 + cone + 1.1, 0], 0.05, 'brass', { tint: C.brass, solid: false }); b.ball([0, y1 + cone + 0.5, 0], 0.16, 'brass', { tint: C.brass, solid: false }); b.box([0.25, y1 + cone + 1, 0], [0.7, 0.3, 0.03], 'paint', { tint: C.green, solid: false });
    // Way up the side: overflow box, then the pipe elbow
    const s = (deg: number, r: number, y: number): V3 => [Math.sin((deg * Math.PI) / 180) * r, y, Math.cos((deg * Math.PI) / 180) * r];
    b.at(s(112, R + 0.45, 0), 112, () => { b.box([0, by + 1, 0], [1.2, 1.9, 0.86], 'paint', { tint: 0x5f9a80 }); b.slab([0, by + 2, 0], [1.3, 0.1, 0.96], 'container', { tint: 0xe6dcc4 }); sign(b, 'NO SWIMMING', [0, by + 1.3, 0.46], 0, 0.13, { back: false, tint: C.cream, ink: C.darkgreen }); });
    b.at(s(146, R + 0.72, 0), 146, () => { b.slab([0, by + 3.75, 0], [1.4, 0.16, 1.45], 'planks', { tint: 0xffffff }); for (const x of [-0.45, 0.45]) b.plank([x, by + 3.6, 0.55], [x, by + 2.6, -0.65], 0.1, 0.1, 'rust', { tint: C.iron, solid: false }); });
    b.tube([s(150, R + 0.25, by), s(150, R + 0.3, by + 2.2), s(160, R + 0.25, by + 3), s(163, R + 0.2, y1 - 0.2)], 0.12, 'rust', { tint: C.iron, solid: false });
    // Level gauge
    b.at(s(30, R + 0.08, 0), 30, () => { b.box([0, by + 2.6, 0], [0.34, 3.6, 0.06], 'paint', { tint: C.cream, solid: false }); for (let i = 0; i < 9; i++) { b.box([-0.06, by + 1 + i * 0.4, 0.035], [i % 2 ? 0.1 : 0.2, 0.04, 0.01], 'paint', { tint: C.black, detail: true, chamfer: 0 }); } b.box([0, by + 1.2, 0.06], [0.5, 0.1, 0.05], 'paint', { tint: C.green, solid: false }); });
    b.way(s(8, R + 0.65, by), { note: 'tank balcony', tol: 0.8 }); b.way(s(60, R + 0.72, by), { note: 'round the tank', via: 'walk' }); b.way(s(92, R + 0.7, by), { via: 'walk', note: 'overflow box' });
    b.way(s(112, R + 0.5, by + 2), { note: 'on the box' }); b.way(s(146, R + 0.95, by + 3.75), { note: 'bracket' }); b.way(s(158, R - 1.0, y1 + 0.95), { note: 'tank roof' });
  });
}

/** A length of torn track high above that something hangs from. `p` is the point the chain is tied to. */
function anchor(b: Builder, p: V3, yaw: number): void {
  b.at(p, yaw, () => {
    const t = path([[-0.2, 0.5, -2.6], [0, 0.85, 0], [0.2, 0.6, 2.6]]);
    track(b, t, { solid: false, loose: 0.5 }); torn(b, t, 0, -1, 2); torn(b, t, t.len, 1, 2.4);
    b.rod([-0.9, 0.12, 0], [0.9, 0.12, 0], 0.13, 'rust', { tint: C.iron, solid: false }); for (const s of [-1, 1]) b.rod([s * 0.75, 0.1, 0], [s * 0.75, 1.1, 0], 0.06, 'rust', { tint: C.iron, solid: false });
  });
}

// ---- 235 to 241: telegraph poles, a lead cable and a flat wagon on a chain ----
const LP = P(150, 18, 0), LB = 241.5, LYAW = 26.6;
function poles(b: Builder): void {
  let to: V3 = [0, 0, 0]; b.at(LP, LYAW, () => { to = b.point([-3.2, 0, 5.2]); });
  const from: V3 = [WT[0], 0, WT[2]], yaw = heading(from, to), y = 234.25; // eaves of the tank
  b.at(from, yaw, () => {
    const pole = (z: number, top: number, down: number, lean = 0) => {
      b.at([0, top, z], [0, 0, lean], () => {
        b.rod([0, -down, 0], [0, -0.1, 0], 0.2, 'beam', { tint: C.sleeper3, r2: 0.15, segs: 10, solid: false }); b.collider({ t: 'cyl', r: 0.17, hh: (down - 0.4) / 2 }, [0, -0.4 - (down - 0.4) / 2, 0], 0, 'wood');
        for (const s of [-1, 1]) b.slab([0, 0, s * 0.27], [2.9, 0.22, 0.4], 'beam', { tint: C.sleeper3, solid: false }); b.collider({ t: 'box', h: [1.45, 0.11, 0.47] }, [0, -0.11, 0], 0, 'wood');
        for (const x of [-1.28, -0.95, 0.95, 1.28]) { b.disc([x, 0.2, 0.27], 0.05, 0.2, 'glass', { tint: 0x9fe8c8, solid: false, rBottom: 0.1, segs: 8 }); b.disc([x, 0.12, 0.27], 0.03, 0.14, 'steel', { tint: C.steel, detail: true }); }
        for (const s of [-1, 1]) b.rod([s * 0.95, -0.2, 0], [0, -1.15, 0], 0.035, 'steel', { tint: 0x9a9088, solid: false });
        for (let i = 0; i < 5; i++) b.rod([(i % 2 ? 1 : -1) * 0.14, -1.5 - i * 0.5, 0], [(i % 2 ? 1 : -1) * 0.4, -1.5 - i * 0.5, 0], 0.025, 'steel', { tint: 0x9a9088, detail: true });
        for (let i = 0; i < 4; i++) b.rod([b.range(-0.12, 0.12), -down + 0.2, b.range(-0.12, 0.12)], [b.range(-0.18, 0.18), -down - b.range(0.2, 0.7), b.range(-0.18, 0.18)], 0.06, 'beam', { tint: C.sleeper3, detail: true, r2: 0.01, segs: 5 });
      });
    };
    const z1 = 6.1, z2 = z1 + 3.2, z3 = z2 + 3.2, z4 = z3 + 7.4, y1 = y + 1.3, y2 = y1 + 1, y3 = y2 + 0.9, y4 = y3 + 1.2;
    pole(z1, y1, 6.5, 2); pole(z2, y2, 5.6, -3); pole(z3, y3, 7, 2); pole(z4, y4, 6, -2);
    for (const [a, c, ya, yc] of [[z1, z2, y1, y2], [z2, z3, y2, y3], [z3, z4, y3, y4]] as const) for (const x of [-1.28, -0.95, 0.95, 1.28]) b.cable([x, ya + 0.17, a + 0.27], [x, yc + 0.17, c + 0.27], 0.22, 0.012);
    // The thick cable that can be walked
    b.tube([[0, y3 - 0.13, z3 + 0.4], [0, mixN(y3, y4, 0.5) - 0.36, (z3 + z4) / 2], [0, y4 - 0.13, z4 - 0.4]], 0.17, 'rust', { tint: 0x9aa09c, segs: 10 }); for (let i = 1; i < 7; i++) { const f = i / 7; b.rod([0, mixN(y3, y4, f) - 0.13 - 0.92 * f * (1 - f), z3 + 0.4 + f * 6.6 - 0.05], [0, mixN(y3, y4, f) - 0.13 - 0.92 * f * (1 - f), z3 + 0.4 + f * 6.6 + 0.05], 0.2, 'brass', { tint: C.brass, solid: false }); }
    // Flat wagon swinging on a chain
    const zc = z4 + 6.2, yc = y4 + 0.9, up = 8.4;
    const flat = b.mover('flat', [0, yc, zc], { k: 'swing', axis: [0, 0, 1], amp: 0.13, period: 6.6, pivot: [0, up, 0] }, () => {
      weldHere(b, (t) => {
        for (let i = 0; i < 15; i++) t.slab([0, 0, -2.94 + i * 0.42], [2.6, 0.1, 0.4], 'planks', { tint: b.pick([C.sleeper3, C.sleeper, 0xffffff]), solid: false }); t.collider({ t: 'box', h: [1.3, 0.14, 3.15] }, [0, -0.14, 0], 0, 'wood');
        for (const s of [-1, 1]) { t.box([s * 1.2, -0.25, 0], [0.14, 0.3, 6.3], 'rust', { tint: C.iron, solid: false }); for (const z of [-2, 2]) for (const d of [-0.55, 0.55]) wheel(t, [(s * GAUGE) / 2, -0.75, z + d], 0.42, 0.14, s); }
        for (const z of [-2, 2]) t.box([0, -0.5, z], [2, 0.2, 0.9], 'rust', { tint: C.iron, solid: false });
        for (const x of [-1.15, 1.15]) for (const z of [-2.7, 2.7]) t.rod([x, 0, z], [0, up - 3.2, 0], 0.035, 'steel', { tint: 0x7a726c, solid: false }); t.rod([0, up - 3.4, 0], [0, up - 3, 0], 0.16, 'rust', { tint: C.iron, solid: false });
        t.box([0.75, 0.32, 1.7], [0.8, 0.64, 1.1], 'plywood', { rot: 8 }); t.box([-0.8, 0.22, -1.9], [0.7, 0.44, 0.7], 'plywood', { rot: -12 });
      });
      chain(b, [0, up - 3.1, 0], [0, up, 0], 0.3);
    });
    anchor(b, [0, yc + up, zc], 70);
    const eave = 2.75, ey = y + 2.35 * (1 - eave / 3.55);
    b.way([0, ey, eave], { note: 'over the roof', tol: 0.5 }); b.way([0, y1, z1], { note: 'pole 1', via: 'jump', tol: 0.8 }); b.way([0.4, y2, z2], { note: 'pole 2', via: 'jump', tol: 0.8 }); b.way([0, y3, z3], { note: 'pole 3', via: 'jump', tol: 0.5 });
    b.way([0, y4, z4], { note: 'lead cable', via: 'walk', tol: 0.5 }); b.way([0, 0, -1.6], { on: flat, note: 'flat wagon', tol: 0.9 }); b.way([-0.5, 0, 2.6], { on: flat, note: 'its far end', tol: 0.7, via: 'walk' });
    b.trigger('odd', [0, yc, zc + 2], 5, 'rails-odd');
  });
}
const mixN = (a: number, c: number, f: number) => a + (c - a) * f;

// ---- 241 to 260: the locomotive that drove straight down ----
const NOSE = LB + 0.75;
function standingLoco(b: Builder): V3 {
  const nose: V3 = [LP[0], NOSE, LP[2]];
  const at = (q: readonly [number, number, number]): V3 => { let p: V3 = [0, 0, 0]; b.at(nose, [90, LYAW, 0], () => { p = b.point([q[0], q[1], -q[2]]); }); return p; };
  place(b, prefab(b.section, loco), nose, [90, LYAW, 0]);
  clod(b, [LP[0] + 0.7, LB, LP[2] + 1.6], 6.6, 6.2, 5.2, { sides: 16, top: 'grass' });
  // The rails it came down on: straight up behind the wheels, over a tight bend and away.
  const R = 5, hc = 13.6, off = -RAIL_H, pts: V3[] = [];
  for (const u of [-0.7, 3, 7, 11]) pts.push(at([0, off, u])); for (let a = 90; a >= 0; a -= 10) pts.push(at([0, off - R + R * Math.sin((a * Math.PI) / 180), hc + R * Math.cos((a * Math.PI) / 180)]));
  for (const y of [2.5, 5]) pts.push(at([0, off - R - y, hc + R]));
  const out = new Vector3(...at([0, 1, 0])).sub(new Vector3(...at([0, 0, 0]))), up = new Vector3(0, 1, 0);
  const vert = hc + 0.7, total = vert + (Math.PI / 2) * R + 5;
  const arcT = path(pts, (f) => { const s = f * total; if (s < vert) return out; if (s > vert + (Math.PI / 2) * R) return up; const a = (s - vert) / R; return out.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)); });
  track(b, arcT, { loose: 0.05, rails: false, gaps: [], girders: [[total - 5.6, total - 0.2]] }); torn(b, arcT, arcT.len, 1, 1.6);
  b.at([LP[0], 0, LP[2]], LYAW, () => {
    // Way in: a stack of spare sleepers, a second one to hop from
    for (let l = 0; l < 6; l++) for (let i = 0; i < 4; i++) { const w = l % 2; b.box(w ? [-3.45 + i * 0.36 - 0.02, LB + 0.16 + l * 0.32, 1.3] : [-2.9, LB + 0.16 + l * 0.32, 0.75 + i * 0.36], w ? [0.3, 0.3, 1.5] : [1.6, 0.3, 0.3], 'beam', { tint: b.pick([C.sleeper, C.sleeper2, C.sleeper3]), solid: false, rot: b.range(-3, 3) }); }
    b.collider({ t: 'box', h: [0.8, 0.96, 0.75] }, [-2.9, LB + 0.96, 1.3], 0, 'wood');
    for (let i = 0; i < 9; i++) b.shape(boulderGeom(), [b.range(-4.6, 4.6), LB, b.range(-2, 6)], 'rock', { scale: b.range(0.2, 0.6), rot: b.range(0, 360), tint: 0xd8ccc0, collide: 'none' });
    sign(b, 'END OF', [3.6, LB + 1.72, 4.6], 24, 0.26); sign(b, 'LINE', [3.6, LB + 1.24, 4.6], 24, 0.26); b.box([3.6, LB + 0.75, 4.55], [0.1, 1.9, 0.08], 'beam', { tint: C.sleeper, rot: 24 });
    b.box([1.9, LB + 0.3, 5.6], [0.62, 0.6, 0.62], 'plywood', { rot: 30 });
    b.way([-3.0, LB, 4.4], { note: 'below the engine', tol: 0.9 }); b.way([-2.9, LB + 1.92, 1.4], { note: 'sleeper stack', via: 'jump' });
  });
  const step = (q: readonly [number, number, number], note: string, o = {}) => b.way(at(q), { note, ...o });
  step(LOCO.cylinder, 'cylinder', { via: 'jump' }); step(LOCO.tank, 'air tank', { via: 'jump' }); step(LOCO.pump, 'brake pump', { via: 'jump' }); step(LOCO.dome, 'steam dome', { via: 'jump' }); step(LOCO.generator, 'turbine', { via: 'jump' });
  // Coal skip
  b.at([LP[0], 0, LP[2]], LYAW, () => {
    const y = NOSE + 12.1, up = 9;
    const skip = b.mover('skip', [4.75, y, 4.95], { k: 'swing', axis: [0, 0, 1], amp: 0.1, period: 6.1, pivot: [0, up, 0] }, () => {
      weldHere(b, (t) => {
        t.slab([0, 0, 0], [2.3, 0.7, 2.3], 'rust', { tint: 0x9fb0a6 }); for (const s of [-1, 1]) { t.box([s * 1.15, -0.1, 0], [0.12, 0.34, 2.42], 'rust', { tint: C.iron, solid: false }); t.box([0, -0.1, s * 1.15], [2.42, 0.34, 0.12], 'rust', { tint: C.iron, solid: false }); t.rod([s * 1.1, 0, 0], [s * 0.2, 2.6, 0], 0.05, 'rust', { tint: C.iron, solid: false }); }
        t.disc([0, -0.7, 0], 0.9, 0.8, 'rust', { tint: 0x9fb0a6, rBottom: 0.5, solid: false, segs: 4, rot: 45 });
        for (let i = 0; i < 34; i++) t.box([t.range(-1, 1), 0.0, t.range(-1, 1)], [t.range(0.2, 0.42), 0.12, t.range(0.2, 0.42)], 'rock', { tint: t.pick([0x4a4648, 0x6a6460]), solid: false, rot: t.range(0, 90), chamfer: 0 });
        t.rod([-0.3, 2.6, 0], [0.3, 2.6, 0], 0.09, 'rust', { tint: C.iron, solid: false });
      }); chain(b, [0, 2.6, 0], [0, up, 0], 0.3);
    });
    anchor(b, [4.75, y + up, 4.95], 20);
    b.way([0, 0, 0.1], { on: skip, note: 'coal skip', tol: 0.9 });
  });
  step(LOCO.sill, 'cab side', { via: 'jump', tol: 0.5 }); step(LOCO.deck, 'fall plate', { via: 'jump' }); step(LOCO.beam, 'back beam', { tol: 0.45 }); b.way(arcT.pt(vert + (Math.PI / 2) * R - 1.2), { note: 'round the bend', via: 'jump', tol: 0.9 });
  b.way(arcT.pt(arcT.len - 0.6), { note: 'torn end', via: 'walk' });
  return arcT.pt(arcT.len);
}
let rockGeom: ReturnType<typeof sweep> | null = null;
/** Weathered stone, the same shape every time. */
function boulderGeom() {
  if (rockGeom) return rockGeom;
  const fr = [0, 0.4, 0.8, 1].map((h, i) => ({ p: new Vector3(0, h * 0.8 - 0.1, 0), x: new Vector3([1, 0.95, 0.6, 0.15][i]!, 0, 0), y: new Vector3(0, 0, -[1, 0.9, 0.6, 0.15][i]!), z: new Vector3(0, 1, 0) }));
  const o = Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * Math.PI * 2, r = 0.72 + 0.36 * ((i * 0.618) % 1); return [Math.cos(a) * r, Math.sin(a) * r] as [number, number]; });
  return (rockGeom = sweep(o, fr, new Vector3()));
}

// ---- 261: the turntable ----
function turntable(b: Builder, from: V3): void {
  const y = from[1], R = 6.1;
  b.at([from[0], 0, from[2]], LYAW, () => b.at([0, 0, -9.6], 0, () => {
    // What is left of the ring: one piece on each side, with the running rail
    for (const s of [-1, 1]) {
      weldHere(b, (t) => { for (let i = -2; i <= 2; i++) t.at([0, 0, 0], (s > 0 ? 0 : 180) + i * 13, () => { t.slab([0, y, 7.35], [1.86, 0.7, 1.9], 'concrete', { tint: 0xe4dccb, chamfer: 0.05 }); t.slab([0, y - 0.55, 6.1], [1.6, 0.3, 0.8], 'concrete', { tint: 0xcfc6b6, solid: false }); t.box([0, y - 0.45, 6.0], [1.5, 0.18, 0.16], 'rust', { tint: C.rust, solid: false }); }); });
      clod(b, [0, y - 0.6, s * 7.8], 4.2, 2.1, 2.6, { solid: false });
    }
    // Pivot
    clod(b, [0, y - 2.6, 0], 2.2, 2.2, 2.4); b.disc([0, y - 0.75, 0], 0.7, 2, 'concrete', { tint: 0xe4dccb, rBottom: 1.2 });
    // It turns half way round and back, and rests lined up with both sides.
    const table = b.mover('table', [0, y, 0], { k: 'swing', axis: [0, 1, 0], amp: Math.PI / 2, period: 14, phase: 0.1 }, () => {
      weldHere(b, (t) => {
        track(t, path([[0, 0, -R], [0, 0, 0], [0, 0, R]]), { loose: 0 });
        for (const s of [-1, 1]) {
          t.box([s * 1.42, -0.3, 0], [0.1, 0.8, 2 * R], 'rust', { tint: 0x9fc0ae, solid: false }); for (const h of [0.1, -0.7]) t.box([s * 1.42, h, 0], [0.34, 0.07, 2 * R], 'rust', { tint: 0x9fc0ae, solid: false }); for (let i = -6; i <= 6; i++) t.box([s * 1.5, -0.3, i * (R / 6.2)], [0.14, 0.78, 0.07], 'rust', { tint: 0x9fc0ae, detail: true });
          for (const e of [-1, 1]) wheel(t, [s * 1.0, -0.36, e * (R - 0.15)], 0.24, 0.12, s);
          t.plank([s * 1.5, 0.05, s * (R - 0.8)], [s * 3.4, 0.75, s * (R - 0.8)], 0.12, 0.12, 'beam', { tint: C.sleeper3, solid: false });
        }
        // Little cabin over the pivot, at the side
        t.box([2.15, 0.9, 0], [1.2, 1.7, 1.5], 'planks', { tint: 0xbfe6cf }); t.box([2.15, 1.25, 0], [1.24, 0.6, 1.1], 'glow', { tint: 0x9a6228, solid: false, chamfer: 0 }); t.slab([2.15, 1.95, 0], [1.6, 0.14, 1.9], 'corrugated', { tint: 0xe0eae0 }); t.slab([2.1, 0.05, 0], [1.3, 0.12, 1.7], 'plate', {});
      });
      b.light([1.4, 1.3, 0], C.glow, 0.7, 0.3); lamp(b, [2.7, 1.95, 0.6], 1.1);
    }, 90);
    b.way([0, y, 7.4], { note: 'turntable', via: 'jump', tol: 0.8 }); b.way([0, 0, -1], { on: table, note: 'on the turntable', tol: 5.2 }); b.way([0, y, -7.1], { note: 'far side', tol: 1.4, via: 'walk' });
    // Spring buffer
    b.at([0, y, -9.3], 0, () => spring(b, 11, 0.55)); clod(b, [0, y - 0.02, -9.5], 1.7, 1.6, 1.8);
    b.way([0, y + 0.55, -9.3], { note: 'spring buffer', via: 'bounce', tol: 0.6 });
  }));
}
/** A wagon buffer the size of a bandstand, pointing up. `p` y is the ground, `h` the height of its face. */
function spring(b: Builder, speed: number, h: number, r = 0.85): void {
  const coil: V3[] = []; for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI * 2 * 3; coil.push([Math.cos(a) * r * 0.55, 0.05 + (i / 40) * (h - 0.16), Math.sin(a) * r * 0.55]); }
  b.tube(coil, 0.055, 'steel', { tint: C.steel, solid: false, segs: 6 }); b.disc([0, 0.08, 0], r * 0.8, 0.12, 'rust', { tint: C.iron, solid: false }); b.rod([0, 0, 0], [0, h - 0.08, 0], 0.14, 'steel', { tint: 0x9a9088, solid: false });
  b.disc([0, h, 0], r, 0.14, 'rust', { tint: C.iron, bounce: speed, segs: 28 }); b.disc([0, h + 0.012, 0], r * 0.8, 0.02, 'paint', { tint: C.green, solid: false, segs: 28 }); b.disc([0, h + 0.02, 0], r * 0.35, 0.02, 'paint', { tint: C.cream, solid: false, segs: 24 });
}

// ---- 262 to 273: brake van, breakdown crane, a wagon on its hook ----
let HOOK: { p: V3; yaw: number } = { p: [0, 0, 0], yaw: 0 };
function breakdownCrane(b: Builder): void {
  let sp: V3 = [0, 0, 0]; b.at([LP[0], 0, LP[2]], LYAW, () => { sp = b.point([0, 0, -(5 + 5 + RAIL_H + 9.6 + 9.3)]); });
  const y = 261.1 + 0.35, yaw = heading(sp, P(250, 31, 0));
  b.at([sp[0], y, sp[2]], yaw, () => {
    const t4 = path([[0, 0, 1.4], [0, 0, 10], [0, 0, 20.2]]); track(b, t4, { girders: [[0.2, t4.len - 0.2]] }); torn(b, t4, 0, -1, 1.6, 0.6); torn(b, t4, t4.len, 1);
    place(b, prefab(b.section, (t) => brakevan(t, { tint: 0x58a57f, text: 'BRAKE' })), [0, RAIL_H, 6.1]);
    b.at([0, RAIL_H, 15.2], 0, () => weldHere(b, (t) => crane(t)));
    b.way([0, RAIL_H + VAN.roof, 3.3], { note: 'roof of the brake van', tol: 0.9 }); b.way([0, RAIL_H + VAN.lookout, 5.8], { note: 'lookout' }); b.way([0, RAIL_H + VAN.roof, 9.3], { note: 'back of the van' }); b.way([0, RAIL_H + FLOOR + 2.24, 14.1], { note: 'engine house', tol: 0.8 });
  });
  // Jib, slewed inward
  let base: V3 = [0, 0, 0]; b.at([sp[0], y, sp[2]], yaw, () => { base = b.point([0, RAIL_H + 2.75, 15.6]); });
  const to = P(302, 17, 0), jy = heading(base, to), len = 11.6, rise = 8.6;
  b.at(base, jy, () => {
    const tip: V3 = [0, rise, len + 0.9];
    girder(b, [0, 0, 0.9], tip, 1.0, 0.7, { tint: 0xf0c25a, deck: 'planks', bays: 13 });
    for (const s of [-1, 1]) { b.rod([s * 0.75, -0.55, -1.0], [s * 0.4, 2.6, -1.6], 0.07, 'paint', { tint: 0xf0c25a, solid: false }); b.rod([s * 0.75, -0.55, -2.4], [s * 0.4, 2.6, -1.6], 0.07, 'paint', { tint: 0xf0c25a, solid: false }); } b.rod([-0.5, 2.6, -1.6], [0.5, 2.6, -1.6], 0.09, 'rust', { tint: C.iron, solid: false });
    for (let i = 1; i < 26; i += 2) { const q = mix([0, 0.07, 0.9], tip, i / 26); b.box([0, q[1] + 0.07, q[2]], [0.95, 0.05, 0.08], 'steel', { tint: 0xa89a80, detail: true, rot: [-36.5, 0, 0] }); }
    for (const s of [-1, 1]) { wire(b, [s * 0.4, 2.6, -1.6], [s * 0.3, rise + 3.3, len + 3.2], 0.03); b.rod([s * 0.55, rise - 0.25, len + 0.7], [s * 0.35, rise - 0.25, len + 0.7], 0.42, 'rust', { tint: C.iron, solid: false, segs: 20 }); }
    const roofY = rise - 1.45, carZ = len + 5, head: V3 = [0, rise + 3.3, len + 3.2];
    // Gallows at the tip that carry the sheave
    for (const s of [-1, 1]) { b.plank([s * 0.78, rise - 0.5, len + 0.6], [s * 0.3, head[1], head[2]], 0.16, 0.16, 'paint', { tint: 0xf0c25a, solid: false }); b.plank([s * 0.78, rise - 1.6, len - 1], [s * 0.78, rise - 0.5, len + 0.6], 0.14, 0.14, 'paint', { tint: 0xf0c25a, solid: false }); }
    b.rod([-0.4, head[1], head[2]], [0.4, head[1], head[2]], 0.3, 'rust', { tint: C.iron, solid: false, segs: 18 });
    const car = b.mover('hung', [0, roofY - ROOF, carZ], { k: 'swing', axis: [1, 0, 0], amp: 0.085, period: 7.2, pivot: [0, head[1] - roofY + ROOF, head[2] - carZ] }, () => {
      place(b, prefab(b.section, (t) => boxcar(t, { len: 8, tint: 0x5f9e96, wood: 'container', trim: 0x9aa8a8, text: 'S C 88', mark: 'HANDLE WITH CARE' })));
      for (const x of [-1.2, 1.2]) for (const z of [-3.4, 3.4]) b.rod([x, ROOF - 0.3, z], [0, ROOF + 4.0, head[2] - carZ], 0.035, 'steel', { tint: 0x7a726c, solid: false });
      b.rod([0, ROOF + 3.9, head[2] - carZ], [0, head[1] - roofY + ROOF, head[2] - carZ], 0.07, 'steel', { tint: 0x7a726c, solid: false });
    });
    b.way([0, 0.05, 0.9], { note: 'foot of the jib' }); b.way([0, rise + 0.02, len + 0.5], { note: 'tip of the jib', via: 'walk', tol: 0.5 }); b.way([0, ROOF, -1.6], { on: car, note: 'wagon on the hook', tol: 1.6 }); b.way([0, ROOF, 3.7], { on: car, note: 'its far end', tol: 0.6, via: 'walk' });
    HOOK = { p: b.point([0, roofY, carZ + 4]), yaw: jy };
  });
}
function crane(t: Builder): void {
  // Flat truck
  t.slab([0, FLOOR, 0], [2.7, 0.3, 8.4], 'rust', { tint: 0x9a9690 }); for (const s of [-1, 1]) for (const z of [-3, -1.9, 1.9, 3]) wheel(t, [(s * GAUGE) / 2, 0.44, z], 0.44, 0.14, s); for (const z of [-2.45, 2.45]) t.box([0, 0.62, z], [2, 0.3, 1.9], 'rust', { tint: C.iron, solid: false }); t.collider({ t: 'box', h: [1.1, 0.42, 3.6] }, [0, 0.45, 0], 0, 'metal');
  for (const s of [-1, 1]) for (const z of [-3.9, 3.9]) { t.box([s * 1.6, FLOOR - 0.3, z], [0.9, 0.24, 0.3], 'rust', { tint: 0xf0c25a, solid: false }); t.disc([s * 2, FLOOR - 0.35, z], 0.09, 0.7, 'steel', { tint: C.steel, solid: false }); }
  t.disc([0, FLOOR + 0.35, 0], 1.25, 0.35, 'rust', { tint: C.iron });
  // Boiler, engine house, counterweight
  t.box([0, FLOOR + 1.25, -1.1], [2.5, 1.8, 2.5], 'paint', { tint: 0xf0c25a, chamfer: 0.08 }); t.slab([0, FLOOR + 2.24, -1.1], [2.8, 0.1, 2.8], 'container', { tint: 0xe6dcc4 }); t.box([0, FLOOR + 0.95, -2.75], [2.4, 1.2, 0.9], 'rust', { tint: C.iron });
  for (const s of [-1, 1]) { t.box([s * 1.27, FLOOR + 1.5, -1.1], [0.03, 0.7, 1.3], 'glow', { tint: 0x9a6228, solid: false, chamfer: 0 }); word(t, 'HEAVE', [s * 1.26, FLOOR + 0.75, -1.1], s * 90, 0.34, C.black); }
  t.rod([0.85, FLOOR + 2.2, -1.9], [0.85, FLOOR + 3.3, -1.9], 0.2, 'rust', { tint: C.coal, solid: false }); t.disc([0.85, FLOOR + 3.4, -1.9], 0.3, 0.16, 'rust', { tint: C.iron, solid: false });
  for (const s of [-1, 1]) { t.box([s * 0.62, FLOOR + 1.0, 0.75], [0.16, 1.5, 1.1], 'paint', { tint: 0xf0c25a }); t.rod([s * 0.4, FLOOR + 1.35, 0.5], [s * 0.7, FLOOR + 1.35, 0.5], 0.3, 'rust', { tint: C.iron, solid: false, segs: 20 }); }
  t.slab([0, FLOOR + 1.64, 0.6], [1.5, 0.12, 1.5], 'container', { tint: 0xe6dcc4 });
}

// ---- 270 to 290: the last mile ----
function lastMile(b: Builder): void {
  const h = HOOK.p, f = new Vector3(0, 0, 1).applyAxisAngle(new Vector3(0, 1, 0), (HOOK.yaw * Math.PI) / 180), q = (d: number, y: number): V3 => [h[0] + f.x * d, y, h[2] + f.z * d];
  const t5 = path([q(2.6, h[1] + 0.1), q(6.4, h[1] + 0.5), P(313, 17.8, 273.2), P(338, 19, 274.8), P(5, 21, 276.6), P(28, 23.5, 278.2), P(47, 25.5, 279.4), P(55, 26, 279.8)]);
  const rail1: [number, number] = [6, 13.5], g1: [number, number] = [19, 22.8], g2: [number, number] = [36, 39.2];
  track(b, t5, { gaps: [rail1, g1, g2], noRight: [[rail1[0] + 0.4, rail1[1] - 0.4], g2], noLeft: [g1], loose: 0.15, girders: [[1, 5.8], [14, 18.8], [23, 35.6], [39.5, t5.len - 0.4]] }); torn(b, t5, 0, -1, 1.8);
  // Level crossing with gates that open and shut for no road at all
  const sx = 28.5, fx = t5.at(sx), yx = (Math.atan2(fx.z.x, fx.z.z) * 180) / Math.PI, px = t5.pt(sx), pitch = (-Math.asin(fx.z.y) * 180) / Math.PI;
  b.at(px, [pitch, yx, 0], () => {
    for (const s of [-1, 1]) { b.slab([s * 3.1, -0.02, 0], [3.4, 0.3, 4.6], 'asphalt', { tint: 0xf4f0ea }); for (let i = 0; i < 3; i++) b.slab([s * 3.1, -0.005, -1.5 + i * 1.5], [0.9, 0.02, 0.14], 'paint', { tint: C.cream, solid: false, chamfer: 0 }); clod(b, [s * 3.2, -0.25, 0], 2.2, 2.6, 2.4, { solid: false }); }
    b.slab([0, 0.17, 0], [1.24, 0.16, 4.4], 'planks', { tint: 0xfff2e2 });
    // Keeper's hut and the car that has been waiting
    weldHere(b, (t) => { t.box([4.1, 1.1, -1.2], [1.5, 2.2, 1.7], 'planks', { tint: 0xfff0d2 }); t.box([3.33, 1.0, -1.2], [0.05, 1.8, 0.8], 'finewood', { tint: 0x9fd8ba, solid: false }); for (const s of [-1, 1]) t.box([4.1, 2.42, -1.2 + s * 0.5], [1.9, 0.08, 1.15], 'rooftile', { tint: 0xd8eee0, rot: [s * 24, 0, 0] }); sign(t, 'SHUT', [3.3, 2.05, -1.2], -90, 0.16, { back: false }); });
    b.model('coveredcar', [-3.6, 0, 0.1], { rot: 90, scale: 0.62, surface: 'cloth', tint: 0xf0ead8 });
    const gate = (id: string, z: number, s: number, phase: number) => {
      b.box([s * 1.95, 0.55, z], [0.34, 1.1, 0.34], 'paint', { tint: C.cream }); b.box([s * 1.95, 0.35, z], [0.36, 0.2, 0.36], 'paint', { tint: C.darkgreen, solid: false });
      b.mover(id, [s * 1.95, 1.0, z], { k: 'all', of: [{ k: 'swing', axis: [0, 0, 1], amp: 0.62, period: 6, phase }] }, () => {
        b.at([0, 0, 0], [0, 0, 0], () => { const L = 3.6; for (let i = 0; i < 6; i++) b.box([-s * (0.3 + (i + 0.5) * (L / 6)) * Math.cos(0.62), (0.3 + (i + 0.5) * (L / 6)) * Math.sin(0.62), 0], [L / 6, 0.16, 0.09], 'paint', { tint: i % 2 ? C.darkgreen : C.cream, rot: [0, 0, (-s * 0.62 * 180) / Math.PI], chamfer: 0.01 }); b.box([s * 0.5, -0.36, 0], [0.5, 0.4, 0.24], 'rust', { tint: C.iron, solid: false, rot: [0, 0, (-s * 0.62 * 180) / Math.PI] }); b.light([-s * 2.6, 1.95, 0], 0x52ffa2, 0.45); });
      });
    };
    gate('gate1', -1.9, 1, 0); gate('gate2', 1.9, -1, 0.5);
  });
  const w = (p: V3, note: string, o = {}) => b.way(p, { note, ...o });
  w(t5.pt(1.6), 'the last mile', { via: 'jump', tol: 0.8 }); w(t5.pt(rail1[0] - 0.9, -GAUGE / 2, RAIL_H), 'one rail again', { via: 'walk', tol: 0.2 }); w(t5.pt(rail1[0] + 2, -GAUGE / 2, RAIL_H), 'on it', { via: 'walk', tol: 0.3 }); w(t5.pt(rail1[0] + 5, -GAUGE / 2, RAIL_H), 'further', { via: 'walk', tol: 0.3 }); w(t5.pt(rail1[1] + 0.9, -GAUGE / 2, RAIL_H), 'off it', { via: 'walk' });
  w(t5.pt(g1[0] - 0.4), 'a real gap', { via: 'walk' }); w(t5.pt(g1[1] + 1.2), 'over it', { via: 'jump', tol: 0.8 }); w(t5.pt(sx - 0.2, 0, 0.17), 'level crossing', { via: 'walk' }); w(t5.pt(sx + 4), 'through the gates', { via: 'walk' });
  w(t5.pt(g2[0] - 0.4), 'hole', { via: 'walk' }); w(t5.pt(g2[1] + 1), 'hole done', { via: 'jump', tol: 0.8 });
  // Spring up to the signal box
  const ey = heading(P(47, 25.5, 0), P(55, 26, 0)), ep = t5.pt(t5.len);
  const boxP = P(68.2, 28.8, 0), top = 286.4;
  b.at([ep[0], ep[1], ep[2]], ey, () => { clod(b, [0, -0.05, 1.3], 2.2, 2, 2); b.at([0, 0, 1.2], 0, () => spring(b, 14, 0.5, 1.25)); b.way([0, 0, -1.3], { note: 'before the spring', via: 'walk' }); b.way([0, 0.5, 1.2], { note: 'big spring', via: 'bounce' }); });
  const byaw = heading(boxP, ep);
  b.at([boxP[0], 0, boxP[2]], byaw, () => { // +Z looks at the spring
    signalBox(b, top);
    b.way([0.2, top, 2.05], { note: 'signal box balcony', tol: 0.9 }); b.way([-2.1, top, 1.9], { via: 'walk', note: 'corner', tol: 0.5 }); b.way([-2.1, top, -2.2], { via: 'walk', note: 'round the back', tol: 0.5 });
  });
  let start: V3 = [0, 0, 0], ahead: V3 = [0, 0, 0]; b.at([boxP[0], 0, boxP[2]], byaw, () => { start = b.point([-1.9, top + 0.1, -4.4]); ahead = b.point([-1.6, top + 0.3, -8]); });
  // Final run
  const exit: V3 = SECTIONS[3]!.entry, dirE = new Vector3(exit[0] - P(108, 34, 0)[0], 0, exit[2] - P(108, 34, 0)[2]).normalize();
  const t6 = path([start, ahead, P(98, 33.5, 287.9), P(110, 35.5, 288.8), [exit[0] - dirE.x * 2.35, 289.78, exit[2] - dirE.z * 2.35]]);
  const r2: [number, number] = [5, 11], g3: [number, number] = [15, 19];
  track(b, t6, { gaps: [r2, g3], noLeft: [[r2[0] + 0.4, r2[1] - 0.4], [g3[0], g3[1]]], noRight: [[g3[0] + 0.6, g3[1] - 0.3]], loose: 0.2, girders: [[0.3, 4.7], [11.3, 14.7], [19.3, t6.len]] }); torn(b, t6, 0, -1, 1.6);
  w(t6.pt(1.1), 'last track', { via: 'jump' }); w(t6.pt(r2[0] - 0.9, GAUGE / 2, RAIL_H), 'last rail', { via: 'walk', tol: 0.2 }); w(t6.pt((r2[0] + r2[1]) / 2, GAUGE / 2, RAIL_H), 'on the last rail', { via: 'walk', tol: 0.3 }); w(t6.pt(r2[1] + 0.9, GAUGE / 2, RAIL_H), 'end of the rail', { via: 'walk' });
  w(t6.pt(g3[0] - 0.4), 'last gap', { via: 'walk' }); w(t6.pt(g3[1] + 1.2), 'over it', { via: 'jump', tol: 0.8 });
  b.trigger('hard', t6.pt(1.5), 4, 'rails-hard');
  // End of the line: the platform the freight yard starts from
  const xy = heading(P(108, 34, 0), exit);
  b.at(exit, xy, () => {
    b.slab([0, 0, 0], [4.6, 0.45, 4.6], 'planks', { tint: 0xfff2e2 }); for (const x of [-1.9, 0, 1.9]) b.box([x, -0.6, 0], [0.34, 0.34, 4.8], 'beam', { tint: C.sleeper, solid: false });
    clod(b, [0, -0.7, 0], 3, 3, 0.0001 + 2.2, { solid: false });
    buffers(b, [0.5, 0, 1.75], 180); b.slab([0.5, -0.02, 2.95], [2.4, 0.3, 1.3], 'planks', { tint: 0xfff2e2 });
    sign(b, 'END OF THE LINE', [2.45, 1.35, 0.6], -90, 0.2); for (const z of [-0.4, 1.6]) b.box([2.45, 0.6, z], [0.08, 1.2, 0.08], 'paint', { tint: C.darkgreen, solid: false }); lamp(b, [-2, 0, -1.9], 3);
  });
  w(exit, 'end of the line', { via: 'walk' });
}
/** Signal box on tall legs. `top` is the balcony. */
function signalBox(b: Builder, top: number): void {
  weldHere(b, (t) => {
    for (const x of [-1.5, 1.5]) for (const z of [-1.5, 1.5]) t.box([x, top - 2.4, z], [0.3, 4.8, 0.3], 'beam', { tint: C.sleeper }); for (const s of [-1, 1]) { t.plank([-1.5, top - 4.4, s * 1.6], [1.5, top - 0.6, s * 1.6], 0.08, 0.22, 'beam', { tint: C.sleeper2, solid: false }); t.plank([s * 1.6, top - 4.4, 1.5], [s * 1.6, top - 0.6, -1.5], 0.08, 0.22, 'beam', { tint: C.sleeper2, solid: false }); }
    for (let i = 0; i < 12; i++) t.slab([0, top, -2.53 + i * 0.46], [5.4, 0.1, 0.43], 'planks', { tint: i % 3 ? C.sleeper3 : 0xffffff, solid: false }); t.collider({ t: 'box', h: [2.7, 0.12, 2.75] }, [0, top - 0.12, 0], 0, 'wood');
    // Cabin
    t.box([0, top + 0.5, 0], [2.9, 1, 2.9], 'container', { tint: 0xf2e6c4 }); t.box([0, top + 1.5, 0], [2.7, 1.1, 2.7], 'glow', { tint: 0x7a4a1e, solid: false, chamfer: 0 }); t.collider({ t: 'box', h: [1.45, 1.3, 1.45] }, [0, top + 1.3, 0], 0, 'wood');
    for (const s of [-1, 1]) for (const k of [-1.38, -0.7, 0, 0.7, 1.38]) { t.box([k, top + 1.5, s * 1.4], [0.09, 1.1, 0.07], 'paint', { tint: C.darkgreen, solid: false }); t.box([s * 1.4, top + 1.5, k], [0.07, 1.1, 0.09], 'paint', { tint: C.darkgreen, solid: false }); }
    for (const y of [1.02, 2.04]) t.box([0, top + y, 0], [3, 0.09, 3], 'paint', { tint: C.darkgreen, solid: false });
    for (const s of [-1, 1]) t.box([0, top + 2.72, s * 1.05], [4, 0.12, 2.5], 'rooftile', { tint: 0xe4f2e8, solid: false, rot: [s * 27, 0, 0] }); t.box([0, top + 3.3, 0], [4.1, 0.12, 0.3], 'paint', { tint: C.darkgreen, solid: false });
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) t.box([s * 1.4, top + 2.2 + i * 0.32, 0], [0.1, 0.33, 2.9 - i * 0.95], 'container', { tint: 0xf2e6c4, solid: false }); t.collider({ t: 'box', h: [1.8, 0.1, 1.8] }, [0, top + 2.25, 0], 0, 'stone'); t.box([0.8, top + 3.1, 0.6], [0.4, 1.3, 0.4], 'brick', { solid: false });
    for (const x of [-2.6, 2.6]) for (const z of [-2.65, 0]) t.rod([x, top, z], [x, top + 1, z], 0.035, 'paint', { tint: C.cream, solid: false }); t.rod([2.6, top + 1, -2.65], [2.6, top + 1, 0], 0.035, 'paint', { tint: C.cream, solid: false });
    word(t, 'CLOUD JUNCTION', [0, top + 0.55, 1.47], 0, 0.19, C.darkgreen);
  });
  clod(b, [0, top - 4.7, 0], 2.7, 2.6, 2.6, { top: 'grass' }); lamp(b, [2.4, top, 2.4], 2.2, 0, 0.2);
}

// ---- scenery and safety nets ----
function scenery(b: Builder, t1: Path): void {
  // Branch line under the high part: catches falls from the crane, the tank and the poles and leads back to the trestle.
  const br = path([P(358, 27.5, 212.1), P(12, 28.5, 212.9), P(30, 30, 214.2), P(50, 30.5, 216), P(70, 30.5, 218.2), P(88, 30, 220.3), P(104, 28.5, 222), P(114, 27, 222.8)]);
  track(b, br, { loose: 0.2, rails: false, girders: [[4, br.len - 1]] }); torn(b, br, br.len, 1);
  // The start of the line tears loose behind the halt and goes over in a loop.
  const c = t1.at(0), back = c.z.clone().multiplyScalar(-1), side = c.x.clone().multiplyScalar(-1), up = new Vector3(0, 1, 0), pts: V3[] = [], ups: Vector3[] = [], R = 7.2, o = c.p.clone().addScaledVector(back, 2).addScaledVector(side, 3.4);
  torn(b, t1, 0, -1, 1.6);
  const add = (a: number, u: number, s: number, v: Vector3) => { const p = o.clone().addScaledVector(back, a).addScaledVector(up, u).addScaledVector(side, s); pts.push([p.x, p.y, p.z]); ups.push(v); };
  add(0, 0, 0, up); add(6, 0.2, 0, up);
  for (let i = 0; i <= 14; i++) { const t = (i / 14) * Math.PI * 2; add(11 + Math.sin(t) * R, 0.6 + R - Math.cos(t) * R, (i / 14) * 5.2, up.clone().multiplyScalar(Math.cos(t)).addScaledVector(back, -Math.sin(t))); }
  add(18, 2.2, 5.6, up); add(25, 6.5, 6.4, up); add(31, 12.5, 8, up);
  const loop = path(pts, (f) => { const k = f * (ups.length - 1), i = Math.min(ups.length - 2, Math.floor(k)); return ups[i]!.clone().lerp(ups[i + 1]!, k - i); });
  track(b, loop, { loose: 0.1, rails: false }); torn(b, loop, loop.len, 1, 5, 0.8); torn(b, loop, 0, -1, 2);
}
/** The goods yard: an island in the middle of the ring. Whoever falls off the top of the section lands here, and walks back to the gantry. */
function goodsYard(b: Builder): void {
  const c = P(350, 8.5, 203), join = P(332.6, 41.2, 205.0), yaw = heading(c, join);
  clod(b, c, 14, 13, 7.5, { sides: 20, top: 'grass' });
  const spurEnd = Math.hypot(join[0] - c[0], join[2] - c[2]);
  let spur: Path | null = null; b.at(c, yaw, () => { spur = path([[0, 0.12, -7.5], [0, 0.12, 4], [0, 0.3, 14], [0, 1.1, 22], [0, 2.0, spurEnd]].map((q) => b.point(q as V3))); });
  track(b, spur!, { loose: 0.2, rails: false, girders: [[20, spur!.len - 0.3]] });
  b.at(c, yaw, () => {
    b.slab([0, 0.04, -1], [4.4, 0.1, 17], 'gravel', { tint: 0xd8c8b4, solid: false, chamfer: 0 });
    const side = path([[4.6, 0.14, -8], [4.6, 0.14, 0], [4.6, 0.14, 8.5]]); track(b, side, { loose: 0.3, rails: false }); buffers(b, [4.6, 0.14, 8.6], 180);
    place(b, prefab(b.section, (t) => coalwagon(t, { tint: 0x7fb098, text: 'EMPTY', load: false })), [4.6, 0.35, 1.6]);
    // Engine shed over the main track
    weldHere(b, (t) => {
      const w = 5.6, l = 8, h = 4.2, z = -7.5;
      for (const s of [-1, 1]) { t.box([s * w / 2, h / 2, z], [0.35, h, l], 'brick', { tint: 0xe8d4c4, chamfer: 0 }); for (const k of [-2.4, 0, 2.4]) { t.box([s * (w / 2 + 0.02), 2.4, z + k], [0.4, 1.5, 1.1], 'glow', { tint: 0x8a5626, solid: false, chamfer: 0 }); t.box([s * (w / 2 + 0.03), 2.4, z + k], [0.44, 0.08, 1.1], 'paint', { tint: C.cream, solid: false }); t.box([s * (w / 2 + 0.03), 2.4, z + k], [0.44, 1.5, 0.08], 'paint', { tint: C.cream, solid: false }); t.box([s * (w / 2 + 0.03), 1.6, z + k], [0.5, 0.12, 1.3], 'concrete', { solid: false }); } }
      t.box([0, h / 2, z - l / 2], [w, h, 0.35], 'brick', { tint: 0xe8d4c4, chamfer: 0 }); t.box([0, h - 0.3, z + l / 2], [w, 0.6, 0.35], 'brick', { tint: 0xe8d4c4, chamfer: 0, solid: false });
      for (const s of [-1, 1]) { t.box([s * (w / 4 + 0.12), h + 1.0, z], [3.6, 0.12, l + 0.8], 'rooftile', { tint: 0xe4f2e8, rot: [0, 0, -s * 33] }); t.box([s * (w / 2 + 0.5), 1.7, z + l / 2 + 1.0], [0.1, 3.4, 2], 'planks', { tint: C.green, solid: false, rot: s * 24 }); }
      for (let i = 0; i < 4; i++) for (const e of [-1, 1]) t.box([0, h + 0.2 + i * 0.45, z + e * l / 2], [w * (1 - (i + 0.7) / 4.3), 0.46, 0.34], 'brick', { tint: 0xe8d4c4, solid: false, chamfer: 0 });
      t.box([0, h + 2.1, z], [0.7, 0.5, l - 1], 'planks', { tint: C.sleeper2, solid: false }); word(t, 'SHED 7', [0, h - 0.28, z + l / 2 + 0.185], 0, 0.36, C.cream);
    });
    b.light([0, 3, -7], C.glow, 1.4, 0.5); lamp(b, [2.3, 0, -1.5], 3.4); lamp(b, [2.4, 0, 9.5], 3.4, 0, 0);
    b.model('deadtree', [-6.6, 0, 1.2], { scale: 1.5, rot: 40, surface: 'wood', collide: 'hull' }); for (let i = 0; i < 8; i++) b.shape(boulderGeom(), [b.range(-10, -3), 0, b.range(-7, 8)], 'rock', { scale: b.range(0.25, 0.7), rot: b.range(0, 360), tint: 0xe8dccc, collide: 'none' });
    for (let l = 0; l < 4; l++) for (let i = 0; i < 4; i++) { const f = l % 2; b.box(f ? [-4.9 + i * 0.5, 0.16 + l * 0.31, 6] : [-4.15, 0.16 + l * 0.31, 5.2 + i * 0.5], f ? [0.3, 0.3, 2.2] : [2.2, 0.3, 0.3], 'beam', { tint: b.pick([C.sleeper, C.sleeper2, C.sleeper3]), solid: false, rot: b.range(-3, 3) }); } b.collider({ t: 'box', h: [1.05, 0.62, 1.05] }, [-4.15, 0.62, 6], 0, 'wood');
    sign(b, 'YOU AGAIN', [-1.9, 1.7, 11.2], 180, 0.26); b.box([-1.9, 0.75, 11.2], [0.1, 1.5, 0.08], 'beam', { tint: C.sleeper, solid: false });
  });
}
/** A level siding that runs on under the climbing track and catches some of what falls off it. */
function siding(b: Builder): void {
  const S = inRing(b, S_DEG, S_R, 0), y = RT - RAIL_H;
  const p = path([S(TX + 0.9, y - 0.03, 24.6), S(TX + 3.4, y, 31), S(TX + 6, y, 38), P(292, 49.4, y + 0.1), P(306, 49.2, y + 0.3), P(319, 48, y + 0.7), P(329, 46.4, y + 1.1)]);
  track(b, p, { loose: 0.25, rails: false, girders: [[2, p.len - 1]] }); torn(b, p, p.len, 1, 4);
}
/** Slow puffs that never quite leave the chimney. */
function steam(b: Builder): void {
  b.at([LP[0], NOSE, LP[2]], LYAW, () => { for (let i = 0; i < 9; i++) b.light([b.range(-0.5, 0.5) * (i * 0.4), 2.6 + i * 1.15 + b.range(-0.3, 0.3), 5.6 + i * 0.35 + b.range(-0.4, 0.4)], [0x4a5058, 0x41464e, 0x363b42, 0x2b2f35][Math.min(3, Math.floor(i / 2.4))]!, 0.7 + i * 0.26, 0); });
}
