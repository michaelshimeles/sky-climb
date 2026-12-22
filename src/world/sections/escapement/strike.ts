// Upper third: the bells and their hammer, a flat dial with sweeping hands, the fan fly, and the little chain.
import { TorusGeometry } from 'three';
import type { V3 } from '../../../shared/types.ts';
import type { Builder } from '../../builder.ts';
import { bell, C, chain, chainPlate, cock, dial, gear, hand, lamp, lathe, mat4, mid, once, out, P, pillar, RAD, rings, screwRing, shaft, spinY, toward } from './parts.ts';
import { cog } from './weights.ts';

export function bells(b: Builder): void {
  const b1 = P(322.8, 43.6, 880.7), b2 = P(328.8, 45.7, 882.3), b3 = P(334.4, 47.6, 883.9);
  bell(b, b1, 2.7, C.brass); b.way(b1);
  bell(b, b2, 2.3, C.brassLight); b.way(b2);
  bell(b, b3, 2.0, C.brass); b.way(b3);
  // Lamp rail behind the bells.
  const q0 = P(320, 52, 888.6), q1 = P(338, 54.6, 889.6);
  b.plank(q0, q1, 0.8, 0.9, 'beam', { solid: false });
  for (const f of [0.18, 0.5, 0.82]) { const p = mid(q0, q1, f); chain(b, [p[0], p[1] - 0.9, p[2]], [p[0], p[1] - 3.4, p[2]], 0.08, C.brass); lamp(b, [p[0], p[1] - 3.8, p[2]], 0.34, 1); }

  // A shelf that catches falls from the bells and from the anchor, with a way back up.
  const net = P(329, 44.5, 870.6);
  b.at([net[0], net[1] - 0.4, net[2]], 0, () => {
    gear(b, { n: 26, r: 6.0, t: 0.8, axis: 'y', win: [[1.6, 2.6, 6, 0.6]] }, 'brass', C.brassDark);
    rings(b, 'y', [5.0, 3.2, 1.2], 0.8, C.brassLight, 0.06); screwRing(b, 'y', 4.1, 8, 0.8, 0.2);
    shaft(b, [0, -0.4, 0], [0, -7, 0], 0.4, C.steel, 3, false);
  });
  const back: V3[] = [P(320.8, 47.4, 872.7), P(318.2, 45.6, 874.8), P(316.0, 46.0, 876.9)];
  back.forEach((p, i) => cock(b, p, 2.2, 1.8, out(318 + i * 20), { tint: C.brassDark }));

  // The hour bell and its hammer. The hammer lifts whoever stands on it.
  const HA = 341.5, big = P(HA, 48.6, 881.6);
  bell(b, big, 4.6, C.brass);
  const shelf = P(338.3, 48.5, 883.35);
  cock(b, shelf, 2.6, 2.0, out(338.3) + 90);
  b.box(P(338.3, 51.2, 883), [0.4, 0.4, 5], 'brass', { rot: out(338.3), tint: C.brassDark, solid: false });
  b.way(shelf, { tol: 0.5 });
  lamp(b, P(337.6, 49.4, 883.35), 0.16, 0.6, 0.8);
  const arm = 8.2, pv = P(HA, 48.6 + arm, 885.02);
  const hammer = b.mover('hammer', pv, { k: 'swing', axis: [1, 0, 0], amp: 0.205, period: 7 }, () => {
    b.plank([0, -0.1, 1.6], [0, -0.1, -arm + 0.6], 0.42, 0.4, 'steel', { tint: C.blue });
    b.shape(lathe([[0, -1.3], [0.8, -1.3], [1.1, -1.1], [1.1, -0.5], [1.3, -0.35], [1.3, -0.1], [1.2, 0], [0, 0]], 32), [0, 0, -arm], 'brass', { tint: C.brassLight, collide: 'hull', surface: 'metal' });
    b.mesh(once('hr', () => new TorusGeometry(0.9, 0.04, 3, 24)), 'brass', mat4([0, 0, -arm], [90, 0, 0], [1, 1, 0.5]), { tint: C.brassDark });
    b.ball([0, -0.1, 1.8], 0.75, 'brass', { tint: C.brassDark, solid: false, segs: 12 });
    b.rod([-1.1, 0, 0], [1.1, 0, 0], 0.32, 'brass', { tint: C.brass, solid: false });
  }, out(HA));
  b.at(pv, out(HA), () => { for (const s of [-1, 1]) pillar(b, [s * 1.3, -8, 0], 8.5, 0.3); });
  b.way([0, 0, -arm], { on: hammer, tol: 0.8, via: 'walk' });
}

