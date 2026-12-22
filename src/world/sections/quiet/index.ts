// The Far Quiet: space, stillness and very little to hold on to. Then a small moon, and the kite.
import type { Builder } from '../../builder.ts';
import { lower } from './lower.ts';
import { moon } from './moon.ts';
import { upper } from './upper.ts';

export function build(b: Builder): void {
  lower(b);
  upper(b);
  moon(b);
}
