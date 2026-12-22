import { createHash } from 'node:crypto';
import type { WebSocket } from 'ws';
import { COATS } from '../src/game/contracts.ts';
import { cleanName, type ClientMessage, type ErrorCode, FRAME, MAX_SAVE, type PeerInfo, readState, ROOM_CODE, type ServerMessage, TOKEN } from '../src/net/protocol.ts';
import { NET } from '../src/shared/constants.ts';
import { newCode } from './codes.ts';
import { Bucket } from './limits.ts';

export interface RoomOptions {
  maxPlayers: number;
  /** How long an absent player's place and run are kept, and an empty room's clock. */
  resumeMs: number;
  /** An absence shorter than this is not announced. */
  graceMs: number;
  heartbeatMs: number;
  maxRooms: number;
  /** Rooms one address may open at once, refilling at one every twenty seconds. */
  roomsPerAddress: number;
}
export const ROOM_DEFAULTS: RoomOptions = { maxPlayers: NET.maxPlayers, resumeMs: NET.resumeWindowMs, graceMs: 2500, heartbeatMs: 2500, maxRooms: 5000, roomsPerAddress: 20 };

const OPEN = 1;
/** Batches leave twice as often as states come in, so that no state waits longer than 25 ms. Each one is still sent on only once. */
const RELAY_HZ = NET.sendHz * 2;
const JOIN_WITHIN = 10_000;
/** How long another tab has to show that it is alive before its place is given to the one asking. */
const PROBE = 1200;
/** Seconds after a room was brought back in which a later clock still wins. */
const SETTLE = 60;
const MAX_CLOCK = 1e7;

const clockNow = () => performance.now() / 1000;
const bytesOf = (data: Buffer) => new DataView(data.buffer, data.byteOffset, data.byteLength);

interface Player {
  n: number;
  id: string;
  token: string;
  tab: string;
  name: string;
  coat: number;
  finished: number | null;
  conn: Conn | null;
  /** Last state as received, relayed without repacking. */
  state: Buffer | null;
  stamp: number;
  fresh: boolean;
  save: string | null;
  lostAt: number;
  /** The others were told that this player dropped. */
  told: boolean;
}

class Room {
  readonly players = new Map<string, Player>();
  private next = 1;
  /** When the last player went, on the process clock. */
  emptyAt = clockNow();
  constructor(readonly code: string, public base: number, readonly restoredAt: number) {}
  number(): number {
    const used = new Set([...this.players.values()].map((p) => p.n));
    do { this.next = (this.next % 65535) + 1; } while (used.has(this.next));
    return this.next;
  }
  freeName(want: string, self: string): string {
    const taken = new Set([...this.players.values()].filter((p) => p.token !== self).map((p) => p.name.toLowerCase()));
    let name = want;
    for (let i = 2; taken.has(name.toLowerCase()); i++) name = `${[...want].slice(0, 17).join('')} ${i}`;
    return name;
  }
  tell(m: ServerMessage, except?: Player): void {
    const s = JSON.stringify(m);
    for (const p of this.players.values()) if (p !== except && p.conn?.ws.readyState === OPEN) p.conn.ws.send(s);
  }
}

/** One socket. */
class Conn {
  player: Player | null = null;
  room: Room | null = null;
  joining = false;
  readonly openedAt = clockNow();
  heard = clockNow();
  strikes = 0;
  readonly frames = new Bucket(60, 150);
  readonly bytes = new Bucket(24 * 1024, 64 * 1024);
  constructor(readonly ws: WebSocket, readonly address: string | null) {}
  tell(m: ServerMessage): void { if (this.ws.readyState === OPEN) this.ws.send(JSON.stringify(m)); }
  refuse(code: ErrorCode, text: string): void { this.tell({ t: 'error', code, text }); if (code !== 'busy') this.ws.close(1000); }
}

const peer = (p: Player): PeerInfo => ({ n: p.n, id: p.id, name: p.name, coat: p.coat, online: !!p.conn, finished: p.finished !== null });

