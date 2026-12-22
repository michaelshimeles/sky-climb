// Climbs in a real browser page, in real time. The autopilot presses keys and moves the mouse through the page's own event listeners.
//   node tools/browser-climb.mjs [--only=tintown] [--from=0] [--to=9999] [--seconds=60] [--url=...] [--video=dir] [--trace=file.json] [--size=640x360] [--quality=low] [--channel=chrome]
// Passes when the bot reaches `--to`, or the ending when no end is given and there is enough time.
import fs from 'node:fs';
import os from 'node:os';
import { chromium } from 'playwright';
os.setPriority(10); // share the machine
const args = process.argv.slice(2); const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=') ?? d;
const secs = +opt('seconds', 60), from = +opt('from', 0), to = +opt('to', 99999), only = opt('only'), video = opt('video'), [width, height] = opt('size', '640x360').split('x').map(Number);
const mac = process.platform === 'darwin';
const b = await chromium.launch({ channel: opt('channel', undefined), env: { ...process.env, LP_NUM_THREADS: '3' }, args: [`--use-angle=${mac ? 'metal' : 'gl-egl'}`, '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await b.newContext({ viewport: { width, height }, ...(video ? { recordVideo: { dir: video, size: { width, height } } } : {}) });
const p = await ctx.newPage(); const errors = []; p.on('pageerror', (e) => errors.push(e.message));
await p.addInitScript((q) => localStorage.setItem('skyclimb.settings', JSON.stringify({ quality: q, name: 'Bot' })), opt('quality', 'low'));
await p.goto(`${opt('url', 'http://localhost:4320')}/?dev&autostart${only ? `&only=${only}` : ''}`); await p.waitForFunction(() => window.ready === true, null, { timeout: 60000 });
await p.evaluate((from) => {
  const s = window.sky, n = s.game.def.route[from];
  if (from > 0 && !n.on) s.put([n.p[0], n.p[1] + 0.05, n.p[2]]);
  window.keyEvents = 0; for (const t of ['keydown', 'keyup', 'mousemove']) window.addEventListener(t, () => window.keyEvents++, true);
  s.climb(from);
}, from);
const t0 = Date.now(), trace = []; let last = null, said = 0, reachedTop = null, home = false;
const sample = () => p.evaluate(() => { const g = window.sky.game, w = window.sky.where(); return { ...w, events: window.keyEvents, frames: g.stats.frames, finished: g.finished, flying: !!g.flight, finishIn: g.def.route.length - 1 }; });
while (Date.now() - t0 < secs * 1000) {
  await p.waitForTimeout(1000); last = await sample(); const t = (Date.now() - t0) / 1000;
  if (last.finished && reachedTop === null) { reachedTop = t; console.log(`${t.toFixed(0)}s  reached the ending`); } // the game starts a new climb after the flight home, so remember it
  trace.push([+t.toFixed(1), +last.x.toFixed(2), +last.y.toFixed(2), +last.z.toFixed(2), last.node]);
  if (t - said > 60) { said = t; console.log(`${t.toFixed(0)}s  step ${last.node}/${last.finishIn}  ${last.y.toFixed(0)} m  ${(last.frames / t).toFixed(0)} fps`); }
  if (last.bot === 'stuck' || last.node >= to) break;
  if (reachedTop !== null && !last.flying && last.y < 1) { home = true; break; } // carried home
}
const ok = last.bot !== 'stuck' && (reachedTop !== null || last.node >= to);
console.log(JSON.stringify({ ok, reachedTop, home, seconds: (Date.now() - t0) / 1000, ...last, pageErrors: errors.slice(0, 5) }));
if (opt('trace')) fs.writeFileSync(opt('trace'), JSON.stringify({ ok, last, errors, trace }));
await ctx.close(); await b.close(); process.exit(ok ? 0 : 1);
