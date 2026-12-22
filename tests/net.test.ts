import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { connect, createServer as createTcp, type AddressInfo, type Socket } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { startApp, type App, type AppOptions } from '../server/app.ts';
import { newCode } from '../server/codes.ts';
import { callerOf } from '../server/limits.ts';
import type { NetView, RemotePlayer } from '../src/game/contracts.ts';
import { RoomClock } from '../src/net/clock.ts';
import type { Store } from '../src/net/identity.ts';
import { createNet, type NetJoin } from '../src/net/index.ts';
import { cleanName, FRAME, MAX_STATE, type NetState, readState, ROOM_CODE, writeState } from '../src/net/protocol.ts';
import { Track } from '../src/net/track.ts';
import { moverPose, newPose } from '../src/shared/motion.ts';
import type { CharacterPose, Motion, V3 } from '../src/shared/types.ts';
import { Quaternion, Vector3 } from 'three';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const until = async (what: string, ok: () => boolean, ms = 8000) => { const t = Date.now(); while (!ok()) { if (Date.now() - t > ms) throw new Error(`gave up waiting for: ${what}`); await wait(10); } };
const wall = () => performance.now() / 1000;
const dist = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

class Mem implements Store {
  readonly m = new Map<string, string>();
  constructor(from?: Mem) { if (from) for (const [k, v] of from.m) this.m.set(k, v); }
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, v); }
  removeItem(k: string) { this.m.delete(k); }
}
const pose = (p: V3, more: Partial<CharacterPose> = {}): CharacterPose => ({
  p, v: [0, 0, 0], yaw: 0, mode: 'ground', modeTime: 1, crouch: false, speed: 0, climb: 0, climbHigh: false, ledge: null, airTime: 0, lookYaw: 0, lookPitch: 0, ...more });
const nowhere = () => null;

const cleanup: (() => unknown)[] = [];
afterEach(async () => { for (const f of cleanup.splice(0).reverse()) await f(); });

let dist0 = '';
beforeAll(() => {
  dist0 = mkdtempSync(join(tmpdir(), 'skyclimb-'));
  mkdirSync(join(dist0, 'dist/assets'), { recursive: true }); mkdirSync(join(dist0, 'dist/models'));
  writeFileSync(join(dist0, 'secret.txt'), 'secret');
  writeFileSync(join(dist0, 'dist/index.html'), '<!doctype html><title>Sky Climb</title>');
  writeFileSync(join(dist0, 'dist/assets/index-AbCd1234.js'), `console.log(${JSON.stringify('sky '.repeat(2000))})`);
  writeFileSync(join(dist0, 'dist/models/duck.glb'), Buffer.alloc(5000, 7));
});
async function serve(o: Partial<AppOptions> = {}): Promise<App & { url: string }> {
  const app = await startApp({ port: 0, dist: join(dist0, 'dist'), ...o });
  cleanup.push(() => app.close());
  return { ...app, url: `ws://localhost:${app.port}/ws` };
}
function player(url: string, local = new Mem(), session = new Mem()) {
  const net = createNet({ url, local, session }), events: string[] = [];
  net.onEvent = (e) => events.push(`${e.name} ${e.t}`);
  cleanup.push(() => net.leave());
  return { net, local, session, events };
}
/** Plays the part of the game loop: sends and draws at about 60 frames a second. */
function run(net: NetView, at: (t: number) => { pose: CharacterPose; mover?: string; local?: V3 }, save: () => string = () => '{}', moverPoint: (id: string, l: V3) => V3 | null = nowhere) {
  const frames: { t: number; wall: number; remotes: RemotePlayer[] }[] = [];
  const h = setInterval(() => {
    const t = net.worldTime();
    if (t === null) return;
    const s = at(t);
    net.send(s.pose, s.mover ?? null, s.local ?? null, save());
    frames.push({ t, wall: wall(), remotes: net.remotes(moverPoint) });
  }, 16);
  const stop = () => clearInterval(h);
  cleanup.push(stop);
  return { frames, stop, last: () => frames.at(-1)?.remotes ?? [] };
}
/** A line between client and server with delay, that can be cut or can go silent without closing. */
async function line(port: number, delayMs = 0, jitterMs = 0) {
  const socks = new Set<Socket>(); let refuse = false, frozen = false, target = port;
  const srv = createTcp((a) => {
    if (refuse) { a.destroy(); return; }
    const b = connect(target, 'localhost');
    for (const [from, to] of [[a, b], [b, a]] as const) {
      let due = 0;
      from.setNoDelay(true); socks.add(from);
      from.on('data', (d) => { if (frozen) return; due = Math.max(due, performance.now() + delayMs + Math.random() * jitterMs); setTimeout(() => to.writable && to.write(d), Math.max(1, due - performance.now())); });
      from.on('error', () => {}); from.on('close', () => { socks.delete(from); if (!frozen) setTimeout(() => to.destroy(), delayMs); });
    }
  });
  await new Promise<void>((r) => srv.listen(0, () => r()));
  const cut = () => { for (const s of socks) s.destroy(); };
  cleanup.push(() => { cut(); srv.close(); });
  return { url: `ws://localhost:${(srv.address() as AddressInfo).port}/ws`, cut, block: (on: boolean) => { refuse = on; }, freeze: (on: boolean) => { frozen = on; }, aim: (p: number) => { target = p; } };
}

