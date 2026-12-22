import type { NetView } from '../game/contracts.ts';
/** Stand-in until multiplayer lands. */
export function createNet(): NetView {
  return { status: 'offline', room: null, create: async () => { throw new Error('Rooms are not ready yet'); }, join: async () => { throw new Error('Rooms are not ready yet'); }, leave() {}, worldTime: () => null, send() {}, sendFinished() {}, remotes: () => [], onEvent: () => {} };
}
