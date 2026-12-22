import type { AudioFrame, Settings } from '../game/contracts.ts';
import type { SimEvent } from '../shared/types.ts';
import { sectionSpan } from './places.ts';
import { Foley } from './foley.ts';
import { Music } from './music.ts';
import { clamp, hall, Kit, type Rand } from './synth.ts';
import { Wind } from './wind.ts';

const loudness = (v: number) => clamp(v) ** 1.7;

/**
 * The whole sound of the game on one audio context, which may be a live one or an offline one for tests.
 *
 *   music, wind, body sounds -> tone (slow motion, blows to the head, pause) -> master -> limiter -> out
 *   narrator ----------------------------------------------------------------->
 */
export class Engine {
  readonly kit: Kit;
  readonly voiceIn: GainNode;
  readonly fxIn: GainNode;
  readonly uiIn: GainNode;
  private readonly fxLevel: GainNode; private readonly fxHold: GainNode;
  private readonly musicLevel: GainNode; private readonly musicDuck: GainNode; private readonly musicFall: GainNode;
  private readonly windLevel: GainNode; private readonly windDuck: GainNode;
  private readonly voiceLevel: GainNode; private readonly voiceKit: Kit;
  private readonly tone: BiquadFilterNode;
  private readonly master: GainNode;
  readonly out: GainNode;
  private readonly music: Music; private readonly wind: Wind; readonly foley: Foley;

  private paused = false;
  private daze = 0;
  private falling = 0; private worst = 0; private hushUntil = 0;
  private lastSlow = -1; private lastUpdate = -1;
  private finished = false;

  constructor(readonly ctx: BaseAudioContext, rand: Rand = Math.random) {
    const c = ctx, gain = (v = 1) => { const g = c.createGain(); g.gain.value = v; return g; };
    this.kit = new Kit(c); this.voiceKit = new Kit(c);
    const limiter = c.createDynamicsCompressor();
    limiter.threshold.value = -5; limiter.knee.value = 3; limiter.ratio.value = 20; limiter.attack.value = 0.002; limiter.release.value = 0.16;
    this.master = gain(); this.out = gain();
    this.master.connect(limiter).connect(this.out).connect(c.destination);
    this.tone = c.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 20000; this.tone.Q.value = 0.3;
    this.tone.connect(this.master);

    const room = c.createConvolver(), roomIn = gain(), roomOut = gain(0.9);
    room.normalize = false; room.buffer = hall(c, 3.4);
    roomIn.connect(room).connect(roomOut).connect(this.tone);

    this.musicLevel = gain(); this.musicDuck = gain(); this.musicFall = gain();
    this.musicLevel.connect(this.musicDuck).connect(this.musicFall).connect(this.tone);
    // The hall hears music at the same faders, so tails follow the duck and the drop.
    const musicHall = gain(), hallDuck = gain();
    this.musicHallNodes = [musicHall, hallDuck];
    musicHall.connect(hallDuck).connect(roomIn);
    this.windLevel = gain(); this.windDuck = gain();
    this.windLevel.connect(this.windDuck).connect(this.tone);
    this.fxLevel = gain(); this.fxHold = gain(); this.fxIn = gain();
    this.fxIn.connect(this.fxLevel).connect(this.fxHold).connect(this.tone);
    const fxHall = gain(); fxHall.connect(this.fxLevel2 = gain()).connect(roomIn);
    this.uiIn = gain(); this.uiLevel = gain(); this.uiIn.connect(this.uiLevel).connect(this.master);
    this.voiceIn = gain(); this.voiceLevel = gain();
    this.voiceIn.connect(this.voiceLevel).connect(this.master);

    this.music = new Music(this.kit, this.musicLevel, musicHall, rand);
    this.wind = new Wind(this.kit, this.windLevel, rand);
    this.foley = new Foley(this.kit, this.fxIn, fxHall, rand);
  }
  private readonly musicHallNodes: [GainNode, GainNode];
  private readonly fxLevel2: GainNode;
  private readonly uiLevel: GainNode;

