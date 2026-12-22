import type { Builder } from '../../builder.ts';
import { upsideDownBlock } from './block.ts';
import { corner } from './corner.ts';
import { floorFront, houses } from './houses.ts';
import { overTheRoofs } from './roofs.ts';
import { roundabout } from './roundabout.ts';
import { uprightRoad, waterMain, zebra } from './road.ts';

export function build(b: Builder): void {
  const entry = b.section.y0;
  zebra(b, [34, entry, 16], [16.6, 400.5, 40.6]);
  uprightRoad(b);
  waterMain(b);
  floorFront(b);
  houses(b);
  corner(b);
  upsideDownBlock(b);
  overTheRoofs(b);
  roundabout(b);
}
