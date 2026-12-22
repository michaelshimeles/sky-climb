import { describe, expect, it } from 'vitest';
import { NET } from '../src/shared/constants.ts';
import { parseRun, validRun, type RunSave } from '../src/game/save.ts';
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
