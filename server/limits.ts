import type { IncomingMessage } from 'node:http';

/** Allows `burst` at once and `rate` per second after that. */
export class Bucket {
  private left: number;
  private at = performance.now();
  constructor(private readonly rate: number, private readonly burst: number) { this.left = burst; }
  take(n = 1): boolean {
    const now = performance.now();
    this.left = Math.min(this.burst, this.left + ((now - this.at) / 1000) * this.rate);
    this.at = now;
    if (this.left < n) return false;
    this.left -= n;
    return true;
  }
  get full(): boolean { return this.left + ((performance.now() - this.at) / 1000) * this.rate >= this.burst; }
}

const plain = (ip: string) => ip.trim().replace(/^::ffff:/, '');
const LOCAL = /^(127\.|::1$)/;
const PRIVATE = /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|::1$|f[cd][0-9a-f]{2}:|fe80:)/i;

/**
 * Who is calling. A forwarding header is believed only when the connection itself comes from a private address, which is where a proxy sits;
 * the entry nearest to us that is not private is the caller. Returns null for this machine itself, which has no limits.
 */
export function callerOf(req: IncomingMessage, trust = process.env.TRUST_PROXY ?? ''): string | null {
  const direct = plain(req.socket.remoteAddress ?? '');
  // TRUST_PROXY names the header that carries the caller, or counts the proxies in front of this server.
  if (/^\d+$/.test(trust)) {
    const chain = [...String(req.headers['x-forwarded-for'] ?? '').split(',').map(plain).filter(Boolean), direct];
    const who = chain[Math.max(0, chain.length - 1 - Number(trust))]!;
    return LOCAL.test(who) ? null : who.slice(0, 64);
  }
  if (trust) { const v = req.headers[trust.toLowerCase()]; if (v) return plain(String(v)).slice(0, 64); }
  if (PRIVATE.test(direct)) {
    const hops = String(req.headers['x-forwarded-for'] ?? '').split(',').map(plain).filter(Boolean);
    const outer = hops.reverse().find((h) => !PRIVATE.test(h)) ?? hops.at(-1);
    if (outer) return outer.slice(0, 64);
  }
  return LOCAL.test(direct) ? null : direct;
}
