import type { AudioFrame, AudioView, NarrationMoment, Settings } from '../game/contracts.ts';
import { DEFAULT_SETTINGS } from '../game/contracts.ts';
import type { SimEvent } from '../shared/types.ts';
import { Engine } from './engine.ts';
import { type Line, LENGTH, LINES, Narrator } from './narrator.ts';
import { Voice } from './voice.ts';

export interface SkyAudio extends AudioView {
  /**
   * Called when the narrator really starts a line, with its length in seconds. Lines that had to wait for a pause (arrivals, records, coming
   * back up) only arrive here, so subtitles should be shown from this.
   */
  onLine: ((text: string, seconds: number) => void) | null;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const KEY = 'skyclimb.narrator';
const memory = {
  load() { try { const m = JSON.parse(localStorage.getItem(KEY) ?? '{}') as { used?: string[]; heard?: string[] }; return { used: m.used ?? [], heard: m.heard ?? [] }; } catch { return { used: [], heard: [] }; } },
  save(m: { used: string[]; heard: string[] }) { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* private window */ } },
};

export function createAudio(): SkyAudio {
  const base = `${import.meta.env?.BASE_URL ?? '/'}audio/`;
  const voice = new Voice(`${base}voice/`);
  let ctx: AudioContext | null = null, engine: Engine | null = null;
  let settings: Settings = DEFAULT_SETTINGS, paused = false, loading = false;
  /** Between the start of a run and the first step on firm ground, when there is no section yet. */
  let starting = false;
  const pack = fetch(`${base}fx.bin`).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
  for (const l of LINES) if (l.group === 'start' || l.group === 'resume') void voice.fetch(l.id);

  const speak = (line: Line) => {
    const e = engine, c = ctx;
    // Without sound the words still appear, and the narrator times himself.
    const show = (seconds: number) => { e?.duck(seconds > 0); view.onLine?.(line.text, seconds || LENGTH[line.id] || 6); };
    if (!e || !c) { show(0); return; }
    // The click that starts the game also starts the sound, which takes a moment. Give the player that long to look around, too.
    const awake = c.state === 'running' ? null : Promise.race([c.resume().catch(() => undefined), sleep(1500)]);
    const wait = line.group === 'start' || line.group === 'resume' ? Promise.all([awake, sleep(900)]) : awake;
    void voice.play(e.speech, e.voiceIn, line.id, show, () => { e.duck(false); narrator.ended(); }, wait);
  };
  const narrator = new Narrator(speak, () => { voice.stop(); engine?.duck(false); }, Math.random, memory);

  /** Starts sound. Browsers want a click or a key first, so this also runs on the first of those. */
  const wake = () => {
    if (!ctx) {
      if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      try { ctx = new Ctx({ latencyHint: 'interactive' }); } catch { return; }
      engine = new Engine(ctx);
      engine.levels(settings);
      if (paused) engine.pause(true);
      const e = engine;
      void pack.then((p) => (p ? e.foley.load(p) : undefined)).catch(() => undefined);
    }
    if (ctx.state !== 'running' && !document.hidden) void ctx.resume().catch(() => undefined);
    if (!loading) { loading = true; void fetchAll(); }
  };
  /** The rest of the voice, two files at a time, in the order the climb will need them. */
  const fetchAll = async () => {
    const queue = LINES.filter((l) => !['start', 'resume'].includes(l.group)).map((l) => l.id);
    const want = (id: string) => (/^(fall-s|fall-m|arrive-tintown|tintown|idle)/.test(id) ? 0 : /^(fall|recover|arrive|waterworks|best)/.test(id) ? 1 : 2);
    queue.sort((a, b) => want(a) - want(b));
    const worker = async () => { for (let id = queue.shift(); id; id = queue.shift()) await voice.fetch(id); };
    await Promise.all([worker(), worker()]);
  };
  for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown'] as const) window.addEventListener(e, wake, { capture: true, passive: true });

  // A hidden tab goes silent and picks up where it was.
  document.addEventListener('visibilitychange', () => {
    if (!ctx || !engine) return;
    const g = engine.out.gain, c = ctx;
    g.cancelScheduledValues(c.currentTime);
    if (document.hidden) { g.setTargetAtTime(0, c.currentTime, 0.04); setTimeout(() => { if (document.hidden) void c.suspend().catch(() => undefined); }, 250); }
    else { void c.resume().catch(() => undefined); g.setTargetAtTime(1, c.currentTime, 0.15); }
  });

  const view: SkyAudio = {
    onLine: null,
    unlock() { if (paused) view.pause(false); wake(); },
    update(f: AudioFrame) {
      // Quitting to the menu ends the pause and whatever was being said.
      if (!f.section && (paused || narrator.speaking) && f.dt > 0 && !starting) { voice.stop(); narrator.silence(); view.pause(false); }
      if (f.section) starting = false;
      if (!paused && f.section) narrator.tick(f.dt, f.height, f.section, f.airborne);
      if (engine && ctx?.state === 'running') engine.update(f);
    },
    event(e: SimEvent) { if (engine && ctx?.state === 'running') engine.event(e); },
    say: (id) => narrator.say(id),
    narrate(what: NarrationMoment) {
      if (what.t === 'start') { engine?.finale(false); starting = true; }
      if (what.t === 'finish') engine?.finale(true);
      return narrator.narrate(what);
    },
    apply(s) { settings = { ...s }; engine?.levels(settings); },
    pause(on) { paused = on; if (engine) { engine.pause(on); voice.pause(engine.speech, engine.voiceIn, on); } },
    ui(sound) {
      if (!engine || ctx?.state !== 'running') return;
      engine.foley.ui(engine.uiIn, sound);
    },
  };
  return view;
}
