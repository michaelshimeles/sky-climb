// The band. Every instrument is a function that starts one note.
import { draw, hz, type Kit, pluck, struck } from './synth.ts';

/** Where a piece of music sends its sound. `vib` is a slow shared wobble in cents. */
export interface Desk { dry: AudioNode; vib: AudioNode; /** Extra inputs with their own colour, made on demand by the piece. */ fx: Record<string, AudioNode> }
export interface Note { /** Beat within the phrase. */ b: number; /** Length in beats. */ d: number; /** MIDI pitch. */ n: number; /** 0..1 */ v: number; i: Instrument; p?: number }
interface Player {
  (k: Kit, desk: Desk, at: number, n: number, v: number, seconds: number, pan: number): void;
  /** Bakes one missing sound that a note needs. False when there was nothing left to do. */
  ready?: (k: Kit, n: number) => boolean;
}

/**
 * Plays from the nearest of a few baked pitches, so that nothing is stretched by more than a few semitones. `takes` bakes each pitch more
 * than once, so that a repeated note never sounds like a copy. `touch` makes soft notes darker, as fingers and hammers do.
 */
const sampled = (name: string, step: number, make: (k: Kit, f: number, n: number) => AudioBuffer, level: number, o: { damp?: boolean; takes?: number; touch?: number } = {}): Player => {
  const near = (n: number) => Math.round(n / step) * step, takes = o.takes ?? 1, baked = (k: Kit, p: number, take: number) => k.bake(`${name}${p}.${take}`, () => make(k, hz(p), p));
  const player: Player = (k, desk, at, n, v, seconds, pan) => {
    const p = near(n);
    let out = desk.dry, lp: BiquadFilterNode | null = null;
    if (o.touch) { lp = k.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.2; lp.frequency.value = Math.min(15000, 500 + hz(n) * 2 + o.touch * v * v); lp.connect(desk.dry); out = lp; }
    const src = k.play(baked(k, p, Math.floor(Math.random() * takes)), { at, rate: 2 ** ((n - p) / 12), gain: level * v ** 1.4, pan, out, seconds: o.damp ? seconds : undefined });
    if (lp) src.addEventListener('ended', () => lp.disconnect());
  };
  player.ready = (k, n) => { for (let take = 0; take < takes; take++) if (!k.has(`${name}${near(n)}.${take}`)) { baked(k, near(n), take); return true; } return false; };
  return player;
};

const ORGAN = [1, 0.55, 0.12, 0.34, 0.05, 0.09, 0, 0.12], REED = [1, 0.62, 0.7, 0.42, 0.36, 0.2, 0.16, 0.1, 0.08, 0.05], PIPE = [1, 0.05, 0.22, 0.02, 0.06], GLASS = [1, 0.12, 0.03];

