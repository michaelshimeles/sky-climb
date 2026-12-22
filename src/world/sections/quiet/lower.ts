// 900 to 948 m: a doorframe, the first ribbon, hanging stones, a broken geode, and the whale.
import { TorusGeometry } from 'three';
import type { V3 } from '../../../shared/types.ts';
import type { Builder } from '../../builder.ts';
import { modelCollision } from '../../models/index.ts';
import { fuse, mat4, mid, once, out, sphere, TAU, toward } from '../escapement/parts.ts';
import { crystal, drift, frozen, loft, monolith, moonlet, P, pearl, Q } from './parts.ts';

export function lower(b: Builder): void {
  // ---- the door ----
  // A drifting table of stone under the first steps. The quiet starts gently.
  const table = P(254, 40, 896.4);
  drift(b, table, 5.6, 0.3, 'table');
  monolith(b, P(243.8, 41.6, 898.4), 1.9, 1.9, 4, 10);

  const a1 = P(246, 38.6, 900.8), a2 = P(254, 40.4, 902.2);
  monolith(b, a1, 2.8, 2.6, 7, out(246) + 8); b.way(a1);
  monolith(b, a2, 2.6, 2.4, 10, out(254) - 12); b.way(a2);
  const d = P(263, 41.6, 903.1);
  monolith(b, d, 3.4, 6.0, 8, out(263) + 90, { seam: 4 });
  b.at(d, out(263) + 90, () => door(b));
  b.trigger('odd', d, 4, 'quiet-odd');
  b.way([d[0], d[1], d[2]], { tol: 0.7 });

  // ---- first ribbon ----
  const at = (f: number): { p: V3; w: number; bank: number } => {
    const e = f * f * (3 - 2 * f);
    return { p: P(268.6 + 68 * f, 41.9 + 5.5 * Math.sin(Math.PI * f), 903.15 + 14.2 * (0.55 * f + 0.45 * e)), w: 1.7 - 0.75 * Math.min(1, f * 1.6), bank: 11 * Math.sin(Math.PI * Math.min(1, f * 1.15)) * (f < 0.87 ? 1 : 0.6) };
  };
  frozen(b, at, 80, 0.16, Q.stone);
  // Curled end, like a ribbon off a parcel.
    frozen(b, (f) => { const q = f * TAU * 1.35, r = 1.5 - 0.95 * f; const o = P(336.6, 41.9, 917.35), t = P(337.6, 41.9, 917.35), dx = t[0] - o[0], dz = t[2] - o[2], l = Math.hypot(dx, dz); return { p: [o[0] + (dx / l) * Math.sin(q) * r, o[1] - 1.5 + Math.cos(q) * r, o[2] + (dz / l) * Math.sin(q) * r], w: 0.95, bank: 0 }; }, 34, 0.12, Q.stone, { collide: false });
  for (const f of [0.03, 0.15, 0.28, 0.41, 0.54, 0.67, 0.8, 0.92, 0.99]) { const s = at(f); b.way(s.p, { tol: 0.55 }); }

  // ---- hanging stones ----
  const stones: [number, number, number, number, number, number][] = [
    [343.2, 41.6, 919.0, 2.6, 2.4, 6.4], [349.4, 39.2, 920.9, 2.4, 2.2, 8], [355.4, 36.8, 922.9, 2.4, 2.4, 9.4], [361.6, 35.0, 924.8, 2.2, 2.2, 16],
  ];
  stones.forEach(([g, r, y, w, dd, h], i) => { const p = P(g, r, y); monolith(b, p, w, dd, h, out(g) + [10, -14, 20, -6][i]!); b.way(p); });
  const rest = P(368.2, 33.4, 926.2);
  monolith(b, rest, 3.6, 3.6, 11, out(368) + 4, { seam: 4 });
  b.way(rest);
  b.trigger('view', rest, 3, 'quiet-view');
  pearl(b, P(370, 35.2, 927.6), 0.3, { power: 0.8 });

  // Far below the stones a small moon waits for people who miss. It leads back to the first stone.
  const net = P(352, 39, 904.6);
  moonlet(b, net, 6.4, 'net', Q.stoneDark);
  monolith(b, P(341.6, 45.4, 912.8), 2.2, 2.2, 5, 20); monolith(b, P(337.6, 47.6, 914.9), 1.9, 1.9, 5, 70); monolith(b, P(338.6, 43.4, 916.9), 1.7, 1.7, 4, 40);

  // ---- the geode ----
  const g0 = P(387, 32, 926.4);
  b.at(g0, out(381), () => {
    b.mesh(sphereShell(), 'rock', mat4([0, -0.6, 0], [0, 0, 0], [7.6, 5.4, 7.6]), { tint: 0x8d86b8 });
  });
  // Floor of the geode, and small crystals that lead back out to the resting stone.
  b.disc([g0[0], g0[1] - 3.3, g0[2]], 7.0, 0.6, 'moon', { tint: Q.stoneDark });
  [P(378, 36.4, 924.6), P(373.4, 37.0, 925.9)].forEach((p, i) => { crystal(b, [p[0], p[1] - 3.4, p[2]], p, 0.95, { mat: 'porcelain', tint: i ? Q.pearl : Q.ice, flat: true }); });
  const r0 = P(371.6, 32.9, 926.5), r1 = P(385, 30.6, 931.2);
  // The axis runs one radius below the line people walk on.
  const under = (p: V3): V3 => [p[0], p[1] - 1.13, p[2]];
  crystal(b, under(mid(r0, r1, -0.04)), under(mid(r0, r1, 1.04)), 1.15, { mat: 'porcelain', tint: Q.lilac, flat: true });
  b.way(mid(r0, r1, 0.1), { tol: 0.6 });
  b.way(mid(r0, r1, 0.95), { tol: 0.6 });
  const steps: [number, number, number, number][] = [[391.4, 30.8, 933.0, 1.35], [397.6, 31.6, 935.1, 1.2], [403.8, 32.6, 937.2, 1.35], [410.4, 33.2, 938.9, 1.5]];
  steps.forEach(([g, r, y, k], i) => {
    const p = P(g, r, y), base = P(g - 5, r - 1.5, y - 7.5 - i);
    crystal(b, base, p, k * 1.05, { mat: 'porcelain', tint: [Q.ice, Q.lilac, Q.pearl, Q.lilac][i], flat: true });
    b.disc(p, k, 0.24, 'porcelain', { tint: Q.pearl, segs: 6, rot: 30 });
    b.way(p);
  });
  // The rest of the growth, for looks.
  for (let i = 0; i < 22; i++) {
    const q = b.range(0, TAU), k = b.range(0.9, 1.05), s: V3 = [g0[0] + Math.cos(q) * 6.8 * k, g0[1] - 3.4 + b.range(-0.6, 0.6), g0[2] + Math.sin(q) * 6.8 * k], l = b.range(2, 6.5), lean = b.range(0.3, 1.0);
    crystal(b, s, [s[0] + Math.cos(q) * l * lean, s[1] + l * (i % 5 === 0 ? 0.6 : -0.2) + (i % 5 ? -l * 0.5 : 0), s[2] + Math.sin(q) * l * lean], b.range(0.25, 0.7), { tint: b.pick([Q.lilac, Q.ice, Q.deep, Q.pearl]), core: i % 3 === 0 ? 0x5a4a9c : undefined });
  }
  b.light([g0[0], g0[1] - 1.5, g0[2]], 0xb79cff, 5, 1);

  whale(b);
  cat(b);
}
const sphereShell = () => once('shell', () => { const g = sphere(1, 20).clone(), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 0) { const k = Math.hypot(p.getX(i), p.getZ(i)) || 1; p.setXYZ(i, (p.getX(i) / k) * 0.9, Math.min(y, 0.0) - (y > 0.5 ? 0.25 : 0), (p.getZ(i) / k) * 0.9); } } g.computeVertexNormals(); return g; });

