// 984 to 1000 m: the last thin bridge, the small moon, and the runaway kite caught on a bent street lamp.
import { TorusGeometry } from 'three';
import type { V3 } from '../../../shared/types.ts';
import type { Builder } from '../../builder.ts';
import { FINISH } from '../../index.ts';
import { lathe, mat4, mid, once, out } from '../escapement/parts.ts';
import { KITE_BOW_TINTS, kiteBow, kiteParts } from './kite.ts';
import { frozen, monolith, moonGeometry, P, pearl, Q } from './parts.ts';

const R = 8, C0: V3 = [FINISH[0], FINISH[1] - R, FINISH[2]];
/** Radius of the moon at a height. */
const girth = (y: number) => Math.sqrt(Math.max(0, R * R - (y - C0[1]) ** 2));

export function moon(b: Builder): void {
  // ---- last bridge ----
  const A = P(807.4, 27.4, 983.3), E = P(807.4, girth(990.4) + 1.1, 990.4);
  monolith(b, A, 2.8, 2.8, 9, out(807.4), { seam: 4 }); b.way(A);
  pearl(b, P(811, 28.6, 984.3), 0.26, { power: 0.8 });
  const line = (f: number): V3 => { const p = mid(A, E, 0.05 + 0.92 * f); p[1] += Math.sin(Math.PI * f) * 0.9; return p; };
  frozen(b, (f) => ({ p: line(f), w: 0.42, bank: 0 }), 26, 0.16, Q.pearl);
  for (const f of [0.03, 0.33, 0.66, 0.97]) b.way(line(f), { tol: 0.45 });

  // ---- the moon ----
  b.mesh(moonGeometry(R, 30, 'last', 34, 0.36, true), 'moon', mat4(C0), { tint: 0xffffff, keepUv: true });
  b.collider({ t: 'ball', r: R - 0.01 }, C0, 0, 'stone');
  // Crater rims that stick out far enough to stand in.
  const cup = (deg: number, y: number, r = 1.65): V3 => {
    const p = P(deg, girth(y) + 0.95, y);
    b.at(p, out(deg), () => {
      b.shape(lathe([[0, -1.5], [r * 0.5, -1.3], [r * 0.9, -0.7], [r * 1.06, -0.12], [r * 1.02, 0.08], [r * 0.93, 0.1], [r * 0.86, 0], [0, 0]], 30), [0, 0, 0], 'moon', { tint: 0xf4ecff, collide: 'none' });
      b.collider({ t: 'cyl', r: r * 1.0, hh: 0.35 }, [0, -0.35, 0], 0, 'stone');
      b.mesh(once('cupseam', () => new TorusGeometry(r * 0.72, 0.022, 4, 36)), 'glow', mat4([0, 0.005, 0], [90, 0, 0], [1, 1, 0.5]), { tint: Q.seam, detail: true });
      pearl(b, [-r * 0.45, 0.16, r * 0.82], 0.14, { power: 0.7 });
    });
    return p;
  };
  b.way(cup(807.4, 990.4));
  b.way(cup(840, 992.2)); b.way(cup(873, 994.1, 1.55)); b.way(cup(908, 995.9, 1.5));
  const s = P(938, girth(998.1), 998.1);
  b.way(P(925, girth(997.6) , 997.6), { tol: 0.7 });
  b.way(s, { tol: 0.7 });

  // Ring of ice below. It catches people who slip off the moon, once.
  frozen(b, (f) => ({ p: P(360 * f, 12.4, 984.9), w: 2.2, bank: 0 }), 72, 0.16, Q.ice);
  monolith(b, P(801.2, 14.5, 987.0), 1.6, 1.6, 4, 10);

  kite(b);
  b.way(FINISH, { tol: 0.6, note: 'the kite' });
}