export const INSTRUMENTS = {
  guitar: sampled('gtr', 6, (k, f, n) => pluck(k.ctx, f, { bright: 0.34, ring: 4.6 - (n - 40) * 0.05, body: 0.9 }), 0.5, { takes: 2, touch: 9000 }),
  /** Older strings, played close to the bridge. */
  dust: sampled('dst', 6, (k, f, n) => pluck(k.ctx, f, { bright: 0.62, ring: 2.5 - (n - 50) * 0.03, body: 0.5, at: 0.11 }), 0.36, { takes: 2, touch: 12000 }),
  harp: sampled('hrp', 6, (k, f, n) => pluck(k.ctx, f, { bright: 0.16, ring: 6 - (n - 40) * 0.05, at: 0.42 }), 0.5, { touch: 7000 }),
  muted: sampled('mut', 6, (k, f) => pluck(k.ctx, f, { bright: 0.3, ring: 0.42, body: 1.2, at: 0.13 }), 0.5, { takes: 3, touch: 6000 }),
  pizz: sampled('piz', 6, (k, f) => pluck(k.ctx, f, { bright: 0.12, ring: 0.7, body: 0.8, at: 0.3 }), 0.55, { takes: 2, touch: 6000 }),
  bass: sampled('bas', 6, (k, f) => pluck(k.ctx, f, { bright: 0.1, ring: 2.6, body: 0.7, at: 0.3 }), 0.75, { damp: true, touch: 3000 }),
  /** A length of pipe hit with something soft. */
  tube: sampled('tub', 6, (k, f) => struck(k.ctx, f, [[1, 1, 1.5], [2.756, 0.42, 0.8], [5.404, 0.16, 0.34], [8.93, 0.05, 0.14]], 4, 0.25, 900), 0.4),
  marimba: sampled('mar', 6, (k, f) => struck(k.ctx, f, [[1, 1, 0.36], [3.93, 0.2, 0.1], [9.2, 0.05, 0.035]], 1.4, 0.3, 1400), 0.5, { touch: 7000 }),
  vibes: sampled('vib', 6, (k, f) => struck(k.ctx, f, [[1, 1, 1.5], [1.002, 0.35, 1.4], [3.98, 0.16, 0.5], [10.1, 0.03, 0.1]], 3.6, 0.1, 1500), 0.4, { touch: 9000 }),
  /** Steel comb, brass drum: bright for a moment, then almost a pure note. */
  box: sampled('box', 6, (k, f) => struck(k.ctx, f, [[1, 1, 0.85], [2.001, 0.24, 0.5], [3.01, 0.1, 0.3], [6.27, 0.12, 0.1], [11.4, 0.05, 0.04]], 2.8, 0.18, 5000), 0.36, { touch: 16000 }),
  bell: sampled('bel', 6, (k, f) => struck(k.ctx, f, [[0.5, 0.5, 2.6], [1, 1, 2], [1.19, 0.5, 1.5], [1.5, 0.22, 1.2], [2, 0.5, 1], [2.51, 0.16, 0.6], [3.02, 0.1, 0.4]], 5, 0.12, 2500), 0.34),
  /** Electric piano: a tine, a tone bar and a small hammer. */
  piano: sampled('epn', 6, (k, f) => draw(k.ctx, 3.4, (t) => {
    const w = 2 * Math.PI * f * t;
    return Math.sin(w + 0.9 * Math.exp(-t / 0.5) * Math.sin(w)) * Math.exp(-t / 1.15) + 0.09 * Math.sin(14 * w) * Math.exp(-t / 0.045) * (f < 500 ? 1 : 0.3);
  }), 0.36, { damp: true, touch: 7000 }),
  /** Air across the top of a pipe. */
  blown: ((k, desk, at, n, v, s, pan) => {
    const f = hz(n), a = 0.12 + 0.1 * (1 - v), c = k.ctx;
    k.tone({ f, wave: k.wave('pipe', PIPE), at, seconds: s, attack: a, release: 0.5, gain: 0.16 * v, pan, vibrato: desk.vib, out: desk.dry });
    const src = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
    src.buffer = k.bake('air', () => draw(c, 2.5, () => Math.random() * 2 - 1)); src.loop = true;
    bp.type = 'bandpass'; bp.frequency.value = f * 1.01; bp.Q.value = 9; k.cents.connect(bp.detune);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.42 * v, at + a * 0.5); g.gain.setTargetAtTime(0.16 * v, at + a, 0.12); g.gain.setTargetAtTime(0, at + s, 0.12);
    src.connect(bp).connect(g).connect(desk.dry);
    src.onended = () => { g.disconnect(); k.cents.disconnect(bp.detune); };
    src.start(at, Math.random() * 2); src.stop(at + s + 0.9);
  }) as Player,
  /** A mouth organ, half a street away. */
  reed: ((k, desk, at, n, v, s, pan) => { for (const [d, g] of [[-5, 1], [6, 0.7]] as const) k.tone({ f: hz(n), wave: k.wave('reed', REED), at, seconds: s, attack: 0.09, release: 0.28, gain: 0.05 * v * g, detune: d, pan, vibrato: desk.vib, out: desk.fx.reed ?? desk.dry }); }) as Player,
  radio: ((k, desk, at, n, v, s) => { for (const d of [-7, 5]) k.tone({ f: hz(n), wave: k.wave('reed', REED), at, seconds: s, attack: 0.03, release: 0.12, gain: 0.3 * v, detune: d, vibrato: desk.vib, out: desk.fx.radio ?? desk.dry }); }) as Player,
  /** What comes out of the radio when nothing else does: hiss, crackle, and a dial being turned at the start. */
  static: ((k, desk, at, _n, v, s) => {
    const out = desk.fx.radio ?? desk.dry, b = k.bake('static', () => { let c = 0; return draw(k.ctx, 4.2, () => { c *= 0.93; if (Math.random() < 0.00035) c = Math.random() * 2 - 1; return c + (Math.random() * 2 - 1) * 0.05; }); });
    k.play(b, { at, gain: 0.32 * v, out, loop: true, attack: 0.05, seconds: s });
    k.play(k.bake('dial', () => draw(k.ctx, 0.75, (t) => Math.sin(2 * Math.PI * (2100 * t - 1500 * t * t + 14 * Math.sin(t * 31))) * Math.sin((Math.PI * t) / 0.75) ** 2)), { at: at + 0.1, gain: 0.12 * v, out });
  }) as Player,
  /** Low brass with a mute in it, for ships and yards. */
  horn: ((k, desk, at, n, v, s, pan) => { for (const [d, g] of [[-6, 1], [5, 0.8]] as const) k.tone({ f: hz(n), wave: k.wave('horn', [1, 0.7, 0.46, 0.26, 0.14, 0.07, 0.03]), at, seconds: s, attack: Math.min(0.5, s * 0.4), release: 0.7, gain: 0.07 * v * g, detune: d, pan, vibrato: desk.vib, out: desk.fx.horn ?? desk.dry }); }) as Player,
  /** A wide bed of strings. Takes its time. */
  pad: ((k, desk, at, n, v, s, pan) => { for (const [d, p] of [[-8, -0.6], [0, 0], [7, 0.6]] as const) k.tone({ f: hz(n), wave: 'sawtooth', at, seconds: s, attack: Math.min(3.2, s * 0.5), release: 3.4, gain: 0.026 * v, detune: d, pan: pan + p, out: desk.fx.pad ?? desk.dry }); }) as Player,
  choir: ((k, desk, at, n, v, s, pan) => { for (const [d, p] of [[-9, -0.3], [6, 0.3]] as const) k.tone({ f: hz(n), wave: 'sawtooth', at, seconds: s, attack: Math.min(1.6, s * 0.4), release: 2.4, gain: 0.11 * v, detune: d, pan: pan + p, vibrato: desk.vib, out: desk.fx.choir ?? desk.dry }); }) as Player,
  organ: ((k, desk, at, n, v, s, pan) => { for (const [d, g] of [[-3, 1], [4, 0.6]] as const) k.tone({ f: hz(n), wave: k.wave('organ', ORGAN), at, seconds: Math.max(0.06, s - 0.04), attack: 0.025, release: 0.16, gain: 0.075 * v * g, detune: d, pan, vibrato: desk.vib, out: desk.fx.organ ?? desk.dry }); }) as Player,
  /** The rim of a wine glass. */
  glass: ((k, desk, at, n, v, s, pan) => { for (const [d, g] of [[-1, 1.2], [3, 0.4]] as const) k.tone({ f: hz(n), wave: k.wave('glass', GLASS), at, seconds: s, attack: Math.min(1.8, s * 0.45), release: 3.6, gain: 0.055 * v * g, detune: d, pan, out: desk.dry }); }) as Player,

  drip: ((k, desk, at, n, v, _s, pan) => {
    const b = k.bake('drip', () => draw(k.ctx, 0.3, (t) => Math.sin(2 * Math.PI * (620 * t + 900 * t * t * 6)) * Math.exp(-t / 0.05) * Math.min(1, t / 0.002)));
    k.play(b, { at, rate: hz(n) / 880, gain: 0.2 * v, pan, out: desk.dry });
  }) as Player,
  /** Wheel over a gap between rails. */
  clack: ((k, desk, at, n, v, _s, pan) => {
    const b = k.bake(`clack${n % 2}`, () => { let s = 0; return draw(k.ctx, 0.2, (t) => { s += (Math.random() * 2 - 1 - s) * 0.22; return s * Math.exp(-t / 0.016) * 1.3 + Math.sin(2 * Math.PI * (n % 2 ? 96 : 118) * t) * Math.exp(-t / 0.05) + 0.12 * Math.sin(2 * Math.PI * 1130 * t) * Math.exp(-t / 0.03); }); });
    k.play(b, { at, rate: 0.97 + Math.random() * 0.06, gain: 0.34 * v, pan, out: desk.dry });
  }) as Player,
  tick: ((k, desk, at, n, v, _s, pan) => {
    const b = k.bake('tick', () => { let s = 0; return draw(k.ctx, 0.12, (t) => { s += (Math.random() * 2 - 1 - s) * 0.5; return s * Math.exp(-t / 0.0022) + 0.5 * Math.sin(2 * Math.PI * 2350 * t) * Math.exp(-t / 0.009) + 0.35 * Math.sin(2 * Math.PI * 820 * t) * Math.exp(-t / 0.014); }); });
    k.play(b, { at, rate: 2 ** ((n - 60) / 12), gain: 0.2 * v, pan, out: desk.dry });
  }) as Player,
  /** A toothed wheel letting go of its catch. */
  ratchet: ((k, desk, at, n, v, _s, pan) => {
    const b = k.bake('ratchet', () => { let s = 0; return draw(k.ctx, 0.7, (t) => { const u = (t * 17) % 1 / 17; s += (Math.random() * 2 - 1 - s) * 0.5; return (s * Math.exp(-u / 0.002) + 0.4 * Math.sin(2 * Math.PI * 1700 * u) * Math.exp(-u / 0.006)) * Math.min(1, (0.7 - t) * 3); }); });
    k.play(b, { at, rate: 2 ** ((n - 60) / 12), gain: 0.12 * v, pan, out: desk.dry });
  }) as Player,
} satisfies Record<string, Player>;
export type Instrument = keyof typeof INSTRUMENTS;
/** Bakes ahead for a note, one sound per call, so that no frame pays for a whole phrase. */
export const prepare = (k: Kit, note: Note): boolean => (INSTRUMENTS[note.i] as Player).ready?.(k, note.n) ?? false;
