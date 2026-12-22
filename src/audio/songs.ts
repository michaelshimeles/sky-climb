// The score. Each part of the tower has a small set of rules that writes a new phrase whenever the last one runs out, so no two climbs hear
// the same music. One tune, the kite's, turns up in all of them.
import type { Instrument, Note } from './instruments.ts';
import type { Rand } from './synth.ts';

const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10], DORIAN = [0, 2, 3, 5, 7, 9, 10], LYDIAN = [0, 2, 4, 6, 7, 9, 11], HARMONIC = [0, 2, 3, 5, 7, 8, 11];

/** The kite: a jump up, a jump further up, and a slow drift down. [scale degree, beats], eight bars. */
const KITE4: [number, number][] = [[0, 1], [4, 1], [8, 2], [9, 1.5], [8, 0.5], [6, 2], [4, 1], [5, 1], [2, 2], [3, 1], [1, 1], [4, 2], [0, 1], [4, 1], [9, 2], [10, 1], [9, 1], [7, 2], [8, 1.5], [6, 0.5], [5, 1], [6, 1], [7, 4]];
const KITE3: [number, number][] = [[0, 0.5], [4, 0.5], [8, 2], [9, 1], [8, 0.5], [6, 1.5], [4, 0.5], [5, 0.5], [2, 2], [3, 0.5], [1, 0.5], [4, 2], [0, 0.5], [4, 0.5], [9, 2], [10, 0.5], [9, 0.5], [7, 2], [8, 1], [6, 1], [5, 0.5], [6, 0.5], [7, 3]];
/** Chords the tune sits on, as scale degrees. */
const KITE_CHORDS = [0, 2, 5, 4, 0, 3, 4, 0];

const RHYTHM4 = [[1, 1, 2], [1.5, 0.5, 2], [2, 1, 1], [0.5, 0.5, 1, 2], [3, 1], [1, 0.5, 0.5, 2]], RHYTHM3 = [[1, 2], [1, 1, 1], [1.5, 0.5, 1], [2, 1], [0.5, 0.5, 2]];

export interface Song {
  bpm: number; meter: 3 | 4; root: number; scale: readonly number[];
  /** Pushes the off-beats late: 0.5 is straight. */
  swing?: number;
  /** Evens the pieces out against each other, in dB. */
  level: number;
  /** Share sent to the hall. */
  wet: number;
  /** Bars per phrase and seconds of rest after it. */
  bars: number; rest: [number, number];
  chords: readonly (readonly number[])[];
  /** Chords for the kite's tune where the usual ones clash with the scale. */
  kite?: readonly number[];
  write(w: Writer): void;
}

export class Writer {
  readonly notes: Note[] = [];
  readonly prog: readonly number[];
  /** True when this phrase carries the kite's tune. */
  readonly tune: boolean;
  constructor(readonly song: Song, readonly rand: Rand, /** Phrases since this piece began. */ readonly n: number, /** 0 at the foot of the section, 1 at its top. */ readonly rise: number) {
    this.tune = n === 1 || (n > 1 && rand() < 0.25);
    this.prog = this.tune ? song.kite ?? KITE_CHORDS : song.chords[Math.floor(rand() * song.chords.length)]!;
  }
  get bars() { return this.song.bars; }
  get m() { return this.song.meter; }
  chance(p: number) { return this.rand() < p; }
  range(a: number, b: number) { return a + (b - a) * this.rand(); }
  pick<T>(a: readonly T[]): T { return a[Math.floor(this.rand() * a.length)]!; }
  chord(bar: number) { return this.prog[bar % this.prog.length]!; }
  /** Scale degree to pitch. Degrees run past the octave in both directions. */
  deg(d: number, oct = 0) { const s = this.song.scale, l = s.length; return this.song.root + oct * 12 + s[((d % l) + l) % l]! + 12 * Math.floor(d / l); }

