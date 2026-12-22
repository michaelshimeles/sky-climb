import type { V3 } from '../../../shared/types.ts';
import type { Builder } from '../../builder.ts';
import { polar, ring } from '../street/kit.ts';

/** Radius of the route at each angle: wide at both ends, close to the axis in the middle. */
const R: [number, number][] = [[284.74, 39.29], [349, 32], [378, 29], [413, 25.5], [466, 26], [565, 21], [607, 22], [667, 22], [729, 25], [782, 29], [838, 35], [894, 38.21]];
export const radiusAt = (a: number): number => {
  let i = 0; while (i < R.length - 2 && a > R[i + 1]![0]) i++;
  const [a0, r0] = R[i]!, [a1, r1] = R[i + 1]!, f = Math.min(1, Math.max(0, (a - a0) / (a1 - a0)));
  return r0 + (r1 - r0) * f;
};
/** Walks round the tower: `go` moves on by metres, `at` builds in the ring frame of the current place (+z along the climb, +x outward). */
export class Track {
  a = 284.74;
  constructor(readonly b: Builder) {}
  go(d: number): this { this.a += d / radiusAt(this.a + d / 60 * 57.3 / 2) * 57.2958; return this; }
  at(y: number, fn: () => void, turn = 0, dx = 0): void { ring(this.b, this.a, radiusAt(this.a) + dx, y, fn, turn); }
  p(y: number, dx = 0): V3 { return polar(this.a, radiusAt(this.a) + dx, y); }
}
