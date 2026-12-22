import { beforeAll, describe, expect, it } from 'vitest';
import { MOVE, REACH, TICK } from '../src/shared/constants.ts';
import type { InputState, Motion, SimEvent, V3, WorldDef } from '../src/shared/types.ts';
import { Controller, newPlayer, type PlayerState } from '../src/sim/controller.ts';
import { initPhysics, PhysWorld, toLocal } from '../src/sim/physics.ts';
import { Builder } from '../src/world/builder.ts';

const IDLE: InputState = { x: 0, z: 0, yaw: 0, jump: false, sprint: false, walk: false, crouch: false, slow: false };
const FWD: InputState = { ...IDLE, z: 1 };

function gym(build: (b: Builder) => void) {
  const def: WorldDef = {
    sections: [], colliders: [], visuals: [], models: [], movers: [], lights: [], triggers: [], route: [], routeStart: {},
    spawn: { p: [0, 0, 0], yaw: 0 }, finish: { p: [0, 0, 0], r: 1 },
  };
  build(new Builder(def, { id: 'gym', title: 'Gym', y0: 0, y1: 10 }));
  const phys = new PhysWorld(def);
  const ctrl = new Controller(phys);
  let t = 0;
  const run = (s: PlayerState, inp: InputState | ((s: PlayerState, k: number) => InputState), ticks: number, until?: (s: PlayerState) => boolean) => {
    for (let k = 0; k < ticks; k++) {
      const i = typeof inp === 'function' ? inp(s, k) : inp;
      t += TICK;
      phys.setTime(t);
      ctrl.step(s, i);
      if (until?.(s)) return k + 1;
    }
    return ticks;
  };
  const spawn = (p: V3) => { const s = newPlayer(p); run(s, IDLE, 20); return s; };
  return { phys, ctrl, run, spawn, events: ctrl.events, time: () => t };
}
const floor = (b: Builder) => b.slab([0, 0, 0], [60, 1, 60], 'concrete');

beforeAll(() => initPhysics());

describe('running and jumping', () => {
  it('reaches run and sprint speed quickly and stops quickly', () => {
    const g = gym(floor); const s = g.spawn([0, 0.1, 20]);
    g.run(s, FWD, 20); expect(Math.hypot(s.vx, s.vz)).toBeCloseTo(MOVE.run, 1);
    g.run(s, { ...FWD, sprint: true }, 20); expect(-s.vz).toBeCloseTo(MOVE.sprint, 1);
    g.run(s, IDLE, 14); expect(Math.hypot(s.vx, s.vz)).toBeLessThan(0.1);
    expect(s.y).toBeCloseTo(0, 1);
  });

  it('jumps to the documented height', () => {
    const g = gym(floor); const s = g.spawn([0, 0.1, 0]); const y0 = s.y; let top = 0;
    g.run(s, (p, k) => { top = Math.max(top, p.y); return { ...IDLE, jump: k < 5 }; }, 80);
    expect(top - y0).toBeGreaterThan(REACH.jumpHeight - 0.08);
    expect(top - y0).toBeLessThan(REACH.jumpHeight + 0.05);
    expect(s.mode).toBe('ground');
  });

  it('holding jump does not repeat the jump', () => {
    const g = gym(floor); const s = g.spawn([0, 0.1, 0]);
    g.run(s, { ...IDLE, jump: true }, 200);
    expect(g.events.filter((e) => e.t === 'jump')).toHaveLength(1);
  });

  const gapRun = (gap: number, sprint: boolean) => {
    const g = gym((b) => { b.slab([0, 0, 0], [3, 1, 10], 'concrete'); b.slab([0, 0, -5 - gap - 5], [3, 1, 10], 'concrete'); });
    const s = g.spawn([0, 0.1, 4]);
    g.run(s, (p) => ({ ...FWD, sprint, jump: p.z < -4.75 }), 200, (p) => p.y < -3 || (p.z < -5 - gap - 0.5 && p.mode === 'ground'));
    return s.y > -0.5;
  };
  it('clears the design gaps and not much more', () => {
    expect(gapRun(REACH.sprintGap, true)).toBe(true);
    expect(gapRun(REACH.runGap, false)).toBe(true);
    expect(gapRun(REACH.runGap + 3.2, false)).toBe(false);
    expect(gapRun(8.5, true)).toBe(false);
  });

  it('forgives a jump pressed just after the edge', () => {
    const g = gym((b) => { b.slab([0, 0, 0], [3, 1, 6], 'concrete'); });
    const s = g.spawn([0, 0.1, 2]);
    let left = -1;
    g.run(s, (p, k) => { if (p.mode === 'air' && left < 0) left = k; return { ...FWD, jump: left >= 0 && k >= left + 4 }; }, 120, () => g.events.some((e) => e.t === 'jump'));
    expect(g.events.some((e) => e.t === 'jump')).toBe(true);
  });
});

