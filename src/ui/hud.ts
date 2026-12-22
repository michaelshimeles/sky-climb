// What is on screen while climbing. Called every frame, so everything here compares first and touches the page only when something changed.
import { COATS, type HudFrame } from '../game/contracts.ts';
import { WORLD } from '../shared/constants.ts';
import { SECTIONS } from '../world/index.ts';
import { BOW, KITE } from './art.ts';
import { clock, drawing, h, metres, say } from './dom.ts';

const hex = (coat: number): string => `#${(COATS[coat] ?? COATS[0]).color.toString(16).padStart(6, '0')}`;
type Part = Node | string;
const key = (...k: string[]): Part[] => k.map((x) => h('kbd', null, x));
interface Row { el: HTMLElement; name: HTMLElement; high: HTMLElement; bead: HTMLElement; y: number; beadY: number; height: number; coat: number; state: string }

/** The first minute of a first climb: one line at a time, then never again. */
const LESSONS: { from: number; keys: () => Part[]; pad: () => Part[] }[] = [
  { from: 1.5, keys: () => [...key('W', 'A', 'S', 'D'), 'to walk, mouse to look'], pad: () => [...key('Left stick'), 'to walk,', ...key('Right stick'), 'to look'] },
  { from: 9, keys: () => [...key('Space'), 'to jump. Hold', ...key('Shift'), 'to sprint and jump further'], pad: () => [...key('A'), 'to jump. Hold', ...key('RT'), 'to sprint and jump further'] },
  { from: 19, keys: () => ['Hold', ...key('W'), 'into a ledge in the air to pull yourself up'], pad: () => ['Push', ...key('Left stick'), 'into a ledge in the air to pull yourself up'] },
  { from: 29, keys: () => ['Hold', ...key('F'), 'or the right mouse button to slow time'], pad: () => ['Hold', ...key('LT'), 'to slow time'] },
  { from: 39, keys: () => [], pad: () => [] },
];
const TAUGHT = 'skyclimb.taught';

export class Hud {
  readonly el: HTMLElement;
  last: HudFrame | null = null;
  private readonly height = h('b');
  private readonly best = h('span');
  private readonly time = h('span');
  private readonly slow = h('p', { class: 'slow' }, drawing('<svg viewBox="0 0 60 12" aria-hidden="true"><path d="M2 6c5-6 9-6 14 0s9 6 14 0 9-6 14 0 9 6 14 0" fill="none" stroke="var(--red)" stroke-width="3.4" stroke-linecap="round"/></svg>'), 'slow motion');
  private readonly net = h('p', { class: 'net', role: 'status' }, h('i', null, drawing(BOW)), h('span'));
  private readonly hint = h('p', { class: 'hint' });
  private readonly ruler = h('div', { class: 'ruler', 'aria-hidden': 'true' });
  private readonly bestMark = h('i', { class: 'best' });
  private readonly rows = new Map<string, Row>();
  private rulerH = 1;
  private rem = 16;
  private listAt = 0;
  private bestY = -1;
  private netAt = 0;
  private hintNow = '';
  private hintUntil = 0;
  private hintKind = '';
  private taught = true;
  private usedSlow = false;
  private slowSaid = false;
  private unlockedAt = 0;
  /** The bot and the screenshot tool never capture the mouse and need no lessons. */
  private readonly quiet = new URLSearchParams(location.search).has('autostart');

