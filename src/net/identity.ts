import { NET } from '../shared/constants.ts';
import { TOKEN } from './protocol.ts';

export type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
interface Entry {
  token: string;
  /** Wall-clock time in ms at which the room's clock read zero, to bring back a room after a refresh and a server restart. */
  epoch: number;
  seen: number;
}
const ROOMS = 'skyclimb.rooms', TAB = 'skyclimb.tab.';

export const newToken = (): string => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');

/**
 * Who this browser is in each room. The first tab in a room keeps its token in localStorage, so closing and opening the page again finds the
 * same climber. A second tab gets a token of its own, kept in sessionStorage, which belongs to one tab.
 */
export class Identity {
  constructor(private readonly local: Store | null, private readonly session: Store | null) {}

  private all(): Record<string, Entry> {
    try {
      const r = JSON.parse(this.local?.getItem(ROOMS) ?? '{}') as Record<string, Entry>, now = Date.now();
      return Object.fromEntries(Object.entries(r).filter(([, e]) => e && TOKEN.test(e.token) && now - e.seen < NET.resumeWindowMs));
    } catch { return {}; }
  }
  private write(r: Record<string, Entry>): void { try { this.local?.setItem(ROOMS, JSON.stringify(r)); } catch { /* private window: this tab only */ } }

  /** Token to join with, and the room's clock if this browser was there a short while ago. */
  recall(room: string): { token: string; clock: number | null } {
    let tab: string | null = null;
    try { tab = this.session?.getItem(TAB + room) ?? null; } catch { /* blocked */ }
    const e = this.all()[room];
    const token = tab && TOKEN.test(tab) ? tab : (e?.token ?? newToken());
    return { token, clock: e && Number.isFinite(e.epoch) ? Math.max(0, (Date.now() - e.epoch) / 1000) : null };
  }
  /** The token this browser holds for a room, or null if it was never there. */
  known(room: string): string | null {
    try { const t = this.session?.getItem(TAB + room); if (t && TOKEN.test(t)) return t; } catch { /* blocked */ }
    return this.all()[room]?.token ?? null;
  }
  /** Called on joining and every few seconds after. `mine` is false for a second tab, which must not take over the first one's place. */
  remember(room: string, token: string, clock: number, mine: boolean): void {
    try { this.session?.setItem(TAB + room, token); } catch { /* blocked */ }
    const r = this.all(), now = Date.now();
    if (mine && (!r[room] || r[room].token === token)) r[room] = { token, epoch: now - clock * 1000, seen: now };
    this.write(r);
  }
  forget(room: string, token: string): void {
    try { this.session?.removeItem(TAB + room); } catch { /* blocked */ }
    const r = this.all();
    if (r[room]?.token === token) delete r[room];
    this.write(r);
  }
}
