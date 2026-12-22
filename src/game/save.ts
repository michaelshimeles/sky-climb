import { NET } from '../shared/constants.ts';
import type { V3 } from '../shared/types.ts';
import type { PlayerState } from '../sim/controller.ts';
import { DEFAULT_SETTINGS, type Settings } from './contracts.ts';

/**
 * The original does not save: quit, and the next climb starts on the ground. This game keeps that rule. A browser tab can also vanish by
 * accident, though, so a run that was not quit on purpose can be picked up again for a while. There are still no checkpoints: what is
 * stored is only ever the current position, falls included.
 */
export interface RunSave {
  /** `moverId` and `onMover` say which moving piece the player was on, and where on it. */
  state: PlayerState & { moverId?: string | null; onMover?: V3 };
  /** World time of the solo clock, so moving pieces continue where they were. */
  worldTime: number;
  seconds: number;
  best: number;
  falls: number;
  lost: number;
  jumps: number;
  heard: string[];
  room: string | null;
  savedAt: number;
}

const RUN = 'skyclimb.runs', SETTINGS = 'skyclimb.settings';
const read = <T>(k: string): T | null => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : null; } catch { return null; } };
const write = (k: string, v: unknown): void => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private window: the run lives in memory only */ } };

export function parseRun(json: string | null): RunSave | null {
  if (!json) return null;
  try { const r = JSON.parse(json) as RunSave; return validRun(r) ? r : null; } catch { return null; }
}
export function validRun(r: RunSave | null, now = Date.now()): r is RunSave {
  return !!r && !!r.state && [r.state.x, r.state.y, r.state.z, r.seconds].every(Number.isFinite) && now - r.savedAt < NET.resumeWindowMs && r.savedAt <= now + 60_000;
}
/**
 * Two tabs of one browser are two climbers, so each tab keeps a run of its own. A run left behind by a tab that closed or crashed can be picked
 * up by the next one; a run that another tab is still climbing cannot, or it would work as a checkpoint.
 */
const BEAT = 'skyclimb.beat.', TAB = 'skyclimb.tab';
type Runs = Record<string, RunSave>;
interface Beat { at: number; hidden: boolean }
let memoryTab: string | null = null;

const store = (): Storage | null => { try { return localStorage; } catch { return null; } };
/** Whether the tab that owns a run is still open. Browsers slow the timers of hidden tabs down to one a minute. */
function alive(tab: string, now = Date.now()): boolean {
  const b = read<Beat>(BEAT + tab);
  return !!b && now - b.at < (b.hidden ? 75_000 : 5_000);
}
/** This tab's id. A duplicated tab starts with a copy of the first one's, notices that it is in use, and takes a new one. */
export function tabId(): string {
  if (memoryTab) return memoryTab;
  let id: string | null = null;
  try { id = sessionStorage.getItem(TAB); } catch { /* blocked */ }
  if (!id || alive(id)) id = Math.random().toString(36).slice(2, 12);
  try { sessionStorage.setItem(TAB, id); } catch { /* blocked */ }
  return (memoryTab = id);
}
/** Keeps telling other tabs that this one is open. Call once per page. */
export function keepAlive(): void {
  const key = BEAT + tabId();
  // A closing page still gets a visibility event after pagehide. It must not look alive again, or a refresh would take itself for a second tab.
  let gone = false;
  const beat = () => { if (!gone) write(key, { at: Date.now(), hidden: document.hidden } satisfies Beat); };
  beat();
  setInterval(beat, 2000);
  document.addEventListener('visibilitychange', beat);
  window.addEventListener('pageshow', () => { gone = false; beat(); });
  window.addEventListener('pagehide', () => { gone = true; try { store()?.removeItem(key); } catch { /* nothing to remove */ } });
}

const runs = (): Runs => Object.fromEntries(Object.entries(read<Runs>(RUN) ?? {}).filter(([, r]) => validRun(r)));
/** The run this tab may carry on: its own, or else the newest one whose tab is gone. */
function mine(): [string, RunSave] | null {
  const all = runs(), own = all[tabId()];
  if (own) return [tabId(), own];
  return Object.entries(all).filter(([t]) => !alive(t)).sort((x, y) => y[1].savedAt - x[1].savedAt)[0] ?? null;
}
export const loadRun = (): RunSave | null => mine()?.[1] ?? null;
/** Takes the run on offer out of the shared list, so that nobody else can carry it on too. */
export function takeRun(): RunSave | null {
  const m = mine();
  if (!m) return null;
  const all = runs();
  delete all[m[0]];
  all[tabId()] = m[1];
  write(RUN, all);
  return m[1];
}
export const saveRun = (r: RunSave): void => write(RUN, { ...runs(), [tabId()]: r });
/** Ends the run this tab has or was offered. Runs of other open tabs stay. */
export function clearRun(): void {
  const all = runs(), m = mine();
  delete all[tabId()];
  if (m) delete all[m[0]];
  write(RUN, all);
}
/** For tests: behave like a page that was just opened. */
export const forgetTab = (): void => { memoryTab = null; };

export const loadSettings = (): Settings => ({ ...DEFAULT_SETTINGS, ...(read<Partial<Settings>>(SETTINGS) ?? {}) });
export const saveSettings = (s: Settings): void => write(SETTINGS, s);
