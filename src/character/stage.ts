// A small practice yard. The real controller runs through scripted moves here, so the gallery and the checks see true poses.
import { TICK } from '../shared/constants.ts';
import type { CharacterPose, ColliderDef, InputState, Q4, V3, WorldDef } from '../shared/types.ts';
import { Controller, newPlayer, type PlayerState } from '../sim/controller.ts';
import { initPhysics, PhysWorld } from '../sim/physics.ts';

export interface Block { p: V3; h: V3; q?: Q4 }
const box = (x: number, top: number, z: number, w: number, d: number, tall = top): Block => ({ p: [x, top - tall / 2, z], h: [w / 2, tall / 2, d / 2] });
const rx = (a: number): Q4 => [Math.sin(a / 2), 0, 0, Math.cos(a / 2)];

export const BLOCKS: Block[] = [
  { p: [30, -4, 0], h: [90, 4, 90] },
  box(20, 2.25, -4, 3, 3), box(26, 0.75, -4, 3, 3), box(32, 2.45, -4, 3, 3, 0.3), box(32, 30, 0.6, 2, 2, 0.3), box(44, 3.05, -4, 3, 3, 0.3),
  ...Array.from({ length: 14 }, (_, i) => box(50, 0.18 * (i + 1), -2 - i * 0.3, 2, 0.3)),
  { p: [56, 1.4, -6.2], h: [1.2, 0.1, 4], q: rx(0.4) },
];

type Script = (t: number, s: PlayerState, last: { jump: boolean }) => Partial<InputState>;
export interface Scene { name: string; at: V3; seconds: number; yaw?: number; run: Script; /** Moments worth a picture, in seconds. */ shots: number[]; vel?: V3; air?: boolean }

const f = (o: Partial<InputState> = {}): Partial<InputState> => ({ z: 1, ...o });
const cyc = (from: number, period: number, n = 8) => Array.from({ length: n }, (_, i) => from + (i / n) * period);

export const SCENES: Scene[] = [
  { name: 'idle', at: [0, 0, 0], seconds: 16, run: () => ({}), shots: [1, 2.2, 5.2, 5.8, 7, 12, 13, 14] },
  { name: 'walk', at: [0, 0, 0], seconds: 4, run: () => f({ walk: true }), shots: cyc(2, 0.735) },
  { name: 'run', at: [0, 0, 0], seconds: 3, run: () => f(), shots: cyc(1.5, 0.606) },
  { name: 'sprint', at: [0, 0, 0], seconds: 3, run: () => f({ sprint: true }), shots: cyc(1.5, 0.488) },
  { name: 'start and stop', at: [0, 0, 0], seconds: 2.4, run: (t) => (t > 0.5 && t < 1.2 ? f() : {}), shots: [0.53, 0.6, 0.7, 0.85, 1.22, 1.3, 1.42, 1.7] },
  { name: 'turns', at: [0, 0, 0], seconds: 3, run: (t) => f({ yaw: t < 0.8 ? 0 : t < 1.4 ? Math.PI : Math.PI + (t - 1.4) * 3.2 }), shots: [0.8, 0.86, 0.92, 1.0, 1.15, 1.6, 1.9, 2.2] },
  { name: 'turn on the spot', at: [0, 0, 0], seconds: 2.6, run: (t) => (t > 0.5 && t < 0.56 ? f({ yaw: 2 }) : t > 1.4 && t < 1.46 ? f({ yaw: 3.6 }) : {}), shots: [0.5, 0.58, 0.66, 0.74, 0.85, 1.0, 1.5, 1.7] },
  { name: 'standing jump', at: [0, 0, 0], seconds: 2, run: (t) => ({ jump: t > 0.5 && t < 0.6 }), shots: [0.5, 0.55, 0.65, 0.85, 1.0, 1.2, 1.38, 1.46] },
  { name: 'run jump', at: [0, 0, 0], seconds: 2.4, run: (t) => f({ jump: t > 0.8 && t < 0.9 }), shots: [0.8, 0.86, 0.96, 1.12, 1.3, 1.5, 1.68, 1.76] },
  { name: 'sprint jump', at: [0, 0, 0], seconds: 2.4, run: (t) => f({ sprint: true, jump: t > 0.8 && t < 0.9 }), shots: [0.8, 0.86, 0.96, 1.12, 1.3, 1.5, 1.68, 1.76] },
  { name: 'long fall', at: [70, 46, 0], seconds: 4.4, vel: [0, 0, -4], air: true, run: () => ({}), shots: [0.2, 0.8, 1.3, 1.5, 1.62, 1.74, 1.86, 2.1] },
  { name: 'hard landing', at: [74, 14, 0], seconds: 3, vel: [0, 0, -3], air: true, run: () => ({}), shots: [1.36, 1.4, 1.46, 1.6, 1.85, 2.02, 2.24, 2.46] },
  { name: 'hang', at: [32, 0, -1.7], seconds: 2.4, run: (t) => (t < 0.75 ? { jump: t > 0.1 && t < 0.2, z: t > 0.2 && t < 0.5 ? 0.5 : 0 } : {}), shots: [0.3, 0.42, 0.5, 0.56, 0.65, 0.85, 1.2, 1.8] },
  { name: 'climb', at: [20, 0, 0.8], seconds: 2.4, run: (t) => f({ jump: t > 0.3 && t < 0.4 }), shots: [] },
  { name: 'climb a high ledge', at: [32, 0, -1.7], seconds: 2.4, run: (t) => ({ jump: t > 0.1 && t < 0.2, z: t > 0.2 ? 1 : 0 }), shots: [] },
  { name: 'vault', at: [20, 2.62, -0.3], seconds: 1.6, vel: [0, 0.4, -4.4], air: true, run: () => f(), shots: [] },
  { name: 'step up', at: [26, 0.95, -0.9], seconds: 1.6, vel: [0, 1, -4.4], air: true, run: () => f(), shots: [] },
  { name: 'roll', at: [0, 0, 0], seconds: 2, run: (t) => f({ crouch: (t > 0.5 && t < 0.55) || (t > 0.65 && t < 0.7) }), shots: [0.66, 0.72, 0.79, 0.86, 0.93, 1.0, 1.1, 1.22] },
  { name: 'crouch', at: [0, 0, 0], seconds: 3.4, run: (t) => ({ crouch: t > 0.3 && t < 0.4, z: t > 1.2 ? 1 : 0 }), shots: [0.3, 0.42, 0.6, 1.1, ...cyc(2.2, 0.66, 4)] },
  { name: 'stairs', at: [50, 0, 0], seconds: 2, run: () => f(), shots: cyc(0.75, 0.606) },
  { name: 'slope', at: [56, 0, -1], seconds: 2, run: () => f(), shots: cyc(0.75, 0.606) },
];

