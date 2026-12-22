// Building blocks for sound made from arithmetic: noise, struck and plucked things, a hall, and one place to start notes from.

export type Rand = () => number;
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
export const db = (d: number) => 10 ** (d / 20);

/** Noise that loops without a seam. `tilt` 0 is white, towards 1 the highs fall away. */
export function noise(ctx: BaseAudioContext, seconds: number, tilt: number, channels = 2): AudioBuffer {
  const n = Math.floor(seconds * ctx.sampleRate), x = Math.floor(0.25 * ctx.sampleRate), b = ctx.createBuffer(channels, n, ctx.sampleRate);
  for (let c = 0; c < channels; c++) {
    const raw = new Float32Array(n + x), out = b.getChannelData(c);
    let y = 0, sum = 0;
    for (let i = 0; i < n + x; i++) { y = y * tilt + (Math.random() * 2 - 1) * (1 - tilt * 0.9); raw[i] = y; sum += y * y; }
    const k = 0.25 / Math.sqrt(sum / (n + x));
    for (let i = 0; i < n; i++) out[i] = raw[i]! * k;
    for (let i = 0; i < x; i++) { const f = i / x; out[i] = (raw[i]! * Math.sqrt(f) + raw[n + i]! * Math.sqrt(1 - f)) * k; }
  }
  return b;
}

/** A large soft hall. The highs die first, as they do in air. */
export function hall(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const sr = ctx.sampleRate, n = Math.floor(seconds * sr), b = ctx.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let lo = 0, hp = 0, sum = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr, k = clamp(0.62 - t * 0.21, 0.07, 1);
      lo += ((Math.random() * 2 - 1) - lo) * k;
      hp += (lo - hp) * 0.012;
      const v = (lo - hp) * Math.min(1, t / 0.018) * Math.exp((-t * 6.2) / seconds) / Math.sqrt(k);
      d[i] = v; sum += v * v;
    }
    const g = 1 / Math.sqrt(sum);
    for (let i = 0; i < n; i++) d[i]! *= g;
  }
  return b;
}

/** Bakes run at this rate: enough for soft instruments, a quarter less memory. */
const RATE = 32000;
const finishBake = (ctx: BaseAudioContext, y: Float32Array<ArrayBuffer>, fade = 0.08): AudioBuffer => {
  let p = 0;
  for (const v of y) p = Math.max(p, Math.abs(v));
  const f = Math.floor(fade * RATE), n = y.length;
  for (let i = 0; i < n; i++) y[i] = (y[i]! / (p || 1)) * Math.min(1, (n - i) / f);
  const b = ctx.createBuffer(1, n, RATE);
  b.copyToChannel(y, 0);
  return b;
};

/** Anything struck: a sum of ringing partials [ratio, loudness, decay in seconds], with a short knock at the start. */
export function struck(ctx: BaseAudioContext, f: number, partials: readonly (readonly [number, number, number])[], seconds: number, knock = 0, knockHz = 1800): AudioBuffer {
  const n = Math.floor(seconds * RATE), y = new Float32Array(n);
  for (const [ratio, amp, decay] of partials) {
    const w = (2 * Math.PI * f * ratio) / RATE;
    if (w > 2.7) continue;
    // A two-pole resonator: the cheapest exact way to draw a decaying sine.
    const r = Math.exp(-1 / (decay * RATE)), a = 2 * r * Math.cos(w), b = -r * r;
    let y1 = 0, y2 = -Math.sin(w) * amp / r;
    for (let i = 0; i < n; i++) { const v = a * y1 + b * y2; y2 = y1; y1 = v; y[i]! += v; }
  }
  // A few samples of rise, or every note starts with a click.
  for (let i = 0; i < 40; i++) y[i]! *= i / 40;
  if (knock > 0) {
    const k = 1 - Math.exp((-2 * Math.PI * knockHz) / RATE);
    let s = 0;
    for (let i = 0; i < 0.03 * RATE; i++) { s += ((Math.random() * 2 - 1) - s) * k; y[i]! += s * knock * Math.exp(-i / (0.006 * RATE)) * Math.min(1, i / 12); }
  }
  return finishBake(ctx, y);
}

export interface PluckOpts { bright: number; /** Seconds for the note to fade by 60 dB. */ ring: number; body?: number; /** Where along the string it is plucked, 0..0.5. */ at?: number }
/** A plucked string: a burst of noise going round a loop that softens it a little on every turn. */
export function pluck(ctx: BaseAudioContext, f: number, o: PluckOpts): AudioBuffer {
  const seconds = Math.min(o.ring * 0.8, 3.6), n = Math.floor(seconds * RATE), y = new Float32Array(n), period = RATE / f - 0.5, d = Math.floor(period), frac = period - d;
  const burst = new Float32Array(d), k = 1 - Math.exp((-2 * Math.PI * (700 + 6500 * o.bright)) / RATE), at = Math.max(1, Math.floor(d * (o.at ?? 0.21)));
  let s = 0;
  for (let i = 0; i < d; i++) { s += ((Math.random() * 2 - 1) - s) * k; burst[i] = s; }
  for (let i = 0; i < d; i++) y[i] = burst[i]! - burst[(i + d - at) % d]!;
  const loss = 0.001 ** (1 / (f * o.ring));
  for (let i = d; i < n; i++) y[i]! += loss * 0.5 * ((1 - frac) * y[i - d]! + (i > d ? y[i - d - 1]! : 0) + (i > d + 1 ? frac * y[i - d - 2]! : 0));
  // The wooden box behind the string.
  if (o.body) for (const [bf, bq, bg] of [[112, 9, 0.9], [218, 11, 0.7], [410, 8, 0.4]] as const) {
    const w = (2 * Math.PI * bf) / RATE, r = Math.exp((-Math.PI * bf) / bq / RATE), a = 2 * r * Math.cos(w), b = -r * r, g = (1 - r) * bg * o.body * 2;
    let y1 = 0, y2 = 0;
    for (let i = 0; i < n; i++) { const v = a * y1 + b * y2 + y[i]! * g; y2 = y1; y1 = v; y[i]! += v; }
  }
  return finishBake(ctx, y, 0.25);
}

