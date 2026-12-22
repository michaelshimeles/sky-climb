// Downloads the CC0 Poly Haven textures named in manifest.json and writes small WebP maps to public/textures.
// Usage: node tools/assets/fetch-textures.mjs [name ...]
import fs from 'node:fs/promises'; import sharp from 'sharp';
const man = JSON.parse(await fs.readFile(new URL('./manifest.json', import.meta.url)));
const out = new URL('../../public/textures/', import.meta.url); await fs.mkdir(out, { recursive: true });
const only = process.argv.slice(2); const H = { 'User-Agent': 'asset-fetch/1.0' };
const get = async (u) => { for (let i = 0; i < 4; i++) { const r = await fetch(u, { headers: H }); if (r.ok) return r; await new Promise(s => setTimeout(s, 800 * (i + 1))); } throw new Error('fetch ' + u); };
const avg = {};
try { Object.assign(avg, JSON.parse(await fs.readFile(new URL('../../src/world/textureAverages.json', import.meta.url)))); } catch {}
for (const [name, id] of Object.entries(man.textures)) {
  if (only.length && !only.includes(name)) continue;
  try {
    const f = await (await get(`https://api.polyhaven.com/files/${id}`)).json();
    const pick = (k) => f[k]?.['1k']?.jpg?.url;
    const maps = { d: [pick('Diffuse') ?? pick('diffuse') ?? pick('col_01') ?? pick('coll1'), 1024, 82], n: [pick('nor_gl'), 512, 86], r: [pick('arm'), 512, 78] };
    for (const [k, [url, size, q]] of Object.entries(maps)) {
      if (!url) { console.log('MISSING', name, k, Object.keys(f).join()); continue; }
      const buf = Buffer.from(await (await get(url)).arrayBuffer());
      let img = sharp(buf).resize(size, size).removeAlpha();
      const adj = k === 'd' ? man.adjust?.[name] : null;
      if (adj) { // shift saturation or hue, then scale so the average brightness lands on `mean`
        const mod = await img.modulate({ saturation: adj.gray ? 0 : adj.sat ?? 1, hue: adj.hue ?? 0 }).png().toBuffer();
        const st = (await sharp(mod).stats()).channels; const lum = 0.3 * st[0].mean + 0.59 * st[1].mean + 0.11 * st[2].mean;
        img = sharp(mod).linear(adj.mean ? adj.mean / lum : 1, 0);
      }
      const px = await img.png().toBuffer();
      await sharp(px).webp({ quality: q }).toFile(new URL(`${name}_${k}.webp`, out).pathname);
      if (k === 'd') avg[name] = (await sharp(px).stats()).channels.slice(0, 3).map((c) => Math.round(c.mean));
    }
    console.log('ok', name, id, avg[name]?.join());
  } catch (e) { console.log('FAIL', name, id, e.message); }
}
await fs.writeFile(new URL('../../src/world/textureAverages.json', import.meta.url), JSON.stringify(avg, null, 1));
