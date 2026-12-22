import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Duplex } from 'node:stream';
import { WebSocketServer } from 'ws';
import { callerOf } from './limits.ts';
import { ROOM_DEFAULTS, Rooms, type RoomOptions } from './rooms.ts';
import { staticFiles } from './static.ts';

export interface AppOptions extends Partial<RoomOptions> {
  /** 0 picks a free port. */
  port: number;
  /** Folder with the built game. */
  dist: string;
  /** Open sockets per address. Wide enough for a full room behind one router. */
  socketsPerAddress?: number;
  maxSockets?: number;
}
export interface App { port: number; rooms: Rooms; close(): Promise<void> }

/** The whole server: the built game, the rooms and a health check on one port. */
export async function startApp(o: AppOptions): Promise<App> {
  const rooms = new Rooms({ ...ROOM_DEFAULTS, ...o });
  const files = staticFiles(o.dist);
  const perAddress = o.socketsPerAddress ?? 48, maxSockets = o.maxSockets ?? 10_000;
  const open = new Map<string, number>();
  const started = Date.now();

  const http = createServer((req, res) => {
    if (req.url === '/healthz') {
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify({ ok: true, ...rooms.stats(), uptime: Math.round((Date.now() - started) / 1000) }));
      return;
    }
    files(req, res).catch((e: unknown) => { console.error('request failed', req.url, e); if (!res.headersSent) res.writeHead(500); res.end(); });
  });
  http.headersTimeout = 66_000;
  http.requestTimeout = 60_000;
  // Longer than the usual minute of a proxy in front, so that it never reuses a connection we just closed.
  http.keepAliveTimeout = 65_000;

  const wss = new WebSocketServer({ noServer: true, maxPayload: 8 * 1024, perMessageDeflate: false });
  const turnAway = (s: Duplex, status: string) => s.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
  http.on('upgrade', (req, socket, head) => {
    socket.on('error', () => { /* the caller hung up mid-handshake */ });
    if ((req.url ?? '').split('?', 1)[0] !== '/ws') return turnAway(socket, '404 Not Found');
    const who = callerOf(req), n = who === null ? 0 : (open.get(who) ?? 0);
    if (n >= perAddress || wss.clients.size >= maxSockets) return turnAway(socket, '429 Too Many Requests');
    wss.handleUpgrade(req, socket, head, (ws) => {
      if (who !== null) {
        open.set(who, (open.get(who) ?? 0) + 1);
        ws.on('close', () => { const left = (open.get(who) ?? 1) - 1; if (left > 0) open.set(who, left); else open.delete(who); });
      }
      rooms.accept(ws, who);
    });
  });

  await new Promise<void>((done, fail) => { http.once('error', fail); http.listen(o.port, () => { http.off('error', fail); done(); }); });
  return {
    port: (http.address() as AddressInfo).port,
    rooms,
    close: () => new Promise((done) => {
      rooms.close();
      http.close(() => done());
      // Give the goodbyes a moment to leave, then cut whatever is still open.
      setTimeout(() => { for (const c of wss.clients) c.terminate(); http.closeAllConnections(); }, 300).unref();
      http.closeIdleConnections();
    }),
  };
}
