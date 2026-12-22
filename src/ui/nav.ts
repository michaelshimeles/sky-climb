// Moves through menus with the keyboard or a gamepad. The mouse needs no help.

export interface NavHooks {
  /** The page on screen, or null when the game has the controls. */
  page(): HTMLElement | null;
  back(): void;
  /** Focus moved to this control. */
  moved(el: HTMLElement, byKeys: boolean): void;
  /** Start on the gamepad while a page is open. */
  start(): void;
}

const isText = (el: Element | null): el is HTMLInputElement => el instanceof HTMLInputElement && el.type === 'text';
const isRange = (el: Element | null): el is HTMLInputElement => el instanceof HTMLInputElement && el.type === 'range';

export class Nav {
  /** What the player last used, so that hints name the right buttons. */
  device: 'keys' | 'pad' = 'keys';
  private readonly was = new Set<string>();
  /** Buttons already down when the page opened do nothing until they are let go. */
  private readonly stale = new Set<string>();
  private repeatAt = 0;
  private raf = 0;
  private padSeen = false;

  constructor(private readonly hooks: NavHooks) {
    window.addEventListener('gamepadconnected', () => { this.padSeen = true; if (this.hooks.page()) this.watch(); });
    window.addEventListener('mousemove', () => document.documentElement.classList.remove('by-keys'), { passive: true });
  }

  items(): HTMLElement[] {
    return [...(this.hooks.page()?.querySelectorAll<HTMLElement>('[data-nav]') ?? [])].filter((e) => e.tabIndex >= 0 && !(e as HTMLButtonElement).disabled && !e.closest('[hidden]'));
  }

  focus(el: HTMLElement | undefined, shown = true): void {
    if (!el) return;
    if (shown) document.documentElement.classList.add('by-keys');
    el.focus({ preventScroll: false });
    if (isText(el) && shown) el.select();
    this.hooks.moved(el, shown);
  }

  private step(by: number): void {
    const all = this.items();
    if (!all.length) return;
    const i = all.indexOf(document.activeElement as HTMLElement);
    this.focus(all[i < 0 ? 0 : (i + by + all.length) % all.length]);
  }

  /** Left and right: change a slider, move inside a group of choices, or go to the neighbour. */
  private side(by: number): void {
    const el = document.activeElement as HTMLElement | null;
    if (isRange(el)) { if (by > 0) el.stepUp(2); else el.stepDown(2); el.dispatchEvent(new Event('input', { bubbles: true })); return; }
    const group = el?.closest('[role=radiogroup]');
    if (!group) { this.step(by); return; }
    const all = [...group.querySelectorAll<HTMLElement>('[role=radio]')];
    const next = all[(all.indexOf(el!) + by + all.length) % all.length]!;
    next.click();
    this.focus(next);
  }

  /** Returns true when the key was used. */
  key(e: KeyboardEvent): boolean {
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return false;
    this.device = 'keys';
    const at = document.activeElement;
    if (e.key === 'Tab') { this.step(e.shiftKey ? -1 : 1); return true; }
    if (e.key === 'ArrowDown') { this.step(1); return true; }
    if (e.key === 'ArrowUp') { this.step(-1); return true; }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { if (isText(at)) return false; this.side(e.key === 'ArrowLeft' ? -1 : 1); return true; }
    if (e.key === 'Escape') { this.hooks.back(); return true; }
    return false;
  }

  private pads(): { x: number; y: number; down: Set<string> } | null {
    const p = navigator.getGamepads?.().find((g) => g?.connected && g.mapping === 'standard');
    if (!p) return null;
    const on = (i: number) => (p.buttons[i]?.value ?? 0) > 0.4;
    const down = new Set<string>();
    if (on(0)) down.add('a'); if (on(1)) down.add('b'); if (on(9)) down.add('start');
    const x = (on(15) ? 1 : 0) - (on(14) ? 1 : 0) || (Math.abs(p.axes[0] ?? 0) > 0.55 ? Math.sign(p.axes[0]!) : 0);
    const y = (on(13) ? 1 : 0) - (on(12) ? 1 : 0) || (Math.abs(p.axes[1] ?? 0) > 0.55 ? Math.sign(p.axes[1]!) : 0);
    if (down.size || x || y) this.device = 'pad';
    return { x, y, down };
  }

  /** Call when a page opens. Runs only while one is open. */
  watch(): void {
    this.stale.clear();
    for (const b of this.pads()?.down ?? []) this.stale.add(b);
    if (this.raf || !this.padSeen) return;
    const loop = (now: number) => {
      if (!this.hooks.page()) { this.raf = 0; this.was.clear(); return; }
      this.raf = requestAnimationFrame(loop);
      const p = this.pads();
      if (!p) return;
      if (p.x || p.y) {
        if (now >= this.repeatAt) {
          this.repeatAt = now + (this.was.has('dir') ? 130 : 360);
          this.was.add('dir');
          if (p.y) this.step(p.y); else this.side(p.x);
        }
      } else { this.was.delete('dir'); this.repeatAt = 0; }
      // Act on release: a press would still be down when the game takes over, and the player would jump.
      for (const b of ['a', 'b', 'start']) {
        if (p.down.has(b)) { this.was.add(b); continue; }
        if (this.stale.delete(b)) { this.was.delete(b); continue; }
        if (!this.was.delete(b)) continue;
        if (b === 'b') this.hooks.back(); else if (b === 'start') this.hooks.start(); else (document.activeElement as HTMLElement | null)?.click();
        break;
      }
    };
    this.raf = requestAnimationFrame(loop);
  }

  /** Call once a frame in play. True on the frame Start goes down. */
  startPressed(): boolean {
    if (!this.padSeen) return false;
    const on = this.pads()?.down.has('start') ?? false, had = this.was.has('play');
    if (on) this.was.add('play'); else this.was.delete('play');
    return on && !had;
  }
}
