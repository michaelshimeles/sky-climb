import { NET } from '../shared/constants.ts';
import type { PlayerState } from '../sim/controller.ts';
import { DEFAULT_SETTINGS, type Settings } from './contracts.ts';

/**
 * The original does not save: quit, and the next climb starts on the ground. This game keeps that rule. A browser tab can also vanish by
 * accident, though, so a run that was not quit on purpose can be picked up again for a while. There are still no checkpoints: what is
 * stored is only ever the current position, falls included.
 */
export interface RunSave {
  state: PlayerState;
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

const RUN = 'skyclimb.run', SETTINGS = 'skyclimb.settings';
const read = <T>(k: string): T | null => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : null; } catch { return null; } };
const write = (k: string, v: unknown): void => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private window: the run lives in memory only */ } };

export function parseRun(json: string | null): RunSave | null {
  if (!json) return null;
  try { const r = JSON.parse(json) as RunSave; return validRun(r) ? r : null; } catch { return null; }
}
export function validRun(r: RunSave | null, now = Date.now()): r is RunSave {
  return !!r && !!r.state && [r.state.x, r.state.y, r.state.z, r.seconds].every(Number.isFinite) && now - r.savedAt < NET.resumeWindowMs && r.savedAt <= now + 60_000;
}
export const loadRun = (): RunSave | null => { const r = read<RunSave>(RUN); return validRun(r) ? r : null; };
export const saveRun = (r: RunSave): void => write(RUN, r);
export const clearRun = (): void => { try { localStorage.removeItem(RUN); } catch { /* nothing stored */ } };

export const loadSettings = (): Settings => ({ ...DEFAULT_SETTINGS, ...(read<Partial<Settings>>(SETTINGS) ?? {}) });
export const saveSettings = (s: Settings): void => write(SETTINGS, s);