  constructor(private readonly toast: (t: string) => void, private readonly pad: () => boolean) {
    this.ruler.append(drawing('<svg class="cord" viewBox="0 0 20 1000" preserveAspectRatio="none"><path class="under" vector-effect="non-scaling-stroke" d="M10 0C14 120 7 240 10 380S13 620 10 760 9 920 10 1000"/><path vector-effect="non-scaling-stroke" d="M10 0C14 120 7 240 10 380S13 620 10 760 9 920 10 1000"/></svg>'),
      drawing(`<svg class="goal" viewBox="-190 -230 380 520">${KITE}</svg>`));
    for (const s of SECTIONS) if (s.y0 > 0) { const t = h('i', { class: 'tick' }); t.style.bottom = `${(s.y0 / WORLD.top) * 100}%`; this.ruler.append(t); }
    this.ruler.append(this.bestMark);
    this.el = h('div', { class: 'hud' }, h('div', { class: 'high' }, h('p', { class: 'now' }, this.height, h('small', null, 'm')), h('p', { class: 'rest' }, this.best, this.time), this.slow), this.ruler, this.net, this.hint);
    try { this.taught = this.quiet || localStorage.getItem(TAUGHT) !== null; } catch { /* private window: teach again */ }
    window.addEventListener('resize', () => this.measure());
  }

  measure(): void {
    this.rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    this.rulerH = Math.max(1, this.ruler.clientHeight);
    this.listAt = 0; this.bestY = -1;
    for (const r of this.rows.values()) r.y = r.beadY = NaN;
  }

  frame(f: HudFrame, covered: boolean): void {
    if (!this.last) this.measure();
    this.last = f;
    say(this.height, metres(f.height));
    say(this.best, `Best ${metres(f.best)} m`);
    say(this.time, clock(f.seconds));
    if (this.slow.classList.contains('on') !== f.slow) {
      this.slow.classList.toggle('on', f.slow);
      if (f.slow) {
        this.usedSlow = true;
        if (f.room && !this.slowSaid && f.players.length > 1) { this.slowSaid = true; this.toast('Slow motion slows only you. Friends keep their pace.'); }
      }
    }
    const now = performance.now();
    this.connection(f, now);
    this.hints(f, now, covered);
    // Five times a second is plenty for a list; the movement in between is a CSS transition.
    if (now - this.listAt > 200) { this.listAt = now; this.list(f); }
  }

  private connection(f: HudFrame, now: number): void {
    const bad = f.room !== null && f.net !== 'online';
    if (!bad) { this.netAt = 0; this.net.classList.remove('on'); return; }
    if (!this.netAt) this.netAt = now;
    if (now - this.netAt < 700) return;
    say(this.net.lastElementChild!, f.net === 'offline' ? 'No connection. You climb alone for now.' : 'Connection lost. Keep climbing, we are getting you back in.');
    this.net.classList.add('on');
  }

  /** Shows a line at the bottom of the screen until `until`. */
  private show(kind: string, parts: () => Part[], until: number): void {
    this.hintUntil = until;
    const id = `${kind}:${this.pad()}`;
    if (this.hintNow === id) return;
    this.hintNow = id; this.hintKind = kind;
    this.hint.replaceChildren(...parts());
    this.hint.classList.add('on');
  }

  /** After a bad fall, for anyone who has not found slow motion yet. */
  fell(): void {
    if (this.usedSlow || this.quiet || !this.taught || this.hintNow) return;
    const l = LESSONS[3]!;
    this.show('slow', this.pad() ? l.pad : l.keys, performance.now() + 7000);
    this.usedSlow = true;
  }

  private hints(f: HudFrame, now: number, covered: boolean): void {
    if (this.quiet) return;
    // Without the pointer the mouse cannot turn the camera, and nothing on screen would say why.
    if (covered || document.pointerLockElement || this.pad()) this.unlockedAt = 0;
    else if (!this.unlockedAt) this.unlockedAt = now;
    if (this.unlockedAt && now - this.unlockedAt > 900) this.show('mouse', () => [h('span', null, 'Click the picture to look around with the mouse')], now + 200);
    else if (!this.taught && !covered) {
      let i = -1;
      while (i + 1 < LESSONS.length && f.seconds >= LESSONS[i + 1]!.from) i++;
      if (f.best > 30 || i === LESSONS.length - 1) { this.taught = true; try { localStorage.setItem(TAUGHT, '1'); } catch { /* shown again next time */ } }
      else if (i >= 0) { const l = LESSONS[i]!; this.show(`l${i}`, this.pad() ? l.pad : l.keys, now + 200); }
    }
    if (this.hintNow && (now > this.hintUntil || (covered && this.hintKind !== 'slow'))) { this.hintNow = ''; this.hint.classList.remove('on'); }
  }

