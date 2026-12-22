// Two questions about falling, answered by simulation in the complete tower:
//   1. What does a slip cost? From every route step, step off in eight directions and see where the player ends up.
//   2. Can anyone get stuck? Drop players at random places, let them land, then let a simple walker try to leave.
//   npx tsx tools/falls.ts [--drops=1500] [--procs=12] [--budget=50]   budget is real seconds; it reports how much it covered
// Exits 1 if a landing spot cannot be left.
import { fork } from 'node:child_process';
import os from 'node:os';
import { TICK } from '../src/shared/constants.ts';
import type { InputState } from '../src/shared/types.ts';
import { Controller, newPlayer, type PlayerState } from '../src/sim/controller.ts';
import { initPhysics, PhysWorld } from '../src/sim/physics.ts';
import { buildWorld, SECTIONS } from '../src/world/index.ts';
import { rng } from '../src/world/builder.ts';

os.setPriority(10); // share the machine
const args = process.argv.slice(2); const num = (k: string, d: number) => Number(args.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d);
const drops = num('drops', 1500), procs = num('procs', 12), part = num('part', -1), budget = num('budget', 50) * 1000;
const began = Date.now(); const late = (share: number) => Date.now() - began > budget * share;
const IDLE: InputState = { x: 0, z: 0, yaw: 0, jump: false, sprint: false, walk: false, crouch: false, slow: false };
interface Slip { from: number; to: number; section: string }
interface Trap { p: number[]; dropped: number[] }
interface Part { slips: Slip[]; traps: Trap[]; tried: number; nodes: number }

async function work(): Promise<Part> {
  await initPhysics();
  const def = await buildWorld(), phys = new PhysWorld(def), ctrl = new Controller(phys), rand = rng(`falls${part}`);
  let t = part * 7;
  const run = (s: PlayerState, inp: InputState, n: number, until: (s: PlayerState) => boolean) => { for (let k = 0; k < n; k++) { t += TICK; phys.setTime(t, s, 20); ctrl.step(s, inp); ctrl.events.length = 0; if (until(s)) return true; } return false; };
  const out: Part = { slips: [], traps: [], tried: 0, nodes: 0 };
  // Spread over the whole route, so that a run cut short still samples every section.
  const order = def.route.map((_, i) => i).filter((i) => !def.route[i]!.on).map((i) => [rng(`n${i}`)(), i] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  // 1. slips
  for (let k = part; k < order.length && !late(0.6); k += procs) {
    const i = order[k]!, n = def.route[i]!; out.nodes++;
    const sec = SECTIONS.findLast((x) => i >= def.routeStart[x.id]!)!.id;
    for (let d = 0; d < 8; d++) {
      const s = newPlayer([n.p[0], n.p[1] + 0.05, n.p[2]]); run(s, IDLE, 12, () => false);
      const yaw = (d / 8) * Math.PI * 2;
      if (!run(s, { ...IDLE, z: 1, yaw }, 150, (q) => q.mode === 'air' && q.airTime > 0.25)) continue;
      const y0 = n.p[1]; run(s, { ...IDLE, yaw }, 60 * 40, (q) => q.mode !== 'air');
      out.slips.push({ from: y0, to: s.y, section: sec });
    }
  }
  // 2. traps
  const pieces = def.colliders.length;
  for (let i = part; i < drops && !late(1); i += procs) {
    out.tried++;
    // Half the drops come from above random pieces, half from anywhere over the map.
    const c = def.colliders[1 + Math.floor(rand() * (pieces - 1))]!;
    const p: [number, number, number] = i % 2 ? [c.p[0] + (rand() - 0.5) * 4, c.p[1] + 1 + rand() * 12, c.p[2] + (rand() - 0.5) * 4] : [(rand() - 0.5) * 130, 20 + rand() * 960, (rand() - 0.5) * 130];
    phys.focus(p[1]);
    if (phys.world.projectPoint({ x: p[0], y: p[1] + 0.8, z: p[2] }, true)?.isInside) continue;
    const s = newPlayer(p); run(s, IDLE, 60 * 40, (q) => q.mode === 'ground' && q.modeTime > 0.3);
    const a = [s.x, s.y, s.z]; let left = false;
    // The walker holds forward with jumps, keeps each heading for a while, then turns. Leaving means 4 m away or a change of height.
    for (let k = 0; k < 40 && !left; k++) {
      const yaw = (k * 2.399) % (Math.PI * 2), sprint = k % 3 === 0;
      for (let j = 0; j < 9 && !left; j++) {
        left = run(s, { ...IDLE, z: 1, yaw, sprint, jump: j % 2 === 1 }, 12, (q) => Math.hypot(q.x - a[0]!, q.z - a[2]!) > 4 || q.y < a[1]! - 2.5 || q.y > a[1]! + 2.4);
      }
    }
    if (!left) out.traps.push({ p: a.map((v) => +v.toFixed(2)), dropped: p.map((v) => +v.toFixed(1)) });
  }
  return out;
}

if (part >= 0) { const r = await work(); process.send!(r, () => process.exit(0)); }
else {
  const parts = await Promise.all(Array.from({ length: procs }, (_, i) => new Promise<Part>((ok, bad) => {
    let got = false; const c = fork(new URL(import.meta.url).pathname, [`--part=${i}`, `--drops=${drops}`, `--procs=${procs}`, `--budget=${budget / 1000}`], { execArgv: process.execArgv });
    c.on('message', (m) => { got = true; ok(m as Part); }); c.on('exit', () => { if (!got) bad(new Error(`part ${i} crashed`)); });
  })));
  const slips = parts.flatMap((p) => p.slips), traps = parts.flatMap((p) => p.traps), tried = parts.reduce((a, p) => a + p.tried, 0);
  const q = (a: number[], f: number) => (a.length ? [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * f))]! : 0);
  console.log('section      slips   <3m  3-10  10-30  30-100  100+   ground   median  worst');
  for (const s of [...SECTIONS.map((x) => x.id), 'all']) {
    const l = slips.filter((x) => s === 'all' || x.section === s), d = l.map((x) => x.from - x.to), pc = (a: number, b: number) => `${((d.filter((v) => v >= a && v < b).length / Math.max(1, d.length)) * 100).toFixed(0)}%`;
    console.log(`${s.padEnd(11)} ${String(l.length).padStart(6)} ${pc(-99, 3).padStart(5)} ${pc(3, 10).padStart(5)} ${pc(10, 30).padStart(6)} ${pc(30, 100).padStart(7)} ${pc(100, 2e3).padStart(5)} ${`${((l.filter((x) => x.to < 3 && x.from > 20).length / Math.max(1, l.length)) * 100).toFixed(0)}%`.padStart(8)} ${q(d, 0.5).toFixed(1).padStart(8)} ${q(d, 1).toFixed(0).padStart(6)}`);
  }
  console.log(`\nslips from ${parts.reduce((a, p) => a + p.nodes, 0)} route steps; ${tried} random drops, ${traps.length} landing spots the walker could not leave`);
  for (const t of traps.slice(0, 30)) console.log('  stuck at', t.p.join(', '));
  process.exit(traps.length ? 1 : 0);
}
