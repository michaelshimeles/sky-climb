import type { JoinResult, NetStatus, NetView, RemotePlayer } from '../game/contracts.ts';
import { NET } from '../shared/constants.ts';
import type { CharacterPose, V3 } from '../shared/types.ts';
import { RoomClock } from './clock.ts';
import { Identity, newToken, type Store } from './identity.ts';
import { type ClientMessage, FRAME, MAX_SAVE, MAX_STATE, type NetState, type PeerInfo, readState, ROOM_CODE, type ServerMessage, writeState } from './protocol.ts';
import { frameTurn, intoFrame, moverFrame, type MoverPoint, Track } from './track.ts';

/** What `join` and `create` resolve with. */
export interface NetJoin extends JoinResult {
  /** Another tab of this browser is already climbing in this room, so this one is a new climber and must not pick up that tab's saved run. */
  secondTab: boolean;
}
export interface NetOptions { url?: string; local?: Store | null; session?: Store | null }

const UNREACHABLE = 'Could not reach the room. Check your connection and try again.';
const PINGS = 8;
const PING_EVERY = 2;
const SAVE_EVERY = 1;
/** Silence for this long, in seconds, means the connection is dead even if the browser has not noticed. */
const SILENCE = 5;
const CONNECT_TIMEOUT = 8000;