/** All rooms of this process. Knows nothing about HTTP. */
export class Rooms {
  private readonly rooms = new Map<string, Room>();
  private readonly conns = new Set<Conn>();
  private readonly openings = new Map<string, Bucket>();
  private readonly timers: NodeJS.Timeout[];

  constructor(private readonly o: RoomOptions) {
    this.timers = [setInterval(() => this.relay(), 1000 / RELAY_HZ), setInterval(() => this.tidy(), Math.min(1000, o.heartbeatMs / 2, o.graceMs / 2))];
  }

  stats(): { rooms: number; players: number } { let players = 0; for (const c of this.conns) if (c.player) players++; return { rooms: this.rooms.size, players }; }

  accept(ws: WebSocket, address: string | null): void {
    const c = new Conn(ws, address);
    this.conns.add(c);
    ws.on('pong', () => { c.heard = clockNow(); });
    ws.on('error', () => { /* oversized or broken frame: ws closes the socket itself */ });
    ws.on('close', () => { this.conns.delete(c); this.away(c); });
    ws.on('message', (data: Buffer, binary: boolean) => {
      c.heard = clockNow();
      if (!c.frames.take() || !c.bytes.take(data.length)) { if (++c.strikes > 200) ws.close(1008, 'too much'); return; }
      try { if (binary) this.binary(c, data); else this.text(c, JSON.parse(data.toString('utf8')) as ClientMessage); }
      catch { if (++c.strikes > 20) ws.close(1008, 'unreadable'); }
    });
  }

  close(): void {
    for (const t of this.timers) clearInterval(t);
    // 1012 means the service is restarting; clients come straight back.
    for (const c of this.conns) c.ws.close(1012);
  }

  // ---- messages ----

  private binary(c: Conn, data: Buffer): void {
    const kind = data[0];
    if (kind === FRAME.ping && data.length === 9) {
      const out = Buffer.allocUnsafe(17);
      data.copy(out);
      out.writeDoubleLE(clockNow(), 9);
      c.ws.send(out);
      return;
    }
    const p = c.player, room = c.room;
    if (!p || !room) return;
    if (kind === FRAME.states) {
      const s = readState(bytesOf(data), 1, data.length - 1);
      if (!s) { c.strikes++; if (c.strikes > 200) c.ws.close(1008, 'unreadable'); return; }
      // Friends place this state in time by its stamp, so an impossible one is replaced.
      const now = clockNow() + room.base;
      const t = Math.abs(s.t - now) < 1.5 ? s.t : now - 0.03;
      if (t <= p.stamp && p.stamp - t < 1.5) return;
      if (t !== s.t) data.writeDoubleLE(t, 1);
      p.state = data.subarray(1); p.stamp = t; p.fresh = true;
    } else if (kind === FRAME.save && data.length <= MAX_SAVE + 1) p.save = data.toString('utf8', 1);
  }

  private text(c: Conn, m: ClientMessage): void {
    if (!m || typeof m !== 'object') throw new Error('not a message');
    switch (m.t) {
      case 'join': if (!c.player && !c.joining) { c.joining = true; void this.join(c, m).catch(() => c.ws.close(1011)).finally(() => { c.joining = false; }); } return;
      case 'leave': return this.leave(c);
      case 'finished': {
        const p = c.player, s = Number(m.seconds);
        if (!p || !(s > 0 && s < 1e8) || p.finished === s) return;
        p.finished = s; p.save = null;
        c.room!.tell({ t: 'finished', n: p.n, seconds: s }, p);
        return;
      }
      case 'again': {
        const p = c.player;
        if (!p || p.finished === null) return;
        p.finished = null;
        c.room!.tell({ t: 'peer', peer: peer(p), how: 'quiet' }, p);
        return;
      }
      case 'forget': {
        const room = this.rooms.get(String(m.room)), p = room?.players.get(String(m.token));
        if (room && p) { if (p.conn) this.detach(p.conn); this.remove(room, p, 'left'); }
        c.ws.close(1000);
        return;
      }
      default: throw new Error('unknown message');
    }
  }

