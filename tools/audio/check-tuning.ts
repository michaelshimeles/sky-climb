// Measures the pitch of every baked instrument against the note it should play.   npx tsx tools/audio/check-tuning.ts
import { INSTRUMENTS, type Desk, type Instrument } from '../../src/audio/instruments.ts';
import { hz, type Kit } from '../../src/audio/synth.ts';

const node = { type: '', Q: {}, frequency: {}, connect() {}, disconnect() {}, addEventListener() {} };
const ctx = { createBiquadFilter: () => node, createBuffer: (_c: number, n: number, sampleRate: number) => { const d = new Float32Array(n); return { d, sampleRate, length: n, getChannelData: () => d, copyToChannel: (x: Float32Array) => d.set(x) }; } };
let got: { d: Float32Array; sampleRate: number } | null = null, rate = 1;
const kit = { ctx, bake: (_k: string, make: () => unknown) => make(), play: (b: unknown, o: { rate?: number }) => { got = b as typeof got; rate = o.rate ?? 1; return node; } } as unknown as Kit;

/** Strength of one frequency over a window, by direct correlation. */
const power = (d: Float32Array, sr: number, f: number, a: number, n: number) => { let re = 0, im = 0; for (let i = 0; i < n; i++) { const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n), x = (d[a + i] ?? 0) * w, p = (2 * Math.PI * f * i) / sr; re += x * Math.cos(p); im += x * Math.sin(p); } return re * re + im * im; };
let bad = 0;
const ranges: Partial<Record<Instrument, [number, number]>> = { guitar: [38, 86], dust: [57, 86], harp: [45, 84], muted: [38, 64], pizz: [45, 86], bass: [36, 60], tube: [31, 72], marimba: [50, 86], vibes: [60, 90], box: [55, 100], bell: [48, 84], piano: [50, 78] };
for (const [name, [lo, hi]] of Object.entries(ranges) as [Instrument, [number, number]][]) {
  const cents: number[] = [];
  for (let n = lo; n <= hi; n += 6) {
    INSTRUMENTS[name](kit, { dry: null, vib: null, fx: {} } as unknown as Desk, 0, n, 0.5, 1, 0);
    const { d, sampleRate } = got!, f = hz(n), a = Math.floor(0.06 * sampleRate), len = Math.min(d.length - a, Math.floor(0.5 * sampleRate));
    let best = 0, at = 0;
    for (let c = -60; c <= 60; c += 2) { const p = power(d, sampleRate / 1, (f / rate) * 2 ** (c / 1200), a, len); if (p > best) { best = p; at = c; } }
    cents.push(at);
  }
  const off = Math.max(...cents.map(Math.abs)); if (off > 10) bad++;
  console.log(`${name.padEnd(8)} ${off > 10 ? 'OFF ' : 'ok  '} ${cents.join(' ')} cents`);
}
process.exit(bad ? 1 : 0);