/** Ordinary house door, wide open. The night is on the other side, a little closer than it should be. */
function door(b: Builder): void {
  // Local +Z is along the route. The frame stands across it.
  const W = 1.5, H = 2.75, w = 0.2, paint = 0xfaf4ea;
  for (const s of [-1, 1]) {
    b.box([s * (W / 2 + w / 2), H / 2, 0.4], [w, H, 0.34], 'porcelain', { tint: paint });
    b.box([s * (W / 2 + w / 2), 0.16, 0.4], [w + 0.08, 0.32, 0.42], 'porcelain', { tint: paint, solid: false });
    b.box([s * (W / 2 + w * 0.5), H * 0.55, 0.22], [w * 0.4, H * 0.8, 0.03], 'porcelain', { tint: 0xe4dbea, detail: true });
  }
  b.box([0, H + 0.13, 0.4], [W + w * 2 + 0.16, 0.28, 0.4], 'porcelain', { tint: paint });
  b.box([0, H + 0.32, 0.4], [W + w * 2 + 0.4, 0.1, 0.52], 'porcelain', { tint: paint });
  // Stars in the opening. A thin sheet with nothing solid in it.
  b.box([0, H / 2, 0.4], [W, H, 0.012], 'porcelain', { tint: 0x0b1030, solid: false, chamfer: 0 });
  const star = sphere(1, 6), list: [typeof star, ReturnType<typeof mat4>][] = [];
  for (let i = 0; i < 90; i++) { const x = b.range(-W / 2 + 0.04, W / 2 - 0.04), y = b.range(0.05, H - 0.05), s = b.chance(0.12) ? 0.022 : b.range(0.005, 0.011); list.push([star, mat4([x, y, 0.4], [0, 0, 0], [s, s, 0.012])]); }
  b.mesh(fuse(list), 'glow', mat4(), { tint: 0xe8dcff });
  b.mesh(once('doormoon', () => new TorusGeometry(0.13, 0.03, 6, 20, Math.PI * 1.1)), 'glow', mat4([0.34, 2.15, 0.4], [0, 0, 120], [1, 1, 0.5]), { tint: 0xe0b860 });
  b.light([0, H * 0.6, 0.0], 0xbfb0ff, 1.5, 0.7);
  // Door leaf, swung back.
  b.at([-W / 2, 0, 0.58], -108, () => {
    b.box([W / 2, H / 2, 0], [W - 0.04, H - 0.06, 0.07], 'porcelain', { tint: 0x33499c, solid: false });
    for (const [y, h] of [[0.72, 1.0], [1.95, 1.1]] as const) for (const x of [0.27, 0.73]) for (const z of [-1, 1]) b.box([W * x, y, z * 0.04], [W * 0.34, h, 0.03], 'porcelain', { tint: 0x5068c4, detail: true });
    for (const z of [-1, 1]) b.ball([W * 0.9, 1.25, z * 0.1], 0.055, 'brass', { tint: Q.gold, solid: false });
  });
  b.slab([0, 0.03, -0.75], [1.2, 0.05, 0.75], 'cloth', { tint: 0x8a6f4a, solid: false });
  b.box([0, 0.035, -0.75], [1.0, 0.05, 0.56], 'cloth', { tint: 0xb8986a, solid: false });
  // Two empty milk bottles on the step.
  for (const [x, z] of [[1.15, -0.5], [1.28, -0.3]] as const) { b.disc([x, 0.22, z], 0.05, 0.22, 'porcelain', { tint: Q.pearl, solid: false, segs: 10 }); b.disc([x, 0.3, z], 0.025, 0.09, 'porcelain', { tint: Q.pearl, solid: false, segs: 8 }); }
}

