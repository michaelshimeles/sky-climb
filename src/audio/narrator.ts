// Decides whether the narrator speaks and what he says. No sound in here, so it can be tested without a browser.
import type { NarrationMoment } from '../game/contracts.ts';
import lines from './lines.json' with { type: 'json' };
import voice from './voice.json' with { type: 'json' };
import type { Rand } from './synth.ts';

export interface Line { id: string; group: string; text: string; /** Lowest height in metres at which this line makes sense. */ min?: number }
export const LINES = lines as Line[];
export const LENGTH = voice as Record<string, number>;
const BY_ID = new Map(LINES.map((l) => [l.id, l]));

/** Silence before a line, in seconds since the last one ended. */
const GAP = { /** Nobody asked: idle thoughts, records, coming back. */ free: 25, /** Set off by a place. */ place: 10, /** A small fall. */ fall: 12, /** A big fall, the start, the end. */ now: 0.8 } as const;

interface Wish { /** Chosen at the last moment, so that nothing said in between comes twice. */ pick: () => Line | null; gap: number; until: number; rank: number; fits: () => boolean }
export interface Memory { load(): { used: string[]; heard: string[] }; save(m: { used: string[]; heard: string[] }): void }

export class Narrator {
  /** Seconds of play. Stands still while the game is paused. */
  private clock = 0;
  private current: { line: Line; until: number } | null = null;
  private lastEnd = -1e9;
  private wish: Wish | null = null;
  private then: { id: string; at: number }[] = [];
  private readonly used: Set<string>;
  /** Lines tied to one place that this player has heard on an earlier climb. */
  private readonly heard: Set<string>;
  private height = 0;
  private section = '';
  private airborne = false;
  /** Height of the last bad fall that has not been climbed back yet. */
  private mark = 0;
  private markLost = 0;
  private skipSection = false;
  private idles = 0;
  private lastFallLine = -1e9;

  /** `speak` starts a line, `hush` stops it at once. */
  constructor(private readonly speak: (line: Line) => void, private readonly hush: () => void, private readonly rand: Rand = Math.random, private readonly memory?: Memory) {
    const m = memory?.load();
    this.used = new Set(m?.used); this.heard = new Set(m?.heard);
  }

  get speaking(): boolean { return this.current !== null; }
  /** Drops everything he was saying or about to say. */
  silence(): void { this.hush(); this.ended(); this.wish = null; this.then = []; }

  /** The recording has finished. */
  ended(): void { if (this.current) { this.current = null; this.lastEnd = this.clock; } }

  /** Call every frame. */
  tick(dt: number, height: number, section: string, airborne: boolean): void {
    this.clock += dt; this.height = height; this.section = section; this.airborne = airborne;
    // A recording that never reports back (sound blocked, tab asleep) must not silence him for good.
    if (this.current && this.clock > this.current.until) this.ended();
    if (this.mark && !airborne && height > this.mark - 1.5) {
      const speak = this.markLost >= 50 || this.rand() < 0.5, at = this.mark;
      this.mark = this.markLost = 0;
      if (speak) this.offer({ pick: () => this.fresh('recover'), gap: GAP.free, until: this.clock + 40, rank: 1, fits: () => this.height > at - 6 });
    }
    if (this.current) return;
    if (this.then.length) { if (this.clock >= this.then[0]!.at) { const l = BY_ID.get(this.then.shift()!.id)!; this.start(l); if (this.then[0]) this.then[0].at = this.clock + (LENGTH[l.id] ?? 6) + 2.2; } return; }
    const w = this.wish;
    if (!w) return;
    if (this.clock > w.until || !w.fits()) this.wish = null;
    else if (this.clock - this.lastEnd >= w.gap && !(this.airborne && w.gap === GAP.free)) { this.wish = null; const l = w.pick(); if (l) this.start(l); }
  }

  /** A line by id, for places in the world. */
  say(id: string): string | null {
    const line = BY_ID.get(id);
    if (!line || this.then.length || !this.worthRepeating(id)) return null;
    const h = this.height;
    return this.offer({ pick: () => line, gap: GAP.place, until: this.clock + 16, rank: 2, fits: () => Math.abs(this.height - h) < 9 });
  }

