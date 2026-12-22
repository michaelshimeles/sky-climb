import { beforeAll, describe, expect, it } from 'vitest';
import type { WorldDef } from '../src/shared/types.ts';
import { buildWorld, FINISH, SECTIONS } from '../src/world/index.ts';
import { MATERIALS } from '../src/world/materials.ts';

let def: WorldDef;
beforeAll(async () => { def = await buildWorld(); });
const near = (a: readonly number[], b: readonly number[], d: number) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!) < d;

describe('the tower', () => {
  it('has a route through every section, ending at the finish', () => {
    SECTIONS.forEach((s, i) => {
      const start = def.routeStart[s.id]!;
      const end = def.routeStart[SECTIONS[i + 1]?.id ?? ''] ?? def.route.length;
      expect(end - start, `${s.id} has too few steps`).toBeGreaterThan(30);
      const last = def.route[end - 1]!;
      expect(last.on, `${s.id} must end on solid ground`).toBeUndefined();
      expect(near(last.p, SECTIONS[i + 1]?.entry ?? FINISH, 1.6), `${s.id} ends at ${last.p.join()}`).toBe(true);
    });
  });

  it('builds the same world every time', async () => {
    const again = await buildWorld();
    const print = (d: WorldDef) => JSON.stringify([d.colliders.map((c) => [c.p, c.q, c.surface, c.bounce]), d.movers.map((m) => [m.id, m.p, m.q, m.motion]), d.route, d.visuals.length]);
    expect(print(again)).toBe(print(def));
  });

  it('uses finite numbers and known materials only', () => {
    for (const c of def.colliders) expect([...c.p, ...c.q].every(Number.isFinite)).toBe(true);
    for (const v of [...def.visuals, ...def.movers.flatMap((m) => m.visuals)]) {
      expect(v.mat in MATERIALS, v.mat).toBe(true);
      expect(v.m.elements.every(Number.isFinite)).toBe(true);
    }
  });

  it('keeps every moving piece on a schedule of its own time only', () => {
    for (const m of def.movers) expect(JSON.stringify(m.motion)).not.toMatch(/null/);
    expect(new Set(def.movers.map((m) => m.id)).size).toBe(def.movers.length);
  });
});
