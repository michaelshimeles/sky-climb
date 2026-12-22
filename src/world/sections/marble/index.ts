// Marble Garden, 605 to 705 m: a formal garden of the gods, broken up and floating in golden light.
import type { Builder } from '../../builder.ts';
import { beasts } from './beasts.ts';
import { colossus } from './colossus.ts';
import { garden } from './garden.ts';
import { heights } from './heights.ts';
import { scenery } from './scenery.ts';
import { water } from './water.ts';

export function build(b: Builder): void {
  garden(b);
  beasts(b);
  water(b);
  colossus(b);
  heights(b);
  scenery(b);
}
