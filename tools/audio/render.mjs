// Renders scenes of the sound engine to wav files, using the dev server on port 4320.
//   node tools/audio/render.mjs <outDir> scene scene ...      scenes: song:tintown finish wind:500 steps moves fall slow:fair cross:tintown play:rails
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
const [dir, ...names] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const b = await chromium.launch(), p = await b.newPage();
p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(`[${m.type()}]`, m.text().slice(0, 300)); }); p.on('pageerror', (e) => console.log('[pageerror]', e.message));
await p.route('**/__bench', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
await p.goto('http://localhost:4320/__bench');
for (const name of names) {
  const t0 = Date.now();
  try {
    const { rate, pcm } = await p.evaluate(async (name) => (await import('/tools/audio/bench.ts')).render(name), name);
    const data = Buffer.from(pcm, 'base64'), h = Buffer.alloc(44);
    h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40);
    writeFileSync(`${dir}/${name.replace(':', '-')}.wav`, Buffer.concat([h, data]));
    console.log(name, `${((Date.now() - t0) / 1000).toFixed(1)}s`);
  } catch (e) { console.log(name, 'FAILED', String(e).slice(0, 400)); }
}
await b.close();
