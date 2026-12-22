import { beforeEach, describe, expect, it } from 'vitest';
import { NET } from '../src/shared/constants.ts';
import { clearRun, forgetTab, loadRun, parseRun, saveRun, tabId, takeRun, validRun, type RunSave } from '../src/game/save.ts';
import { newPlayer } from '../src/sim/controller.ts';

const run = (over: Partial<RunSave> = {}): RunSave => ({ state: newPlayer([1, 342, 3]), worldTime: 900, seconds: 850, best: 360, falls: 4, lost: 210, jumps: 300, heard: ['a'], room: null, savedAt: Date.now(), ...over });

describe('interrupted runs', () => {
  it('comes back with the exact height after a refresh', () => { expect(parseRun(JSON.stringify(run()))!.state.y).toBe(342); });
  it('expires after the resume window', () => { expect(validRun(run({ savedAt: Date.now() - NET.resumeWindowMs - 1 }))).toBe(false); });
  it('refuses broken or hostile data', () => {
    expect(parseRun('{')).toBeNull(); expect(parseRun('null')).toBeNull(); expect(parseRun('{"state":{}}')).toBeNull();
    expect(parseRun(JSON.stringify(run({ state: { ...newPlayer([0, 0, 0]), y: null as unknown as number } })))).toBeNull();
    expect(validRun(run({ savedAt: Date.now() + 1e9 }))).toBe(false);
  });
});

describe('several tabs of one browser', () => {
  const shelf = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, String(v)), removeItem: (k: string) => void m.delete(k) }; };
  let tabs: Record<string, ReturnType<typeof shelf>>;
  const g = globalThis as unknown as { localStorage: unknown; sessionStorage: unknown };
  /** Everything after this happens in tab `t`. */
  const inTab = (t: string) => { tabs[t] ??= shelf(); g.sessionStorage = tabs[t]; forgetTab(); (g.localStorage as ReturnType<typeof shelf>).removeItem(`skyclimb.beat.${tabs[t].getItem('skyclimb.tab')}`); const id = tabId(); beat(id); return id; };
  const beat = (id: string, ago = 0) => (g.localStorage as ReturnType<typeof shelf>).setItem(`skyclimb.beat.${id}`, JSON.stringify({ at: Date.now() - ago, hidden: false }));
  const at = (y: number, ago = 0) => run({ state: newPlayer([0, y, 0]), savedAt: Date.now() - ago });
  beforeEach(() => { tabs = {}; g.localStorage = shelf(); });

  it('does not hand out a run that another open tab is climbing', () => { inTab('a'); saveRun(at(500)); inTab('b'); expect(loadRun()).toBeNull(); });
  it('hands over a run whose tab is gone, once', () => {
    const a = inTab('a'); saveRun(at(500)); beat(a, 60_000);
    inTab('b'); expect(loadRun()!.state.y).toBe(500); expect(takeRun()!.state.y).toBe(500);
    inTab('c'); expect(loadRun()).toBeNull();
  });
  it('quitting one tab leaves the other alone and starts on the ground', () => {
    inTab('b'); saveRun(at(200)); inTab('a'); saveRun(at(500)); clearRun(); expect(loadRun()).toBeNull(); inTab('b'); expect(loadRun()!.state.y).toBe(200);
  });
  it('a crash does not lose height to a second tab that is lower', () => {
    const a = inTab('a'); saveRun(at(500, 5000)); inTab('b'); saveRun(at(10)); beat(a, 60_000); inTab('a'); expect(loadRun()!.state.y).toBe(500);
  });
  it('gives a duplicated tab its own identity', () => { const a = inTab('a'); tabs.copy = shelf(); tabs.copy.setItem('skyclimb.tab', a); g.sessionStorage = tabs.copy; forgetTab(); expect(tabId()).not.toBe(a); });
});
