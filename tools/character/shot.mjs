// Pictures of the gallery page: node tools/character/shot.mjs outPrefix "query" ["query" ...] [--size=1600x900]
import { chromium } from 'playwright';
const args = process.argv.slice(2);
const [w, h] = (args.find((a) => a.startsWith('--size='))?.slice(7) ?? '1600x900').split('x').map(Number);
const [out, ...qs] = args.filter((a) => !a.startsWith('--'));
const b = await chromium.launch({ env: { ...process.env, LP_NUM_THREADS: '4' }, args: ['--use-angle=gl-egl', '--ignore-gpu-blocklist'] });
const kill = setTimeout(() => { console.error('gave up'); process.exit(2); }, 80000);
for (let i = 0; i < qs.length; i++) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 1500)); });
  p.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await p.goto(`http://localhost:4320/dev/character.html?${qs[i]}`);
  await p.waitForFunction(() => window.ready === true, null, { timeout: 40000 });
  await p.waitForTimeout(p.url().includes('rate=') ? 4000 : 0); await p.screenshot({ path: `${out}-${i}.jpg`, type: 'jpeg', quality: 88 });
  console.log(`${out}-${i}.jpg`, await p.evaluate(() => window.report ?? ''));
  await p.close();
}
clearTimeout(kill); await b.close();