export const WHALE = { deg: 422, r: 38, y: 924.4, scale: 19, half: 8, rise: 2, period: 28, foot: [-2.4, 0.8] };
const ring = (y: number, x: number, z: number): V3[] => Array.from({ length: 10 }, (_, i) => { const q = (i / 10) * TAU; return [Math.cos(q) * x, y, -Math.sin(q) * z]; });
/** Small lights along the whale's skin, so that it can be made out against the dark. */
function freckles(b: Builder, S: number): void {
  const m = modelCollision('whale'), dot = sphere(1, 6), list: [typeof dot, ReturnType<typeof mat4>][] = [];
  for (let t = 0; t < m.idx.length; t += 3) {
    const v = [0, 1, 2].map((k) => m.idx[t + k]! * 3), p = [0, 1, 2].map((a) => (m.pos[v[0]! + a]! + m.pos[v[1]! + a]! + m.pos[v[2]! + a]!) / 3);
    if (p[1]! < 0.5 || b.chance(0.4)) continue;
    // The model faces +Z and is turned a quarter to swim along -X.
    const s = b.chance(0.15) ? 0.11 : b.range(0.035, 0.07);
    list.push([dot, mat4([-p[2]! * S, p[1]! * S, p[0]! * S], [0, 0, 0], s)]);
  }
  b.mesh(fuse(list), 'glow', mat4(), { tint: 0x6fa8ff });
}
function whale(b: Builder): void {
  const S = WHALE.scale;
  // Local +X runs back along the route, +Z is outward. The whale swims toward -X.
  b.at(P(WHALE.deg, WHALE.r, WHALE.y), out(WHALE.deg), () => {
    const id = b.mover('whale', [WHALE.half, 0, 0], { k: 'path', pts: [[0, 0, 0], [-WHALE.half * 2, WHALE.rise, 0]], period: WHALE.period, hold: 0.1 }, () => {
      b.model('whale', [0, 0, 0], { scale: S, rot: -90, collide: 'mesh', surface: 'metal', tint: 0xd6dcff });
      // It broke loose from the front of some museum and took the plinth along.
      b.at([WHALE.foot[0]!, 0, WHALE.foot[1]!], 0, () => {
        b.shape(loft([ring(-9, 0.6, 0.5), ring(-7.4, 2.2, 1.6), ring(-5, 3.9, 2.7), ring(-3, 4.6, 3.3), ring(-0.4, 4.6, 3.3), ring(-0.4, 5.1, 3.8), ring(0.3, 5.1, 3.8), ring(0.45, 4.9, 3.6)]), [0, 0, 0], 'moon', { tint: Q.pearl, collide: 'hull', surface: 'stone' });
        for (const s of [-1, 1]) { b.box([0, -1.5, s * 3.24], [2.6, 1.1, 0.1], 'brass', { tint: Q.gold, solid: false }); for (let i = 0; i < 3; i++) b.box([0, -1.25 - i * 0.26, s * 3.3], [1.9 - i * 0.45, 0.08, 0.02], 'paint', { tint: Q.night, detail: true }); }
      });
      freckles(b, S);
      // A kitchen chair, facing forward, for whoever comes along.
      b.model('woodchair', [-1.9, S * 0.815, 0.5], { scale: 0.6, rot: -90, collide: 'none' });
      for (const [x, y, z] of [[4, 11.5, 5], [-6, 13.5, -5.4], [-3, 6, 6], [8, 12, -3.6]] as const) b.light([x, y, z], 0x9fc4ff, 2.2, 1.6);
    });
    const stand: V3 = [2, S * 0.79, -4.7];
    monolith(b, stand, 2.8, 2.6, 12, 14, { seam: 3 });
    b.way(stand);
    pearl(b, [0.0, S * 0.79 + 0.4, -5.9], 0.22, { power: 0.8 });
    b.way([1.6, S * 0.79 + 1.0, -1.0], { tol: 1.2 });
    b.way([-9.4, S * 0.94, 0], { on: id, tol: 1.3 });
    const off: V3 = [-24.2, S * 0.94 + WHALE.rise - 0.2, 0];
    monolith(b, off, 3.4, 3.2, 9, -8, { seam: 4 });
    b.way(off);
  });
}

/** Something is watching. It is only a stone cat, but it is eighteen metres tall and it was not there before. */
function cat(b: Builder): void {
  const p = P(196, 54, 938), S = 64;
  monolith(b, p, 15, 17, 30, out(196), { seam: 9 });
  b.model('cat', p, { scale: S, rot: out(196) + 180, collide: 'hull', surface: 'stone', tint: 0xf2eaff });
  for (const q of [186, 206]) b.light(P(q, 44, 944), 0xc9b8ff, 4, 2);
}
