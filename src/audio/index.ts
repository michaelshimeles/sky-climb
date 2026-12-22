import type { AudioView } from '../game/contracts.ts';
/** Stand-in until sound lands. */
export function createAudio(): AudioView {
  return { unlock() {}, update() {}, event() {}, say: () => null, narrate: () => null, apply() {}, pause() {}, ui() {} };
}
