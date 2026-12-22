// Climbs the route with the bot, headless, using only player inputs on the real controller.
//   npm run climb                     every section inside the complete tower, side by side, each from its own entry platform
//   npm run climb -- tintown rails    only these sections, each built alone (faster while editing)
//   npm run climb -- --full           one unbroken climb from the ground to the ending
//   --t=SECONDS                       start at another world time, so moving pieces are elsewhere
// Prints the tightest jumps. Exits 1 if anything is unreachable.
import { fork } from 'node:child_process';
import os from 'node:os';
import fs from 'node:fs';
import { TICK } from '../src/shared/constants.ts';
import { Bot, type EdgeReport } from '../src/sim/bot.ts';
import { Controller, newPlayer } from '../src/sim/controller.ts';
import { initPhysics, PhysWorld } from '../src/sim/physics.ts';
import { buildWorld, SECTIONS } from '../src/world/index.ts';

os.setPriority(10); // share the machine
const args = process.argv.slice(2);
const full = args.includes('--full'), child = args.includes('--child'), verbose = args.includes('-v');
const names = args.filter((a) => !a.startsWith('-'));
const at = Number(args.find((a) => a.startsWith('--t='))?.slice(4) ?? 0);
/** Real seconds each climb may take before it reports what it has. */
const budget = Number(args.find((a) => a.startsWith('--budget='))?.slice(9) ?? (full ? 600 : 50)) * 1000;

interface Result { name: string; ok: boolean; undecided?: boolean; failure: string; simTime: number; ms: number; nodes: number; done: number; report: (EdgeReport & { note?: string; p: number[] })[]; top: number }

async function climb(name: string, mode: 'alone' | 'tower' | 'full', startTime = 0): Promise<Result> {
  await initPhysics();
  const def = await buildWorld(mode === 'alone' ? { only: [name] } : {});
  const phys = new PhysWorld(def, startTime), ctrl = new Controller(phys);
  const after = SECTIONS[SECTIONS.findIndex((x) => x.id === name) + 1];
  const start = mode === 'tower' ? def.routeStart[name]! : 0, end = mode === 'tower' && after ? def.routeStart[after.id]! : def.route.length - 1;
  const n0 = def.route[start]!;
  const s = newPlayer([n0.p[0], n0.p[1] + 0.05, n0.p[2]]);
  const bot = new Bot(def, phys, ctrl, start, end);
  const wall = Date.now(); bot.deadline = wall + budget; let t = startTime; const trace: number[][] = [];
  const idle = { x: 0, z: 0, yaw: 0, jump: false, sprint: false, walk: false, crouch: false, slow: false };
  for (let k = 0; k < 20; k++) { t += TICK; phys.setTime(t, s, 40); ctrl.step(s, idle); }
  let k = 0;
  while (bot.status === 'climbing' && k < 60 * 60 * 90) {
    if (Date.now() - wall > budget) { bot.outOfTime = true; break; }
    const inp = bot.next(s, t);
    if (bot.status !== 'climbing') break;
    t += TICK; phys.setTime(t, s, 40); ctrl.step(s, inp); ctrl.events.length = 0;
    if (k++ % 6 === 0) trace.push([+(t - startTime).toFixed(2), +s.x.toFixed(2), +s.y.toFixed(2), +s.z.toFixed(2)]);
  }
  if (bot.outOfTime) bot.failure = `undecided: ran out of real time (${budget / 1000}s) at node ${bot.index}. Not a failed jump. Slowest steps: ${slow(bot)}`;
  fs.mkdirSync('.artifacts/climb', { recursive: true });
  fs.writeFileSync(`.artifacts/climb/${name}.json`, JSON.stringify({ name, status: bot.status, failure: bot.failure, seconds: t - startTime, trace, report: bot.report }));
  return { name, ok: bot.status === 'done', undecided: bot.outOfTime, failure: bot.failure, simTime: t - startTime, ms: Date.now() - wall, nodes: end - start, done: bot.index - start,
    report: bot.report.map((r) => ({ ...r, note: def.route[r.index + 1]!.note, p: def.route[r.index + 1]!.p.map((v) => +v.toFixed(1)) })), top: s.y };
}

function print(r: Result) {
  const jumps = r.report.filter((e) => e.kind === 'jump');
  const tight = jumps.filter((e) => e.windowMs < 90).sort((a, b) => a.windowMs - b.windowMs);
  const waits = r.report.filter((e) => e.waited > 0);
  console.log(`${r.ok ? 'PASS' : r.undecided ? 'SLOW' : 'FAIL'} ${r.name.padEnd(11)} ${r.done}/${r.nodes} steps, ${jumps.length} jumps, ${r.simTime.toFixed(0)}s of play, top ${r.top.toFixed(1)}m, median window ${median(jumps.map((e) => e.windowMs)).toFixed(0)}ms, longest wait ${Math.max(0, ...waits.map((w) => w.waited)).toFixed(1)}s  (${(r.ms / 1000).toFixed(1)}s to check)`);
  if (!r.ok) console.log(`     ${r.failure}`);
  for (const e of (verbose ? r.report : tight.slice(0, 12))) console.log(`     ${e.windowMs < 90 ? 'tight ' : ''}#${e.index} -> ${e.p.join(',')} ${e.note ?? ''} ${e.kind} ${e.speed} gap ${e.gap.toFixed(1)} rise ${e.rise.toFixed(1)} window ${Number.isFinite(e.window) ? `${e.window.toFixed(1)}m ${e.windowMs.toFixed(0)}ms` : '-'}${e.waited ? ` waited ${e.waited}s` : ''}`);
}
const slow = (b: Bot) => [...b.report].sort((x, y) => y.solveMs - x.solveMs).slice(0, 4).map((r) => `#${r.index} ${r.solveMs.toFixed(0)}ms`).join(', ');
const median = (a: number[]) => (a.length ? [...a].sort((x, y) => x - y)[a.length >> 1]! : 0);

if (child) {
  const r = await climb(names[0]!, args.includes('--tower') ? 'tower' : 'alone', at);
  process.send!({ ...r, report: r.report.map((e) => ({ ...e, window: Number.isFinite(e.window) ? e.window : 1e9, windowMs: Number.isFinite(e.windowMs) ? e.windowMs : 1e9 })) }, () => process.exit(0));
} else if (full) {
  const r = await climb('full', 'full', at); print(r); process.exit(r.ok ? 0 : 1);
} else {
  const list = names.length ? names : SECTIONS.map((s) => s.id);
  const res = await Promise.all(list.map((n) => new Promise<Result>((ok) => {
    let got = false;
    const c = fork(new URL(import.meta.url).pathname, ['--child', n, ...(names.length ? [] : ['--tower']), ...args.filter((a) => a.startsWith('--budget=') || a.startsWith('--t='))], { execArgv: process.execArgv, stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
    c.on('message', (m) => { got = true; const r = m as Result; for (const e of r.report) if (e.window > 1e8) { e.window = Infinity; e.windowMs = Infinity; } ok(r); });
    c.on('exit', () => { if (!got) ok({ name: n, ok: false, failure: 'crashed, see the error above', simTime: 0, ms: 0, nodes: 0, done: 0, report: [], top: 0 }); });
  })));
  for (const r of res) print(r);
  process.exit(res.every((r) => r.ok) ? 0 : 1);
}