describe('messages', () => {
  const full: NetState = {
    t: 12345.678, p: [1.5, 900.25, -33], v: [1, -47.5, 3], yaw: 1.2, lookYaw: -3, lookPitch: -1.1, mode: 'hang', crouch: true, climbHigh: true, modeTime: 2.5, airTime: 1.25,
    speed: 7.2, climb: 0.5, ledge: [0.1, 1.5, -0.3], mover: `freight:${'x'.repeat(30)}`, local: [0.5, 2, -1], turn: -2,
  };
  const pack = (s: NetState) => { const d = new DataView(new ArrayBuffer(MAX_STATE)); return { d, n: writeState(d, 0, s) }; };
  it('survive packing', () => {
    const { d, n } = pack(full), r = readState(d, 0, n)!;
    expect(r).toMatchObject({ t: full.t, mode: 'hang', crouch: true, climbHigh: true, mover: full.mover });
    expect(dist(r.p, full.p)).toBeLessThan(1e-4); expect(dist(r.local!, full.local!)).toBeLessThan(1e-6); expect(dist(r.ledge!, full.ledge!)).toBeLessThan(1e-3);
    for (const k of ['yaw', 'lookYaw', 'lookPitch', 'turn', 'speed', 'climb', 'modeTime'] as const) expect(Math.abs(r[k]! - full[k]!)).toBeLessThan(0.005);
    expect(pack({ ...full, mover: null, local: null, ledge: null, turn: null }).n).toBe(40);
  });
  it('are refused when cut short, padded or impossible', () => {
    const { d, n } = pack(full);
    for (let i = 0; i < n; i++) expect(readState(d, 0, i)).toBeNull();
    expect(readState(d, 0, n + 1)).toBeNull();
    for (const p of [[NaN, 0, 0], [0, Infinity, 0], [0, 0, 1e9]] as V3[]) { const x = pack({ ...full, p }); expect(readState(x.d, 0, x.n)).toBeNull(); }
  });
  it('carry clean names and speakable codes', () => {
    expect(cleanName('  Ana\u0000\u202e\n  B ')).toBe('Ana B');
    expect(cleanName('x'.repeat(99))).toHaveLength(20);
    expect(cleanName('\u200b\u200b')).toBe('Climber'); expect(cleanName({})).toBe('Climber');
    expect(cleanName('Zoë 王 🦊')).toBe('Zoë 王 🦊');
    expect([...cleanName(`a${'\u0301'.repeat(50)}`)].length).toBeLessThan(5);
    for (let i = 0; i < 500; i++) expect(newCode()).toMatch(ROOM_CODE);
  });
});

describe('the clock', () => {
  it('works off an error gently and never runs backwards', () => {
    let now = 0; const c = new RoomClock(() => now);
    c.connected(); c.setBase(100); c.sample(0, 0, 0);
    let last = c.read()!;
    c.connected(); c.setBase(100); c.sample(now, now - 0.3, now);
    for (let i = 0; i < 60 * 20; i++) { now += 1 / 60; const t = c.read()!, step = t - last; expect(step).toBeGreaterThan(0); expect(step).toBeLessThan(1.1 / 60); last = t; }
    expect(last).toBeCloseTo(100 + now - 0.3, 3);
  });
  it('trusts the fastest answer', () => {
    let now = 10; const c = new RoomClock(() => now);
    c.connected(); c.setBase(0);
    c.sample(9, 50.9, 9.2); c.sample(9.3, 50.31, 9.302); c.sample(9.4, 50.9, 9.9); c.settle();
    expect(c.read()).toBeCloseTo(51.009, 3);
  });
});

