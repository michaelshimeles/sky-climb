// Reads the generated music as notes: clashes, range and density for a few hundred phrases of every piece.
//   npx tsx tools/audio/check-score.ts
import type { Note } from '../../src/audio/instruments.ts';
import { SONGS, Writer } from '../../src/audio/songs.ts';

let seed = 7;
const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const NOISE = new Set(['clack', 'tick', 'ratchet', 'drip', 'static']);
/** How long a plucked or struck note is still clearly heard, in beats. */
const RING: Partial<Record<Note['i'], number>> = { guitar: 1.6, dust: 1.2, harp: 2, muted: 0.4, pizz: 0.4, tube: 2.5, marimba: 0.6, vibes: 2, box: 1.5, bell: 3, bass: 1.6 };
let failed = false;
for (const [id, song] of Object.entries(SONGS)) {
  let clash = 0, together = 0, notes = 0, seconds = 0, lo = 200, hi = 0, tunes = 0;
  const worst = new Map<string, number>();
  for (let k = 0; k < 200; k++) {
    const w = new Writer(song, rand, k, rand());
    song.write(w);
    if (w.tune) tunes++;
    const all = w.notes.filter((n) => !NOISE.has(n.i)).map((n) => ({ ...n, e: n.b + Math.min(n.d, RING[n.i] ?? 99) })).sort((a, b) => a.b - b.b);
    if (w.notes.some((n) => !Number.isFinite(n.n) || !Number.isFinite(n.b) || !(n.d > 0) || n.v <= 0)) { console.log(id, 'has a broken note'); failed = true; }
    notes += w.notes.length; seconds += (song.bars * song.meter * 60) / song.bpm;
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length && all[j]!.b < all[i]!.e; j++) {
      const over = Math.min(all[i]!.e, all[j]!.e) - all[j]!.b, d = Math.abs(all[i]!.n - all[j]!.n);
      if (over < 0.3) continue;
      together += over;
      // A semitone rubs. Major sevenths and minor ninths rub too when low.
      if (d === 1 || ((d === 11 || d === 13) && Math.min(all[i]!.n, all[j]!.n) < 52)) { clash += over; const key = `${all[i]!.i}+${all[j]!.i}`; worst.set(key, (worst.get(key) ?? 0) + over); }
    }
    for (const n of all) { lo = Math.min(lo, n.n); hi = Math.max(hi, n.n); }
  }
  const top = [...worst].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([a, b]) => `${a} ${((100 * b) / together).toFixed(1)}%`).join(', ');
  const share = (100 * clash) / together;
  if (share > 4) failed = true;
  console.log(`${id.padEnd(11)} rub ${share.toFixed(1).padStart(4)}%  (${top})  range ${lo}..${hi}  ${(notes / seconds).toFixed(1)} notes/s  tune in ${tunes / 2}% of phrases`);
}
process.exit(failed ? 1 : 0);
