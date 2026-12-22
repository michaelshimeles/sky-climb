// Plays the narrator's rules without sound: random hours of climbing and falling, then the cases that must hold.
//   npx tsx tools/audio/check-narrator.ts [--world]      --world also builds the tower and checks every narration trigger in it
import { existsSync } from 'node:fs';
import type { NarrationMoment } from '../../src/game/contracts.ts';
import { LENGTH, LINES, type Line, Narrator } from '../../src/audio/narrator.ts';
import { SECTIONS, sectionAt } from '../../src/world/index.ts';

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
let seed = 3;
const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };

/** A narrator with a clock, a height and a log of what was said when. */
class Stage {
  t = 0; h = 0; air = false; end = Infinity;
  log: { line: Line; from: number; to: number; why: string }[] = [];
  why = '';
  memory = { used: [] as string[], heard: [] as string[] };
  n = new Narrator((line) => { this.end = this.t + LENGTH[line.id]!; this.log.push({ line, from: this.t, to: this.end, why: this.why }); }, () => { if (this.end < Infinity) this.log.at(-1)!.to = this.t; this.end = Infinity; }, rand, { load: () => this.memory, save: (m) => { this.memory = m; } });
  run(seconds: number, climb = 0) {
    for (let k = 0; k < seconds * 20; k++) {
      this.t += 0.05; this.h = Math.max(0, this.h + climb * 0.05);
      if (this.t >= this.end) { this.end = Infinity; this.n.ended(); }
      this.why = 'later'; this.n.tick(0.05, this.h, sectionAt(this.h).id, this.air); this.why = '';
    }
  }
  tell(m: NarrationMoment) { this.why = m.t; const r = this.n.narrate(m); this.why = ''; return r; }
  place(id: string) { this.why = 'place'; const r = this.n.say(id); this.why = ''; return r; }
}

// Files and texts.
for (const l of LINES) if (!existsSync(`public/audio/voice/${l.id}.mp3`) || !LENGTH[l.id]) check(false, `${l.id} has a recording`);
check(new Set(LINES.map((l) => l.id)).size === LINES.length, `${LINES.length} lines, all ids different`);
check(LINES.every((l) => !/[\u2013\u2014;]/.test(l.text)), 'plain punctuation');
for (const s of SECTIONS) check([`arrive-${s.id}`, `${s.id}-view`, `${s.id}-odd`, `${s.id}-hard`].every((id) => LINES.some((l) => l.id === id)), `${s.id} has its four lines`);