describe('a room', () => {
  it('shows friends to each other, smoothly and in the right place', async () => {
    const s = await serve(), a = player(s.url), b = player(s.url);
    const made = await a.net.create('Ana', 2);
    expect(made.room).toMatch(ROOM_CODE); expect(made.resume).toBeNull();
    const speed = 7.2, path = (t: number): V3 => [Math.sin(t) * speed, 5, Math.cos(t) * speed];
    run(a.net, (t) => ({ pose: pose(path(t), { v: [Math.cos(t) * speed, 0, -Math.sin(t) * speed], yaw: t % 6, speed }) }));
    await b.net.join(made.room, 'Ben', 3);
    const seen = run(b.net, () => ({ pose: pose([1, 2, 3]) }));
    await until('both visible', () => seen.last().length === 1 && a.net.remotes(nowhere).length === 1);
    expect(a.events).toEqual(['Ben joined']); expect(b.events).toEqual([]);
    expect(seen.last()[0]).toMatchObject({ name: 'Ana', coat: 2, online: true, finished: false });
    await wait(1500);
    const f = seen.frames.slice(-60);
    // Where on the circle is the friend, against the clock? And how evenly do they move from frame to frame?
    const lags = f.map(({ t, remotes }) => { const p = remotes[0]!.pose.p; return Math.atan2(Math.sin(t - Math.atan2(p[0], p[2])), Math.cos(t - Math.atan2(p[0], p[2]))); }).sort((x, y) => x - y);
    const pace = f.slice(1).map((x, i) => dist(x.remotes[0]!.pose.p, f[i]!.remotes[0]!.pose.p) / (x.t - f[i]!.t) / speed).sort((x, y) => x - y), n = pace.length;
    const [low, mid, high] = [pace[Math.floor(n * 0.1)]!, pace[n >> 1]!, pace[Math.floor(n * 0.9)]!];
    console.log(`friend drawn ${(lags[n >> 1]! * 1000).toFixed(0)} ms behind; speed ${low.toFixed(2)} / ${mid.toFixed(2)} / ${high.toFixed(2)} of the true one (10th, 50th, 90th percentile of ${n} frames)`);
    expect(lags[n >> 1]).toBeGreaterThan(0.08); expect(lags[n >> 1]).toBeLessThan(0.45);
    expect(mid).toBeGreaterThan(0.9); expect(mid).toBeLessThan(1.1); expect(low).toBeGreaterThan(0.55); expect(high).toBeLessThan(1.45);
    for (const { remotes } of f) expect(Math.hypot(remotes[0]!.pose.p[0], remotes[0]!.pose.p[2])).toBeCloseTo(speed, 1);
  });

  it('keeps one clock for everyone, near or far', async () => {
    const s = await serve(), far = await line(s.port, 60, 15), a = player(s.url), b = player(far.url);
    const { room } = await a.net.create('Ana', 0);
    await b.net.join(room, 'Ben', 0);
    const gap = () => { const w0 = wall(), x = a.net.worldTime()!, w1 = wall(), y = b.net.worldTime()!; return Math.abs(y - x - (wall() - w0) / 2 - (w1 - w0) / 2); };
    const first = gap();
    await wait(2500);
    console.log(`clock gap over a 120 to 150 ms round trip: ${(first * 1000).toFixed(2)} ms at join, ${(gap() * 1000).toFixed(2)} ms later`);
    expect(first).toBeLessThan(0.012); expect(gap()).toBeLessThan(0.01);
  });

  it('keeps a friend glued to a moving piece over a slow line', async () => {
    const s = await serve(), far = await line(s.port, 90, 30), a = player(far.url), b = player(s.url);
    const motion: Motion = { k: 'all', of: [{ k: 'orbit', axis: 'y', radius: 9, period: 8 }, { k: 'spin', axis: [0, 1, 0], period: 5 }] };
    const at = (t: number, l: V3): V3 => { const p = moverPose([10, 50, 0], [0, 0, 0, 1], motion, t, newPose()); return new Vector3(...l).applyQuaternion(p.q).add(p.p).toArray() as V3; };
    const l: V3 = [1, 0.5, -2], facing = 0.7;
    const turn = (t: number) => new Quaternion().copy(moverPose([0, 0, 0], [0, 0, 0, 1], motion, t, newPose()).q);
    const yawOn = (t: number) => { const f = new Vector3(-Math.sin(facing), 0, -Math.cos(facing)).applyQuaternion(turn(t)); return Math.atan2(-f.x, -f.z); };
    const { room } = await a.net.create('Ana', 0);
    run(a.net, (t) => ({ pose: pose(at(t, l), { yaw: yawOn(t) }), mover: 'fair:wheel', local: l }), undefined, (id, q) => (id === 'fair:wheel' ? at(a.net.worldTime()!, q) : null));
    await b.net.join(room, 'Ben', 0);
    let tNow = 0;
    const errs: number[] = [], turns: number[] = [];
    const h = setInterval(() => {
      tNow = b.net.worldTime()!;
      const r = b.net.remotes((id, q) => (id === 'fair:wheel' ? at(tNow, q) : null))[0];
      if (r) { errs.push(dist(r.pose.p, at(tNow, l))); const d = r.pose.yaw - yawOn(tNow); turns.push(Math.abs(Math.atan2(Math.sin(d), Math.cos(d)))); }
    }, 16);
    cleanup.push(() => clearInterval(h));
    await wait(2500);
    const from = Math.floor(errs.length / 4), worst = Math.max(...errs.slice(from)), worstTurn = Math.max(...turns.slice(from));
    console.log(`friend on a 7 m/s piece over a 180 to 240 ms round trip: off by at most ${(worst * 1000).toFixed(1)} mm and ${worstTurn.toFixed(3)} rad`);
    expect(errs.length).toBeGreaterThan(20); expect(worst).toBeLessThan(0.02); expect(worstTurn).toBeLessThan(0.06);
  });

  it('keeps the place of someone who drops, brings them back and hands back their run', async () => {
    const s = await serve({ graceMs: 150 }), l = await line(s.port), a = player(l.url), b = player(s.url);
    const { room } = await a.net.create('Ana', 1);
    let h = 400;
    const loop = run(a.net, () => ({ pose: pose([0, h, 0]) }), () => JSON.stringify({ h }));
    await b.net.join(room, 'Ben', 0);
    const seen = run(b.net, () => ({ pose: pose([5, 0, 0]) }));
    await until('Ana visible', () => seen.last()[0]?.online === true);
    l.block(true); l.cut();
    await until('Ana away', () => seen.last()[0]?.online === false);
    expect(a.net.status).toBe('reconnecting'); expect(seen.last()[0]!.height).toBeCloseTo(400, 0);
    await until('drop announced', () => b.events.includes('Ana dropped'));
    const before = a.net.worldTime()!; h = 420;
    await wait(300);
    expect(a.net.worldTime()! - before).toBeGreaterThan(0.28);
    l.block(false);
    await until('Ana back', () => seen.last()[0]?.online === true && a.net.status === 'online');
    expect(b.events).toEqual(['Ana dropped', 'Ana back']);
    await until('new height arrives', () => Math.abs(seen.last()[0]!.height - 420) < 0.5);
    expect(a.net.remotes(nowhere)).toHaveLength(1);
    // The page is refreshed: same storage, new page.
    await wait(1100); loop.stop(); l.cut(); l.block(true);
    const again = player(s.url, a.local, a.session), back = await again.net.join(room, 'Ana', 1);
    expect(JSON.parse(back.resume!)).toEqual({ h: 420 });
    expect(b.net.remotes(nowhere)).toHaveLength(1);
  });

  it('forgets someone who quits, also when the line was down', async () => {
    const s = await serve({ graceMs: 100 }), l = await line(s.port), a = player(l.url), b = player(s.url), c = player(s.url);
    const { room } = await a.net.create('Ana', 0);
    run(a.net, () => ({ pose: pose([0, 90, 0]) }), () => 'mine');
    run(c.net, () => ({ pose: pose([0, 80, 0]) }), () => 'theirs');
    await b.net.join(room, 'Ben', 0); await c.net.join(room, 'Cat', 0);
    await until('both visible', () => b.net.remotes(nowhere).length === 2);
    c.net.leave();
    await until('Cat gone', () => b.net.remotes(nowhere).length === 1);
    expect(b.events).toContain('Cat left'); expect(c.net.worldTime()).toBeNull(); expect(c.net.status).toBe('offline');
    expect((await c.net.join(room, 'Cat', 0)).resume).toBeNull();
    l.block(true); l.cut();
    await until('Ana away', () => b.events.includes('Ana dropped'));
    a.net.leave(); l.block(false);
    await until('Ana gone', () => b.events.includes('Ana left'), 12_000);
    expect((await player(s.url, a.local, a.session).net.join(room, 'Ana', 0)).resume).toBeNull();
  });

  it('comes back under the same code with the same clock after a server restart', async () => {
    const one = await startApp({ port: 0, dist: dist0 }), l = await line(one.port), a = player(l.url), b = player(l.url);
    const { room } = await a.net.create('Ana', 0);
    await b.net.join(room, 'Ben', 0);
    const la = run(a.net, () => ({ pose: pose([0, 700, 0]) }), () => 'ana-run');
    const lb = run(b.net, () => ({ pose: pose([0, 650, 0]) }), () => 'ben-run');
    await until('both visible', () => la.last().length === 1 && lb.last().length === 1);
    await wait(1200);
    const off = () => a.net.worldTime()! - wall(), start = off();
    await one.close();
    await until('both notice', () => a.net.status === 'reconnecting' && b.net.status === 'reconnecting');
    const ids = la.last().map((r) => r.id);
    const two = await serve(); l.aim(two.port);
    await until('both back', () => a.net.status === 'online' && b.net.status === 'online', 15_000);
    expect(a.net.room).toBe(room); expect(two.rooms.stats()).toEqual({ rooms: 1, players: 2 });
    await until('see each other again', () => la.last()[0]?.online === true && lb.last()[0]?.online === true);
    await wait(1500);
    const moved = Math.abs(off() - start), gap = Math.abs(a.net.worldTime()! - b.net.worldTime()!);
    console.log(`restart moved the room clock by ${(moved * 1000).toFixed(2)} ms; the two clients differ by ${(gap * 1000).toFixed(2)} ms`);
    expect(moved).toBeLessThan(0.02); expect(gap).toBeLessThan(0.01);
    expect(la.last().map((r) => r.id)).toEqual(ids); expect(la.last()[0]!.height).toBeCloseTo(650, 0);
    for (const f of [la.frames, lb.frames]) for (let i = 1; i < f.length; i++) { const d = f[i]!.t - f[i - 1]!.t; expect(d).toBeGreaterThanOrEqual(0); expect(Math.abs(d - (f[i]!.wall - f[i - 1]!.wall))).toBeLessThan(0.02); }
    // The server has the runs again too.
    la.stop(); l.block(true); l.cut();
    expect((await player(two.url, a.local, a.session).net.join(room, 'Ana', 0)).resume).toBe('ana-run');
  });

  it('gives a refreshed page its room back even when the server restarted meanwhile', async () => {
    const one = await startApp({ port: 0, dist: dist0 }), a = player(`ws://localhost:${one.port}/ws`);
    const { room } = await a.net.create('Ana', 0);
    await wait(700);
    const start = a.net.worldTime()! - Date.now() / 1000;
    const local = new Mem(a.local), session = new Mem(a.session);
    await one.close();
    const two = await serve(), again = player(two.url, local, session);
    expect((await again.net.join(room, 'Ana', 0)).room).toBe(room);
    expect(Math.abs(again.net.worldTime()! - Date.now() / 1000 - start)).toBeLessThan(0.06);
  });

  it('treats a second tab as a second climber', async () => {
    const s = await serve(), a = player(s.url), { room } = await a.net.create('Ana', 0);
    run(a.net, () => ({ pose: pose([0, 300, 0]) }), () => 'first');
    await wait(100);
    // Same localStorage, and in the second case a copied sessionStorage as well, as when a tab is duplicated.
    for (const session of [new Mem(), new Mem(a.session)]) {
      const tab = player(s.url, a.local, session), j = (await tab.net.join(room, 'Ana', 0)) as NetJoin;
      expect(j).toMatchObject({ resume: null, secondTab: true });
      run(tab.net, () => ({ pose: pose([0, 10, 0]) }), () => 'second');
      await wait(1200);
      expect(a.net.status).toBe('online');
      // Refreshing the second tab finds the second climber again.
      const token = [...session.m.values()][0];
      expect(token).not.toBe([...a.session.m.values()][0]);
    }
    expect(a.net.remotes(nowhere).map((r) => r.name).sort()).toEqual(['Ana 2', 'Ana 3']);
    expect(a.events).toEqual(['Ana 2 joined', 'Ana 3 joined']);
  });

  it('holds sixteen and turns the next one away', async () => {
    const s = await serve(), first = player(s.url), { room } = await first.net.create('P0', 0);
    await Promise.all(Array.from({ length: 15 }, (_, i) => player(s.url).net.join(room, `P${i + 1}`, i % 8)));
    expect(s.rooms.stats().players).toBe(16);
    const late = player(s.url);
    await expect(late.net.join(room, 'Late', 0)).rejects.toThrow(/full/);
    expect(late.net.status).toBe('offline'); expect(late.net.room).toBeNull();
    first.net.leave(); await wait(100);
    await expect(late.net.join(room, 'Late', 0)).resolves.toMatchObject({ room });
  });

  it('says so when it cannot be reached', async () => {
    const p = player('ws://localhost:1/ws');
    await expect(p.net.join('brave-otter-42', 'Ana', 0)).rejects.toThrow(/reach/);
    await expect(p.net.join('no!', 'Ana', 0)).rejects.toThrow(/room code/);
    expect(p.net.worldTime()).toBeNull();
  });

  it('tells the others who reached the top, once', async () => {
    const s = await serve(), l = await line(s.port), a = player(l.url), b = player(s.url), { room } = await a.net.create('Ana', 0);
    run(a.net, () => ({ pose: pose([0, 1000, 0]) }), () => 'top');
    await b.net.join(room, 'Ben', 0);
    l.block(true); l.cut();
    await until('drop', () => a.net.status === 'reconnecting');
    // Reached while the line was down.
    a.net.sendFinished(3601.5); l.block(false);
    await until('news', () => b.events.includes('Ana finished'));
    l.cut();
    await until('back again', () => a.net.status === 'reconnecting'); await until('online', () => a.net.status === 'online');
    await wait(1200);
    expect(b.events.filter((e) => e === 'Ana finished')).toHaveLength(1);
    expect(b.net.remotes(nowhere)[0]!.finished).toBe(true);
    // A finished climb is not offered again.
    expect((await player(s.url, a.local, new Mem(a.session)).net.join(room, 'Ana', 0) as NetJoin).resume).toBeNull();
  });

  it('notices a dead line that never closed', async () => {
    const s = await serve({ heartbeatMs: 300, graceMs: 100 }), l = await line(s.port), a = player(l.url), b = player(s.url), { room } = await a.net.create('Ana', 0);
    run(a.net, () => ({ pose: pose([0, 50, 0]) })); await b.net.join(room, 'Ben', 0);
    await until('visible', () => b.net.remotes(nowhere).length === 1);
    l.freeze(true);
    await until('server lets go', () => b.events.includes('Ana dropped'), 3000);
    await until('client lets go', () => a.net.status === 'reconnecting', 12_000);
    l.cut(); l.freeze(false);
    await until('back', () => a.net.status === 'online' && b.events.includes('Ana back'), 12_000);
  });

  it('is cleaned up once nobody can come back to it', async () => {
    const s = await serve({ resumeMs: 500, graceMs: 50, heartbeatMs: 400 }), l = await line(s.port), a = player(l.url), b = player(s.url), { room } = await a.net.create('Ana', 0);
    await b.net.join(room, 'Ben', 0);
    l.block(true); l.cut();
    await until('place given up', () => b.net.remotes(nowhere).length === 0 && b.events.includes('Ana dropped'));
    b.net.leave(); a.net.leave();
    expect(s.rooms.stats().rooms).toBe(1);
    await until('room removed', () => s.rooms.stats().rooms === 0, 3000);
  });
});

