import type { Builder } from '../../builder.ts';
import { bedroom, sewing } from './bedroom.ts';
import { clock, planes } from './clock.ts';
import { doorstep, gallery, mobile, record, shelfOfNoise, toys, typewriter } from './desk.ts';
import { attic } from './floor.ts';
import { parlour } from './parlour.ts';
import { rafters } from './rafters.ts';
import { Track } from './track.ts';

export function build(b: Builder): void {
  const t = new Track(b);
  parlour(b, t);
  planes(b, t);
  clock(b, t);
  sewing(b, t);
  bedroom(b, t);
  mobile(b, t);
  shelfOfNoise(b, t);
  typewriter(b, t);
  gallery(b, t);
  record(b, t);
  toys(b, t);
  doorstep(b);
  rafters(b);
  attic(b);
}
