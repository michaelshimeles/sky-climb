import type { InputState } from '../shared/types.ts';

const RAD_PER_PIXEL = 0.0022;

/** Keyboard, mouse and gamepad to InputState. The only way input reaches the player, for people and for the autopilot. */
export class Input {
  yaw = 0;
  pitch = -0.12;
  sensitivity = 1;
  invertY = false;
  /** Metres of camera distance asked for with the wheel. */
  zoom = 3.9;
  firstPerson = false;
  recentre = false;
  enabled = false;
  onPause: () => void = () => {};
  private readonly keys = new Set<string>();
  private readonly buttons = new Set<number>();
  /** Keys pressed since the last tick. A tap that starts and ends between two frames still counts. */
  private readonly taps = new Set<string>();
  private pad: { x: number; z: number; jump: boolean; sprint: boolean; crouch: boolean; slow: boolean } | null = null;

  constructor(private readonly el: HTMLElement) {
    window.addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'Tab', 'AltLeft'].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      this.taps.add(e.code);
      if (e.code === 'KeyC') this.firstPerson = !this.firstPerson;
      if (e.code === 'Digit1') this.recentre = true;
      if (e.code === 'KeyP') this.onPause();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.clear());
    window.addEventListener('mousemove', (e) => {
      if (!this.enabled || !this.locked()) return;
      // Some browsers report one huge jump when the pointer is captured.
      if (Math.abs(e.movementX) > 600 || Math.abs(e.movementY) > 600) return;
      this.look(e.movementX * RAD_PER_PIXEL, e.movementY * RAD_PER_PIXEL);
    });
    el.addEventListener('mousedown', (e) => {
      if (!this.enabled) return;
      if (!this.locked()) { this.lock(); return; }
      this.buttons.add(e.button);
    });
    window.addEventListener('mouseup', (e) => this.buttons.delete(e.button));
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('wheel', (e) => { if (this.enabled) this.zoom = Math.max(2.2, Math.min(7.5, this.zoom + Math.sign(e.deltaY) * 0.4)); }, { passive: true });
    document.addEventListener('pointerlockchange', () => { if (!this.locked() && this.enabled) this.onPause(); });
  }

  /** The autopilot and automated tests cannot capture the pointer, so they set this. */
  fakeLock = false;
  locked(): boolean { return this.fakeLock || document.pointerLockElement === this.el; }
  lock(): void { if (!this.fakeLock) void Promise.resolve(this.el.requestPointerLock()).catch(() => {}); }
  unlock(): void { if (document.pointerLockElement) document.exitPointerLock(); }
  clear(): void { this.keys.clear(); this.taps.clear(); this.buttons.clear(); }

  private look(dx: number, dy: number) {
    this.yaw -= dx * this.sensitivity;
    this.pitch = Math.max(-1.53, Math.min(1.35, this.pitch - dy * this.sensitivity * (this.invertY ? -1 : 1)));
  }

  private pollPad(dt: number) {
    const p = navigator.getGamepads?.().find((g) => g?.connected && g.mapping === 'standard');
    if (!p) { this.pad = null; return; }
    const dead = (v: number) => (Math.abs(v) < 0.16 ? 0 : (v - Math.sign(v) * 0.16) / 0.84);
    const lx = dead(p.axes[2] ?? 0), ly = dead(p.axes[3] ?? 0);
    if (this.enabled) this.look(lx * Math.abs(lx) * 3.4 * dt, ly * Math.abs(ly) * 2.4 * dt);
    const b = (i: number) => (p.buttons[i]?.value ?? 0) > 0.4;
    this.pad = { x: dead(p.axes[0] ?? 0), z: -dead(p.axes[1] ?? 0), jump: b(0), sprint: b(5) || b(7) || b(10), crouch: b(1), slow: b(6) || b(4) };
  }

  /** Call once a frame, before the ticks of that frame. */
  frame(dt: number): void { this.pollPad(dt); }

  /** The state the next tick should use. `peek` looks without using up taps. */
  sample(peek = false): InputState {
    const k = (...c: string[]) => (c.some((x) => this.keys.has(x) || this.taps.has(x)) ? 1 : 0);
    if (!this.enabled) return { x: 0, z: 0, yaw: this.yaw, jump: false, sprint: false, walk: false, crouch: false, slow: false };
    const p = this.pad;
    const kx = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'), kz = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown');
    const out = {
      x: kx || (p?.x ?? 0), z: kz || (p?.z ?? 0), yaw: this.yaw,
      jump: !!k('Space') || !!p?.jump,
      sprint: !!k('ShiftLeft', 'ShiftRight') || !!p?.sprint,
      walk: this.buttons.has(0) || !!k('AltLeft'),
      crouch: !!k('KeyQ', 'KeyX') || !!p?.crouch,
      slow: this.buttons.has(2) || !!k('KeyF') || !!p?.slow,
    };
    if (!peek) this.taps.clear();
    return out;
  }
}
