// Night Fair, 705 to 805 m: a travelling carnival that never came down.
import type { Builder } from '../../builder.ts';
import { high } from './high.ts';
import { low } from './low.ts';
import { scenery } from './scenery.ts';

export function build(b: Builder): void {
  low(b);
  high(b);
  scenery(b);
}
