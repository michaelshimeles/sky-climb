import { INSTRUMENTS, type Desk, type Note, prepare } from './instruments.ts';
import { SONGS, type Song, Writer } from './songs.ts';
import { clamp, db, type Kit, type Rand } from './synth.ts';

/** How far ahead notes are handed to the audio thread, so that a slow frame never leaves a hole. */
const AHEAD = 0.6;

/** One piece of music while it plays, with its own mixer. */
class Player {
  readonly out: GainNode;
  readonly desk: Desk;
  private readonly lfo: OscillatorNode;
  private readonly extra: OscillatorNode[] = [];
  private notes: Note[] = [];
  private next = 0;
  /** Notes up to here have their instruments ready. */
  private baked = 0;
  private beat = 0;
  private time: number;
  private phrase = 0;
  private length = 0;
  rise = 0;

  constructor(private readonly kit: Kit, readonly id: string, readonly song: Song, to: AudioNode, hall: AudioNode, private readonly rand: Rand, delay: number) {
    const c = kit.ctx;
    this.out = c.createGain(); this.out.gain.value = db(song.level);
    const wet = c.createGain(); wet.gain.value = song.wet;
    this.out.connect(to); this.out.connect(wet).connect(hall);
    this.lfo = c.createOscillator(); this.lfo.frequency.value = id === 'fair' ? 0.7 : 4.9;
    const depth = c.createGain(); depth.gain.value = id === 'fair' ? 9 : id === 'marble' ? 11 : 6;
    this.lfo.connect(depth); this.lfo.start();
    this.desk = { dry: this.out, vib: depth, fx: {} };
    this.colour();
    this.time = c.currentTime + delay;
  }

  private filter(type: BiquadFilterType, f: number, q = 0.7, gain = 0): BiquadFilterNode { const b = this.kit.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = gain; return b; }
  private chain(...nodes: AudioNode[]): AudioNode { for (let i = 1; i < nodes.length; i++) nodes[i - 1]!.connect(nodes[i]!); nodes.at(-1)!.connect(this.out); return nodes[0]!; }

  /** Instrument colours that a whole section shares. */
  private colour(): void {
    const c = this.kit.ctx, fx = this.desk.fx, gain = (v: number) => { const g = c.createGain(); g.gain.value = v; return g; };
    fx.pad = this.chain(this.filter('lowpass', this.id === 'escapement' ? 520 : 900, 0.4), this.filter('highpass', 90));
    fx.horn = this.chain(this.filter('lowpass', 850, 0.6));
    fx.reed = this.chain(this.filter('highpass', 240), this.filter('peaking', 1300, 1, 5), this.filter('lowpass', 2600));
    fx.organ = this.chain(this.filter('lowpass', 2100, 0.5));
    if (this.id === 'tintown') {
      // A small speaker in a tin box.
      const crush = c.createWaveShaper(), curve = new Float32Array(257);
      for (let i = 0; i < 257; i++) curve[i] = Math.tanh(((i - 128) / 128) * 2.6);
      crush.curve = curve;
      fx.radio = this.chain(this.filter('highpass', 520, 0.9), crush, this.filter('bandpass', 1250, 0.9), this.filter('lowpass', 2300), gain(0.11));
    }
    if (this.id === 'marble' || this.id === 'finish') {
      // A mouth made of three resonances, opening and closing over half a minute.
      const input = c.createGain(), sway = c.createOscillator();
      sway.frequency.value = 0.031; sway.start(); this.extra.push(sway);
      for (const [oo, ah, q, g] of [[340, 690, 5, 1], [820, 1120, 7, 0.5], [2350, 2600, 14, 0.12]] as const) {
        const f = this.filter('bandpass', (oo + ah) / 2, q), d = gain((ah - oo) / 2.4), l = gain(g);
        sway.connect(d).connect(f.frequency);
        input.connect(f).connect(l).connect(this.out);
      }
      fx.choir = this.chain(input, this.filter('lowpass', 420), gain(0.16));
    }
  }

  private compose(): void {
    const w = new Writer(this.song, this.rand, this.phrase++, this.rise);
    this.song.write(w);
    this.notes = w.notes.sort((a, b) => a.b - b.b);
    this.next = this.baked = this.beat = 0;
    this.length = Math.max(this.song.bars * this.song.meter, (this.notes.at(-1)?.b ?? 0) + 1);
  }

  /** Hands over every note that starts within the look-ahead. `pace` below 1 slows the music down. */
  tick(pace: number): void {
    const now = this.kit.ctx.currentTime;
    if (this.time < now) this.time = now + 0.05;
    while (this.baked < this.notes.length) { if (prepare(this.kit, this.notes[this.baked]!)) break; this.baked++; }
    for (let guard = 0; guard < 400; guard++) {
      if (this.next >= this.notes.length) {
        // The phrase has run out: finish its last bar, then write another, which starts after a rest.
        const start = this.time + ((this.length - this.beat) * 60) / this.song.bpm / pace, [a, b] = this.song.rest;
        if (start > now + AHEAD) { this.advance(now, pace); return; }
        if (this.notes.length) this.time = start + a + this.rand() * (b - a);
        this.compose();
      }
      const n = this.notes[this.next]!, spb = 60 / this.song.bpm / pace, at = this.time + (n.b - this.beat) * spb;
      if (at > now + AHEAD) { this.advance(now, pace); return; }
      this.next++;
      INSTRUMENTS[n.i](this.kit, this.desk, at, n.n, clamp(n.v), n.d * spb, n.p ?? 0);
    }
  }
  /** Moves the clock to the edge of the look-ahead, so a change of pace only touches what comes after it. */
  private advance(now: number, pace: number): void {
    const to = now + AHEAD, d = to - this.time;
    if (d <= 0) return;
    this.beat += (d * this.song.bpm * pace) / 60; this.time = to;
  }

  stop(seconds: number): void {
    const t = this.kit.ctx.currentTime;
    this.out.gain.setTargetAtTime(0, t, seconds / 4);
    for (const o of [this.lfo, ...this.extra]) o.stop(t + seconds + 8);
    this.lfo.onended = () => this.out.disconnect();
  }
}

/** Chooses the piece for the place and hands over from one to the next. */
export class Music {
  private player: Player | null = null;
  private want = '';
  private since = 0;

  constructor(private readonly kit: Kit, private readonly to: AudioNode, private readonly hall: AudioNode, private readonly rand: Rand) {}

  get playing(): string { return this.player?.id ?? ''; }

  /** `settled` is false during falls, when the place changes too fast to mean anything. */
  update(id: string, rise: number, pace: number, settled: boolean): void {
    const now = this.kit.ctx.currentTime;
    if (id !== this.want) { this.want = id; this.since = now; }
    if (SONGS[id] && id !== this.playing && settled && (!this.player || now - this.since > 2)) {
      this.player?.stop(11);
      this.player = new Player(this.kit, id, SONGS[id]!, this.to, this.hall, this.rand, this.player ? 2 : 1.2);
      this.kit.tidy();
    }
    if (this.player) { this.player.rise = rise; this.player.tick(pace); }
  }
}
