// Measures frame rate at fixed viewpoints on the machine it runs on. Needs a real GPU to mean anything; it prints which one it used.
//   node tools/perf.mjs --url=http://host:4321 [--size=1920x1080] [--quality=high,medium,low] [--seconds=3] [--angle=metal]
import { chromium } from 'playwright';
const args = process.argv.slice(2); const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=') ?? d;
const [w, h] = opt('size', '1920x1080').split('x').map(Number), secs = +opt('seconds', 3), angle = opt('angle', process.platform === 'darwin' ? 'metal' : 'gl-egl');
const b = await chromium.launch({ channel: opt('channel', undefined), args: [`--use-angle=${angle}`, '--ignore-gpu-blocklist', '--enable-gpu', '--disable-frame-rate-limit', '--disable-gpu-vsync'] });
const VIEWS = [['spawn', [0, 0.1, 46], 0, -5], ['town from above', null, 0, -88, 60], ['mid tower, out', null, 0, -10, 400], ['sea of clouds, down', null, 0, -85, 520], ['near top, straight down', null, 0, -88, 960], ['near top, out', null, 0, -20, 960]];
for (const q of opt('quality', 'high,medium,low').split(',')) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.addInitScript((q) => localStorage.setItem('skyclimb.settings', JSON.stringify({ quality: q, name: 'Perf' })), q);
  await p.goto(`${opt('url', 'http://localhost:4320')}/?dev&autostart`); await p.waitForFunction(() => window.ready === true, null, { timeout: 60000 });
  if (q === opt('quality', 'high,medium,low').split(',')[0]) console.log(await p.evaluate(() => { const g = window.sky.game.renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return `GPU: ${g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)}`; }), `${w}x${h}`);
  for (const [name, at, yaw, pitch, y] of VIEWS) {
    await p.evaluate(({ at, yaw, pitch, y }) => { const s = window.sky, r = s.game.def.route; let P = at; if (!P) { let n = r.findIndex((x) => !x.on && x.p[1] >= y); P = [r[n].p[0], r[n].p[1] + 0.05, r[n].p[2]]; } s.put(P, yaw * Math.PI / 180, pitch * Math.PI / 180); }, { at, yaw, pitch, y });
    await p.waitForTimeout(700);
    const r = await p.evaluate((secs) => new Promise((ok) => {
      const t = [], g = window.sky.game.renderer.getContext(), px = new Uint8Array(4); let last = performance.now(); const end = last + secs * 1000;
      const f = () => { g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); const n = performance.now(); t.push(n - last); last = n; if (n < end) requestAnimationFrame(f); else { t.sort((a, b) => a - b); ok({ fps: 1000 / (t.reduce((a, b) => a + b, 0) / t.length), p99: t[Math.floor(t.length * 0.99)], ...window.sky.info() }); } };
      requestAnimationFrame(f);
    }), secs);
    console.log(`${q.padEnd(7)} ${name.padEnd(26)} ${r.fps.toFixed(0).padStart(4)} fps  p99 ${r.p99.toFixed(1).padStart(5)} ms  ${String(r.calls).padStart(4)} calls  ${(r.triangles / 1e6).toFixed(2)}M tris`);
  }
  await p.close();
}
await b.close();