  narrate(e: NarrationMoment): string | null {
    if (e.t !== 'finish' && this.then.length) return null;
    switch (e.t) {
      case 'start': {
        this.silence(); this.mark = this.markLost = this.idles = 0;
        this.skipSection = e.resumed;
        return this.start(this.fresh(e.resumed ? 'resume' : 'start')!);
      }
      case 'section': {
        if (this.skipSection) { this.skipSection = false; return null; }
        const line = BY_ID.get(`arrive-${e.id}`);
        if (!line || !e.first || !this.worthRepeating(line.id)) return null;
        return this.offer({ pick: () => line, gap: GAP.place, until: this.clock + 60, rank: 3, fits: () => this.section === e.id });
      }
      case 'fell': return this.fell(e.lost, e.height);
      case 'idle': {
        // Three thoughts, then he leaves the player in peace until they move on.
        if (e.seconds < 50) this.idles = 0;
        if (e.seconds > 50 && Math.round(e.seconds / 45) % 2 === 0) return null;
        if (this.idles >= 3) return null;
        this.idles++;
        return this.offer({ pick: () => this.fresh('idle'), gap: GAP.free, until: this.clock + 20, rank: 0, fits: () => !this.airborne });
      }
      case 'best': {
        const m = Math.floor(e.height / 100) * 100, line = BY_ID.get(`best-${m}`);
        if (!line || !this.worthRepeating(line.id)) return null;
        return this.offer({ pick: () => line, gap: GAP.free, until: this.clock + 75, rank: 2, fits: () => this.height > m - 12 });
      }
      case 'finish': {
        this.silence();
        this.then = [{ id: 'finish-2', at: this.clock + (LENGTH['finish-1'] ?? 7) + 2 }, { id: 'finish-3', at: Infinity }];
        return this.start(BY_ID.get('finish-1')!);
      }
    }
  }

  private fell(lost: number, height: number): string | null {
    if (lost >= 15) { this.mark = Math.max(this.mark, height + lost); this.markLost = Math.max(this.markLost, lost); }
    const ground = height < 2.5 && lost >= 15, big = lost >= 50;
    const chance = big ? 1 : ground ? 0.75 : lost >= 15 ? 0.55 : lost >= 6 ? 0.33 : 0;
    if (this.rand() >= chance) return null;
    // Two bad falls in a row: let the second one be quiet unless it was worse.
    if (this.clock - this.lastFallLine < (lost >= 150 ? 3 : big ? 9 : 30)) return null;
    const group = ground && !(lost >= 150 && this.rand() < 0.5) ? 'fall-ground' : lost >= 400 ? 'fall-vast' : lost >= 150 ? 'fall-huge' : big ? 'fall-big' : lost >= 15 ? 'fall-medium' : 'fall-small';
    const h = height;
    return this.offer({ pick: () => this.fresh(group), gap: big ? GAP.now : GAP.fall, until: this.clock + (big ? 9 : 1.5), rank: big ? 5 : 1, fits: () => this.height > h - 15 && this.height < h + 25 });
  }

  /** Speaks now if the silence has been long enough, otherwise keeps the wish for a moment unless something more important is waiting. */
  private offer(w: Wish): string | null {
    if (!this.current && this.clock - this.lastEnd >= w.gap && !(this.wish && this.wish.rank > w.rank)) { this.wish = null; const l = w.pick(); return l && this.start(l); }
    if (!this.wish || this.clock > this.wish.until || this.wish.rank <= w.rank) this.wish = w;
    return null;
  }

  private start(line: Line): string {
    this.used.add(line.id); this.heard.add(line.id);
    if (line.group.startsWith('fall')) this.lastFallLine = this.clock;
    this.memory?.save({ used: [...this.used], heard: [...this.heard] });
    this.current = { line, until: this.clock + (LENGTH[line.id] ?? 8) * 1.4 + 3 };
    this.speak(line);
    return line.text;
  }

  /** A line from a group that has not been used since the group last ran out. */
  private fresh(group: string): Line | null {
    const all = LINES.filter((l) => l.group === group && this.height >= (l.min ?? -1e9));
    let left = all.filter((l) => !this.used.has(l.id));
    if (!left.length) {
      const just = [...this.used].filter((id) => all.some((l) => l.id === id)).at(-1);
      for (const l of all) this.used.delete(l.id);
      left = all.length > 1 ? all.filter((l) => l.id !== just) : all;
    }
    return left[Math.floor(this.rand() * left.length)] ?? null;
  }

  /** Lines tied to a place always play the first time. On later climbs he only says them now and then. */
  private worthRepeating(id: string): boolean { return !this.heard.has(id) || this.rand() < 0.4; }
}
