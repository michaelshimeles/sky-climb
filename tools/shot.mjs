// Takes pictures of the running dev server in headless Chromium.
//   node tools/shot.mjs <outPrefix> [--only=tintown] [--url=http://localhost:4320] [--size=1280x720] [--quality=medium] view view ...
// A view is x,y,z:x,y,z (camera : look-at), or p:x,y,z,yawDeg,pitchDeg (player standing there, game camera), or n:<route node index>
// (player on that route step, looking at the next one). Files are <outPrefix>-0.jpg, -1.jpg, ...
import os from 'node:os';
import { chromium } from 'playwright';
os.setPriority(10); // share the machine
const args = process.argv.slice(2); const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=') ?? d;
const [out, ...views] = args.filter((a) => !a.startsWith('--')); const [w, h] = opt('size', '1280x720').split('x').map(Number);
const b = await chromium.launch({ env: { ...process.env, LP_NUM_THREADS: '3' }, args: ['--use-angle=gl-egl', '--ignore-gpu-blocklist'] });
const kill = setTimeout(() => { console.error('gave up after 85s'); process.exit(2); }, 85000);
const p = await b.newPage({ viewport: { width: w, height: h } });
p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 400)); }); p.on('pageerror', (e) => console.log('[pageerror]', e.message));
const only = opt('only'); const q = opt('quality', 'medium');
await p.addInitScript((q) => localStorage.setItem('skyclimb.settings', JSON.stringify({ quality: q, name: 'Test' })), q);
const t0 = Date.now(); await p.goto(`${opt('url', 'http://localhost:4320')}/?dev&autostart${only ? `&only=${only}` : ''}`); await p.waitForFunction(() => window.ready === true, null, { timeout: 60000 });
console.log(`loaded in ${Date.now() - t0}ms`);
for (let i = 0; i < views.length; i++) {
  const v = views[i];
  await p.evaluate((v) => {
    const s = window.sky, r = s.game.def.route;
    if (v.startsWith('p:')) { const [x, y, z, yaw = 0, pitch = -10] = v.slice(2).split(',').map(Number); s.release(); s.put([x, y, z], yaw * Math.PI / 180, pitch * Math.PI / 180); }
    else if (v.startsWith('n:')) { const n = +v.slice(2); let a = n; while (a > 0 && r[a].on) a--; let c = a + 1; while (c < r.length - 1 && r[c].on) c++; const A = r[a].p, C = r[Math.min(c, r.length - 1)].p; s.release(); s.put([A[0], A[1] + 0.05, A[2]], Math.atan2(-(C[0] - A[0]), -(C[2] - A[2])), -0.15); }
    else { const [c, l] = v.split(':').map((q) => q.split(',').map(Number)); s.look(c, l); }
  }, v);
  const f0 = await p.evaluate(() => window.sky.game.stats.frames); await p.waitForFunction((f) => window.sky.game.stats.frames > f + 5, f0, { timeout: 30000 }); await p.waitForTimeout(350);
  await p.screenshot({ path: `${out}-${i}.jpg`, type: 'jpeg', quality: 86 }); console.log(`${out}-${i}.jpg`, JSON.stringify(await p.evaluate(() => window.sky.info())));
}
clearTimeout(kill); await b.close();
