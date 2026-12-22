// Checks two rules that need the whole game: a refresh while hanging from a moving piece keeps the grip, and a climb after the ending counts again.
//   node tools/rules-check.mjs [--url=http://localhost:4320]
import os from 'node:os';
import { chromium } from 'playwright';
os.setPriority(10);
const url = process.argv.find((a) => a.startsWith('--url='))?.slice(6) ?? 'http://localhost:4320';
const b = await chromium.launch({ env: { ...process.env, LP_NUM_THREADS: '4' }, args: ['--use-angle=gl-egl', '--ignore-gpu-blocklist'] }); const kill = setTimeout(() => { console.log('gave up after 110 s'); process.exit(2); }, 110_000);
const ctx = await b.newContext({ viewport: { width: 640, height: 360 } }); let bad = 0; const check = (n, ok, d = '') => { if (!ok) bad++; console.log(`${ok ? 'pass' : 'FAIL'}  ${n}${d ? `: ${d}` : ''}`); };
await ctx.addInitScript(() => { if (!localStorage.getItem('skyclimb.settings')) localStorage.setItem('skyclimb.settings', JSON.stringify({ quality: 'low', name: 'Test' })); });
const p = await ctx.newPage(); p.on('dialog', (d) => void d.accept()); p.on('pageerror', (e) => check('no errors', false, e.message));
const load = async () => { await p.goto(`${url}/?dev`); await p.waitForFunction(() => window.ready === true, null, { timeout: 60000 }); await p.waitForTimeout(500); };
const click = async (t) => { await p.getByRole('button', { name: t }).first().click(); await p.waitForTimeout(500); };
const look = () => p.evaluate(() => { const g = window.sky.game, s = g.state; return { mode: s.mode, mover: s.mover, y: s.y, d: s.mover >= 0 ? Math.hypot(s.x - g.phys.movers[s.mover].cur.p.x, s.y - g.phys.movers[s.mover].cur.p.y, s.z - g.phys.movers[s.mover].cur.p.z) : -1, finished: g.finished, flight: !!g.flight, seconds: g.seconds }; });
await load(); await click(/climb alone/i);
// Take hold of the edge of a moving piece the way the controller does.
await p.evaluate(() => { const g = window.sky.game, i = g.phys.moverIndex.get('tintown/hoist'), c = g.phys.movers[i].cur.p; Object.assign(g.state, { x: c.x + 1.6, y: c.y - 1.4, z: c.z, vx: 0, vy: 0, vz: 0, mode: 'hang', modeTime: 1, mover: i, from: [1.6, -1.4, 0], edge: [1.25, 0.05, 0], to: [0.9, 0.05, 0], climbHigh: true, climbDur: 0.78, dirX: -1, dirZ: 0 }); });
await p.waitForTimeout(2500); const a = await look(); await load(); await click(/carry on/i); await p.waitForTimeout(700); const c = await look();
check('a refresh keeps the grip on a moving ledge', a.mode === 'hang' && c.mode === 'hang' && c.mover === a.mover && Math.abs(c.d - a.d) < 0.05, `${a.mode} ${a.d.toFixed(2)} m from its centre, then ${c.mode} ${c.d.toFixed(2)} m`);
// The ending, with the long flight shortened.
await p.evaluate(() => { window.sky.finish(); }); await p.waitForFunction(() => window.sky.game.flight, null, { timeout: 30000 }); check('reaching the top finishes the climb', (await look()).finished);
await p.evaluate(() => { window.sky.game.flight.t = 73; }); await p.waitForFunction(() => !window.sky.game.flight, null, { timeout: 20000 }); await p.waitForTimeout(400); let s = await look(); check('the kite sets the player down on the ground, ready for a new climb', s.y < 0.5 && !s.finished && s.seconds === 0, `${s.y.toFixed(2)} m, clock ${s.seconds}`);
await p.waitForFunction(() => document.querySelector('[data-page=ending]'), null, { timeout: 20000 }).catch(() => {}); await click(/keep looking/i);
await p.evaluate(() => { const r = window.sky.game.def.route.find((q) => !q.on && q.p[1] > 285); window.sky.put([r.p[0], r.p[1] + 0.05, r.p[2]]); }); await p.waitForTimeout(2200); const h = (await look()).y; await load(); await click(/carry on/i); s = await look(); check('a climb after the ending survives a refresh', Math.abs(s.y - h) < 0.6, `${h.toFixed(1)} m, then ${s.y.toFixed(1)} m`);
clearTimeout(kill); console.log(bad ? `${bad} failed` : 'all passed'); await b.close(); process.exit(bad ? 1 : 0);