  /** Adds a note, a little human in time and touch. */
  add(i: Instrument, b: number, d: number, n: number, v: number, p = 0): void {
    const s = this.song.swing;
    if (s) { const f = b % 1; b = Math.floor(b) + (f < 0.5 ? f * 2 * s : s + (f - 0.5) * 2 * (1 - s)); }
    this.notes.push({ i, b: Math.max(0, b + (this.rand() - 0.5) * 0.02), d, n, v: v * this.range(0.86, 1.08), p });
  }
  /** Chord notes from low to high, starting at or above a pitch. `size` 4 adds the seventh, 5 the ninth. */
  voicing(bar: number, from: number, size = 3): number[] {
    const c = this.chord(bar), out = Array.from({ length: size }, (_, k) => { let n = this.deg(c + k * 2); while (n < from) n += 12; while (n >= from + 12) n -= 12; return n; });
    return [...new Set(out)].sort((a, b) => a - b);
  }
  /** Runs of the same chord as [first bar, bars], for notes that are held. `of` maps a bar to its chord. */
  spans(of = (bar: number) => this.chord(bar)): [number, number][] {
    const out: [number, number][] = [];
    for (let b = 0; b < this.bars; b++) { const l = out.at(-1); if (l && l[1] < 4 && of(b) === of(l[0])) l[1]++; else out.push([b, 1]); }
    return out;
  }
  kite(i: Instrument, oct: number, v: number, o: { bars?: [number, number]; pan?: number; hold?: number } = {}): void {
    let b = 0;
    const [from, to] = o.bars ?? [0, 8];
    for (const [d, len] of this.m === 4 ? KITE4 : KITE3) {
      const bar = Math.floor(b / this.m);
      if (bar >= from && bar < to) this.add(i, b - from * this.m, len * (o.hold ?? 1), this.deg(d, oct), v * (b % this.m === 0 ? 1.08 : 0.94), o.pan);
      b += len;
    }
  }
  /** A new tune: one small idea, answered, varied, and brought home. */
  melody(i: Instrument, oct: number, v: number, o: { from?: number; bars?: number; pan?: number; thin?: number; hold?: number; /** Never the kite's tune. */ own?: boolean } = {}): void {
    if (this.tune && !o.own) { this.kite(i, oct, v, { pan: o.pan, hold: o.hold }); return; }
    const m = this.m, rhythms = m === 4 ? RHYTHM4 : RHYTHM3, idea = this.pick(rhythms), other = this.pick(rhythms), n = o.bars ?? this.bars, from = o.from ?? 0;
    const shape = idea.map(() => this.pick([-1, 1, 1, 2, -2, 0]));
    let d = this.pick([2, 4, 7]);
    for (let k = 0; k < n; k++) {
      const bar = from + k, c = this.chord(bar), last = k % 4 === 3;
      if (last && this.chance(0.35)) continue;
      const r = last ? [m] : k % 4 === 2 ? other : idea;
      let b = bar * m;
      r.forEach((len, j) => {
        if (j === 0) d = this.nearest(d + (k % 4 === 1 ? 1 : 0), c); else d += shape[j % shape.length]! * (k % 4 === 2 ? -1 : 1);
        if (d > 11) d -= 3; if (d < -2) d += 3;
        if (len >= 2) d = this.nearest(d, c);
        if (j === 0 || !this.chance(o.thin ?? 0.15)) this.add(i, b, len * (o.hold ?? 1), this.deg(d, oct), v * (j === 0 ? 1.06 : 0.92), o.pan);
        b += len;
      });
    }
  }
  /** The chord tone closest to a degree. */
  private nearest(d: number, chord: number): number {
    for (const s of [0, 1, -1, 2, -2]) if ([0, 2, 4].includes((((d + s - chord) % 7) + 7) % 7)) return d + s;
    return d;
  }
}

const each = (n: number, f: (i: number) => void) => { for (let i = 0; i < n; i++) f(i); };

