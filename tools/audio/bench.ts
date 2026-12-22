// Runs the real sound engine faster than real time in the browser. Driven by render.mjs, never part of the game.
import { Engine } from '../../src/audio/engine.ts';
import { DEFAULT_SETTINGS, type AudioFrame, type Settings } from '../../src/game/contracts.ts';
import type { SimEvent, Surface } from '../../src/shared/types.ts';
import { SECTIONS } from '../../src/world/index.ts';

const RATE = 44100;
type Step = (t: number, e: Engine) => Partial<AudioFrame>;
const SURFACES: Surface[] = ['wood', 'metal', 'stone', 'cloth', 'dirt', 'grass', 'glass', 'plastic', 'snow', 'crystal'];
const mid = (id: string, f = 0.5) => { const s = SECTIONS.find((x) => x.id === id); return s ? s.y0 + (s.y1 - s.y0) * f : 0; };
/** Fires each event once when its time comes. */
const cues = (list: [number, SimEvent | ((e: Engine) => void)][]) => { let i = 0; return (t: number, e: Engine) => { while (i < list.length && list[i]![0] <= t) { const c = list[i++]![1]; if (typeof c === 'function') c(e); else e.event(c); } }; };

const scenes: Record<string, (arg: string) => { seconds: number; mix?: Partial<Settings>; step: Step }> = {
  /** Music of one section on its own. */
  song: (id) => ({ seconds: 100, mix: { effects: 0 }, step: () => ({ section: id === 'menu' ? '' : id, height: mid(id, 0.6) }) }),
  long: (id) => ({ seconds: 300, mix: { effects: 0 }, step: () => ({ section: id, height: mid(id, 0.6) }) }),
  finish: () => ({ seconds: 90, mix: { effects: 0 }, step: (t, e) => { if (t < 0.06) e.finale(true); return { section: 'quiet', height: 1000 }; } }),
  /** Wind alone at a height. */
  wind: (h) => ({ seconds: 24, mix: { music: 0 }, step: () => ({ height: +h, section: SECTIONS.findLast((s) => s.y0 <= +h)!.id }) }),
  /** Every surface: walk, run, sprint. */
  steps: () => { const run = cues(SURFACES.flatMap((s, i) => Array.from({ length: 12 }, (_, k): [number, SimEvent] => [0.3 + i * 4.4 + k * 0.33, { t: 'step', surface: s, speed: [1.7, 4.6, 7.2][Math.floor(k / 4)]! }]))); return { seconds: 45, mix: { music: 0 }, step: (t, e) => { run(t, e); return { section: 'tintown', height: 5 }; } }; },
  moves: () => {
    const run = cues([
      [0.5, { t: 'jump', sprint: false }], [1.3, { t: 'land', speed: 5, surface: 'wood', hard: false, fell: 0 }], [2.5, { t: 'jump', sprint: true }], [3.4, { t: 'land', speed: 9, surface: 'metal', hard: false, fell: 2 }],
      [5, { t: 'land', speed: 14, surface: 'stone', hard: false, fell: 5 }], [7, { t: 'grab', surface: 'wood' }], [7.5, { t: 'climb', high: true }], [9.5, { t: 'climb', high: false }],
      [11, { t: 'roll' }], [13, { t: 'bounce', speed: 11 }], [15.5, { t: 'bounce', speed: 14 }], [18, { t: 'land', speed: 30, surface: 'dirt', hard: true, fell: 40 }],
      [22, { t: 'crouch', on: true }], [23, { t: 'crouch', on: false }], [24, (e) => e.foley.ui(e.uiIn, 'hover')], [25, (e) => e.foley.ui(e.uiIn, 'click')], [26, (e) => e.foley.ui(e.uiIn, 'join')],
    ]);
    return { seconds: 29, mix: { music: 0 }, step: (t, e) => { run(t, e); return { section: 'tintown', height: 5 }; } };
  },
  /** Music, then a fall from 600 m that ends badly. */
  fall: () => {
    const from = 40, v = (t: number) => Math.min(48, (t - from) * 15), end = 53;
    const run = cues([[end, { t: 'land', speed: 48, surface: 'dirt', hard: true, fell: 480 }]]);
    return { seconds: 85, step: (t, e) => { run(t, e); const f = t > from && t < end; return { section: t < end ? 'attic' : 'tintown', height: f ? 590 - 44 * (t - from) : t < from ? 590 : 2, fall: f ? v(t) : 0, airborne: f }; } };
  },
  slow: (id) => ({ seconds: 60, step: (t) => ({ section: id || 'fair', height: mid(id || 'fair'), slow: t > 35 && t < 47 ? Math.min(1, (t - 35) * 6) : 0 }) }),
  /** From one section into the next. */
  cross: (id) => ({ seconds: 90, mix: { effects: 0 }, step: (t) => { const k = SECTIONS.findIndex((s) => s.id === id), s = SECTIONS[t < 40 ? k : k + 1]!; return { section: s.id, height: t < 40 ? s.y1 - 2 : s.y0 + 2 }; } }),
  /** A normal minute: running, jumping, music, a line of speech over it. */
  play: (id) => {
    const list: [number, SimEvent | ((e: Engine) => void)][] = [];
    for (let t = 2; t < 58; t += 0.34) { const k = t % 6; if (k < 4.6) list.push([t, { t: 'step', surface: 'wood', speed: 6 }]); else if (k < 4.95) list.push([t, { t: 'jump', sprint: true }]); else if (k < 5.6 && k > 5.25) list.push([t, { t: 'land', speed: 7, surface: 'wood', hard: false, fell: 0 }]); }
    const run = cues(list); let said = false;
    return { seconds: 60, step: (t, e) => { run(t, e); if (t > 38 && !said) { said = true; e.duck(true); e.speech.play(line!, { out: e.voiceIn }).addEventListener('ended', () => e.duck(false)); } return { section: id, height: mid(id), speed: 6 }; } };
  },
};
let line: AudioBuffer | null = null;

export async function render(name: string, seconds?: number, mix?: Partial<Settings>): Promise<{ rate: number; pcm: string }> {
  const [kind, arg = ''] = name.split(':'), scene = scenes[kind!]!(arg), length = seconds ?? scene.seconds;
  const ctx = new OfflineAudioContext(2, Math.floor(length * RATE), RATE);
  let seed = 12345;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
  const e = new Engine(ctx, rand);
  e.levels({ ...DEFAULT_SETTINGS, ...scene.mix, ...mix });
  await e.foley.load(await (await fetch('/audio/fx.bin')).arrayBuffer());
  line = await ctx.decodeAudioData(await (await fetch('/audio/voice/start-1.mp3')).arrayBuffer());
  const tick = 0.04, frame = (t: number) => { e.update({ dt: tick, height: 0, section: 'tintown', fall: 0, speed: 0, slow: 0, airborne: false, ...scene.step(t, e) }); };
  frame(0);
  for (let t = tick; t < length - 0.1; t += tick) { const at = t; void ctx.suspend(at).then(() => { frame(at); void ctx.resume(); }); }
  const out = await ctx.startRendering(), l = out.getChannelData(0), r = out.getChannelData(1), pcm = new Int16Array(l.length * 2);
  for (let i = 0; i < l.length; i++) { pcm[i * 2] = Math.max(-1, Math.min(1, l[i]!)) * 32767; pcm[i * 2 + 1] = Math.max(-1, Math.min(1, r[i]!)) * 32767; }
  const bytes = new Uint8Array(pcm.buffer); let s = '';
  for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return { rate: RATE, pcm: btoa(s) };
}