describe('drawing a friend', () => {
  const st = (t: number, p: V3, more: Partial<NetState> = {}): NetState => ({
    t, p, v: [0, 0, 0], yaw: 0, lookYaw: 0, lookPitch: 0, mode: 'ground', crouch: false, climbHigh: false, modeTime: 1, airTime: 0, speed: 0, climb: 0, ledge: null, mover: null, local: null, turn: null, ...more });
  const play = (track: Track, states: NetState[], to: number, at: (id: string, l: V3, t: number) => V3 | null = nowhere) => {
    const out: { t: number; pose: CharacterPose }[] = [], left = [...states];
    for (let t = states[0]!.t; t < to; t += 1 / 60) { while (left[0] && left[0].t + 0.03 <= t) track.push(left.shift()!); const p = track.sample(t, 1 / 60, (id, l) => at(id, l, t)); if (p) out.push({ t, pose: p }); }
    return out;
  };
  const steps = (o: { pose: CharacterPose }[]) => o.slice(1).map((x, i) => dist(x.pose.p, o[i]!.pose.p));

  it('turns the short way round', () => {
    const o = play(new Track(), [st(10, [0, 0, 0], { yaw: 3.1 }), st(10.05, [0, 0, 0], { yaw: -3.1 }), st(10.1, [0, 0, 0], { yaw: -3.1 })], 10.3);
    for (const { pose: p } of o) expect(Math.cos(p.yaw)).toBeLessThan(-0.99);
  });
  it('does not slide while hanging or climbing', () => {
    const s = Array.from({ length: 40 }, (_, i) => (i < 10 ? st(10 + i * 0.05, [0, 5 + i * 0.1, 0], { mode: 'air', v: [0, 2, 0] }) : st(10 + i * 0.05, [0.4, 6.1, 0], { mode: 'hang', modeTime: (i - 10) * 0.05 + 0.03, ledge: [0.3, 1.5, 0] })));
    const hung = play(new Track(), s, 12.4).filter((x) => x.pose.mode === 'hang');
    expect(hung.length).toBeGreaterThan(60);
    for (const x of hung.slice(4)) { expect(dist(x.pose.p, [0.4, 6.1, 0])).toBeLessThan(0.01); expect(dist(x.pose.ledge!, [0.7, 7.6, 0])).toBeLessThan(0.01); }
  });
  it('stays 120 ms behind on a good line, further on a slow one, and is exact either way', () => {
    // Runs, jumps and turns, sent 20 times a second, collected 40 times a second by the server, drawn at 60 frames.
    const path = (t: number): V3 => { const c = t % 1.6, h = c < 0.86 ? 5.8 * c - 6.75 * c * c : 0; return [Math.sin(t * 0.8) * 9, Math.max(0, h), Math.cos(t * 0.8) * 9]; };
    let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const [oneWay, jitter, behind] of [[0.006, 0.004, 0.1201], [0.07, 0.03, 0.3]] as const) {
      const track = new Track(), queue: { at: number; s: NetState }[] = [], errs: number[] = []; let sent = 0, due = 0;
      for (let k = 0; k < 60 * 20; k++) {
        const t = 100 + k / 60;
        while (sent <= t - 100) { const at = 100 + Math.ceil((sent * 60) - 1e-6) / 60; const collected = Math.ceil((at + oneWay + rnd() * jitter) * 40 + 0.3) / 40; due = Math.max(due, collected + oneWay + rnd() * jitter); queue.push({ at: due, s: st(at, path(at)) }); sent += 0.05; }
        while (queue[0] && queue[0].at <= t) track.push(queue.shift()!.s);
        const p = track.sample(t, 1 / 60, nowhere);
        if (p && k > 240) errs.push(dist(p.p, path(t - track.behind)));
      }
      errs.sort((a, b) => a - b);
      console.log(`${(oneWay * 1000).toFixed(0)} ms each way: drawn ${(track.behind * 1000).toFixed(0)} ms behind, 99% of frames within ${(errs[Math.floor(errs.length * 0.99)]! * 1000).toFixed(0)} mm of the true path`);
      expect(track.behind).toBeLessThan(behind); expect(track.behind).toBeGreaterThanOrEqual(0.1199); expect(errs[Math.floor(errs.length * 0.99)]).toBeLessThan(0.1);
    }
  });
  it('steps on and off a moving piece without a jolt', () => {
    const v = 4, at = (_: string, l: V3, t: number): V3 => [l[0] + v * t, l[1], l[2]];
    const s = Array.from({ length: 60 }, (_, i) => { const t = 10 + i * 0.05; return i >= 20 && i < 40 ? st(t, at('m', [0, 0, 0], t), { mover: 'm', local: [0, 0, 0], v: [v, 0, 0] }) : st(t, i < 20 ? at('m', [0, 0, 0], t) : [at('m', [0, 0, 0], t)[0], 0, 0], { v: [v, 0, 0], mode: 'air' }); });
    const o = play(new Track(), s, 12.8, at), d = steps(o.slice(12));
    // 4 m/s is 6.7 cm a frame. Getting on closes the 0.5 m that delay puts between friend and piece, spread over many frames.
    expect(Math.max(...d)).toBeLessThan(0.16); expect(Math.min(...d)).toBeGreaterThanOrEqual(0);
    const riding = o.filter((x) => x.t > 11.7 && x.t < 11.9);
    for (const x of riding) expect(dist(x.pose.p, at('m', [0, 0, 0], x.t))).toBeLessThan(0.03);
  });
  it('stays on a fast piece through hitches and missing states', () => {
    const at = (_: string, l: V3): V3 => [Math.cos(now) * 9 + l[0], l[1], Math.sin(now) * 9 + l[2]]; let now = 10, seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, track = new Track(), errs: number[] = [];
    for (let sent = 10; now < 40;) {
      const dt = rnd() < 0.05 ? 0.15 + rnd() * 0.3 : 0.016; now += dt;
      while (sent < now - 0.04) { if (rnd() > 0.25) { const keep = now; now = sent; const p = at('m', [1, 0, 2]); now = keep; track.push(st(sent, p, { mover: 'm', local: [1, 0, 2], v: [5, 0, 5] })); } sent += 0.05; }
      const p = track.sample(now, dt, at); if (p) errs.push(dist(p.p, at('m', [1, 0, 2])));
    }
    expect(errs.length).toBeGreaterThan(500); expect(Math.max(...errs)).toBeLessThan(0.001);
  });
  it('carries on for a moment when states stop, then rests at the last known place', () => {
    const s = Array.from({ length: 10 }, (_, i) => st(10 + i * 0.05, [i * 0.36, 0, 0], { v: [7.2, 0, 0], speed: 7.2 }));
    const o = play(new Track(), s, 13), far = Math.max(...o.map((x) => x.pose.p[0])), end = o.at(-1)!.pose;
    expect(far).toBeGreaterThan(9 * 0.36 + 0.8); expect(far).toBeLessThan(9 * 0.36 + 1.6);
    expect(end.p[0]).toBeCloseTo(9 * 0.36, 2); expect(end.speed).toBe(0);
  });
  it('does not fly across the map when someone starts over', () => {
    const o = play(new Track(), [st(10, [0, 800, 0]), st(10.05, [0, 800, 0]), st(10.1, [0, 0, 46]), st(10.15, [0, 0, 46]), st(10.2, [0, 0, 46])], 10.5);
    for (const x of o) expect(Math.min(dist(x.pose.p, [0, 800, 0]), dist(x.pose.p, [0, 0, 46]))).toBeLessThan(0.01);
  });
});