  private async join(c: Conn, m: Extract<ClientMessage, { t: 'join' }>): Promise<void> {
    if (!TOKEN.test(m.token) || !TOKEN.test(m.tab) || (m.room !== undefined && !ROOM_CODE.test(m.room))) return c.refuse('bad', 'That is not a room code. They look like brave-otter-42.');
    let room = m.room === undefined ? undefined : this.rooms.get(m.room);
    const clock = m.recover === true && typeof m.clock === 'number' && m.clock >= 0 && m.clock < MAX_CLOCK ? m.clock : null;
    if (!room) {
      if (!this.mayOpen(c.address)) return c.refuse('limit', 'Too many rooms were opened from here. Wait a minute and try again.');
      if (this.rooms.size >= this.o.maxRooms && !this.dropEmptiest()) return c.refuse('limit', 'The sky is full right now. Try again in a few minutes.');
      let code = m.room ?? newCode();
      while (m.room === undefined && this.rooms.has(code)) code = newCode();
      const now = clockNow();
      // A room asked for by name may be one this server lost in a restart, even when the first to ask knows nothing of its clock.
      room = new Room(code, (clock ?? 0) - now, m.room === undefined ? -Infinity : now);
      this.rooms.set(code, room);
    }

    let p = room.players.get(m.token);
    while (p?.conn && p.tab !== m.tab) {
      const old: Conn = p.conn;
      if (await this.alive(old)) return c.refuse('busy', 'You are already climbing here in another tab.');
      if (p.conn === old) { this.away(old); old.ws.terminate(); }
      if (c.ws.readyState !== OPEN) return;
      p = room.players.get(m.token);
    }
    // The room may have been tidied away while we waited.
    if (this.rooms.get(room.code) !== room) this.rooms.set(room.code, room);

    if (clock !== null && clockNow() - room.restoredAt < SETTLE && clock - (clockNow() + room.base) > 0.25) {
      // After a restart the first one back set the clock. Someone further ahead wins, because no clock may run backwards.
      room.base = clock - clockNow();
      room.tell({ t: 'clock', base: room.base });
    }

    const known = !!p, told = p?.told ?? false;
    if (!p) {
      if (room.players.size >= this.o.maxPlayers) return c.refuse('full', `That room is full. It holds ${this.o.maxPlayers} climbers.`);
      const id = createHash('sha256').update(`${room.code}/${m.token}`).digest('hex').slice(0, 12);
      p = { n: room.number(), id, token: m.token, tab: m.tab, name: '', coat: 0, finished: null, conn: null, state: null, stamp: -Infinity, fresh: false, save: null, lostAt: 0, told: false };
      room.players.set(m.token, p);
    } else if (p.conn) this.detach(p.conn);
    p.conn = c; p.tab = m.tab; p.told = false;
    p.name = room.freeName(cleanName(m.name), m.token);
    p.coat = Number.isInteger(m.coat) && m.coat >= 0 && m.coat < COATS.length ? m.coat : 0;
    c.player = p; c.room = room;

    const others = [...room.players.values()].filter((q) => q !== p);
    c.tell({ t: 'welcome', room: room.code, base: room.base, resume: known ? p.save : null, peers: others.map(peer), settling: clockNow() - room.restoredAt < SETTLE });
    const seen = pack(others.filter((q) => q.state));
    if (seen) c.ws.send(seen);
    room.tell({ t: 'peer', peer: peer(p), how: known ? (told ? 'back' : 'quiet') : m.recover ? 'back' : 'joined' }, p);
  }

  /** Whether the far end of a socket still answers. */
  private async alive(c: Conn): Promise<boolean> {
    const since = c.heard, until = clockNow() + PROBE / 1000;
    if (c.ws.readyState === OPEN) c.ws.ping();
    while (clockNow() < until && c.player && c.ws.readyState === OPEN) {
      if (c.heard > since) return true;
      await new Promise((r) => setTimeout(r, 20));
    }
    return false;
  }