export function dials(b: Builder): void {
  const c = P(352.8, 45, 886.6), R = 6;
  dial(b, c, R, 40, { lit: true });
  for (const d of [30, 150, 270]) lamp(b, [c[0] + Math.cos(d * RAD) * R, c[1], c[2] + Math.sin(d * RAD) * R], 0.17, 0.7, 0.7);
  pillar(b, [c[0], c[1] - 9, c[2]], 8, 0.45, C.brass, false);
  b.mover('hands', c, spinY(-26), () => {
    hand(b, 0.24, 5.2, 0.42, 0.24, 1.3, C.blue);
    b.disc([0, 0.62, 0], 0.55, 0.62, 'brass', { tint: C.brassLight });
    b.disc([0, 0.66, 0], 0.24, 0.1, 'steel', { tint: C.blue, solid: false });
  });
  b.mover('hour-hand', c, spinY(-60, 0.4), () => hand(b, 0.02, 3.5, 0.6, 0.2, 1.0, C.blue));
  b.way(P(348.2, 46.4, 886.6), { tol: 0.8 });
  b.way(P(357, 41.2, 886.6), { tol: 0.8 });

  const pin = P(361.2, 37, 888.0);
  cog(b, pin, 1.5, 12, { staff: 6, tint: C.brassLight });
  b.way(pin);
  lamp(b, P(362.6, 38.2, 888.0), 0.16, 0.6, 0.8);

  // Fan fly: the brake of the striking train. Four arms, so one is always close.
  const f = P(371.6, 29.6, 889.1), L = 6.2;
  const fly = b.mover('fly', f, spinY(26), () => {
    b.disc([0, 0, 0], 1.5, 0.5, 'brass', { tint: C.brass });
    b.mesh(once('fr', () => new TorusGeometry(1.2, 0.05, 3, 24)), 'brass', mat4([0, 0, 0], [90, 0, 0]), { tint: C.brassLight });
    b.disc([0, 0.05, 0], 0.3, 0.1, 'steel', { tint: C.blue, solid: false });
    for (const q of [45, 225]) lamp(b, [Math.cos(q * RAD) * 1.3, 0, Math.sin(q * RAD) * 1.3], 0.14, 0.6, 0.6);
    for (let i = 0; i < 4; i++) b.at([0, 0, 0], i * 90, () => {
      b.slab([L / 2 + 0.6, 0, 0], [L - 1.2, 0.26, 0.85], 'steel', { tint: C.blue, chamfer: 0.05 });
      b.disc([L, 0, 0], 0.75, 0.3, 'brass', { tint: C.brass });
      b.box([L - 1.3, -1.35, 0], [2.6, 2.2, 0.1], 'steel', { tint: C.blueLight, chamfer: 0.02 });
      for (const y of [-0.45, -2.25]) b.box([L - 1.3, y, 0], [2.75, 0.12, 0.2], 'brass', { tint: C.brass, solid: false });
      b.box([L / 2 + 0.4, 0.012, 0], [3.4, 0.03, 0.12], 'porcelain', { tint: C.ivory, solid: false, chamfer: 0 });
    });
    shaft(b, [0, -0.5, 0], [0, -6, 0], 0.35, C.steel, 3, false);
    gear(b, { n: 9, r: 0.9, t: 1.4, axis: 'y' }, 'steel', C.steel, { p: [0, -4.4, 0], solid: false });
  });
  b.way([0, 0, 0], { on: fly, tol: 0.9 });
  const rest = P(386.2, 24.4, 889.9);
  cock(b, rest, 3.6, 2.8, out(386.2) + 90, { jewel: true });
  lamp(b, P(384.2, 25.4, 889.9), 0.2, 0.8, 1.1);
  b.way(rest);
}

/** The watch chain: a walkway of figure-of-eight plates, sagging across the open middle. */
export function fusee(b: Builder): V3 {
  const N = 9, a0 = 391.5, a1 = 440.2, at = (f: number): V3 => { const p = P(a0 + (a1 - a0) * f, 24.4 + 1.6 * f, 890.3 + 4.4 * f); p[1] -= 1.5 * 4 * f * (1 - f) * 0.45; return p; };
  for (let i = 0; i < N; i++) {
    const p = at(i / N), q = at((i + 1) / N), len = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    const m = mid(p, q); m[1] += i % 2 ? 0.2 : 0;
    const yaw = toward(p, q), pitch = -Math.atan2(q[1] - p[1], Math.hypot(q[0] - p[0], q[2] - p[2])) / RAD;
    chainPlate(b, m, len + 0.95, 1.0, [pitch, yaw, 0], i % 2 ? 0x93a5cf : C.blue);
    if (i % 2) b.at(m, [pitch, yaw, 0], () => lamp(b, [0.62, -0.1, 0], 0.13, 0.55, 0.35));
  }
  for (const f of [0.02, 0.25, 0.5, 0.75, 0.98]) { const p = at(f); b.way([p[0], p[1] + 0.12, p[2]], { tol: 0.6 }); }
  return at(1);
}