  /** The kit for the narrator: slow motion deepens him less than the rest, so that he stays clear. */
  get speech(): Kit { return this.voiceKit; }

  private set(p: AudioParam, v: number, tc: number): void { p.setTargetAtTime(v, this.ctx.currentTime, tc); }

  levels(s: Pick<Settings, 'master' | 'music' | 'effects' | 'voice'>): void {
    // 0.87 undoes the make-up gain that browsers build into their compressor, and puts the default setting at unity.
    this.set(this.master.gain, loudness(s.master) * 0.87, 0.05);
    this.set(this.musicLevel.gain, loudness(s.music) * 1.4, 0.05); this.set(this.musicHallNodes[0].gain, loudness(s.music) * 1.4, 0.05);
    this.set(this.windLevel.gain, loudness(s.effects), 0.05);
    this.set(this.fxLevel.gain, loudness(s.effects), 0.05); this.set(this.fxLevel2.gain, loudness(s.effects), 0.05);
    this.set(this.uiLevel.gain, loudness(s.effects), 0.05);
    this.set(this.voiceLevel.gain, loudness(s.voice), 0.05);
  }

  /** Makes room for the narrator. */
  duck(on: boolean): void {
    const tc = on ? 0.16 : 0.7;
    this.set(this.musicDuck.gain, on ? 0.45 : 1, tc); this.set(this.musicHallNodes[1].gain, on ? 0.45 : 1, tc);
    this.set(this.windDuck.gain, on ? 0.6 : 1, tc); this.set(this.fxHold.gain, this.paused ? 0 : on ? 0.8 : 1, tc);
  }

  /** Behind the pause menu the world is still there, on the other side of a wall. */
  pause(on: boolean): void { this.paused = on; this.set(this.fxHold.gain, on ? 0 : 1, 0.05); this.lastSlow = -1; }

  finale(on: boolean): void { this.finished = on; }

  event(e: SimEvent): void {
    if (this.paused) return;
    this.foley.event(e);
    if (e.t === 'land') {
      if (e.hard) this.daze = 1;
      if (e.fell > 15) this.hushUntil = this.ctx.currentTime + clamp(2 + e.fell / 25, 2, 9);
    }
  }

  update(f: AudioFrame): void {
    const t = this.ctx.currentTime, dt = this.lastUpdate < 0 ? 0.02 : t - this.lastUpdate;
    if (this.lastUpdate >= 0 && dt < 0.03) return;
    this.lastUpdate = t;
    const menu = !f.section, slow = clamp(f.slow);

    // Slow motion: everything sinks about five semitones and the top end closes.
    if (Math.abs(slow - this.lastSlow) > 0.004) {
      this.kit.setBend(1 - 0.27 * slow); this.voiceKit.setBend(1 - 0.1 * slow);
    }
    const target = this.paused ? 480 : Math.exp(Math.log(20000) + (Math.log(1150) - Math.log(20000)) * slow - Math.log(20) * this.daze);
    if (Math.abs(slow - this.lastSlow) > 0.004 || this.daze > 0) this.set(this.tone.frequency, Math.max(300, target), this.paused ? 0.12 : 0.05);
    this.lastSlow = slow;
    this.daze = this.daze > 0.01 ? this.daze * Math.exp(-dt / 0.55) : 0;

    // A long fall takes the music away and leaves the wind. It comes back a while after landing.
    this.falling = f.fall > 12 ? this.falling + dt : 0;
    const gone = this.falling > 0.4 || t < this.hushUntil;
    this.set(this.musicFall.gain, gone ? 0 : this.paused ? 0.5 : 1, this.falling > 0.4 ? 0.3 : 2.2);

    this.wind.update(this.paused ? { ...f, fall: 0, speed: 0 } : f, menu);
    const [y0, y1] = sectionSpan(f.section);
    this.music.update(menu ? 'menu' : this.finished ? 'finish' : f.section, clamp((f.height - y0) / (y1 - y0)), 1 - 0.45 * slow, f.fall < 9);
  }
}
