// 944 to 984 m: small moons, a second ribbon, a bridge across the axis of the whole tower, and steps that hang on nothing.
import type { V3 } from '../../../shared/types.ts';
import type { Builder } from '../../builder.ts';
import { mid, out, toward } from '../escapement/parts.ts';
import { drift, frozen, monolith, moonlet, P, pearl, Q } from './parts.ts';

export function upper(b: Builder): void {
  // ---- small moons ----
  const m1 = P(460.4, 42.6, 946.0), m2 = P(467, 39.6, 947.6);
  const ball = (top: V3, r: number, seed: string, tint: number = Q.stone) => moonlet(b, [top[0], top[1] - r, top[2]], r, seed, tint);
  ball(m1, 2.2, 'one'); b.way(m1, { tol: 0.8 });
  ball(m2, 1.9, 'two', Q.lilac); b.way(m2, { tol: 0.8 });
  const c = P(474.4, 36.6, 949.0);
  const orb = b.mover('moon', c, { k: 'orbit', axis: 'y', radius: 1.5, period: 13 }, () => { moonlet(b, [0, -1.8, 0], 1.8, 'three', Q.ice); });
  pearl(b, [c[0], c[1] - 1.8, c[2]], 0.35, { power: 0.6 });
  b.way([0, 0, 0], { on: orb, tol: 0.8 });
  // A flat old moon under the small ones, with two stones that lead back to the start of them.
  const low = P(473, 36, 938.2);
  drift(b, low, 6.4, 0.36, 'low');
  monolith(b, P(464, 43.6, 940.3), 2.0, 2.0, 5, 30); monolith(b, P(460.4, 47.4, 942.4), 1.9, 1.9, 5, 60);
  const m4 = P(482, 33.4, 950.4);
  monolith(b, m4, 3.4, 3.2, 14, out(482) + 12, { seam: 4 }); b.way(m4);
  pearl(b, P(481, 35.6, 951.3), 0.28, { power: 0.8 });

  // ---- second ribbon, narrower, and it twists ----
  const at = (f: number): { p: V3; w: number; bank: number } => ({ p: P(485.2 + 41 * f, 32.2 - 9.6 * f + 1.6 * Math.sin(f * Math.PI * 2), 950.45 + 8 * f + 0.5 * Math.sin(f * Math.PI * 2)), w: 0.95 - 0.25 * Math.sin(Math.PI * f), bank: 15 * Math.sin(f * Math.PI * 2) });
  frozen(b, at, 50, 0.14, Q.lilac);
  for (const f of [0.04, 0.22, 0.4, 0.58, 0.76, 0.97]) b.way(at(f).p, { tol: 0.5 });

  // ---- the long bridge ----
  // Straight across the middle. Under it is everything.
  const A = P(530, 22.2, 958.7), Z = P(710, 22.2, 964.6);
  monolith(b, A, 2.8, 3.0, 6, toward(A, Z), { seam: 3 }); b.way(A);
  b.trigger('hard', A, 2.6, 'quiet-hard');
  const span = (f0: number, f1: number, w0: number, w1: number) => frozen(b, (f) => ({ p: mid(A, Z, f0 + (f1 - f0) * f), w: w0 + (w1 - w0) * f, bank: 0 }), 12, 0.34, Q.pearl, { mat: 'moon' });
  span(0.03, 0.468, 0.95, 0.6); span(0.532, 0.97, 0.6, 0.95);
  for (const f of [0.24, 0.45, 0.56, 0.78]) { const p = mid(A, Z, f); b.way(p, { tol: f === 0.45 ? 0.4 : 0.6 }); }
  monolith(b, Z, 3.0, 3.0, 9, toward(A, Z), { seam: 3 }); b.way(Z);
  pearl(b, P(713.6, 23.4, 965.8), 0.28, { power: 0.8 });

  // ---- hanging steps ----
  const N = 36, step = (i: number) => { const f = i / (N - 1); return P(715 + 58 * f, 22.6 + 3.4 * f, 964.8 + 0.325 * (i + 1)); };
  for (let i = 0; i < N; i++) { const p = step(i); b.slab(p, [2.1 - 1.0 * (i / N), 0.13, 0.62], 'moon', { rot: out(715 + 58 * (i / (N - 1))) + 90, tint: i % 6 === 5 ? Q.pearl : Q.stone, surface: 'stone' }); if (i % 6 === 5) b.box([p[0], p[1] + 0.004, p[2]], [1.9 - 1.0 * (i / N), 0.012, 0.06], 'glow', { rot: out(715 + 58 * (i / (N - 1))) + 90, tint: Q.seam, solid: false, chamfer: 0 }); }
  for (const i of [1, 6, 11, 16, 21, 26, 31, N - 1]) b.way(step(i), { tol: 0.45 });

  // ---- pearls ----
  const p1 = P(778.6, 27, 977.9), p2 = P(788, 27.4, 979.7), p3 = P(797.4, 27.6, 981.6);
  const pad = (id: string, p: V3, phase: number) => { const m = b.mover(id, p, { k: 'bob', amp: [0, 0.3, 0], period: 7, phase }, () => { oyster(b, 1.55); }); b.way([0, 0, 0], { on: m, tol: 0.8 }); };
  monolith(b, p1, 2.4, 2.4, 8, out(778)); b.way(p1);
  pad('pearl-a', p2, 0); pad('pearl-b', p3, 0.4);
}

/** Shallow stone dish with a pearl under it. */
function oyster(b: Builder, r: number): void {
  b.disc([0, 0, 0], r, 0.22, 'moon', { tint: Q.pearl, surface: 'stone' });
  b.disc([0, -0.2, 0], r * 0.92, 0.6, 'moon', { tint: Q.stoneDark, rBottom: r * 0.35, solid: false });
  b.disc([0, 0.012, 0], r * 0.5, 0.02, 'glow', { tint: Q.seam, solid: false }); b.disc([0, 0.02, 0], r * 0.46, 0.02, 'moon', { tint: Q.pearl, solid: false });
  pearl(b, [0, -1.25, 0], 0.5, { power: 0.9 });
}