describe('slopes and walls', () => {
  // Runs at a ramp that rises toward -Z and returns the height gained.
  const ramp = (deg: number) => {
    const a = (deg * Math.PI) / 180, len = 8;
    const g = gym((b) => { floor(b); b.plank([0, 0, -2], [0, Math.sin(a) * len, -2 - Math.cos(a) * len], 4, 0.4, 'concrete'); });
    const s = g.spawn([0, 0.1, 0]); let top = 0;
    g.run(s, (p) => { top = Math.max(top, p.y); return FWD; }, 240);
    return top / (Math.sin(a) * len);
  };
  it.each([15, 25, 34, 40, 46])('runs up a %s degree slope', (deg) => { expect(ramp(deg)).toBeGreaterThan(0.95); });
  it('cannot walk up a 60 degree slope', () => { expect(ramp(60)).toBeLessThan(0.2); });
  it('loses its speed against a wall', () => {
    const g = gym((b) => { floor(b); b.box([0, 2, -6], [6, 4, 1], 'concrete'); });
    const s = g.spawn([0, 0.1, 0]); g.run(s, { ...FWD, sprint: true }, 120);
    expect(Math.hypot(s.vx, s.vz)).toBeLessThan(2);
    expect(s.z).toBeGreaterThan(-5.5);
  });
  it.each([20, 40])('stays on its feet running down a %s degree slope', (deg) => {
    const a = (deg * Math.PI) / 180, len = 10, h = Math.sin(a) * len;
    const g = gym((b) => { floor(b); b.slab([0, h, 2], [4, 0.4, 4], 'concrete'); b.plank([0, h, 0], [0, 0, -Math.cos(a) * len], 4, 0.4, 'concrete'); });
    const s = g.spawn([0, h + 0.1, 2]); let air = 0;
    g.run(s, (p) => { if (p.mode === 'air') air++; return FWD; }, 220, (p) => p.z < -Math.cos(a) * len);
    expect(s.y).toBeLessThan(0.3); expect(air).toBeLessThan(3);
  });
  it('runs up stairs without stopping', () => {
    const g = gym((b) => { floor(b); b.stairs([0, 0, -2], [0, 4, -8], 3, 'concrete'); b.slab([0, 4, -10], [3, 0.4, 4], 'concrete'); });
    const s = g.spawn([0, 0.1, 0]); g.run(s, FWD, 200, (p) => p.y > 3.9);
    expect(s.y).toBeGreaterThan(3.9);
  });
});

