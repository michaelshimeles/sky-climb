// Tin Town, 0 to 95 m: a hillside neighbourhood that starts to come loose.
import type { Builder } from '../../builder.ts';
import { ground } from './ground.ts';
import { merged } from './prefab.ts';
import { route } from './route.ts';

export function build(b: Builder): void {
  merged(b, (g) => { ground(g); route(g); });
}