export interface Track { scene: Scene; poses: CharacterPose[] }

export async function record(only?: string[]): Promise<Track[]> {
  await initPhysics();
  const colliders: ColliderDef[] = BLOCKS.map((b) => ({ shape: { t: 'box', h: b.h }, p: b.p, q: b.q ?? [0, 0, 0, 1], surface: 'stone', noGrab: b === BLOCKS[0] }));
  const def: WorldDef = { sections: [], colliders, visuals: [], models: [], movers: [], lights: [], triggers: [], route: [], routeStart: {}, spawn: { p: [0, 0, 0], yaw: 0 }, finish: { p: [0, 999, 0], r: 1 } };
  const phys = new PhysWorld(def), ctrl = new Controller(phys);
  const out: Track[] = [];
  for (const scene of SCENES) {
    if (only && !only.includes(scene.name)) continue;
    const s = newPlayer([scene.at[0], scene.at[1] + (scene.air ? 0 : 0.01), scene.at[2]], 0);
    if (scene.vel) [s.vx, s.vy, s.vz] = scene.vel;
    const poses: CharacterPose[] = [], last = { jump: false };
    const base: InputState = { x: 0, z: 0, yaw: 0, jump: false, sprint: false, walk: false, crouch: false, slow: false };
    // Let the player settle on the ground first.
    if (!scene.air) for (let i = 0; i < 12; i++) ctrl.step(s, base);
    for (let i = 0; i < scene.seconds / TICK; i++) {
      const inp = { ...base, ...scene.run(i * TICK, s, last) };
      phys.setTime(i * TICK, s, 40);
      ctrl.step(s, inp);
      poses.push(structuredClone(ctrl.pose(s, inp.yaw, -0.15)));
    }
    ctrl.events.length = 0;
    // Ledge moves start when the hands arrive, so pick their pictures from what happened.
    let shots = scene.shots;
    if (!shots.length) {
      const a = poses.findIndex((p) => p.mode === 'climb'), n = poses.findIndex((p, i) => i > a && p.mode !== 'climb');
      const g = poses.findIndex((p) => p.mode === 'hang');
      const k = (u: number) => (a + (n - a) * u) * TICK;
      shots = a < 0 ? [0, 0.2, 0.4, 0.6, 0.8, 1, 1.2, 1.4] : [(g < 0 ? a - 4 : g + 3) * TICK, k(0.12), k(0.28), k(0.42), k(0.56), k(0.7), k(0.86), k(1) + 0.08];
    }
    out.push({ scene: { ...scene, shots }, poses });
  }
  phys.free();
  return out;
}