  private mayOpen(address: string | null): boolean {
    if (address === null) return true;
    let b = this.openings.get(address);
    if (!b) this.openings.set(address, (b = new Bucket(1 / 20, this.o.roomsPerAddress)));
    return b.take();
  }
  private dropEmptiest(): boolean {
    let oldest: Room | null = null;
    for (const r of this.rooms.values()) if (!r.players.size && (!oldest || r.emptyAt < oldest.emptyAt)) oldest = r;
    if (oldest) this.rooms.delete(oldest.code);
    return !!oldest;
  }

  // ---- coming and going ----

  private leave(c: Conn): void {
    const { player: p, room } = c;
    c.player = null; c.room = null;
    if (p && room) this.remove(room, p, 'left');
    c.ws.close(1000);
  }
  private remove(room: Room, p: Player, how: 'left' | 'expired'): void {
    room.players.delete(p.token);
    if (!room.players.size) room.emptyAt = clockNow();
    room.tell({ t: 'gone', n: p.n, how });
  }
  /** Drops a socket that no longer speaks for its player. */
  private detach(c: Conn): void { c.player = null; c.room = null; c.ws.terminate(); }
  /** The socket went away without a goodbye. The place is kept. */
  private away(c: Conn): void {
    const { player: p, room } = c;
    c.player = null; c.room = null;
    if (!p || !room || p.conn !== c) return;
    p.conn = null; p.lostAt = clockNow(); p.told = false;
    room.tell({ t: 'gone', n: p.n, how: 'away' });
  }

  // ---- timers ----

  /** Sends everyone's newest state to everyone in the same room. */
  private relay(): void {
    for (const room of this.rooms.values()) {
      const moved = [...room.players.values()].filter((p) => p.fresh);
      if (!moved.length) continue;
      const frame = pack(moved);
      for (const p of moved) p.fresh = false;
      for (const p of room.players.values()) {
        const ws = p.conn?.ws;
        if (!frame || !ws || ws.readyState !== OPEN || (moved.length === 1 && moved[0] === p)) continue;
        // A slow line skips states instead of falling further behind.
        if (ws.bufferedAmount > 1 << 20) ws.terminate(); else if (ws.bufferedAmount < 32 * 1024) ws.send(frame);
      }
    }
  }

  private lastBeat = 0;
  private tidy(): void {
    const now = clockNow(), beat = now - this.lastBeat > this.o.heartbeatMs / 1000;
    if (beat) this.lastBeat = now;
    for (const c of this.conns) {
      if (now - c.heard > (this.o.heartbeatMs * 2.5) / 1000 || (!c.player && !c.joining && now - c.openedAt > JOIN_WITHIN / 1000)) c.ws.terminate();
      else if (beat && c.ws.readyState === OPEN) c.ws.ping();
      if (c.strikes > 0) c.strikes--;
    }
    for (const room of this.rooms.values()) {
      for (const p of room.players.values()) {
        if (p.conn) continue;
        if (!p.told && now - p.lostAt > this.o.graceMs / 1000) { p.told = true; room.tell({ t: 'gone', n: p.n, how: 'dropped' }); }
        if (now - p.lostAt > this.o.resumeMs / 1000) this.remove(room, p, 'expired');
      }
      if (!room.players.size && now - room.emptyAt > this.o.resumeMs / 1000) this.rooms.delete(room.code);
    }
    if (beat) for (const [a, b] of this.openings) if (b.full) this.openings.delete(a);
  }
}

/** Joins states into one frame: per player the number, the length and the bytes as they came in. */
function pack(players: Player[]): Buffer | null {
  const parts = players.filter((p) => p.state);
  if (!parts.length) return null;
  const out = Buffer.allocUnsafe(1 + parts.reduce((n, p) => n + 3 + p.state!.length, 0));
  let at = out.writeUInt8(FRAME.states, 0);
  for (const p of parts) { at = out.writeUInt16LE(p.n, at); at = out.writeUInt8(p.state!.length, at); at += p.state!.copy(out, at); }
  return out;
}