/** Free-form bake: `fn` gets the time in seconds. */
export function draw(ctx: BaseAudioContext, seconds: number, fn: (t: number, i: number) => number): AudioBuffer {
  const n = Math.floor(seconds * RATE), y = new Float32Array(n);
  for (let i = 0; i < n; i++) y[i] = fn(i / RATE, i);
  return finishBake(ctx, y, 0.02);
}

export interface PlayOpts { rate?: number; gain?: number; pan?: number; at?: number; out?: AudioNode; offset?: number; seconds?: number; attack?: number; loop?: boolean }

/** Starts sounds, keeps baked instruments, and bends every pitch together for slow motion. */
export class Kit {
  /** Added to every playback rate: 0 normally, below 0 in slow motion. */
  readonly bend: ConstantSourceNode;
  /** The same bend for oscillators, in cents. */
  readonly cents: ConstantSourceNode;
  private readonly baked = new Map<string, { b: AudioBuffer; used: number }>();
  private readonly waves = new Map<string, PeriodicWave>();

  constructor(readonly ctx: BaseAudioContext) {
    this.bend = ctx.createConstantSource(); this.cents = ctx.createConstantSource();
    this.bend.offset.value = this.cents.offset.value = 0;
    this.bend.start(); this.cents.start();
  }

  setBend(ratio: number, tc = 0.06): void {
    this.bend.offset.setTargetAtTime(ratio - 1, this.ctx.currentTime, tc);
    this.cents.offset.setTargetAtTime(1200 * Math.log2(ratio), this.ctx.currentTime, tc);
  }

  bake(key: string, make: () => AudioBuffer): AudioBuffer {
    let e = this.baked.get(key);
    if (!e) this.baked.set(key, (e = { b: make(), used: 0 }));
    e.used = this.ctx.currentTime;
    return e.b;
  }
  has(key: string): boolean { return this.baked.has(key); }
  /** Forgets instruments nobody has played for a while. */
  tidy(age = 90): void { for (const [k, e] of this.baked) if (this.ctx.currentTime - e.used > age) this.baked.delete(k); }

  wave(key: string, partials: number[]): PeriodicWave {
    let w = this.waves.get(key);
    if (!w) this.waves.set(key, (w = this.ctx.createPeriodicWave(new Float32Array(partials.length + 1), new Float32Array([0, ...partials]))));
    return w;
  }

  play(buffer: AudioBuffer, o: PlayOpts & { out: AudioNode }): AudioBufferSourceNode {
    const c = this.ctx, src = c.createBufferSource(), g = c.createGain(), rate = o.rate ?? 1, t = Math.max(c.currentTime, o.at ?? 0);
    src.buffer = buffer; src.playbackRate.value = rate; src.loop = !!o.loop;
    const follow = c.createGain(); follow.gain.value = rate;
    this.bend.connect(follow).connect(src.playbackRate);
    const level = o.gain ?? 1;
    if (o.attack) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + o.attack); } else g.gain.value = level;
    src.connect(g);
    let end: AudioNode = g;
    if (o.pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(o.pan, -1, 1); g.connect(p); end = p; }
    end.connect(o.out);
    src.onended = () => { end.disconnect(); this.bend.disconnect(follow); follow.disconnect(); };
    src.start(t, o.offset ?? 0);
    if (o.seconds) { g.gain.setTargetAtTime(0, t + o.seconds, 0.05); src.stop(t + o.seconds + 0.4); }
    return src;
  }

  /** An oscillator note with a soft start and end. Returns the envelope, so callers can shape it further. */
  tone(o: { f: number; wave: PeriodicWave | OscillatorType; at: number; seconds: number; attack: number; release: number; gain: number; detune?: number; pan?: number; vibrato?: AudioNode; out: AudioNode }): GainNode {
    const c = this.ctx, osc = c.createOscillator(), g = c.createGain(), t = Math.max(c.currentTime, o.at), hold = Math.max(o.seconds, o.attack);
    if (o.wave instanceof PeriodicWave) osc.setPeriodicWave(o.wave); else osc.type = o.wave;
    osc.frequency.value = o.f; osc.detune.value = o.detune ?? 0;
    this.cents.connect(osc.detune); o.vibrato?.connect(osc.detune);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(o.gain, t + o.attack);
    g.gain.setTargetAtTime(0, t + hold, o.release / 4);
    osc.connect(g);
    let end: AudioNode = g;
    if (o.pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(o.pan, -1, 1); g.connect(p); end = p; }
    end.connect(o.out);
    osc.onended = () => { end.disconnect(); this.cents.disconnect(osc.detune); o.vibrato?.disconnect(osc.detune); };
    osc.start(t); osc.stop(t + hold + o.release * 1.6);
    return g;
  }
}
