import type { Game } from '../game/game.ts';
import { newPlayer } from '../sim/controller.ts';
import type { V3 } from '../shared/types.ts';
import { Autopilot } from './autopilot.ts';

/** Helpers for tests and screenshots, on `window.sky`. Loaded only in development or with ?dev. */
export function attachDev(game: Game, q: URLSearchParams): void {
  const sky = {
    game,
    autopilot: null as Autopilot | null,
    /** Puts the camera somewhere, looking at a point. */
    look(p: V3, at: V3) { game.freeCamera = { p, look: at }; },
    release() { game.freeCamera = null; },
    /** Drops the player at a point. */
    put(p: V3, yaw = game.state.yaw, pitch = -0.15) { game.state = newPlayer(p, yaw); game.input.yaw = yaw; game.input.pitch = pitch; },
    /** Hands the keyboard and mouse to the bot, which plays by sending real DOM key and mouse events. */
    climb(from = 0) { game.input.fakeLock = true; game.input.enabled = true; sky.autopilot = new Autopilot(game, from); return sky.autopilot; },
    /** Jumps to the finish to see the ending. */
    finish() { const f = game.def.finish.p; sky.put([f[0], f[1] + 0.1, f[2]]); },
    where() { const s = game.state; return { x: s.x, y: s.y, z: s.z, mode: s.mode, ticks: game.ticks, worldTime: game.worldTime, bot: sky.autopilot?.bot.status, node: sky.autopilot?.bot.index, failure: sky.autopilot?.bot.failure }; },
    info() { const i = game.renderer.info; return { calls: i.render.calls, triangles: i.render.triangles, geometries: i.memory.geometries, textures: i.memory.textures }; },
  };
  if (q.has('autostart')) game.input.fakeLock = true;
  (window as unknown as { sky: typeof sky }).sky = sky;
}