describe('ledges', () => {
  const wall = (h: number) => {
    const g = gym((b) => { floor(b); b.box([0, h / 2, -4], [4, h, 4], 'concrete'); });
    const s = g.spawn([0, 0.1, 0]);
    g.run(s, (_, k) => ({ ...FWD, jump: k % 40 > 20 }), 260, (p) => p.mode === 'ground' && p.y > h - 0.1);
    return { s, g };
  };
  it.each([0.8, 1.2, 1.6, 2.0, 2.5])('climbs a %sm wall', (h) => { expect(wall(h).s.y).toBeCloseTo(h, 1); });
  it('cannot climb a 3.2m wall', () => { expect(wall(3.2).s.y).toBeLessThan(0.2); });
  it('climbs onto a thin floating plank', () => {
    const g = gym((b) => { floor(b); b.slab([0, 2.2, -3], [3, 0.08, 0.5], 'planks'); });
    const s = g.spawn([0, 0.1, 0]);
    g.run(s, (_, k) => ({ ...FWD, jump: k > 22 }), 200, (p) => p.mode === 'ground' && p.y > 2);
    expect(s.y).toBeCloseTo(2.2, 1);
    g.run(s, IDLE, 60);
    expect(s.y).toBeCloseTo(2.2, 1);
  });
  it.each([0.05, 0.3])('cannot reach a ledge through a %sm wall', (thick) => {
    const g = gym((b) => { floor(b); b.box([0, 3, -2], [8, 6, thick], 'concrete'); b.box([0, 0.6, -3.2], [8, 1.2, 2], 'planks'); });
    const s = g.spawn([0, 0.1, 0]); g.run(s, (_, k) => ({ ...FWD, sprint: true, jump: k % 40 > 30 }), 600);
    expect(s.z).toBeGreaterThan(-2);
  });
  it('needs a jump to cross a gap to a higher ledge', () => {
    const cross = (jump: boolean) => {
      const g = gym((b) => { b.slab([0, 0, 0], [3, 1, 8], 'concrete'); b.slab([0, 1, -8], [3, 0.4, 4], 'concrete'); });
      const s = g.spawn([0, 0.1, 2]);
      g.run(s, (p) => ({ ...FWD, jump: jump && p.z < -3.6 }), 200, (p) => p.y < -4 || (p.mode === 'ground' && p.y > 0.8));
      return s.y > 0.8;
    };
    expect(cross(false)).toBe(false); expect(cross(true)).toBe(true);
  });
  it('hangs when forward is released, and drops on request', () => {
    const g = gym((b) => { floor(b); b.box([0, 1.2, -4], [4, 2.4, 4], 'concrete'); });
    const s = g.spawn([0, 0.1, 0]);
    g.run(s, (_, k) => ({ ...FWD, jump: k > 20 }), 200, (p) => p.mode === 'hang');
    expect(s.mode).toBe('hang');
    g.run(s, IDLE, 60); expect(s.mode).toBe('hang');
    g.run(s, { ...IDLE, z: -1 }, 60); expect(s.mode).toBe('ground'); expect(s.y).toBeLessThan(0.1);
  });
});

describe('falling', () => {
  it('knocks the player down after a long fall, and a roll saves it', () => {
    const drop = (roll: boolean): SimEvent[] => {
      const g = gym(floor); const s = newPlayer([0, 14, 0]);
      g.run(s, (p) => ({ ...IDLE, crouch: roll && p.y < 5 && Math.floor(p.y * 4) % 2 === 0 }), 200);
      expect(s.y).toBeLessThan(0.1);
      return g.events;
    };
    expect(drop(false).some((e) => e.t === 'land' && e.hard)).toBe(true);
    const rolled = drop(true);
    expect(rolled.some((e) => e.t === 'land' && e.hard)).toBe(false);
    expect(rolled.some((e) => e.t === 'roll')).toBe(true);
  });
  it('never tunnels through a thin plank at terminal speed', () => {
    const g = gym((b) => { b.slab([0, 0, 0], [6, 0.05, 6], 'planks'); }); const s = newPlayer([0, 300, 0]);
    g.run(s, IDLE, 900, (p) => p.mode !== 'air'); expect(s.y).toBeGreaterThan(-0.1);
  });
  it('bounces on beds', () => {
    const g = gym((b) => { floor(b); b.slab([0, 0.5, 0], [2, 0.5, 2], 'cloth', { bounce: 11 }); }); const s = newPlayer([0, 3, 0]); let top = 0;
    g.run(s, IDLE, 60, (p) => p.vy > 5); g.run(s, (p) => { top = Math.max(top, p.y); return IDLE; }, 60);
    expect(top).toBeGreaterThan(4.5);
  });
});

describe('tight spots', () => {
  it('works free of overlapping scenery', () => {
    const g = gym((b) => { floor(b); b.box([0, 1, -0.42], [3, 2, 0.5], 'concrete', { rot: 8 }); b.box([0, 1, 0.42], [3, 2, 0.5], 'concrete', { rot: -7 }); b.box([-0.45, 1, 0], [0.5, 2, 3], 'concrete'); b.box([0.45, 1, 0], [0.5, 2, 3], 'concrete'); });
    const s = newPlayer([0, 0.05, 0]); g.run(s, (_, k) => ({ ...FWD, yaw: Math.floor(k / 60) * 0.8 }), 600);
    expect(Math.hypot(s.x, s.z)).toBeGreaterThan(1.5);
  });
  it('does not pop through a wall someone leans on', () => {
    const g = gym((b) => { floor(b); b.box([0, 2, -3], [8, 4, 0.4], 'concrete'); });
    const s = g.spawn([0, 0.1, 0]); g.run(s, FWD, 600); expect(s.z).toBeGreaterThan(-2.8);
  });
});

