import type { Kit } from './synth.ts';

/** Loads and plays the narrator's recordings. They stay compressed in memory and are decoded one at a time. */
export class Voice {
  private readonly files = new Map<string, Promise<ArrayBuffer | null>>();
  private now: { id: string; buffer: AudioBuffer; src: AudioBufferSourceNode; from: number; at: number; done: () => void } | null = null;
  private held: { id: string; buffer: AudioBuffer; from: number; done: () => void } | null = null;
  private ticket = 0;

  constructor(private readonly base: string) {}

  get playing(): boolean { return !!this.now; }

  fetch(id: string): Promise<ArrayBuffer | null> {
    let p = this.files.get(id);
    if (!p) this.files.set(id, (p = fetch(`${this.base}${id}.mp3`).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); }).catch(() => { this.files.delete(id); return null; })));
    return p;
  }

  /** `started` gets the real length once sound begins, or 0 when the recording cannot be had; `done` runs at the end of the sound. */
  async play(kit: Kit, out: AudioNode, id: string, started: (seconds: number) => void, done: () => void, wait: Promise<unknown> | null = null): Promise<void> {
    this.stop();
    const mine = this.ticket, file = await this.fetch(id);
    await wait;
    const buffer = file && kit.ctx.state === 'running' && await kit.ctx.decodeAudioData(file.slice(0)).catch(() => null);
    if (mine !== this.ticket) return;
    if (!buffer) { started(0); return; }
    started(buffer.duration);
    if (this.paused) this.held = { id, buffer, from: 0, done }; else this.begin(kit, out, id, buffer, 0, done);
  }

  private begin(kit: Kit, out: AudioNode, id: string, buffer: AudioBuffer, from: number, done: () => void): void {
    const src = kit.play(buffer, { out, offset: from, attack: 0.015 }), me = { id, buffer, src, from, at: kit.ctx.currentTime, done };
    this.now = me;
    src.addEventListener('ended', () => { if (this.now === me) { this.now = null; done(); } });
  }

  private paused = false;
  /** Holds the sentence and picks it up again a breath earlier. */
  pause(kit: Kit, out: AudioNode, on: boolean): void {
    if (on === this.paused) return;
    this.paused = on;
    if (on && this.now) { const n = this.now; this.now = null; this.held = { id: n.id, buffer: n.buffer, from: Math.max(0, n.from + kit.ctx.currentTime - n.at - 0.35), done: n.done }; n.src.stop(); }
    else if (!on && this.held) { const h = this.held; this.held = null; this.begin(kit, out, h.id, h.buffer, h.from, h.done); }
  }

  stop(): void { this.ticket++; this.held = null; const n = this.now; this.now = null; n?.src.stop(); }
}
