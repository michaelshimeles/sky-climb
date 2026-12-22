// Downloads CC0 Poly Haven models, simplifies them, shrinks textures, and writes:
//   public/models/<name>.glb        rendered mesh (meshopt + WebP)
//   src/world/models/<name>.json    size, plus a low-poly collision mesh used by the simulation in Node and the browser
// Every model is re-centred: origin at the centre of its base, 1 unit = 1 metre at real size. Sections scale them up.
// Usage: node tools/assets/fetch-models.mjs [name ...]
import fs from 'node:fs/promises'; import path from 'node:path'; import os from 'node:os';
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, flatten, join, prune, simplify, textureCompress, weld, meshopt, dequantize, metalRough } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer'; import sharp from 'sharp';
await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
const man = JSON.parse(await fs.readFile(new URL('./manifest.json', import.meta.url)));
const root = new URL('../../', import.meta.url).pathname; const only = process.argv.slice(2);
await fs.mkdir(root + 'public/models', { recursive: true }); await fs.mkdir(root + 'src/world/models', { recursive: true });
const H = { 'User-Agent': 'asset-fetch/1.0' };
const get = async (u) => { for (let i = 0; i < 4; i++) { const r = await fetch(u, { headers: H }); if (r.ok) return r; await new Promise(s => setTimeout(s, 800 * (i + 1))); } throw new Error('fetch ' + u); };
const io = () => new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
function gather(doc) { // world-space triangle soup of the whole document
  const pos = [], idx = [];
  for (const node of doc.getRoot().listNodes()) { const mesh = node.getMesh(); if (!mesh) continue; const m = node.getWorldMatrix();
    for (const prim of mesh.listPrimitives()) { const p = prim.getAttribute('POSITION'); const base = pos.length / 3; const v = [0, 0, 0];
      for (let i = 0; i < p.getCount(); i++) { p.getElement(i, v); pos.push(m[0]*v[0]+m[4]*v[1]+m[8]*v[2]+m[12], m[1]*v[0]+m[5]*v[1]+m[9]*v[2]+m[13], m[2]*v[0]+m[6]*v[1]+m[10]*v[2]+m[14]); }
      const ix = prim.getIndices(); if (ix) for (let i = 0; i < ix.getCount(); i++) idx.push(base + ix.getScalar(i)); else for (let i = 0; i < p.getCount(); i++) idx.push(base + i); } }
  return { pos, idx };
}
async function one(name, [id, tris, tex]) {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'ph-'));
  const f = await (await get(`https://api.polyhaven.com/files/${id}`)).json();
  const g = f.gltf['1k'].gltf; const gltfPath = path.join(tmp, 'm.gltf');
  await fs.writeFile(gltfPath, Buffer.from(await (await get(g.url)).arrayBuffer()));
  for (const [rel, inc] of Object.entries(g.include)) { const p = path.join(tmp, rel); if (!p.startsWith(tmp)) throw new Error('bad path'); await fs.mkdir(path.dirname(p), { recursive: true }); await fs.writeFile(p, Buffer.from(await (await get(inc.url)).arrayBuffer())); }
  const doc = await io().read(gltfPath);
  await doc.transform(dequantize(), dedup(), flatten(), join({ keepNamed: false }), weld());
  let { pos, idx } = gather(doc); const have = idx.length / 3;
  if (have > tris) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: tris / have, error: 0.02 }));
  ({ pos, idx } = gather(doc));
  const mn = [1e9,1e9,1e9], mx = [-1e9,-1e9,-1e9]; for (let i = 0; i < pos.length; i++) { const k = i % 3; mn[k] = Math.min(mn[k], pos[i]); mx[k] = Math.max(mx[k], pos[i]); }
  const off = [-(mn[0]+mx[0])/2, -mn[1], -(mn[2]+mx[2])/2];
  const scene = doc.getRoot().listScenes()[0]; const wrap = doc.createNode('root').setTranslation(off);
  for (const c of scene.listChildren()) { scene.removeChild(c); wrap.addChild(c); } scene.addChild(wrap);
  await doc.transform(prune(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [tex, tex], quality: 80 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io().write(`${root}public/models/${name}.glb`, doc);
  // collision mesh: positions only, welded, simplified hard, 1 mm-ish rounding
  const P = new Float32Array(pos.length); for (let i = 0; i < pos.length; i++) P[i] = pos[i] + off[i % 3];
  const key = new Map(), remap = new Uint32Array(P.length / 3), W = []; const size = [mx[0]-mn[0], mx[1]-mn[1], mx[2]-mn[2]]; const grid = Math.max(...size) / 2000;
  for (let i = 0; i < P.length / 3; i++) { const k = `${Math.round(P[i*3]/grid)},${Math.round(P[i*3+1]/grid)},${Math.round(P[i*3+2]/grid)}`; let r = key.get(k); if (r === undefined) { r = W.length / 3; key.set(k, r); W.push(P[i*3], P[i*3+1], P[i*3+2]); } remap[i] = r; }
  let I = []; for (let i = 0; i < idx.length; i += 3) { const a = remap[idx[i]], b = remap[idx[i+1]], c = remap[idx[i+2]]; if (a !== b && b !== c && a !== c) I.push(a, b, c); }
  const VW = new Float32Array(W); let [si] = MeshoptSimplifier.simplify(new Uint32Array(I), VW, 3, Math.min(I.length, 700 * 3), 0.05, []);
  if (si.length > 1000 * 3) { const r = MeshoptSimplifier.simplifySloppy(new Uint32Array(I), VW, 3, null, 700 * 3, 0.1); if (r[0].length > 300) si = r[0]; }
  const used = new Map(), cp = [], ci = []; for (const v of si) { let u = used.get(v); if (u === undefined) { u = cp.length / 3; used.set(v, u); cp.push(...[0,1,2].map(k => +VW[v*3+k].toFixed(4))); } ci.push(u); }
  await fs.writeFile(`${root}src/world/models/${name}.json`, JSON.stringify({ id, size: size.map(s => +s.toFixed(4)), pos: cp, idx: ci }));
  const st = await fs.stat(`${root}public/models/${name}.glb`); await fs.rm(tmp, { recursive: true });
  console.log('ok', name, id, `tris ${have}->${idx.length/3} col ${ci.length/3} ${(st.size/1024)|0}KB size ${size.map(s=>s.toFixed(2)).join('x')}`);
}
const jobs = Object.entries(man.models).filter(([n]) => !only.length || only.includes(n));
let i = 0; await Promise.all(Array.from({ length: 6 }, async () => { while (i < jobs.length) { const [n, s] = jobs[i++]; try { await one(n, s); } catch (e) { console.log('FAIL', n, s[0], e.message); } } }));
