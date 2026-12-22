import { createReadStream } from 'node:fs';
import { readdir, readFile, stat } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { pipeline } from 'node:stream';
import { promisify } from 'node:util';
import { brotliCompress, constants, gzip } from 'node:zlib';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.map': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.wasm': 'application/wasm',
  '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream', '.ktx2': 'image/ktx2', '.hdr': 'application/octet-stream',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif', '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.opus': 'audio/ogg', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.wav': 'audio/wav', '.webm': 'video/webm', '.mp4': 'video/mp4',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf',
};
const TEXT = new Set(['.html', '.js', '.mjs', '.css', '.json', '.map', '.webmanifest', '.txt', '.md', '.svg', '.wasm', '.gltf', '.ttf', '.otf']);
const PAGE = /^\/(r\/[a-z0-9-]{3,24}\/?)?$/i;
const HASHED = /^\/assets\/[^/]+-[\w-]{8,}\.\w+$/;
const br = promisify(brotliCompress), gz = promisify(gzip);

type Coding = 'br' | 'gzip';
const accepts = (req: IncomingMessage, coding: Coding) => String(req.headers['accept-encoding'] ?? '').split(',').some((p) => { const [name, q] = p.trim().split(';'); return name === coding && !/q=0(\.0*)?$/.test(q ?? ''); });

/** Serves the built game. Only files below `root` can be reached. */
export function staticFiles(root: string): (req: IncomingMessage, res: ServerResponse) => Promise<void> {
  const base = normalize(root).replace(/[/\\]+$/, '') + sep;
  const packed = new Map<string, { tag: string; body: Promise<Buffer> }>();
  const compress = (file: string, tag: string, coding: Coding): Promise<Buffer> => {
    const key = `${coding}:${file}`, had = packed.get(key);
    if (had?.tag === tag) return had.body;
    const body = readFile(file).then((b) => (coding === 'br' ? br(b, { params: { [constants.BROTLI_PARAM_QUALITY]: 9, [constants.BROTLI_PARAM_SIZE_HINT]: b.length } }) : gz(b, { level: 7 })));
    body.catch(() => packed.delete(key));
    packed.set(key, { tag, body });
    return body;
  };
  const tagOf = (s: { size: number; mtimeMs: number }) => `"${s.size.toString(36)}-${Math.round(s.mtimeMs).toString(36)}"`;

  // The first visitor should not have to wait for the compressor.
  void readdir(join(base, 'assets')).then(async (names) => {
    for (const n of names) if (TEXT.has(extname(n))) { const f = join(base, 'assets', n); await compress(f, tagOf(await stat(f)), 'br'); }
  }).catch(() => { /* not built yet */ });

  const plain = (res: ServerResponse, code: number, text: string) => { res.writeHead(code, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' }); res.end(text); };

  return async (req, res) => {
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('referrer-policy', 'strict-origin-when-cross-origin');
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.setHeader('allow', 'GET, HEAD'); return plain(res, 405, 'Only GET works here.\n'); }
    let path: string;
    try { path = decodeURIComponent((req.url ?? '/').split(/[?#]/, 1)[0]!); } catch { return plain(res, 400, 'Bad address.\n'); }
    if (path.includes('\0') || path.includes('\\') || path.split('/').some((part) => part.startsWith('.'))) return plain(res, 404, 'Nothing here.\n');
    const page = PAGE.test(path);
    const file = page ? base + 'index.html' : normalize(join(base, path));
    if (!file.startsWith(base)) return plain(res, 404, 'Nothing here.\n');
    const info = await stat(file).catch(() => null);
    if (!info?.isFile()) return page ? plain(res, 503, 'The game is not built yet. Run npm run build.\n') : plain(res, 404, 'Nothing here.\n');

    const ext = extname(file).toLowerCase(), tag = tagOf(info), text = TEXT.has(ext);
    res.setHeader('content-type', TYPES[ext] ?? 'application/octet-stream');
    // Built scripts carry a hash of their content in the name. Pages must always be fresh, or they would ask for scripts that are gone.
    // Models, pictures and sound keep their names between releases: use them for an hour, then check in the background.
    res.setHeader('cache-control', ext === '.html' ? 'no-cache' : HASHED.test(path) ? 'public, max-age=31536000, immutable' : 'public, max-age=3600, stale-while-revalidate=604800');
    const coding: Coding | null = text && info.size > 1024 ? (accepts(req, 'br') ? 'br' : accepts(req, 'gzip') ? 'gzip' : null) : null;
    if (text) res.setHeader('vary', 'accept-encoding');
    const etag = coding ? `${tag.slice(0, -1)}-${coding}"` : tag;
    res.setHeader('etag', etag);
    const known = String(req.headers['if-none-match'] ?? '').split(',').map((t) => t.trim().replace(/^W\//, ''));
    if (known.includes(etag)) { res.writeHead(304); res.end(); return; }

    if (coding) {
      const body = await compress(file, tag, coding);
      res.writeHead(200, { 'content-encoding': coding, 'content-length': body.length });
      res.end(req.method === 'HEAD' ? undefined : body);
      return;
    }
    let start = 0, end = info.size - 1, code = 200;
    res.setHeader('accept-ranges', 'bytes');
    const range = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range ?? ''));
    if (range && (range[1] || range[2]) && (!req.headers['if-range'] || req.headers['if-range'] === etag)) {
      if (range[1]) { start = Number(range[1]); if (range[2]) end = Math.min(end, Number(range[2])); } else start = Math.max(0, info.size - Number(range[2]));
      if (start > end) { res.writeHead(416, { 'content-range': `bytes */${info.size}` }); res.end(); return; }
      code = 206;
      res.setHeader('content-range', `bytes ${start}-${end}/${info.size}`);
    }
    res.writeHead(code, { 'content-length': Math.max(0, end - start + 1) });
    if (req.method === 'HEAD' || info.size === 0) { res.end(); return; }
    await new Promise<void>((done) => pipeline(createReadStream(file, { start, end }), res, () => done()));
  };
}