describe('the server', () => {
  const raw = (url: string, headers = {}) => new Promise<WebSocket>((ok, no) => { const w = new WebSocket(url, { headers }); w.on('open', () => ok(w)); w.on('error', no); cleanup.push(() => w.terminate()); });
  it('survives nonsense and floods', async () => {
    const s = await serve(), a = player(s.url), { room } = await a.net.create('Ana', 0);
    run(a.net, () => ({ pose: pose([0, 1, 0]) }));
    const token = 'ab'.repeat(16), hello = { t: 'join', room, token, tab: token, name: 'Eve', coat: 0 };
    const nasty: (string | Buffer)[] = ['', '{', 'null', '[]', '7', '"x"', '{"t":"join"}', '{"t":"nope"}', JSON.stringify({ ...hello, room: '../../etc' }), JSON.stringify({ ...hello, token: { toString: 1 } }),
      JSON.stringify({ ...hello, room: '__proto__' }), JSON.stringify({ ...hello, clock: -1e99, recover: true }), JSON.stringify({ t: 'forget', room: 'x', token: null }), JSON.stringify({ t: 'finished', seconds: 'NaN' }),
      Buffer.alloc(0), Buffer.from([1]), Buffer.from([2, 0]), Buffer.from([3]), Buffer.from([9, 9, 9]), Buffer.alloc(41, 255), Buffer.alloc(8000, 1)];
    for (const n of nasty) { const w = await raw(s.url); w.on('error', () => {}); w.send(n); await wait(5); }
    const eve = await raw(s.url); eve.on('error', () => {}); eve.send(JSON.stringify(hello)); await wait(50);
    for (const n of nasty.slice(8)) eve.send(n);
    for (let i = 0; i < 300; i++) eve.send(Buffer.from(Array.from({ length: 1 + Math.floor(Math.random() * 100) }, (_, k) => (k ? Math.random() * 256 : 1))));
    const big = await raw(s.url); let closed = 0; big.on('error', () => {}); big.on('close', (c) => { closed = c; }); big.send(Buffer.alloc(20_000));
    await until('oversized frame refused', () => closed > 0);
    const flood = await raw(s.url); let code = 0; flood.on('error', () => {}); flood.on('close', (c) => { code = c; });
    for (let i = 0; i < 600; i++) flood.send(Buffer.concat([Buffer.from([2]), Buffer.alloc(8)]));
    await until('flood cut off', () => code === 1008);
    expect(a.net.status).toBe('online');
    expect((await fetch(`http://localhost:${s.port}/healthz`)).status).toBe(200);
    for (const r of a.net.remotes(nowhere)) expect(r.pose.p.every(Number.isFinite)).toBe(true);
  });
  it('replaces impossible time stamps and drops runs that are too long', async () => {
    const s = await serve(), a = player(s.url), { room } = await a.net.create('Ana', 0);
    const w = await raw(s.url), token = 'cd'.repeat(16); w.send(JSON.stringify({ t: 'join', room, token, tab: token, name: 'Eve', coat: 99 }));
    const d = new DataView(new ArrayBuffer(1 + MAX_STATE)); d.setUint8(0, FRAME.states);
    const n = writeState(d, 1, { t: 1e12, p: [1, 2, 3], v: [0, 0, 0], yaw: 0, lookYaw: 0, lookPitch: 0, mode: 'ground', crouch: false, climbHigh: false, modeTime: 0, airTime: 0, speed: 0, climb: 0, ledge: null, mover: null, local: null, turn: null });
    w.send(new Uint8Array(d.buffer, 0, n)); w.send(Buffer.concat([Buffer.from([FRAME.save]), Buffer.alloc(6200, 65)]));
    await until('Eve visible', () => a.net.remotes(nowhere).length === 1);
    expect(a.net.remotes(nowhere)[0]).toMatchObject({ name: 'Eve', coat: 0 });
    w.close(); await wait(50);
    const w2 = await raw(s.url); let resume: unknown = 'none';
    w2.on('message', (m, bin) => { if (!bin) { const j = JSON.parse(String(m)); if (j.t === 'welcome') resume = j.resume; } });
    w2.send(JSON.stringify({ t: 'join', room, token, tab: 'ef'.repeat(16), name: 'Eve', coat: 0 }));
    await until('welcome', () => resume !== 'none'); expect(resume).toBeNull();
  });
  it('limits sockets and rooms per address, seen through a proxy', async () => {
    const s = await serve({ socketsPerAddress: 3, roomsPerAddress: 2 }), h = { 'x-forwarded-for': '6.6.6.6, 203.0.113.9' };
    const socks = [await raw(s.url, h), await raw(s.url, h), await raw(s.url, h)];
    await expect(raw(s.url, h)).rejects.toThrow(/429/);
    await expect(raw(s.url, { 'x-forwarded-for': '203.0.113.10' })).resolves.toBeTruthy();
    const got: string[] = [];
    for (const [i, w] of socks.entries()) { w.on('message', (m, bin) => { if (!bin) got.push(JSON.parse(String(m)).t); }); w.send(JSON.stringify({ t: 'join', token: `${i}`.repeat(32), tab: `${i}`.repeat(32), name: 'x', coat: 0 })); await wait(40); }
    expect(got).toEqual(['welcome', 'welcome', 'error']);
  });
  it('serves the game', async () => {
    const s = await serve(), at = `http://localhost:${s.port}`;
    for (const p of ['/', '/r/brave-otter-42', '/r/BRAVE-otter-42/', '/?x=1']) { const r = await fetch(at + p); expect(r.status).toBe(200); expect(r.headers.get('content-type')).toMatch(/text\/html/); expect(r.headers.get('cache-control')).toBe('no-cache'); expect(await r.text()).toContain('Sky Climb'); }
    const js = await fetch(`${at}/assets/index-AbCd1234.js`, { headers: { 'accept-encoding': 'br, gzip' } });
    expect(js.headers.get('content-encoding')).toBe('br'); expect(js.headers.get('cache-control')).toMatch(/immutable/); expect(await js.text()).toContain('sky sky'); expect(js.headers.get('content-type')).toMatch(/javascript/);
    expect((await fetch(`${at}/assets/index-AbCd1234.js`, { headers: { 'accept-encoding': 'gzip' } })).headers.get('content-encoding')).toBe('gzip');
    const glb = await fetch(`${at}/models/duck.glb`); expect(glb.headers.get('content-type')).toBe('model/gltf-binary'); expect(glb.headers.get('cache-control')).toMatch(/max-age=3600/); expect((await glb.arrayBuffer()).byteLength).toBe(5000);
    expect((await fetch(`${at}/models/duck.glb`, { headers: { 'if-none-match': glb.headers.get('etag')! } })).status).toBe(304);
    const part = await fetch(`${at}/models/duck.glb`, { headers: { range: 'bytes=4990-' } }); expect(part.status).toBe(206); expect((await part.arrayBuffer()).byteLength).toBe(10); expect(part.headers.get('content-range')).toBe('bytes 4990-4999/5000');
    expect((await fetch(`${at}/nope.png`)).status).toBe(404); expect((await fetch(`${at}/`, { method: 'POST' })).status).toBe(405);
    expect(await (await fetch(`${at}/healthz`)).json()).toMatchObject({ ok: true, rooms: 0, players: 0 });
  });
  it('never leaves its folder', async () => {
    const s = await serve();
    const get = (path: string) => new Promise<string>((ok) => { const c = connect(s.port, 'localhost'); let r = ''; c.on('data', (d) => { r += d; }); c.on('close', () => ok(r)); c.on('error', () => ok(r)); c.write(`GET ${path} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n`); });
    for (const p of ['/../secret.txt', '/%2e%2e/secret.txt', '/..%2fsecret.txt', '/assets/../../secret.txt', '/assets/..%5c..%5csecret.txt', '//etc/passwd', '/%00', '/%', '/assets', '/assets/', '/.env', '/r/../../secret.txt']) {
      const r = await get(p); expect(r, p).toMatch(/^HTTP\/1\.1 40[04]/); expect(r).not.toMatch(/\r\n\r\n.*secret|root:/s);
    }
  });
});