  private place(height: number): number { return this.rulerH * (1 - Math.min(1, Math.max(0, height / WORLD.top))); }

  private rank: string[] = [];
  /** Highest first. Two people side by side keep their order until one is clearly higher, or their names would swap all the time. */
  private sorted(players: HudFrame['players']): HudFrame['players'] {
    const known = (id: string) => { const i = this.rank.indexOf(id); return i < 0 ? 1e6 : i; };
    const all = [...players].sort((a, b) => known(a.id) - known(b.id) || b.height - a.height);
    for (let i = 1; i < all.length; i++) for (let j = i; j > 0 && all[j]!.height > all[j - 1]!.height + 1.5; j--) [all[j - 1], all[j]] = [all[j]!, all[j - 1]!];
    this.rank = all.map((p) => p.id);
    return all;
  }

  private list(f: HudFrame): void {
    const company = f.players.length > 1 || f.room !== null;
    this.el.classList.toggle('company', company);
    const by = this.place(f.best);
    if (Math.abs(by - this.bestY) >= 0.5) { this.bestY = by; this.bestMark.style.transform = `translate3d(0,${by.toFixed(1)}px,0)`; }
    for (const [id, r] of this.rows) if (!f.players.some((p) => p.id === id)) { r.el.remove(); r.bead.remove(); this.rows.delete(id); }
    const order = this.sorted(f.players);
    // Labels want to sit beside their bead. Push them apart, then back up from the bottom edge.
    const gap = this.rem * Math.min(order.length > 8 ? 1.22 : 1.45, (this.rulerH / this.rem) / Math.max(1, order.length));
    const ys = order.map((p) => this.place(p.height));
    for (let i = 1; i < ys.length; i++) ys[i] = Math.max(ys[i]!, ys[i - 1]! + gap);
    for (let i = ys.length - 1, floor = this.rulerH + gap * 0.3; i >= 0; i--) { ys[i] = Math.min(ys[i]!, floor); floor = ys[i]! - gap; }
    order.forEach((p, i) => {
      let r = this.rows.get(p.id);
      if (!r) {
        const name = h('span', { class: 'name' }), high = h('span', { class: 'hm' });
        r = { el: h('p', { class: p.me ? 'mate me' : 'mate' }, name, high, h('i', { class: 'dot' })), name, high, bead: h('i', { class: p.me ? 'bead me' : 'bead' }), y: NaN, beadY: NaN, height: 0, coat: -1, state: '' };
        this.rows.set(p.id, r);
        this.ruler.append(r.bead, r.el);
      }
      if (r.coat !== p.coat) { r.coat = p.coat; r.el.style.setProperty('--coat', hex(p.coat)); r.bead.style.setProperty('--coat', hex(p.coat)); }
      say(r.name, p.name);
      say(r.high, p.finished ? 'at the top' : p.online ? `${metres(p.height)} m` : 'lost connection');
      const state = p.online ? '' : 'away';
      if (r.state !== state) { r.state = state; r.el.classList.toggle('away', !p.online); r.bead.classList.toggle('away', !p.online); }
      const y = ys[i]!, b = this.place(p.height);
      if (!(Math.abs(y - r.y) < 0.5)) { r.y = y; r.el.style.transform = `translate3d(0,${y.toFixed(1)}px,0)`; }
      if (!(Math.abs(b - r.beadY) < 0.5)) { r.beadY = b; r.bead.style.transform = `translate3d(0,${b.toFixed(1)}px,0)`; }
    });
  }
}
