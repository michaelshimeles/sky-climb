// Joins pictures into one contact sheet: node tools/sheet.mjs out.jpg [cols] a.jpg b.jpg ...
import sharp from 'sharp';
const [out, c, ...rest] = process.argv.slice(2); const cols = /^\d+$/.test(c) ? +c : 2; const files = /^\d+$/.test(c) ? rest : [c, ...rest];
const W = Math.floor(1800 / cols), H = Math.round(W * 9 / 16);
const tiles = await Promise.all(files.map(async (f, i) => ({ input: await sharp(f).resize(W, H, { fit: 'cover' }).toBuffer(), left: (i % cols) * W, top: Math.floor(i / cols) * H })));
await sharp({ create: { width: W * cols, height: H * Math.ceil(files.length / cols), channels: 3, background: '#000' } }).composite(tiles).jpeg({ quality: 84 }).toFile(out);
