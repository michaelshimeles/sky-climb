import type { Game } from '../game/game.ts';
import { Bot } from '../sim/bot.ts';
import type { InputState } from '../shared/types.ts';

const RAD_PER_PIXEL = 0.0022;

/** Plays the game through the page's own event listeners: key presses for movement, mouse movement for the camera. */
export class Autopilot {
  readonly bot: Bot;
  private readonly down = new Set<string>();
  private walk = false;

  constructor(private readonly game: Game, from = 0) {
    this.bot = new Bot(game.def, game.phys, game.ctrl, from);
    this.bot.solveBudget = 150_000;
    game.beforeTick = () => this.tick();
  }
  stop(): void { this.game.beforeTick = null; this.press({ x: 0, z: 0, yaw: this.game.input.yaw, jump: false, sprint: false, walk: false, crouch: false, slow: false }); }

  private tick() {
    if (this.game.finished) { this.bot.finish(); this.stop(); return; }
    // `now` is the world time the last tick ended on, which is what the bot plans from.
    this.press(this.bot.next(this.game.state, this.game.worldTime));
    if (this.bot.status !== 'climbing') this.stop();
  }

  private key(code: string, on: boolean) {
    if (on === this.down.has(code)) return;
    if (on) this.down.add(code); else this.down.delete(code);
    window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, bubbles: true, cancelable: true }));
  }
  private press(i: InputState) {
    const input = this.game.input;
    const turn = Math.atan2(Math.sin(i.yaw - input.yaw), Math.cos(i.yaw - input.yaw));
    const px = Math.round(-turn / (RAD_PER_PIXEL * input.sensitivity));
    for (let left = px; left !== 0;) { const m = Math.max(-500, Math.min(500, left)); left -= m; window.dispatchEvent(new MouseEvent('mousemove', { movementX: m, movementY: 0, bubbles: true })); }
    this.key('KeyW', i.z > 0.1); this.key('KeyS', i.z < -0.1); this.key('KeyD', i.x > 0.1); this.key('KeyA', i.x < -0.1);
    this.key('Space', i.jump); this.key('ShiftLeft', i.sprint); this.key('KeyQ', i.crouch);
    if (i.walk !== this.walk) { this.walk = i.walk; const el = this.game.renderer.domElement; (i.walk ? el : window).dispatchEvent(new MouseEvent(i.walk ? 'mousedown' : 'mouseup', { button: 0, bubbles: true })); }
  }
}
