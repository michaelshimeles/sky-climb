// Pictures of the flight home after the finish: node tools/ending-shots.mjs <outPrefix> [--url=...] [t t t ...] (seconds into the flight)
import os from 'node:os';
import { chromium } from 'playwright';
os.setPriority(10);
const args = process.argv.slice(2), url = args.find((a) => a.startsWith('--url='))?.slice(6) ?? 'http://localhost:4320'; const [out, ...ts] = args.filter((a) => !a.startsWith('--')); const times = ts.length ? ts.map(Number) : [3, 14, 30, 48, 66, 73.9];
const b = await chromium.launch({ env: { ...process.env, LP_NUM_THREADS: '3' }, args: ['--use-angle=gl-egl', '--ignore-gpu-blocklist'] }); const kill = setTimeout(() => { console.log('gave up after 80s'); process.exit(2); }, 80000);
const p = await b.newPage({ viewport: { width: 1120, height: 630 } }); p.on('pageerror', (e) => console.log('[pageerror]', e.message));
await p.addInitScript(() => localStorage.setItem('skyclimb.settings', JSON.stringify({ quality: 'medium', name: 'Test' })));
await p.goto(`${url}/?dev&autostart`); await p.waitForFunction(() => window.ready === true, null, { timeout: 60000 });
await p.evaluate(() => window.sky.finish()); await p.waitForFunction(() => window.sky.game.flight, null, { timeout: 40000 });
for (const [i, t] of times.entries()) {
  await p.evaluate((t) => { const f = window.sky.game.flight; if (!f) return; const n = Math.max(f.t, t - 2.5); f.t = n; for (let k = 0; k < 150; k++) f.update(1 / 60); }, t);
  await p.waitForTimeout(400); await p.screenshot({ path: `${out}-${i}.jpg`, type: 'jpeg', quality: 85 });
}
console.log(JSON.stringify(await p.evaluate(() => { const g = window.sky.game; return { finished: g.finished, flight: !!g.flight, y: g.state.y }; })));
clearTimeout(kill); await b.close();