/** Four voices that move as little as they can from one chord to the next. */
function choirLines(w: Writer, i: Instrument, v: number, from: number): void {
  let last: number[] | null = null;
  each(w.bars, (bar) => {
    const tones = w.voicing(bar, from, 3), all = [...tones, ...tones.map((n) => n + 12)];
    const v4: number[] = last ? last.map((p) => all.reduce((a, n) => (Math.abs(n - p) < Math.abs(a - p) ? n : a))) : [tones[0]!, tones[1]!, tones[2]!, tones[0]! + 12];
    const bass = w.deg(w.chord(bar), -1);
    [...new Set(v4)].forEach((n, k) => w.add(i, bar * w.m, w.m * 0.98, n, v * (k === 0 ? 1 : 0.8), (k - 1.5) * 0.3));
    w.add(i, bar * w.m, w.m * 0.98, bass, v * 0.9, 0);
    last = v4;
  });
}

export const SONGS: Record<string, Song> = {
  /** Behind the title: the tune, alone, not sure of itself. */
  menu: {
    bpm: 58, meter: 4, root: 62, scale: MAJOR, level: -1, wet: 0.4, bars: 8, rest: [5, 9], chords: [[0, 5, 3, 4, 0, 2, 3, 0]],
    write(w) {
      const prog = w.n % 2 === 0 ? KITE_CHORDS : w.song.chords[0]!;
      if (w.n % 2 === 0) w.kite('guitar', 0, 0.62); else w.melody('guitar', 0, 0.5, { own: true });
      each(8, (b) => {
        const c = prog[b % prog.length]!;
        w.add('guitar', b * 4, 4, w.deg(c, -2), 0.5); if (w.chance(0.7)) w.add('guitar', b * 4 + 2, 2, w.deg(c + 4, -2), 0.34);
      });
      for (const [b, len] of w.spans((k) => prog[k % prog.length]!)) for (const k of [0, 2, 4]) w.add('pad', b * 4, len * 4, w.deg(prog[b]! + k, -1), 0.5);
    },
  },
  tintown: {
    bpm: 74, meter: 4, root: 62, scale: MAJOR, swing: 0.57, level: 0, wet: 0.16, bars: 8, rest: [9, 20],
    chords: [[0, 3, 0, 4, 5, 3, 4, 0], [5, 3, 0, 4, 1, 3, 0, 0], [0, 0, 3, 3, 1, 4, 0, 4]],
    write(w) {
      const busy = 0.45 + 0.25 * w.rise, solo = w.n % 3 === 0 && !w.tune;
      each(8, (bar) => {
        const c = w.chord(bar), up = w.voicing(bar, 57, 3), b = bar * 4;
        w.add('guitar', b, 2, w.deg(c, -2), 0.6, -0.12); w.add('guitar', b + 2, 2, w.deg(c + 4, -2), 0.46, -0.12);
        for (const [at, k] of [[0.5, 1], [1, 2], [1.5, 0], [2.5, 2], [3, 1], [3.5, 2]] as const) if (w.chance((at % 1 ? busy : busy * 0.8) * (solo ? 0.5 : 1))) w.add('guitar', b + at, 1, up[k % up.length]!, w.range(0.28, 0.44), -0.12);
      });
      if (solo) {
        // Somebody's radio, two roofs over, playing an old dance number.
        let d = 4;
        w.add('static', 0, 33, 60, 0.7);
        each(32, (k) => { if (w.chance(k % 4 === 0 ? 0.95 : 0.62)) { const c = w.chord(Math.floor(k / 4)); d = k % 2 === 0 ? c + w.pick([2, 4, 7, 9]) : d + w.pick([-1, 1]); w.add('radio', k, w.pick([0.45, 0.9]), w.deg(d, 0), k % 2 === 0 ? 0.42 : 0.32); if (w.chance(0.3)) w.add('radio', k + 0.5, 0.4, w.deg(d + 1, 0), 0.28); } });
        each(8, (bar) => { w.add('radio', bar * 4, 0.5, w.deg(w.chord(bar), -1), 0.4); w.add('radio', bar * 4 + 2, 0.5, w.deg(w.chord(bar) + 4, -1), 0.34); });
      } else w.melody('dust', 0, 0.6, { pan: 0.24, thin: 0.25 });
    },
  },
  waterworks: {
    bpm: 56, meter: 4, root: 59, scale: MINOR, level: -4, wet: 0.5, bars: 8, rest: [8, 18],
    chords: [[0, 0, 5, 5, 3, 3, 4, 4], [0, 2, 5, 3, 0, 6, 5, 5], [3, 3, 0, 0, 5, 6, 0, 0]],
    write(w) {
      each(8, (bar) => {
        const c = w.chord(bar), b = bar * 4;
        w.add('tube', b, 4, w.deg(c, -1), 0.62, -0.3);
        if (w.chance(0.65)) w.add('tube', b + w.pick([1.5, 2, 2.5]), 3, w.deg(c + 4, -1), 0.42, 0.3);
        if (w.chance(0.3 + 0.4 * w.rise)) w.add('tube', b + 3, 3, w.deg(c + 9, -1), 0.32, 0.1);
        if (bar % 2 === 0) { w.add('blown', b, 7.4, w.deg(c, -1), 0.3); w.add('blown', b + 0.3, 7, w.deg(c + 4, -1), 0.2, 0.4); }
      });
      // Drops, each with its own fading echo down the pipe.
      each(6, () => { const at = w.range(0, 30), n = w.deg(w.pick([0, 2, 4, 7]), 2), p = w.range(-0.8, 0.8); each(4, (k) => w.add('drip', at + k * 0.75, 0.2, n, 0.5 * 0.55 ** k, p * (k % 2 ? -1 : 1))); });
      if (w.n > 0) w.melody('blown', 0, 0.5, { thin: 0.4, pan: -0.15, hold: 0.95 });
    },
  },
  rails: {
    bpm: 102, meter: 4, root: 64, scale: DORIAN, level: 1, wet: 0.2, bars: 16, rest: [10, 20],
    chords: [[0, 0, 0, 0, 3, 3, 0, 0, 2, 2, 6, 6, 0, 0, 0, 0], [0, 0, 6, 6, 3, 3, 0, 0, 0, 0, 6, 6, 3, 3, 0, 0]],
    write(w) {
      const chug = [0, 4, 2, 4, 0, 4, 2, 6];
      each(16, (bar) => {
        const b = bar * 4, c = w.chord(w.tune ? bar >> 1 : bar), edge = Math.min(1, (bar + 1) / 4, (16 - bar) / 3);
        // Two axles over a rail joint, then the next two.
        for (const [at, n, v] of [[0, 1, 0.5], [0.3, 0, 0.38], [2, 1, 0.42], [2.3, 0, 0.3]] as const) w.add('clack', b + at, 0.2, n, v * edge, bar % 2 ? 0.25 : -0.25);
        each(8, (k) => { if (bar > 1 && bar < 15 && (k % 2 === 0 || w.chance(0.55 + 0.3 * w.rise))) w.add('muted', b + k * 0.5, 0.5, w.deg(c + chug[k]!, -2), (k % 4 === 0 ? 0.6 : 0.36) * edge, 0.15); });
      });
      // Long breaths on a mouth organ, not on every chord.
      for (const [bar, len] of w.spans((k) => w.chord(w.tune ? k >> 1 : k))) if (w.chance(0.6)) w.voicing(w.tune ? bar >> 1 : bar, 55, 3).forEach((n, k) => w.add('reed', bar * 4 + 0.5, len * 4 - 1.5, n, 0.24, (k - 1) * 0.35));
      if (w.tune) { let b = 0; for (const [d, len] of KITE4) { w.add('reed', b * 2, len * 1.9, w.deg(d), 0.62, -0.2); b += len; } } else if (w.n > 0) w.melody('reed', 0, 0.56, { from: 4, bars: 8, pan: -0.2, thin: 0.3, hold: 0.9 });
    },
  },
  freight: {
    bpm: 66, meter: 4, root: 55, scale: LYDIAN, kite: [0, 2, 5, 4, 0, 1, 4, 0], level: -3.5, wet: 0.36, bars: 8, rest: [9, 18],
    chords: [[0, 0, 1, 1, 0, 0, 4, 4], [0, 5, 1, 4, 0, 5, 1, 1], [5, 5, 1, 1, 0, 0, 0, 0]],
    write(w) {
      // Two crews working at different speeds: threes against fours.
      const a = [0, 2, 4, 7], z = [4, 7, 9];
      each(8, (bar) => {
        const c = w.chord(bar), b = bar * 4;
        w.add('tube', b, 4, w.deg(c, -2), 0.6);
        if (bar % 2 === 0) for (const k of [0, 4]) w.add('horn', b, 7.4, w.deg(c + k, -1), 0.42, k ? 0.35 : -0.35);
        if (w.n % 3 !== 2 || w.tune) each(5, (k) => { if (w.chance(0.55 + 0.3 * w.rise)) w.add('marimba', b + k * 0.75, 0.5, w.deg(c + a[(k + bar) % 4]!, 0), k === 0 ? 0.5 : 0.34, 0.4); });
        each(4, (k) => { if (w.chance(0.5)) w.add('marimba', b + k + 0.5, 0.5, w.deg(c + z[(k + bar) % 3]!, 0), 0.26, -0.4); });
      });
      if (w.n > 0) w.melody('horn', 0, 0.62, { thin: 0.3 });
      // A ship that is nowhere near.
      else { w.add('horn', 24, 5, w.deg(0, -2), 0.7, 0.6); w.add('horn', 24, 5, w.deg(4, -2), 0.5, 0.6); }
    },
  },
  street: {
    bpm: 70, meter: 4, root: 65, scale: MAJOR, swing: 0.62, level: -7, wet: 0.22, bars: 8, rest: [8, 17],
    chords: [[0, 5, 1, 4, 2, 5, 1, 4], [3, 2, 1, 0, 3, 2, 1, 4], [0, 3, 2, 5, 1, 4, 0, 0]],
    write(w) {
      each(8, (bar) => {
        const c = w.chord(bar), b = bar * 4, chord = w.voicing(bar, 53, 4).filter((_, k) => k > 0 || w.chance(0.5)), next = w.chord(bar + 1);
        w.add('bass', b, 1.7, w.deg(c, -2), 0.62); w.add('bass', b + 2, 1.2, w.deg(c + 4, -2), 0.46);
        if (w.chance(0.45)) w.add('bass', b + 3.5, 0.4, w.deg(next, -2) + w.pick([1, -1]), 0.4);
        const hits = w.pick([[0, 1.5], [0, 2.5], [0.5, 2], [0]]);
        for (const at of hits) for (const n of chord) w.add('piano', b + at, at === 0 ? 1.6 : 1.1, n, at === 0 ? 0.42 : 0.32, -0.15);
      });
      if (w.n > 0) w.melody('vibes', 0, 0.52, { pan: 0.3, thin: 0.3 });
    },
  },
  attic: {
    bpm: 80, meter: 3, root: 70, scale: MAJOR, level: -5.5, wet: 0.45, bars: 16, rest: [8, 18],
    chords: [[0, 5, 3, 4, 0, 2, 3, 4, 5, 3, 0, 4, 1, 4, 0, 0], [3, 0, 1, 5, 3, 0, 4, 4, 5, 2, 3, 0, 1, 4, 0, 0]],
    write(w) {
      each(16, (bar) => {
        const c = w.chord(bar), b = bar * 3;
        if (w.n % 3 !== 2) { w.add('box', b, 3, w.deg(c, -1), 0.4, -0.2); for (const [at, k] of [[1, 4], [2, 2]] as const) if (w.chance(0.8)) w.add('box', b + at, 1, w.deg(c + k, -1), 0.28, -0.2); }
      });
      for (const [bar, len] of w.spans()) for (const k of [0, 2, 4, 8]) w.add('pad', bar * 3, len * 3, w.deg(w.chord(bar) + k, -2), 0.6, k === 8 ? 0.2 : 0);
      if (w.tune) { w.kite('box', 1, 0.56, { pan: 0.12 }); if (w.chance(0.6)) { const first = w.notes.length; w.kite('box', 1, 0.44, { bars: [4, 8], pan: 0.12 }); for (const n of w.notes.slice(first)) n.b += 36; } } else w.melody('box', 0, 0.52, { pan: 0.12, thin: 0.2 });
      // The spring runs down.
      for (const n of w.notes) if (n.b > 40) n.b += ((n.b - 40) / 8) ** 2 * 2.6;
    },
  },
  marble: {
    bpm: 46, meter: 4, root: 62, scale: MINOR, level: -3.5, wet: 0.7, bars: 8, rest: [7, 16],
    chords: [[0, 5, 2, 6, 0, 3, 5, 6], [5, 6, 0, 0, 3, 5, 2, 6], [0, 6, 5, 2, 3, 0, 6, 6]],
    write(w) {
      choirLines(w, 'choir', w.n % 3 === 2 ? 0.34 : 0.5, 57);
      for (const [bar, len] of w.spans()) w.add('pad', bar * 4, len * 4, w.deg(w.chord(bar), -2), 0.7);
      each(8, (bar) => { if (!w.chance(0.45 + 0.3 * w.rise)) return; const c = w.chord(bar), b = bar * 4 + w.pick([0, 0, 1, 2]); [0, 2, 4, 7, 9].forEach((k, j) => w.add('harp', b + j * 0.25, 2, w.deg(c + k, -1), 0.44 - j * 0.03, -0.5 + j * 0.2)); });
      if (w.tune) w.kite('glass', 0, 0.7, { hold: 1.2 }); else if (w.n % 2) w.melody('harp', 0, 0.42, { thin: 0.5, pan: 0.3 });
    },
  },
  fair: {
    bpm: 88, meter: 3, root: 67, scale: HARMONIC, kite: [0, 4, 5, 4, 0, 3, 4, 0], level: -3, wet: 0.34, bars: 16, rest: [8, 16],
    chords: [[0, 0, 4, 4, 4, 4, 0, 0, 3, 3, 0, 0, 4, 4, 0, 0], [0, 3, 0, 4, 0, 3, 4, 0, 5, 5, 0, 0, 4, 4, 0, 0]],
    write(w) {
      each(16, (bar) => {
        const c = w.chord(bar), b = bar * 3, tones = [0, 2, 4].map((k) => { let n = w.deg(c + k, -1); while (n > 66) n -= 12; return n; });
        w.add('organ', b, 0.8, w.deg(bar % 2 ? c + 4 : c, -2), 0.7);
        for (const at of [1, 2]) for (const n of tones) w.add('organ', b + at, 0.42, n, at === 1 ? 0.36 : 0.3, 0.2);
        if (bar % 4 === 3 && w.chance(0.6)) [0, 1, 2].forEach((k) => w.add('box', b + 1 + k * 0.5, 0.5, w.deg(c + 4 + k * 2, 1), 0.34, 0.5));
      });
      if (w.tune) { w.kite('organ', 0, 0.72, { pan: -0.2, hold: 0.95 }); const first = w.notes.length; w.kite('box', 1, 0.42, { pan: 0.3 }); for (const n of w.notes.slice(first)) n.b += 24; } else w.melody('organ', 0, 0.66, { pan: -0.2, hold: 0.92, thin: 0.12 });
    },
  },
  escapement: {
    bpm: 60, meter: 4, root: 64, scale: MINOR, level: 1, wet: 0.3, bars: 12, rest: [4, 9],
    chords: [[0, 0, 0, 0, 5, 5, 3, 3, 0, 0, 4, 4], [0, 0, 5, 5, 2, 2, 6, 6, 3, 3, 0, 0]],
    write(w) {
      // Two wheels with 7 and 5 teeth drift against each other and only sometimes agree.
      const seven = [0, 4, 7, 9, 7, 4, 2], five = [0, 7, 4, 9, 2], third = 1 / 3;
      const go = w.n % 3 !== 2;
      each(12 * 4, (b) => { const k = Math.min(1, (b + 2) / 8, (50 - b) / 8); w.add('tick', b, 0.1, 60, (b % 4 === 0 ? 0.7 : 0.5) * k, -0.15); if (go) w.add('tick', b + 0.5, 0.1, 55, 0.4 * k, 0.15); });
      each(12 * 12, (k) => {
        const bar = Math.floor(k / 12), c = w.chord(w.tune ? Math.min(7, bar) : bar), swell = 0.55 + 0.45 * Math.sin((k / 144) * Math.PI);
        if (go && k % 2 === 0 && w.chance(0.62)) w.add('pizz', k * third, 0.3, w.deg(c + seven[(k / 2) % 7]!, -1), 0.44 * swell, -0.35);
        if (go && k % 3 === 0 && w.chance(0.4 + 0.4 * w.rise)) w.add('pizz', k * third, 0.3, w.deg(c + five[(k / 3) % 5]!, 0), 0.32 * swell, 0.35);
      });
      w.add('bell', 0, 8, w.deg(0, -1), 0.42); if (w.chance(0.5)) w.add('bell', 24, 8, w.deg(4, -1), 0.3, 0.3);
      if (w.chance(0.7)) w.add('ratchet', w.range(8, 40), 1, 60 + w.pick([-3, 0, 2]), 0.4, w.range(-0.7, 0.7));
      if (w.tune) w.kite('bell', 0, 0.4, { pan: 0.1 });
      const at = (k: number) => w.chord(w.tune ? Math.min(7, k) : k);
      for (const [bar, len] of w.spans(at)) { w.add('pad', bar * 4, len * 4, w.deg(at(bar), -2), 0.46); w.add('pad', bar * 4, len * 4, w.deg(at(bar) + 4, -2), 0.34); }
    },
  },
  /** Nearly nothing. A note, a long look, another note. */
  quiet: {
    bpm: 44, meter: 4, root: 62, scale: MAJOR, level: -7, wet: 0.75, bars: 8, rest: [8, 16], chords: [[0, 0, 3, 3, 0, 0, 5, 5], [3, 3, 0, 0, 5, 5, 0, 0]],
    write(w) {
      each(4, (k) => { const c = w.chord(k * 2); if (w.chance(0.8)) w.add('glass', k * 8 + w.range(0, 1.5), 5, w.deg(c + w.pick([4, 7, 9]), 0), 0.55, w.range(-0.5, 0.5)); w.add('glass', k * 8, 7, w.deg(c, -1), 0.42); });
      const bar = w.pick([0, 2, 4]);
      const first = w.notes.length;
      w.kite('guitar', 0, 0.4, { bars: w.n % 3 === 1 ? [0, 8] : [bar, bar + 2], pan: 0.1 });
      if (w.n % 3 !== 1) { const shift = w.pick([4, 8, 16]); for (const n of w.notes.slice(first)) n.b += shift; }
    },
  },
  /** The kite, found: everybody plays. */
  finish: {
    bpm: 62, meter: 4, root: 62, scale: MAJOR, level: -2.5, wet: 0.5, bars: 16, rest: [12, 16], chords: [KITE_CHORDS],
    write(w) {
      each(16, (bar) => {
        const c = KITE_CHORDS[bar % 8]!, b = bar * 4, full = bar >= 8;
        w.add('guitar', b, 4, w.deg(c, -2), 0.6);
        [4, 7, 9, 11, 9, 7].forEach((k, j) => w.add('guitar', b + 0.5 + j * 0.5, 1, w.deg(c + k, -2), 0.34, -0.2));
        for (const k of [0, 2, 4]) w.add('pad', b, 3.9, w.deg(c + k, -1), full ? 0.8 : 0.5);
        if (full) { for (const k of [0, 4, 7, 9]) w.add('choir', b, 3.9, w.deg(c + k, -1), 0.4, (k - 5) * 0.08); w.add('bass', b, 3.6, w.deg(c, -2), 0.6); }
      });
      w.kite('dust', 0, 0.62, { pan: 0.15 });
      const first = w.notes.length;
      w.kite('box', 1, 0.5, { pan: 0.25 }); w.kite('guitar', 0, 0.62);
      for (const n of w.notes.slice(first)) n.b += 32;
    },
  },
};