describe('moving pieces', () => {
  it('carries a standing player sideways, up and around', () => {
    const g = gym((b) => {
      b.mover('lift', [0, 0, 0], { k: 'path', pts: [[0, 0, 0], [6, 5, 0]], period: 8 }, () => b.slab([0, 0, 0], [3, 0.3, 3], 'plate'));
      b.mover('disc', [20, 0, 0], { k: 'spin', axis: [0, 1, 0], period: 10 }, () => b.disc([0, 0, 0], 4, 0.3, 'plate'));
    });
    const a = g.spawn([0, 0.1, 0]), id = g.phys.moverIndex.get('gym/lift')!;
    g.run(a, IDLE, 400);
    expect(a.mover).toBe(id);
    expect(Math.hypot(a.x - g.phys.movers[id]!.cur.p.x, a.z - g.phys.movers[id]!.cur.p.z)).toBeLessThan(0.25);
    const c = g.spawn([22.5, 0.1, 0]);
    g.run(c, IDLE, 600);
    expect(Math.hypot(c.x - 20, c.z)).toBeGreaterThan(2.2);
    expect(Math.hypot(c.x - 20, c.z)).toBeLessThan(2.8);
  });
  it.each([
    ['standing still', { k: 'bob', amp: [0, 0, 0], period: 5 }],
    ['sliding', { k: 'path', pts: [[0, 0, 0], [6, 0, 0]], period: 12 }],
    ['bobbing', { k: 'bob', amp: [0, 1, 0], period: 6 }],
    ['turning', { k: 'spin', axis: [0, 1, 0], period: 60 }],
  ] as [string, Motion][])('lets the player run at full speed on a piece that is %s', (_, motion) => {
    const g = gym((b) => { b.mover('deck', [0, 0, 0], motion, () => b.slab([0, 0, 0], [40, 0.4, 40], 'plate')); });
    const s = g.spawn([0, 0.1, 8]), m = g.phys.movers[0]!;
    g.run(s, FWD, 20);
    let last = toLocal(m, s.x, s.y, s.z), slow = 0;
    g.run(s, (p) => { const l = toLocal(m, p.x, p.y, p.z); if (Math.hypot(l[0] - last[0], l[2] - last[2]) / TICK < MOVE.run * 0.95) slow++; last = l; return FWD; }, 90);
    expect(slow, 'ticks that lost speed').toBeLessThan(2); // the first reading has nothing to compare with
  });
  it('does not trap a player under a descending block', () => {
    const g = gym((b) => { floor(b); b.mover('press', [0, 4, 0], { k: 'path', pts: [[0, 0, 0], [0, -3.4, 0]], period: 4 }, () => b.box([0, 0, 0], [3, 1, 3], 'concrete')); });
    const s = g.spawn([0, 0.1, 0]); let low = 0;
    g.run(s, (p, k) => { low = Math.min(low, p.y); return k > 400 ? FWD : IDLE; }, 700);
    expect(low, 'pressed into the floor').toBeGreaterThan(-0.03);
    expect(Number.isFinite(s.y)).toBe(true);
    expect(Math.hypot(s.x, s.z)).toBeGreaterThan(3);
    expect(s.y).toBeGreaterThan(-0.2);
  });
});

it('gives the same result every time', () => {
  const play = () => {
    const g = gym((b) => { floor(b); for (let i = 0; i < 12; i++) b.box([b.range(-4, 4), 0.6, -i * 2 - 2], [2, 1.2, 1.4], 'planks', { rot: b.range(0, 90) }); });
    const s = g.spawn([0, 0.1, 2]);
    g.run(s, (_, k) => ({ ...FWD, yaw: Math.sin(k / 40) * 0.6, sprint: k % 200 > 90, jump: k % 50 > 40 }), 900);
    return [s.x, s.y, s.z];
  };
  expect(play()).toEqual(play());
});