const seconds = () => performance.now() / 1000;
/** Time of the frame being drawn. Steadier than the clock, which also counts how long this frame has been working. */
const frameSeconds = () => {
  const t = typeof document === 'undefined' ? null : (document.timeline?.currentTime as number | null), now = performance.now();
  return (typeof t === 'number' && t <= now && now - t < 60 ? t : now) / 1000;
};
const storage = (k: 'localStorage' | 'sessionStorage'): Store | null => { try { return globalThis[k] ?? null; } catch { return null; } };
const defaultUrl = () => `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;

interface Peer { info: PeerInfo; track: Track; /** Known from before our own connection dropped; not seen since. */ ghostSince: number }

export function createNet(o: NetOptions = {}): NetView { return new Net(o); }

class Net implements NetView {
  status: NetStatus = 'offline';
  room: string | null = null;
  onEvent: NetView['onEvent'] = () => {};

  private readonly url: string | undefined;
  private readonly who: Identity;
  /** Tells a reconnect of this page apart from a second tab that uses the same token. */
  private readonly tab = newToken();
  private clock = new RoomClock(seconds);
  private readonly peers = new Map<string, Peer>();
  private byNumber = new Map<number, Peer>();

  private ws: WebSocket | null = null;
  private token = '';
  private mine = true;
  private name = '';
  private coat = 0;
  /** Set until the first welcome. */
  private waiting: { resolve: (j: JoinResult) => void; reject: (e: Error) => void } | null = null;
  private welcomed = false;
  private tries = 0;
  private heard = 0;
  private lostAt = 0;
  private lastPing = 0;
  private lastRemember = 0;
  private beat: ReturnType<typeof setInterval> | null = null;
  private retry: ReturnType<typeof setTimeout> | null = null;
  private deadline: ReturnType<typeof setTimeout> | null = null;

  private lastSend = -1;
  private lastSave = -1;
  private save = '';
  private finish: number | null = null;
  private saving = true;
  private lastFrame = -1;
  private moverPoint: MoverPoint = () => null;
  private hold: { mover: string | null; ledge: V3 } | null = null;
  private readonly out = new DataView(new ArrayBuffer(1 + MAX_STATE));

  constructor(o: NetOptions) {
    this.url = o.url;
    this.who = new Identity(o.local === undefined ? storage('localStorage') : o.local, o.session === undefined ? storage('sessionStorage') : o.session);
    if (typeof window !== 'undefined') {
      const now = () => { if (this.status === 'reconnecting' && this.retry) { this.tries = 0; this.connect(); } else this.doubt(); };
      window.addEventListener('online', now);
      window.addEventListener('offline', () => this.doubt());
      document.addEventListener('visibilitychange', () => { if (!document.hidden) now(); });
    }
  }

  create(name: string, coat: number): Promise<JoinResult> { return this.begin(null, name, coat); }
  join(room: string, name: string, coat: number): Promise<JoinResult> {
    const code = room.trim().toLowerCase().replace(/[\s_]+/g, '-');
    if (!ROOM_CODE.test(code)) return Promise.reject(new Error('That is not a room code. They look like brave-otter-42.'));
    return this.begin(code, name, coat);
  }

  private begin(room: string | null, name: string, coat: number): Promise<JoinResult> {
    if (room !== null && room === this.room) this.stop(); else this.leave();
    this.clock = new RoomClock(seconds);
    this.room = room; this.name = name; this.coat = coat;
    this.token = room ? this.who.recall(room).token : newToken();
    this.enough = Infinity; this.mine = true; this.welcomed = false; this.tries = 0; this.finish = null; this.saving = true; this.save = ''; this.hold = null;
    this.status = 'connecting';
    return new Promise((resolve, reject) => { this.waiting = { resolve, reject }; this.connect(); });
  }

  leave(): void {
    const { room, token, welcomed, ws } = this;
    if (room && welcomed) {
      this.who.forget(room, token);
      if (this.status === 'online' && ws?.readyState === 1) ws.send(JSON.stringify({ t: 'leave' } satisfies ClientMessage));
      else forget(this.url ?? defaultUrl(), room, token);
    }
    this.stop();
  }

  forgetRoom(room: string): void {
    if (room === this.room) { this.leave(); return; }
    const token = this.who.known(room);
    if (!token) return;
    this.who.forget(room, token);
    forget(this.url ?? defaultUrl(), room, token);
  }
  newRun(): void {
    if (this.finish === null) return;
    this.finish = null; this.saving = true;
    this.tell({ t: 'again' });
  }

  /** Ends the session on this side without telling the server. */
  private stop(): void {
    this.hangUp();
    if (this.beat) clearInterval(this.beat);
    if (this.retry) clearTimeout(this.retry);
    this.beat = this.retry = null;
    this.waiting?.reject(new Error('The climb was left before it began.'));
    this.waiting = null;
    this.peers.clear(); this.byNumber.clear();
    this.room = null; this.welcomed = false; this.status = 'offline';
  }
  private hangUp(): void {
    const ws = this.ws;
    this.ws = null;
    if (this.deadline) { clearTimeout(this.deadline); this.deadline = null; }
    if (!ws) return;
    ws.onopen = ws.onmessage = ws.onclose = ws.onerror = null;
    try { ws.close(1000); } catch { /* already gone */ }
  }

  // ---- connection ----

  private connect(): void {
    this.hangUp();
    if (this.retry) { clearTimeout(this.retry); this.retry = null; }
    let ws: WebSocket;
    try { ws = new WebSocket(this.url ?? defaultUrl()); } catch { this.lost(); return; }
    this.ws = ws;
    ws.binaryType = 'arraybuffer';
    this.clock.connected();
    ws.onopen = () => {
      this.heard = seconds();
      this.hello();
      // Several quick pings: the fastest of them sets the clock. A few more follow, in case the line was busy just then.
      for (let i = 0; i < PINGS; i++) setTimeout(() => this.ping(ws), i * 30);
      for (let i = 1; i <= 8; i++) setTimeout(() => this.ping(ws), PINGS * 30 + i * 300);
    };
    ws.onmessage = (e: MessageEvent) => {
      this.heard = seconds();
      try { if (typeof e.data === 'string') this.text(JSON.parse(e.data) as ServerMessage); else this.binary(new DataView(e.data as ArrayBuffer)); }
      catch (err) { console.warn('Unreadable message from the room server', err); }
    };
    ws.onclose = () => { if (this.ws === ws) this.lost(); };
    ws.onerror = () => { /* a close always follows */ };
    this.deadline = setTimeout(() => { if (this.ws === ws && this.status !== 'online') this.lost(); }, CONNECT_TIMEOUT);
    this.beat ??= setInterval(() => this.watch(), 1000);
  }

  private hello(): void {
    const kept = this.room ? this.who.recall(this.room).clock : null;
    const running = this.clock.read();
    const clock = running === null ? kept : running + this.clock.latency;
    this.tell({
      t: 'join', token: this.token, tab: this.tab, name: this.name, coat: this.coat, ...(this.room ? { room: this.room } : {}),
      ...(this.welcomed || (this.mine && kept !== null) ? { recover: true } : {}), ...(clock !== null ? { clock } : {}),
    });
  }

  private lost(): void {
    this.hangUp();
    if (this.waiting) { const w = this.waiting; this.waiting = null; this.stop(); w.reject(new Error(UNREACHABLE)); return; }
    if (!this.room) return;
    if (this.status === 'online') this.lostAt = seconds();
    this.status = 'reconnecting';
    const wait = Math.min(8000, 400 * 2 ** this.tries++) * (0.7 + Math.random() * 0.6);
    this.retry = setTimeout(() => this.connect(), wait);
  }

  /** Something suggests the line may be dead, though nothing said so. Ask, and believe silence. */
  private doubt(): void {
    const ws = this.ws, asked = seconds();
    if (this.status !== 'online' || !ws) return;
    this.ping(ws);
    // The second, short wait lets an answer through that was held up by a busy page.
    setTimeout(() => setTimeout(() => { if (this.ws === ws && this.heard < asked) this.lost(); }, 300), 1500);
  }

  private watched = 0;
  private watch(): void {
    const now = seconds(), ws = this.ws, late = now - this.watched > 2.5;
    this.watched = now;
    if (this.status !== 'online' || !ws) return;
    // After a hitch, or in a hidden tab where timers run once a minute, answers may still be waiting to be read.
    if (late) this.ping(ws);
    else if (this.lastPing > this.heard && now - this.lastPing > SILENCE) { this.lost(); return; }
    if (now - this.lastPing > PING_EVERY && this.lastPing <= this.heard) this.ping(ws);
    if (now - this.lastRemember > 5) this.remember();
    for (const [id, p] of this.peers) if (p.ghostSince && now - p.ghostSince > 20) this.peers.delete(id);
  }
  private remember(): void {
    const t = this.clock.read();
    if (this.room && t !== null) { this.lastRemember = seconds(); this.who.remember(this.room, this.token, t, this.mine); }
  }

  private ping(ws: WebSocket): void {
    if (this.ws !== ws || ws.readyState !== 1) return;
    const d = new DataView(new ArrayBuffer(9));
    this.lastPing = seconds();
    d.setUint8(0, FRAME.ping); d.setFloat64(1, this.lastPing, true);
    ws.send(d);
  }
  private tell(m: ClientMessage): void { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }

  // ---- messages ----

  private binary(d: DataView): void {
    if (d.byteLength < 1) return;
    const kind = d.getUint8(0);
    if (kind === FRAME.ping && d.byteLength === 17) {
      this.clock.sample(d.getFloat64(1, true), d.getFloat64(9, true), seconds());
      this.ready();
    } else if (kind === FRAME.states) {
      for (let at = 1; at + 3 <= d.byteLength;) {
        const peer = this.byNumber.get(d.getUint16(at, true)), len = d.getUint8(at + 2);
        at += 3;
        if (peer) { const s = readState(d, at, len); if (s) peer.track.push(s); }
        at += len;
      }
    }
  }

  private text(m: ServerMessage): void {
    switch (m.t) {
      case 'welcome': return this.welcome(m);
      case 'clock': return this.clock.setBase(m.base);
      case 'error': return this.refused(m);
      case 'peer': {
        const known = this.peers.get(m.peer.id);
        const quiet = m.how === 'quiet' || (known?.ghostSince ?? 0) > 0;
        this.put(m.peer);
        if (!quiet && m.how !== 'quiet') this.onEvent({ t: m.how, name: m.peer.name });
        return;
      }
      case 'gone': {
        const p = this.byNumber.get(m.n);
        if (!p) return;
        if (m.how === 'left' || m.how === 'expired') { this.peers.delete(p.info.id); this.byNumber.delete(m.n); } else p.info.online = false;
        if (m.how === 'left' || m.how === 'dropped') this.onEvent({ t: m.how, name: p.info.name });
        return;
      }
      case 'finished': {
        const p = this.byNumber.get(m.n);
        if (p) { p.info.finished = true; this.onEvent({ t: 'finished', name: p.info.name, seconds: m.seconds }); }
      }
    }
  }

  private put(info: PeerInfo): void {
    const old = this.peers.get(info.id);
    // After a server restart the old number may already belong to someone else.
    if (old && this.byNumber.get(old.info.n) === old) this.byNumber.delete(old.info.n);
    const p: Peer = { info, track: old?.track ?? new Track(), ghostSince: 0 };
    this.peers.set(info.id, p); this.byNumber.set(info.n, p);
  }

  private resume: string | null = null;
  private welcome(m: Extract<ServerMessage, { t: 'welcome' }>): void {
    this.room = m.room;
    this.clock.setBase(m.base);
    this.resume = m.resume;
    this.byNumber.clear();
    // After a server restart friends come back one by one. Those still missing are shown as away for a while instead of vanishing.
    if (m.settling) for (const p of this.peers.values()) { p.ghostSince = seconds(); p.info = { ...p.info, online: false }; }
    else for (const id of [...this.peers.keys()]) if (!m.peers.some((p) => p.id === id)) this.peers.delete(id);
    for (const p of m.peers) this.put(p);
    this.tries = 0;
    if (!this.waiting) {
      if (this.deadline) { clearTimeout(this.deadline); this.deadline = null; }
      this.status = 'online';
      this.lastSend = this.lastSave = -1;
      if (this.save) this.sendSave();
      if (this.finish !== null) this.tell({ t: 'finished', seconds: this.finish });
      this.remember();
    } else {
      this.enough = PINGS - 2;
      setTimeout(() => { this.enough = Math.min(this.enough, 1); this.ready(); }, 1500);
      this.ready();
    }
  }

  /** Answered pings needed before the first join counts as done. */
  private enough = Infinity;
  /** The first join is done once the clock is good enough: most pings answered, or a slow line and enough patience. */
  private ready(): void {
    if (!this.waiting || !this.clock.running || !this.room || this.clock.count < this.enough) return;
    if (this.deadline) { clearTimeout(this.deadline); this.deadline = null; }
    const w = this.waiting;
    this.waiting = null; this.enough = Infinity;
    this.clock.settle();
    this.welcomed = true; this.status = 'online';
    this.remember();
    const joined: NetJoin = { room: this.room, resume: this.resume, secondTab: !this.mine };
    w.resolve(joined);
  }

  private refused(m: Extract<ServerMessage, { t: 'error' }>): void {
    if (m.code === 'busy') {
      // Another tab of this browser is climbing here under this name. This tab becomes someone else.
      this.token = newToken(); this.mine = false; this.hello();
      return;
    }
    if (this.waiting) { const w = this.waiting; this.waiting = null; this.stop(); w.reject(new Error(m.text)); }
    else this.lost();
  }

  // ---- game side ----

  worldTime(): number | null { return this.room && this.welcomed ? this.clock.read() : null; }

  send(pose: CharacterPose, mover: string | null, local: V3 | null, save: string): void {
    if (!this.welcomed) return;
    if (this.finish !== null && !this.saving && pose.p[1] < 3) this.saving = true;
    if (this.saving) this.save = save;
    const now = seconds();
    if (this.status !== 'online' || this.ws?.readyState !== 1) return;
    if (now - this.lastSave >= SAVE_EVERY) this.sendSave();
    // Aim for an even 20 a second whatever the frame rate is.
    const step = 1 / NET.sendHz;
    if (now - this.lastSend < step - 0.004) return;
    this.lastSend = now - this.lastSend < step * 1.5 ? this.lastSend + step : now;
    const room = this.clock.read()!, t = room - (now - frameSeconds());

    const frame = mover && local ? moverFrame(this.moverPoint, mover) : null;
    let ledge: V3 | null = pose.ledge ? [pose.ledge[0] - pose.p[0], pose.ledge[1] - pose.p[1], pose.ledge[2] - pose.p[2]] : null;
    if (ledge && frame) ledge = intoFrame(frame, ledge);
    if (ledge && pose.mode === 'hang') {
      // The pose is drawn between two ticks and the ledge is not, which shakes the hands on a moving piece. A hold does not move, so average it.
      const h = this.hold, d = h && h.mover === mover ? Math.hypot(h.ledge[0] - ledge[0], h.ledge[1] - ledge[1], h.ledge[2] - ledge[2]) : 9;
      if (h && d < 0.08) ledge = [h.ledge[0] + (ledge[0] - h.ledge[0]) * 0.2, h.ledge[1] + (ledge[1] - h.ledge[1]) * 0.2, h.ledge[2] + (ledge[2] - h.ledge[2]) * 0.2];
      this.hold = { mover, ledge };
    } else this.hold = null;
    const turned = frame ? frameTurn(frame) : null;
    const s: NetState = {
      t, p: pose.p, v: pose.v, yaw: pose.yaw, lookYaw: pose.lookYaw, lookPitch: pose.lookPitch, mode: pose.mode, crouch: pose.crouch, climbHigh: pose.climbHigh,
      modeTime: pose.modeTime, airTime: pose.airTime, speed: pose.speed, climb: pose.climb, ledge, mover, local, turn: turned === null ? null : pose.yaw - turned,
    };
    this.out.setUint8(0, FRAME.states);
    this.ws.send(new Uint8Array(this.out.buffer, 0, writeState(this.out, 1, s)));
  }

  private sendSave(): void {
    if (!this.save || !this.saving || this.ws?.readyState !== 1) return;
    this.lastSave = seconds();
    const b = new TextEncoder().encode(this.save);
    if (b.length > MAX_SAVE) return;
    const f = new Uint8Array(b.length + 1);
    f[0] = FRAME.save; f.set(b, 1);
    this.ws.send(f);
  }

  sendFinished(secs: number): void {
    if (!this.welcomed) return;
    // The climb is over, so there is nothing to pick up again until they start from the ground.
    this.finish = secs; this.saving = false; this.save = '';
    this.tell({ t: 'finished', seconds: secs });
  }

  remotes(moverPoint: MoverPoint): RemotePlayer[] {
    this.moverPoint = moverPoint;
    const room = this.worldTime();
    if (room === null) return [];
    const now = room - (seconds() - frameSeconds());
    const dt = this.lastFrame < 0 ? 0 : Math.min(1, Math.max(0, now - this.lastFrame));
    this.lastFrame = now;
    const cut = this.status !== 'online' && seconds() - this.lostAt > 2;
    const list: RemotePlayer[] = [];
    for (const { info, track } of this.peers.values()) {
      const pose = track.sample(now, dt, moverPoint);
      if (pose) list.push({ id: info.id, name: info.name, coat: info.coat, pose, height: Math.max(0, pose.p[1]), finished: info.finished, online: info.online && !cut });
    }
    return list;
  }
}

/** Tells the server to drop a run that was quit while the connection was down. Tries for about a minute. */
function forget(url: string, room: string, token: string, tries = 0): void {
  if (tries > 6) return;
  let ws: WebSocket;
  try { ws = new WebSocket(url); } catch { return; }
  let sent = false;
  ws.onopen = () => { ws.send(JSON.stringify({ t: 'forget', room, token } satisfies ClientMessage)); sent = true; };
  ws.onclose = () => { if (!sent) setTimeout(() => forget(url, room, token, tries + 1), 1000 * 2 ** tries); };
}