/** Street lamp bent over by the pull, with the kite caught on it. */
function kite(b: Builder): void {
  const deg = 938 - 180, foot = P(deg, 2.95, 0); foot[1] = C0[1] + Math.sqrt(R * R - 2.95 ** 2) - 0.05;
  // Local +Z points back to the summit and the climber.
  b.at(foot, out(deg) + 180, () => {
    const iron = 0x232b4a;
    b.shape(lathe([[0, 0], [0.24, 0], [0.24, 0.12], [0.17, 0.18], [0.15, 0.5], [0.1, 0.62], [0.085, 0.75], [0, 0.75]], 12), [0, 0, 0], 'paint', { tint: iron, collide: 'none' });
    b.collider({ t: 'cyl', r: 0.13, hh: 2 }, [0, 2, -0.05], 0, 'metal', { noGrab: true });
    b.tube([[0, 0.7, 0], [0, 2.2, -0.12], [0.03, 3.6, -0.22], [0.1, 4.5, -0.02], [0.16, 4.92, 0.42], [0.18, 4.9, 0.85]], 0.062, 'paint', { tint: iron, solid: false, segs: 10 });
    for (const y of [0.95, 2.1]) b.mesh(once('lr', () => new TorusGeometry(0.085, 0.022, 5, 14)), 'brass', mat4([0, y, y > 2 ? -0.11 : -0.02], [90, 0, 0]), { tint: Q.gold, detail: true });
    b.at([0.18, 4.9, 0.95], [38, 0, 4], () => {
      b.shape(lathe([[0.05, 0.12], [0.12, 0.06], [0.3, -0.06], [0.33, -0.12], [0.3, -0.12]], 16), [0, 0, 0], 'paint', { tint: iron, collide: 'none' });
      b.ball([0, -0.2, 0], 0.17, 'glow', { tint: 0xffdf9c, solid: false, segs: 14 });
      b.light([0, -0.25, 0], 0xffd28a, 1.5, 1);
    });
    // Kite, string and tail are one moving piece: it stirs in the wind, and it can leave the lamp when the ending starts.
    b.mover('kite', [0, 0, 0], { k: 'swing', axis: [0, 0, 1], amp: 0.03, period: 5.5, pivot: [0.1, 4.3, 0] }, () => {
    const H = 3.5, k: V3 = [-0.5, 2.62, 0.16], tilt: V3 = [-9, 7, 13];
    b.at(k, tilt, () => {
      b.light([0, 0.3, 1.6], 0xffd9b0, 0.01, 0.16);
      for (const p of kiteParts(H)) b.mesh(p.geom, p.mat, mat4(), { tint: p.tint, detail: p.kind === 'seam' || p.kind === 'knot' });
    });
    // String: from the kite round the neck of the lamp, then away down the moon.
    b.tube([[-0.36, 3.12, 0.02], [-0.12, 3.75, -0.02], [0.1, 4.25, 0.1], [0.05, 4.3, -0.26], [-0.08, 4.36, -0.02], [0.18, 4.42, 0.06], [0.16, 4.36, -0.2], [0.02, 4.2, -0.12], [0.3, 3.2, -0.2], [0.55, 1.6, -0.1], [0.75, 0.5, 0.1], [1.1, 0.1, 0.3]], 0.014, 'cloth', { tint: 0xe2362c, solid: false, segs: 4 });
    // Tail: it hangs from the kite, then lies down over the ground.
    const t0 = new Array(9).fill(0).map((_, i): V3 => { const f = i / 8; return [-0.95 - 2.1 * f, 0.66 - 0.6 * Math.min(1, f * 2.0) - 0.75 * f * f, 0.45 + 0.5 * Math.sin(f * 6) + 0.2 * f]; });
    b.tube([[-0.92, 0.72, 0.42], ...t0], 0.012, 'cloth', { tint: 0xf6e6c4, solid: false, segs: 4 });
    t0.forEach((p, i) => { b.at([p[0], p[1] + 0.03, p[2]], [i < 3 ? 0 : -60, i * 50, i * 23], () => { for (const q of kiteBow(0.3)) b.mesh(q.geom, q.mat, mat4(), { tint: q.kind === 'panel' ? KITE_BOW_TINTS[i % 3] : q.tint, detail: true }); }); });
    });
  });
}