describe('rules about keeping and ending a climb', () => {
  const near = (y: number) => (): { pose: CharacterPose } => ({ pose: pose([0, y, 0]) });

  it('shows friends moving after a restart, whatever order they come back in', async () => {
    for (let round = 0; round < 4; round++) {
      const first = await startApp({ port: 0, dist: join(dist0, 'dist') }), port = first.port, url = `ws://localhost:${port}/ws`;
      const ps = Array.from({ length: 4 }, () => player(url));
      const code = (await ps[0]!.net.create('P0', 0)).room;
      for (let i = 1; i < 4; i++) await ps[i]!.net.join(code, `P${i}`, i);
      const loops = ps.map((p, i) => run(p.net, () => ({ pose: pose([i, wall() % 1000, 0]) })));
      await until('everyone sees everyone', () => loops.every((l) => l.last().length === 3));
      await first.close();
      const second = await startApp({ port, dist: join(dist0, 'dist') });
      await until('all back', () => ps.every((p) => p.net.status === 'online') && loops.every((l) => l.last().filter((r) => r.online).length === 3), 15000);
      await wait(400);
      const a = loops.map((l) => l.last().map((r) => r.pose.p[1])); await wait(500); const b = loops.map((l) => l.last().map((r) => r.pose.p[1]));
      a.forEach((row, i) => row.forEach((y, k) => expect(Math.abs(b[i]![k]! - y), `round ${round}: P${i} sees friend ${k} standing still`).toBeGreaterThan(0.1)));
      loops.forEach((l) => l.stop()); ps.forEach((p) => p.net.leave()); await second.close();
    }
  }, 90_000);

  it('forgets a kept climb that was given up from outside the room', async () => {
    const app = await serve(), a = player(app.url), code = (await a.net.create('Ana', 0)).room;
    const l = run(a.net, near(500), () => '{"y":500}'); await wait(1300); l.stop();
    // A refresh: same storage, new page, not in any room yet.
    const fresh = player(app.url, a.local, a.session);
    (a.net as unknown as { stop(): void }).stop();
    fresh.net.forgetRoom(code); await wait(400);
    expect((await fresh.net.join(code, 'Ana', 0)).resume).toBeNull();
  });

  it('takes the finished mark away when someone climbs again', async () => {
    const app = await serve(), a = player(app.url), b = player(app.url), code = (await a.net.create('Ana', 0)).room; await b.net.join(code, 'Ben', 1);
    const la = run(a.net, near(5)), lb = run(b.net, near(5));
    await until('seen', () => lb.last().length === 1);
    a.net.sendFinished(900); await until('finished', () => lb.last()[0]!.finished);
    a.net.newRun(); await until('climbing again', () => !lb.last()[0]!.finished);
    const c = player(app.url); await c.net.join(code, 'Cat', 2); const lc = run(c.net, near(1)); await until('newcomer sees both', () => lc.last().length === 2);
    expect(lc.last().every((r) => !r.finished)).toBe(true); la.stop(); lb.stop(); lc.stop();
  });

  it('keeps the old clock when a newcomer is first in after a restart', async () => {
    const first = await startApp({ port: 0, dist: join(dist0, 'dist') }), port = first.port, url = `ws://localhost:${port}/ws`, a = player(url), code = (await a.net.create('Ana', 0)).room;
    // Pretend the room has been open for an hour.
    (a.net as unknown as { clock: RoomClock }).clock.setBase(3600); (a.net as unknown as { clock: RoomClock }).clock.settle();
    expect(a.net.worldTime()!).toBeGreaterThan(3000);
    await first.close();
    const second = await startApp({ port, dist: join(dist0, 'dist') }); cleanup.push(() => second.close());
    const n = player(url); await n.net.join(code, 'New', 1);
    await until('Ana is back', () => a.net.status === 'online', 15000); await wait(700);
    expect(Math.abs(a.net.worldTime()! - n.net.worldTime()!)).toBeLessThan(0.05);
    expect(a.net.worldTime()!).toBeGreaterThan(3000);
  }, 40_000);

  it('finds the caller behind any number of proxies', () => {
    const req = (peer: string, headers: Record<string, string>) => ({ socket: { remoteAddress: peer }, headers }) as unknown as Parameters<typeof callerOf>[0];
    expect(callerOf(req('10.0.0.5', { 'x-forwarded-for': '203.0.113.9' }), '')).toBe('203.0.113.9');
    expect(callerOf(req('10.0.0.5', { 'x-forwarded-for': '203.0.113.9, 34.1.2.3' }), '2')).toBe('203.0.113.9');
    expect(callerOf(req('10.0.0.5', { 'x-forwarded-for': '6.6.6.6, 203.0.113.9, 34.1.2.3' }), '2')).toBe('203.0.113.9');
    expect(callerOf(req('172.70.1.1', { 'cf-connecting-ip': '203.0.113.9' }), 'cf-connecting-ip')).toBe('203.0.113.9');
    expect(callerOf(req('198.51.100.4', { 'x-forwarded-for': '203.0.113.9' }), '')).toBe('198.51.100.4');
  });
});
