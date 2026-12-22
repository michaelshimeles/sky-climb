import type { SimEvent, Surface } from '../shared/types.ts';
import index from './fx.json' with { type: 'json' };
import { clamp, db, type Kit, type Rand } from './synth.ts';

const CLIPS = index as unknown as Record<string, [number, number]>;
/** Surfaces that ring on in a hall more than others. */
const RING: Partial<Record<Surface, number>> = { metal: 0.1, glass: 0.16, crystal: 0.3, stone: 0.08 };

/** Evens the surfaces out by ear weighting. */
const TRIM: Partial<Record<Surface, number>> = { metal: 1.25, plastic: 1.25, grass: 1.2, dirt: 1.1, crystal: 0.85 };

/** Everything the body does: steps, cloth, breath, hands and landings. */
export class Foley {
  private readonly clips = new Map<string, AudioBuffer[]>();
  private readonly last = new Map<string, number>();
  private left = false;
  private breathAt = 0;
  private coatAt = 0;
  private landAt = 0;

  constructor(private readonly kit: Kit, private readonly out: AudioNode, private readonly hall: AudioNode, private readonly rand: Rand) {}

  /** Decodes the pack a few clips at a time. */
  async load(pack: ArrayBuffer): Promise<void> {
    const names = Object.keys(CLIPS);
    for (let i = 0; i < names.length; i += 6) await Promise.all(names.slice(i, i + 6).map(async (name) => {
      const [at, len] = CLIPS[name]!, group = name.slice(0, name.lastIndexOf('-'));
      const b = trim(this.kit.ctx, await this.kit.ctx.decodeAudioData(pack.slice(at, at + len)));
      const list = this.clips.get(group) ?? [];
      list.push(b); this.clips.set(group, list);
    }));
  }

  /** Plays one of a group's recordings, never the same one twice in a row, always a little different. */
  play(group: string, gain = 1, o: { rate?: number; pan?: number; at?: number; wet?: number; vary?: number; out?: AudioNode } = {}): void {
    const list = this.clips.get(group);
    if (!list?.length) return;
    let i = Math.floor(this.rand() * list.length);
    if (list.length > 1 && i === this.last.get(group)) i = (i + 1) % list.length;
    this.last.set(group, i);
    const vary = o.vary ?? 0.06, now = this.kit.ctx.currentTime;
    const opts = { rate: (o.rate ?? 1) * (1 + (this.rand() - 0.5) * 2 * vary), gain: gain * db((this.rand() - 0.5) * 3), pan: o.pan ?? 0, at: now + (o.at ?? 0) };
    this.kit.play(list[i]!, { ...opts, out: o.out ?? this.out });
    if (o.wet) this.kit.play(list[i]!, { ...opts, gain: opts.gain * o.wet, out: this.hall });
  }

  ui(out: AudioNode, sound: 'hover' | 'click' | 'join'): void { this.play(sound, 1, { out, vary: sound === 'hover' ? 0.05 : 0 }); }

  event(e: SimEvent): void {
    const now = this.kit.ctx.currentTime, r = this.rand;
    switch (e.t) {
      case 'step': {
        this.left = !this.left;
        const k = clamp((e.speed - 1) / 6.5);
        this.play(e.surface, db(-9.5 + 8 * k) * (TRIM[e.surface] ?? 1), { pan: this.left ? -0.09 : 0.09, rate: 0.96 + 0.08 * k, wet: RING[e.surface] });
        // The coat moves with every other stride, more when sprinting.
        if (now > this.coatAt && r() < 0.35 + 0.5 * k) { this.coatAt = now + 0.45; this.play('coat', db(-9 + 7 * k), { at: 0.05, rate: 1.05 }); }
        return;
      }
      case 'jump':
        this.play('coat', e.sprint ? 1.1 : 0.8, { rate: 1.1 });
        this.play('grab', 0.22, { rate: 0.8 });
        if (now > this.breathAt && r() < 0.55) { this.breathAt = now + 1.6; this.play('puff', e.sprint ? 1.1 : 0.8, { at: 0.02 }); }
        return;
      case 'land': {
        // Riding a platform down can touch and leave the ground many times a second.
        if (e.speed < 1.3 || now < this.landAt) return;
        this.landAt = now + 0.09;
        if (e.hard) {
          this.play('crash', 0.85, { vary: 0.04, wet: 0.12 });
          this.play(e.surface, 1.5, { rate: 0.72, wet: RING[e.surface] });
          this.play('gasp', 1, { at: 0.42 });
          return;
        }
        const k = clamp((e.speed - 2.5) / 12);
        this.play(e.surface, db(-9 + 11 * k), { rate: 1 - 0.16 * k, wet: RING[e.surface] });
        this.play(e.surface, db(-13 + 11 * k), { rate: 0.94 - 0.1 * k, at: 0.03 + r() * 0.03 });
        if (k > 0.12) this.play('thud', db(-17 + 17 * k), { rate: 1.08 - 0.2 * k });
        this.play('coat', 0.4 + 0.7 * k, { at: 0.02 });
        if (k > 0.45) { this.breathAt = now + 1.2; this.play('puff', 0.7 + 0.8 * k, { at: 0.05, rate: 0.9 }); }
        return;
      }
      case 'grab':
        this.play('grab', 1, { wet: RING[e.surface] });
        this.play(e.surface, 0.3, { rate: 1.18 });
        this.play('coat', 0.7, { at: 0.04 });
        return;
      case 'climb':
        this.play('haul', e.high ? 1 : 0.6, { rate: e.high ? 1 : 1.25 });
        if (e.high && now > this.breathAt) { this.breathAt = now + 1.4; this.play('puff', 1.2, { at: 0.12, rate: 0.88 }); }
        return;
      case 'roll': this.play('roll', 1, { rate: 1.12 }); return;
      case 'bounce': this.play('spring', db(-4 + 4 * clamp((e.speed - 8) / 7)), { rate: 1.12 - 0.2 * clamp((e.speed - 8) / 8), wet: 0.08 }); this.play('flap', 0.8, { at: 0.12 }); return;
      case 'crouch': this.play('coat', 0.5, { rate: e.on ? 0.92 : 1.08 }); return;
    }
  }
}

/** Decoders leave different amounts of silence in front of an mp3. Steps have to land on the frame, so it goes. */
function trim(ctx: BaseAudioContext, b: AudioBuffer): AudioBuffer {
  const d = b.getChannelData(0);
  let a = 0, z = d.length - 1, peak = 0;
  for (const v of d) peak = Math.max(peak, Math.abs(v));
  const th = peak * 0.02;
  while (a < z && Math.abs(d[a]!) < th) a++;
  while (z > a && Math.abs(d[z]!) < peak * 0.002) z--;
  a = Math.max(0, a - 32);
  const out = ctx.createBuffer(1, Math.max(1, z - a), b.sampleRate);
  out.copyToChannel(d.subarray(a, z), 0);
  return out;
}
