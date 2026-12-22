import type { AudioFrame } from '../game/contracts.ts';
import { clamp, db, type Kit, noise, type Rand } from './synth.ts';

/** How open each place is to the wind. Corridors and rooms are calmer than bare rails. */
const OPEN: Record<string, number> = { tintown: 0.8, waterworks: 0.75, rails: 1.1, freight: 1, street: 0.9, attic: 0.55, marble: 0.8, fair: 0.75, escapement: 0.6, quiet: 0.5 };

/** Air: a steady body, slow gusts, a thin whistle high up, and the roar of a long fall. */
export class Wind {
  private readonly body: GainNode; private readonly bodyTone: BiquadFilterNode;
  private readonly swirl: GainNode; private readonly swirlTone: BiquadFilterNode; private readonly swirlPan: StereoPannerNode | null;
  private readonly whistle: GainNode; private readonly whistleTone: BiquadFilterNode;
  private readonly rush: GainNode; private readonly rushTone: BiquadFilterNode;
  private readonly rumble: GainNode;
  private readonly flutter: GainNode;
  /** Two breezes that come and go on their own: a low one, and a smaller one that wanders from side to side. */
  private readonly gusts = [{ now: 0.4, to: 0.4, next: 0, pace: 0.05 }, { now: 0, to: 0, next: 1, pace: 0.09 }];
  private nextPass = 0;
  private tear = 0.5;
  private readonly grit: AudioBuffer;

  constructor(private readonly kit: Kit, private readonly out: AudioNode, private readonly rand: Rand) {
    const c = kit.ctx, soft = noise(c, 7.3, 0.94), dark = noise(c, 6.1, 0.985), pale = noise(c, 5.1, 0.7);
    this.grit = pale;
    const loop = (b: AudioBuffer, rate: number) => kit.play(b, { out: feed, loop: true, rate });
    const gain = (v = 0) => { const g = c.createGain(); g.gain.value = v; return g; };
    const filter = (type: BiquadFilterType, f: number, q: number) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
    let feed: GainNode = gain(1);

    this.bodyTone = filter('lowpass', 420, 0.3); this.body = gain();
    feed.connect(filter('highpass', 70, 0.5)).connect(this.bodyTone).connect(this.body).connect(out);
    loop(soft, 1);

    feed = gain(1); this.swirlTone = filter('bandpass', 600, 1.5); this.swirl = gain(); this.swirlPan = c.createStereoPanner?.() ?? null;
    const swirl = feed.connect(this.swirlTone).connect(this.swirl);
    if (this.swirlPan) swirl.connect(this.swirlPan).connect(out); else swirl.connect(out);
    loop(pale, 0.8);

    feed = gain(1); this.whistleTone = filter('bandpass', 900, 28); this.whistle = gain();
    feed.connect(this.whistleTone).connect(this.whistle).connect(out);
    loop(pale, 0.93);

    feed = gain(1); this.rushTone = filter('bandpass', 700, 0.45); this.rush = gain();
    feed.connect(this.rushTone).connect(this.rush);
    loop(pale, 1.07);

    feed = gain(1); this.rumble = gain();
    feed.connect(filter('lowpass', 190, 0.7)).connect(this.rumble);
    loop(dark, 0.7);

    // The coat beating in the wind: the roar is chopped by two uneven slow waves.
    this.flutter = gain(1);
    const deep = gain(0);
    this.flutterDepth = deep;
    for (const f of [7.3, 11.9]) { const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.connect(deep); o.start(); }
    deep.connect(this.flutter.gain);
    this.rush.connect(this.flutter); this.rumble.connect(this.flutter);
    this.flutter.connect(out);
  }
  private readonly flutterDepth: GainNode;

  update(f: AudioFrame, menu: boolean): void {
    const c = this.kit.ctx, t = c.currentTime, set = (p: AudioParam, v: number, tc: number) => p.setTargetAtTime(v, t, tc);
    for (const w of this.gusts) {
      if (t > w.next) { w.next = t + 0.9 + this.rand() * 4.5; w.to = this.rand() ** 1.7; }
      w.now += (w.to - w.now) * (w.to > w.now ? w.pace : w.pace * 0.5);
    }
    const high = clamp((menu ? 120 : f.height) / 900), open = OPEN[f.section] ?? 0.8, g = this.gusts[0]!.now, s = this.gusts[1]!.now;
    set(this.body.gain, db(-37 + 6 * high ** 0.6 + 12 * g) * open * 2, 0.25);
    set(this.bodyTone.frequency, 260 + 380 * high + 900 * g, 0.3);
    set(this.swirl.gain, db(-35 + 6 * high ** 0.6 + 14 * s) * open * clamp(s * 6) * 1.6, 0.2);
    set(this.swirlTone.frequency, 330 + 1050 * s + 250 * high, 0.3);
    if (this.swirlPan) set(this.swirlPan.pan, Math.sin(t * 0.23) * 0.55, 0.3);
    // The string itself, and every loose wire, sings when the wind leans on it.
    set(this.whistle.gain, 0.9 * high ** 1.3 * clamp(s * 1.7 - 0.6) * open, 0.4);
    set(this.whistleTone.frequency, 640 + 520 * s + 300 * high, 0.8);
    // Nothing much below 7 m/s, so that ordinary jumps stay quiet, then the whole room.
    const v = clamp((f.fall - 7) / 38), run = f.airborne ? 0 : clamp((f.speed - 5) / 3) * 0.03;
    // Never steady: the air tears and closes again.
    this.tear += (this.rand() - this.tear) * 0.22;
    const torn = 0.55 + 0.9 * this.tear;
    set(this.rush.gain, 0.4 * v ** 1.3 * torn + run, f.fall > 0 ? 0.12 : 0.09);
    set(this.rushTone.frequency, 420 + 1300 * v + 700 * v * (this.tear - 0.5), 0.15);
    set(this.rumble.gain, 0.5 * v ** 1.6 * (1.5 - 0.5 * torn), f.fall > 0 ? 0.2 : 0.09);
    set(this.flutterDepth.gain, 0.26 * v, 0.2);
    // Things going by: a quick swish on one side.
    if (f.fall > 15 && t > this.nextPass) {
      this.nextPass = t + (0.35 + this.rand() * 1.5) * (22 / f.fall);
      this.pass(clamp(f.fall / 45));
    }
  }

  private pass(v: number): void {
    const c = this.kit.ctx, t = c.currentTime, side = this.rand() < 0.5 ? -1 : 1, len = 0.42 - 0.2 * v;
    const bp = c.createBiquadFilter(), g = c.createGain(), pan = c.createStereoPanner?.();
    bp.type = 'bandpass'; bp.Q.value = 1.1; bp.frequency.setValueAtTime(2300, t); bp.frequency.exponentialRampToValueAtTime(480, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.8 * v * (0.5 + this.rand() * 0.5), t + len * 0.42); g.gain.linearRampToValueAtTime(0, t + len);
    let end: AudioNode = g;
    bp.connect(g);
    if (pan) { pan.pan.setValueAtTime(side * 0.25, t); pan.pan.linearRampToValueAtTime(side * 0.95, t + len); g.connect(pan); end = pan; }
    end.connect(this.out);
    const s = this.kit.play(this.grit, { out: bp, offset: this.rand() * 4 });
    s.stop(t + len + 0.02); s.addEventListener('ended', () => end.disconnect());
  }
}
