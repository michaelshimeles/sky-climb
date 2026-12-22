// Plays the real game page with real clicks and keys and watches what comes out of the speakers.
//   node tools/audio/live.mjs [--only=tintown]
import { chromium } from 'playwright';
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7) ?? 'tintown';
const b = await chromium.launch({ env: { ...process.env, LP_NUM_THREADS: '4' }, args: ['--use-angle=gl-egl', '--ignore-gpu-blocklist'] });
const kill = setTimeout(() => { console.error('gave up'); process.exit(2); }, 110000);
const p = await b.newPage({ viewport: { width: 640, height: 360 } });
p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 300)); }); p.on('pageerror', (e) => console.log('[pageerror]', e.message, e.stack?.split('\n')[1]));
let bytes = 0, files = 0; p.on('response', async (r) => { if (r.url().includes('/audio/') && !r.url().includes('/src/')) { files++; bytes += +(r.headers()['content-length'] ?? 0); } });
await p.addInitScript(() => {
  localStorage.setItem('skyclimb.settings', JSON.stringify({ quality: 'low', name: 'Test' }));
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (to, ...a) { if (to instanceof AudioDestinationNode && !window.__tap) { window.__ctx = this.context; const t = (window.__tap = this.context.createAnalyser()); t.fftSize = 32768; connect.call(this, t); } return connect.call(this, to, ...a); };
  window.__level = () => { if (!window.__tap) return null; const d = new Float32Array(32768); window.__tap.getFloatTimeDomainData(d); let s = 0; for (const v of d) s += v * v; return Math.round(10 * Math.log10(s / d.length + 1e-12)); };
});
const level = async (label) => console.log(label.padEnd(34), await p.evaluate(() => `${window.__level?.()} dB, context ${window.__ctx?.state ?? 'none'}, frame ${window.sky ? (window.sky.game.stats.ms / window.sky.game.stats.frames).toFixed(1) : '-'} ms`));
await p.goto(`http://localhost:4320/?dev&only=${only}`);
await p.waitForFunction(() => window.ready === true, null, { timeout: 60000 });
await p.evaluate(() => { window.__lines = []; const t0 = performance.now(); window.sky.game.audio.onLine = (t, s) => window.__lines.push(`${((performance.now() - t0) / 1000).toFixed(1)}s (${s.toFixed(1)}s) ${t}`); window.sky.game.input.fakeLock = true; });
await level('before any click');
await p.mouse.click(5, 5); await p.waitForTimeout(6000); await level('menu, after a click');
await p.evaluate(() => window.sky.game.begin(null)); await p.waitForTimeout(3500); await level('start line');
await p.keyboard.down('KeyW'); await p.waitForTimeout(2500); await level('walking'); await p.keyboard.up('KeyW');
await p.evaluate(() => { const s = window.sky.game; const q = s.state; window.sky.put([q.x + 60, 90, q.z + 60]); }); await p.waitForTimeout(2600); await level('falling'); await p.waitForTimeout(3000); await level('after the landing');
await p.evaluate(() => { window.sky.game.audio.pause(true); }); await p.waitForTimeout(1500); await level('paused');
await p.evaluate(() => { window.sky.game.audio.pause(false); }); await p.waitForTimeout(8000); await level('resumed');
await p.evaluate(() => { window.sky.game.audio.apply({ ...window.sky.game.ui.settings, master: 0 }); }); await p.waitForTimeout(1200); await level('volume 0');
console.log((await p.evaluate(() => window.__lines)).join('\n')); console.log(`${files} audio files, ${(bytes / 1e6).toFixed(2)} MB`);
clearTimeout(kill); await b.close();
