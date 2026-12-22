// The Escapement: inside the clock that runs the sky.
import type { Builder } from '../../builder.ts';
import { SECTIONS } from '../../index.ts';
import { face, keeper } from './face.ts';
import { C } from './parts.ts';
import { bells, dials, fusee } from './strike.ts';
import { centre, train } from './train.ts';
import { balance, watch } from './watch.ts';
import { barrel, cuckoo, weights } from './weights.ts';
import { step5, wheel } from './wheel.ts';

export function build(b: Builder): void {
  weights(b);
  barrel(b);
  cuckoo(b);
  train(b);
  centre(b);
  step5(b);
  wheel(b);
  bells(b);
  dials(b);
  fusee(b);
  watch(b);
  balance(b);
  face(b);
  keeper(b);
  const end = SECTIONS.find((s) => s.id === 'quiet')!.entry;
  b.slab(end, [4, 0.5, 4], 'marble', { tint: 0xe6dcf4, rot: 32 });
  b.at(end, 32, () => { for (const x of [-1.6, 1.6]) for (const z of [-1.6, 1.6]) b.disc([x, 0.015, z], 0.16, 0.05, 'brass', { tint: C.brassLight, detail: true }); });
  b.way(end);
}