{ // The opening.
  const s = new Stage();
  check(!!s.tell({ t: 'start', resumed: false }), 'speaks at the start');
  check(s.tell({ t: 'section', id: 'tintown', first: true }) === null, 'the arrival waits for the opening line');
  s.run(40);
  check(s.log.length === 2 && s.log[1]!.line.id === 'arrive-tintown' && s.log[1]!.from - s.log[0]!.to >= 9.9, 'and comes after a pause');
}
{ // Coming back to a run.
  const s = new Stage(); s.h = 550;
  check(!!s.tell({ t: 'start', resumed: true }), 'speaks when a run is picked up');
  s.tell({ t: 'section', id: 'attic', first: true }); s.run(60);
  check(s.log.length === 1, 'without announcing the section again');
}
{ // Falls.
  const count = (lost: number, height: number) => { const s = new Stage(); let n = 0; for (let k = 0; k < 600; k++) { s.h = height; s.run(60); if (s.tell({ t: 'fell', lost, height })) n++; s.run(1); } return n / 600; };
  const small = count(9, 40), mid = count(30, 40), big = count(90, 200), vast = count(500, 1);
  check(small > 0.26 && small < 0.41, `small falls: ${(small * 100).toFixed(0)}%`);
  check(mid > 0.4 && mid < 0.75, `medium falls: ${(mid * 100).toFixed(0)}%`);
  check(big === 1 && vast === 1, 'every big fall');
}
{ // Climbing back.
  const s = new Stage(); s.h = 300; s.tell({ t: 'fell', lost: 120, height: 300 }); s.run(60);
  s.run(140, 1);
  const at = s.log.findIndex((l) => l.line.group === 'recover');
  check(at > 0, 'notices when the player is back where they fell from');
}
{ // The end.
  const s = new Stage(); s.h = 1000; s.place('quiet-view'); s.run(1); s.tell({ t: 'finish', seconds: 4000 }); s.run(60);
  check(s.log.slice(-3).map((l) => l.line.id).join() === 'finish-1,finish-2,finish-3', 'three lines at the top, in order');
}
{ // Many hours of clumsy climbing.
  const s = new Stage(); s.tell({ t: 'start', resumed: false });
  let best = 0, section = '', idle = 0;
  const seen = new Set<string>(), hours = 12;
  for (let k = 0; k < (hours * 3600) / 5; k++) {
    s.run(5, rand() < 0.85 ? 0.35 : 0);
    if (s.h > 995) s.h = 0;
    const id = sectionAt(s.h).id;
    if (id !== section) { section = id; s.tell({ t: 'section', id, first: !seen.has(id) }); seen.add(id); }
    if (Math.floor(s.h / 100) > Math.floor(best / 100) && best > 20) s.tell({ t: 'best', height: s.h });
    best = Math.max(best, s.h);
    if (rand() < 0.05) s.place(`${id}-${['view', 'odd', 'hard'][Math.floor(rand() * 3)]}`);
    if (rand() < 0.03) { idle = 45; s.tell({ t: 'idle', seconds: 45, height: s.h }); }
    if (rand() < 0.06) { const lost = Math.min(s.h, rand() < 0.7 ? 6 + rand() * 12 : 15 + rand() ** 3 * 600); s.h -= lost; if (lost > 6) s.tell({ t: 'fell', lost, height: s.h }); }
  }
  void idle;
  let overlap = 0, close = 0, repeat = 0;
  const FREE = new Set(['idle', 'best', 'recover']), since = new Map<string, string[]>();
  s.log.forEach((l, i) => {
    const p = s.log[i - 1];
    if (p && l.from < p.to - 1e-6) overlap++;
    if (p && FREE.has(l.line.group) && l.from - p.to < 24.9) close++;
    if (!['place', 'arrive', 'best'].includes(l.line.group)) {
      const size = LINES.filter((x) => x.group === l.line.group && !x.min).length, past = since.get(l.line.group) ?? [];
      if (past.slice(-(Math.min(size, 2) - 1)).includes(l.line.id) && size > 1) repeat++;
      past.push(l.line.id); since.set(l.line.group, past);
    }
  });
  check(overlap === 0, 'never talks over himself');
  check(close === 0, 'at least 25 s of quiet before anything nobody asked for');
  check(repeat === 0, 'never the same line twice running');
  const talk = s.log.reduce((a, l) => a + l.to - l.from, 0);
  console.log(`     ${(s.log.length / hours).toFixed(0)} lines an hour, talking ${((100 * talk) / (hours * 3600)).toFixed(0)}% of the time; ${new Set(s.log.map((l) => l.line.id)).size} of ${LINES.length} lines heard`);
  for (const g of ['fall-small', 'fall-medium', 'fall-big', 'idle']) {
    const said = (since.get(g) ?? []), size = LINES.filter((l) => l.group === g && !l.min).length;
    check(new Set(said.slice(0, size)).size === Math.min(size, said.length), `${g}: all ${size} used before one comes back`);
  }
}
if (process.argv.includes('--world')) {
  const { buildWorld } = await import('../../src/world/index.ts');
  const w = await buildWorld({ onError: (id, e) => console.log(`section ${id} failed: ${String(e).slice(0, 120)}`) });
  for (const t of w.triggers) if (t.say) check(LINES.some((l) => l.id === t.say), `trigger ${t.say}`);
}
console.log(failures ? `${failures} FAILED` : 'all good');
process.exit(failures ? 1 : 0);
