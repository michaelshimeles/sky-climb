// Climbs in a real browser page. The autopilot presses keys and moves the mouse through the page's own event listeners.
//   node tools/browser-climb.mjs [--only=tintown] [--from=0] [--to=9999] [--seconds=60] [--url=...] [--shots=prefix] [--every=15]
import os from 'node:os';
import { chromium } from 'playwright';
os.setPriority(10); // share the machine
const args = process.argv.slice(2); const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=') ?? d;
const secs = +opt('seconds', 60), from = +opt('from', 0), to = +opt('to', 99999), only = opt('only'), shots = opt('shots'), every = +opt('every', 15);
const b = await chromium.launch({ env: { ...process.env, LP_NUM_THREADS: '3' }, args: ['--use-angle=gl-egl', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 640, height: 360 } }); p.on('pageerror', (e) => console.log('[pageerror]', e.message));
await p.addInitScript(() => localStorage.setItem('skyclimb.settings', JSON.stringify({ quality: 'low', name: 'Bot' })));
await p.goto(`${opt('url', 'http://localhost:4320')}/?dev&autostart${only ? `&only=${only}` : ''}`); await p.waitForFunction(() => window.ready === true, null, { timeout: 60000 });
await p.evaluate((from) => { const s = window.sky, n = s.game.def.route[from]; const m = n.on ? null : n.p; if (m) s.put([m[0], m[1] + 0.05, m[2]]); s.climb(from); }, from);
const t0 = Date.now(); let last = null, shot = 0;
while (Date.now() - t0 < secs * 1000) {
  await p.waitForTimeout(1000); last = await p.evaluate(() => window.sky.where());
  if (shots && (Date.now() - t0) / 1000 > (shot + 1) * every) await p.screenshot({ path: `${shots}-${shot++}.jpg`, type: 'jpeg' });
  if (last.bot !== 'climbing' || last.node >= to) break;
}
console.log(JSON.stringify(last)); await b.close(); process.exit(last.bot === 'stuck' ? 1 : 0);
