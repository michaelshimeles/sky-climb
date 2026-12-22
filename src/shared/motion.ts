import { Quaternion, Vector3 } from 'three';
import type { Motion, Q4, V3 } from './types.ts';

const TAU = Math.PI * 2;
const qTmp = new Quaternion();
const vTmp = new Vector3();
const vTmp2 = new Vector3();

export interface Pose {
  p: Vector3;
  q: Quaternion;
}
export const newPose = (): Pose => ({ p: new Vector3(), q: new Quaternion() });

const smooth = (x: number) => x * x * (3 - 2 * x);
/** Positive fraction of `t / period`, kept in double precision so hour-long sessions stay in step. */
const cycle = (t: number, period: number, phase = 0) => {
  const c = t / period + phase;
  return c - Math.floor(c);
};

function apply(m: Motion, t: number, out: Pose): void {
  switch (m.k) {
    case 'path': {
      const n = m.pts.length;
      if (n < 2) return;
      const legs = m.loop ? n : (n - 1) * 2;
      const c = cycle(t, m.period, m.phase) * legs;
      const leg = Math.min(legs - 1, Math.floor(c));
      const hold = m.hold ?? 0;
      const f = smooth(Math.min(1, Math.max(0, (c - leg) / Math.max(1e-6, 1 - hold))));
      const at = (i: number) => (m.loop ? i % n : i < n ? i : 2 * (n - 1) - i);
      const a = m.pts[at(leg)]!;
      const b = m.pts[at(leg + 1)]!;
      out.p.x += a[0] + (b[0] - a[0]) * f;
      out.p.y += a[1] + (b[1] - a[1]) * f;
      out.p.z += a[2] + (b[2] - a[2]) * f;
      return;
    }
    case 'spin': {
      const c = cycle(t, Math.abs(m.period), m.phase) * TAU * Math.sign(m.period);
      out.q.multiply(qTmp.setFromAxisAngle(vTmp.set(...m.axis), c));
      return;
    }
    case 'swing': {
      const a = Math.sin(cycle(t, m.period, m.phase) * TAU) * m.amp;
      qTmp.setFromAxisAngle(vTmp.set(...m.axis), a);
      if (m.pivot) {
        // Rotate about the pivot: p' = pivot + R * (0 - pivot)
        vTmp2.set(-m.pivot[0], -m.pivot[1], -m.pivot[2]).applyQuaternion(qTmp);
        out.p.x += m.pivot[0] + vTmp2.x;
        out.p.y += m.pivot[1] + vTmp2.y;
        out.p.z += m.pivot[2] + vTmp2.z;
      }
      out.q.multiply(qTmp);
      return;
    }
    case 'bob': {
      const s = Math.sin(cycle(t, m.period, m.phase) * TAU);
      out.p.x += m.amp[0] * s;
      out.p.y += m.amp[1] * s;
      out.p.z += m.amp[2] * s;
      return;
    }
    case 'orbit': {
      const a = cycle(t, Math.abs(m.period), m.phase) * TAU * Math.sign(m.period);
      const c = Math.cos(a) * m.radius;
      const s = Math.sin(a) * m.radius;
      if (m.axis === 'y') { out.p.x += c; out.p.z += s; }
      else if (m.axis === 'x') { out.p.y += c; out.p.z += s; }
      else { out.p.x += c; out.p.y += s; }
      return;
    }
    case 'all':
      for (const part of m.of) apply(part, t, out);
  }
}

const base = new Quaternion();
/** World pose of a moving piece at time `t`. Offsets are in the piece's parent (world) axes rotated by its base rotation. */
export function moverPose(p: V3, q: Q4, motion: Motion, t: number, out: Pose): Pose {
  out.p.set(0, 0, 0);
  out.q.identity();
  apply(motion, t, out);
  base.set(q[0], q[1], q[2], q[3]);
  out.p.applyQuaternion(base);
  out.p.x += p[0];
  out.p.y += p[1];
  out.p.z += p[2];
  out.q.premultiply(base);
  return out;
}
