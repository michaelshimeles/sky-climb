// Two separate browsers in one room, measured. Exits with 1 when a check fails.
//   node tools/two-clients.mjs [--url=http://localhost:4320] [--only=tintown] [--away=6] [--delay=0] [--shots=.artifacts/net/two] [--size=640x360] [--draw]
// The picture is only drawn for screenshots unless --draw is given, so that a busy machine measures the network and not its graphics card.
// The second browser connects its room socket through a small relay in this script, so its line can be cut or slowed (`--delay`, ms each way).
import { connect, createServer } from 'node:net';
import { connect as tlsConnect } from 'node:tls';
import { chromium } from 'playwright';
import { moverPose, newPose } from '../src/shared/motion.ts';

const args = process.argv.slice(2), opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=') ?? d;
const url = new URL(opt('url', 'http://localhost:4320')), only = opt('only'), away = +opt('away', 6), delay = +opt('delay', 0), shots = opt('shots');
const [width, height] = opt('size', '640x360').split('x').map(Number);
const kill = setTimeout(() => { console.error('gave up after 150 s'); process.exit(2); }, 150_000);
const results = [];
const check = (name, ok, detail) => { results.push(ok); console.log(`${ok ? 'pass' : 'FAIL'}  ${name}: ${detail}`); };
const fps = (rows) => ((rows.length - 1) / (rows.at(-1).wall - rows[0].wall)).toFixed(0);
const pct = (list, q) => { const s = [...list].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * q))] : NaN; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// ---- a line that can be cut ----
const secure = url.protocol === 'https:', port = +url.port || (secure ? 443 : 80), socks = new Set();
let down = false;
const relay = createServer((a) => {
  if (down) return a.destroy();
  const b = secure ? tlsConnect({ host: url.hostname, port, servername: url.hostname }) : connect(port, url.hostname);
  let first = true;
  for (const [from, to] of [[a, b], [b, a]]) {
    socks.add(from); from.setNoDelay?.(true);
    from.on('error', () => {}); from.on('close', () => { socks.delete(from); to.destroy(); });
    from.on('data', (d) => {
      // The real server should see its own name, not this relay's.
      if (from === a && first) { first = false; d = Buffer.from(d.toString('latin1').replace(/^Host: .*$/im, `Host: ${url.host}`), 'latin1'); }
      if (delay) setTimeout(() => to.writable && to.write(d), delay); else to.write(d);
    });
  }
});
await new Promise((r) => relay.listen(0, '127.0.0.1', r));
const line = `ws://127.0.0.1:${relay.address().port}/ws`;

// ---- two browsers ----
const browser = await chromium.launch({ env: { ...process.env, LP_NUM_THREADS: '4' }, args: [/* a page on a public address may not reach the relay on this machine otherwise */ '--disable-features=LocalNetworkAccessChecks,LocalNetworkAccessChecksWebSockets', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
async function open(name, coat, viaRelay) {
  const context = await browser.newContext({ viewport: { width, height } }), page = await context.newPage();
  page.on('pageerror', (e) => console.log(`[${name}]`, e.message));
  await page.addInitScript(({ name, coat, line }) => {
    try { if (!localStorage.getItem('skyclimb.settings')) localStorage.setItem('skyclimb.settings', JSON.stringify({ quality: 'low', name, coat })); } catch { /* blocked */ }
    if (line) { const Real = window.WebSocket; window.WebSocket = class extends Real { constructor(u, p) { super(String(u).endsWith('/ws') ? line : u, p); } }; }
  }, { name, coat, line: viaRelay ? line : null });
  return { name, page, context };
}
const load = async (c, path) => {
  await c.page.goto(new URL(`${path}?dev${only ? `&only=${only}` : ''}`, url).href);
  await c.page.waitForFunction(() => window.ready === true, null, { timeout: 90_000 });
  await c.page.evaluate((draw) => {
    const g = window.sky.game, view = g.atmosphere, render = view.render.bind(view);
    g.input.fakeLock = true; window.draw = draw;
    view.render = (...a) => { if (window.draw) render(...a); };
  }, args.includes('--draw'));
};
const enter = (c, room) => c.page.evaluate((room) => { const a = window.sky.game.actions(); return room ? a.joinRoom(room).then(() => window.sky.game.net.room) : a.createRoom(); }, room);
/** Notes, every frame for a while, the time of day, the room clock, chosen moving pieces, the player and the first friend. */
const record = (c, ms, movers, start = Date.now() + 150) => c.page.evaluate(({ ms, movers, start }) => new Promise((done) => {
  const g = window.sky.game, out = [], end = start - performance.timeOrigin + ms, idx = movers.map((id) => g.phys.moverIndex.get(id));
  const step = () => {
    const wall = (performance.timeOrigin + performance.now()) / 1000, room = g.net.worldTime(), f = g.net.remotes((id, l) => g.moverPoint(id, l))[0];
    out.push({ wall, room, phys: g.phys.time, movers: idx.map((i) => { const m = g.phys.movers[i].cur; return [m.p.x, m.p.y, m.p.z, m.q.x, m.q.y, m.q.z, m.q.w]; }),
      me: [g.state.x, g.state.y, g.state.z], status: g.net.status, friend: f && { p: f.pose.p, online: f.online, height: f.height, mode: f.pose.mode, name: f.name } });
    if (performance.now() < end) requestAnimationFrame(step); else done(out);
  };
  requestAnimationFrame(step);
}), { ms, movers, start });
/** Value of a recorded series at a moment, between the two nearest frames. */
const at = (rows, key, x, pick) => {
  let i = 1; while (i < rows.length - 1 && rows[i][key] < x) i++;
  const a = rows[i - 1], b = rows[i], f = Math.min(1, Math.max(0, (x - a[key]) / (b[key] - a[key] || 1))), p = pick(a), q = pick(b);
  return Array.isArray(p) ? p.map((v, k) => v + (q[k] - v) * f) : p + (q - p) * f;
};
/** Waits for a steady picture, after loading or a screenshot: 30 frames in under a second. */
const calm = (c) => c.page.evaluate(() => new Promise((done) => {
  const end = performance.now() + 20_000, t = [];
  const step = () => { const now = performance.now(); t.push(now); if (now > end || (t.length > 30 && now - t.at(-31) < 1000)) done(); else requestAnimationFrame(step); };
  requestAnimationFrame(step);
}));
const where = (c) => c.page.evaluate(() => ({ y: window.sky.game.state.y, room: window.sky.game.net.worldTime(), status: window.sky.game.net.status, seconds: window.sky.game.seconds }));
const shot = async (c, n) => {
  if (!shots) return;
  const f = `${shots}-${n}.jpg`, was = await c.page.evaluate(() => { const w = window.draw; window.draw = true; return w; });
  const n0 = await c.page.evaluate(() => window.sky.game.stats.frames); await c.page.waitForFunction((k) => window.sky.game.stats.frames > k + 2, n0, { timeout: 20_000 });
  await c.page.screenshot({ path: f, type: 'jpeg', quality: 86 }); await c.page.evaluate((w) => { window.draw = w; }, was);
  console.log(`      ${f}`);
};

try {
  const ana = await open('Ana', 2, false), ben = await open('Ben', 6, true);
  await Promise.all([load(ana, '/'), load(ben, '/')]);
  const room = await enter(ana, null);
  console.log(`room ${room} on ${url.origin}${delay ? `, second browser ${delay} ms away each way` : ''}`);
  await enter(ben, room);
  await ben.page.waitForFunction(() => window.sky.game.net.remotes(() => null).length === 1, null, { timeout: 15_000 });

  // 1. Each sees the other move, driven by real key presses.
  const start = await ana.page.evaluate(() => { const p = window.sky.game.def.spawn.p; return [p[0], p[1], p[2]]; });
  await ana.page.evaluate((p) => window.sky.put([p[0] - 1.2, p[1] + 0.1, p[2]], 0), start);
  await ben.page.evaluate((p) => window.sky.put([p[0] + 1.2, p[1] + 0.1, p[2] + 3], 0), start);
  await ana.page.waitForTimeout(1200); await Promise.all([ana, ben].map(calm));
  for (const [mover, watcher, key] of [[ana, ben, 'KeyS'], [ben, ana, 'KeyW']]) {
    await mover.page.keyboard.down(key);
    const [own, seen] = await Promise.all([record(mover, 1400, []), record(watcher, 1400, [])]);
    await mover.page.keyboard.up(key);
    const went = dist(own[0].me, own.at(-1).me), rows = seen.filter((r) => r.friend);
    const saw = rows.length ? dist(rows[0].friend.p, rows.at(-1).friend.p) : 0;
    // How late is the picture: the shift in time that lines the two paths up best.
    let best = [9, 0];
    for (let lag = 0; lag <= 0.6; lag += 0.01) { const errs = rows.filter((r) => r.wall - lag > own[0].wall && r.wall - lag < own.at(-1).wall).map((r) => dist(r.friend.p, at(own, 'wall', r.wall - lag, (x) => x.me))); const e = pct(errs, 0.9); if (errs.length > 5 && e < best[0]) best = [e, lag]; }
    check(`${watcher.name} sees ${mover.name} move`, went > 1.5 && saw > went * 0.6 && best[0] < 0.25, `${mover.name} walked ${went.toFixed(2)} m, seen ${saw.toFixed(2)} m, drawn ${(best[1] * 1000).toFixed(0)} ms late, within ${(best[0] * 100).toFixed(1)} cm of the true path (90th percentile); ${fps(own)} and ${fps(seen)} frames/s`);
  }
  await shot(ana, 'ana-sees-ben'); await shot(ben, 'ben-sees-ana');

  // 2. One clock, and moving pieces in the same place at the same moment.
  const pieces = await ana.page.evaluate(() => {
    const g = window.sky.game;
    // One per kind of motion, near the ground where both players are, then higher up.
    const seen = new Set(), list = [];
    for (const m of [...g.def.movers].sort((a, b) => a.p[1] - b.p[1])) { const k = m.motion.k; if (!seen.has(k)) { seen.add(k); list.push({ id: m.id, p: m.p, q: m.q, motion: m.motion, kind: k }); } }
    return list;
  });
  if (!pieces.length) check('moving pieces agree', false, 'this world has no moving pieces to compare');
  for (const m of pieces.slice(0, 4)) {
    // Pieces are only moved near the player, so both go there. They float: gravity would take them away.
    for (const c of [ana, ben]) await c.page.evaluate((p) => { const s = window.sky; clearInterval(window.hover); s.put(p); window.hover = setInterval(() => s.put(p), 200); }, [m.p[0], m.p[1] + 9, m.p[2] + (c === ana ? 0 : 2)]);
    // The world catches up with the room clock bit by bit after a hitch, such as a screenshot.
    const inStep = (c) => c.page.waitForFunction(() => Math.abs(window.sky.game.net.worldTime() - window.sky.game.phys.time) < 0.03, null, { timeout: 10_000 }).catch(() => {});
    await ana.page.waitForTimeout(500); await Promise.all([ana, ben].map(calm)); await Promise.all([ana, ben].map(inStep));
    const [a, b] = await Promise.all([record(ana, 1800, [m.id]), record(ben, 1800, [m.id])]);
    const pose = (t) => { const o = moverPose(m.p, m.q, m.motion, t, newPose()); return [...o.p.toArray(), ...o.q.toArray()]; };
    const apart = (x, y) => dist(x, y) + Math.min(Math.hypot(...[3, 4, 5, 6].map((k) => x[k] - y[k])), Math.hypot(...[3, 4, 5, 6].map((k) => x[k] + y[k])));
    // Every pose either browser showed must be the one that belongs to its room time.
    const exact = [...a, ...b].map((r) => apart(r.movers[0], pose(r.phys)));
    const from = Math.max(a[0].wall, b[0].wall), to = Math.min(a.at(-1).wall, b.at(-1).wall), clock = [], live = [];
    // What was on both screens at the same real moment: the newest frame of each.
    const frame = (rows, w) => rows.findLast((r) => r.wall <= w);
    for (let w = from; w <= to; w += 0.01) {
      clock.push(Math.abs(at(a, 'wall', w, (r) => r.room) - at(b, 'wall', w, (r) => r.room)) * 1000);
      live.push(dist(frame(a, w).movers[0], frame(b, w).movers[0]));
    }
    let moved = 0; for (let i = 1; i < a.length; i++) moved += apart(a[i].movers[0], a[i - 1].movers[0]);
    check(`${m.id} (${m.kind}) is in the same place in both`, moved > 0.001 && pct(clock, 0.9) < 15 && Math.max(...exact) < 0.005 && pct(live, 0.5) < 0.1,
      `clocks ${pct(clock, 0.5).toFixed(2)} ms apart; ${(Math.max(...exact) * 1000).toFixed(2)} mm off at the same room time; on screen at the same real moment ${(pct(live, 0.5) * 1000).toFixed(0)} mm (90th ${(pct(live, 0.9) * 1000).toFixed(0)}) at ${fps(a)} and ${fps(b)} frames/s; it travelled ${moved.toFixed(2)}`);
  }
  for (const c of [ana, ben]) await c.page.evaluate(() => clearInterval(window.hover));

  // 3. A friend riding a moving piece stays on it. The ride is found by standing on pieces until one holds.
  const ride = await ben.page.evaluate(async () => {
    const s = window.sky, g = s.game, wait = (ms) => new Promise((r) => setTimeout(r, ms)), tried = new Set();
    for (const n of g.def.route.filter((n) => n.on)) {
      if (tried.has(n.on) || tried.size > 7) continue;
      tried.add(n.on);
      const i = g.phys.moverIndex.get(n.on);
      s.put(g.phys.movers[i].def.p); await wait(250);
      const p = g.moverPoint(n.on, n.p); s.put([p[0], p[1] + 0.25, p[2]]); await wait(1200);
      if (g.state.mode === 'ground' && g.state.mover === i) return { id: n.on, local: n.p };
    }
    return null;
  });
  if (!ride) console.log('skip  riding: no moving piece on the route held a player');
  else {
    const spot = await ben.page.evaluate(() => { const s = window.sky.game.state; return [s.x, s.y, s.z]; });
    await ana.page.evaluate((p) => { const s = window.sky; clearInterval(window.hover); const q = [p[0], p[1] + 7, p[2] + 4]; s.put(q); window.hover = setInterval(() => s.put(q), 200); }, spot);
    await ana.page.waitForTimeout(900);
    const rec = (c, me) => c.page.evaluate(({ id, me }) => new Promise((done) => {
      const g = window.sky.game, i = g.phys.moverIndex.get(id), out = [], end = performance.now() + 2500;
      // The friend's feet in the space of the piece as this browser draws it.
      const step = () => {
        const v = g.view.movers[i], f = me ? { pose: { p: [g.state.x, g.state.y, g.state.z] } } : g.net.remotes((id, l) => g.moverPoint(id, l))[0];
        const m = g.phys.movers[i].cur, o = me ? { p: m.p, q: m.q } : { p: v.position, q: v.quaternion };
        if (f) { const V = v.position.clone().set(...f.pose.p).sub(o.p).applyQuaternion(v.quaternion.clone().copy(o.q).invert()); out.push([V.x, V.y, V.z]); }
        if (performance.now() < end) requestAnimationFrame(step); else done(out);
      };
      requestAnimationFrame(step);
    }), { id: ride.id, me });
    const [own, seen] = await Promise.all([rec(ben, true), rec(ana, false)]);
    const home = own[own.length >> 1], off = seen.map((p) => dist(p, home));
    check(`Ana sees Ben riding ${ride.id}`, off.length > 10 && pct(off, 0.9) < 0.08, `feet within ${(pct(off, 0.9) * 100).toFixed(1)} cm of his real spot on it (90th percentile of ${off.length} frames)`);
    await ana.page.evaluate((p) => { clearInterval(window.hover); window.sky.look([p[0] + 4, p[1] + 2.5, p[2] + 5], [p[0], p[1] + 0.8, p[2]]); }, spot); await ana.page.waitForTimeout(300);
    await shot(ana, 'riding'); await ana.page.evaluate(() => window.sky.release());
  }

  // 4. The line goes dead, the climb goes on, and everything is as it was when it returns.
  const high = await ben.page.evaluate(() => { const s = window.sky, r = s.game.def.route; let n = Math.floor(r.length * 0.5); while (n > 0 && r[n].on) n--; const p = r[n].p; s.put([p[0], p[1] + 0.05, p[2]]); return p; });
  await ben.page.waitForTimeout(1500);
  const before = await where(ben), anaOff = await ana.page.evaluate(() => window.sky.game.net.worldTime() - (performance.timeOrigin + performance.now()) / 1000);
  const cutAt = Date.now(); down = true; for (const s of socks) s.destroy(); await ben.context.setOffline(true);
  const seenAway = await ana.page.waitForFunction(() => window.sky.game.net.remotes(() => null)[0]?.online === false, null, { timeout: 15_000 }).then(() => true, () => false);
  await shot(ana, 'ben-away');
  await ben.page.waitForFunction(() => window.sky.game.net.status === 'reconnecting', null, { timeout: 12_000 });
  const noticed = Date.now() - cutAt, rows = await record(ben, away * 1000, []);
  const during = await where(ben), kept = await ana.page.evaluate(() => window.sky.game.net.remotes((id, l) => window.sky.game.moverPoint(id, l))[0]?.height ?? -1);
  check('a dropped friend is shown as away in place', seenAway && Math.abs(kept - before.y) < 0.5, `Ben at ${before.y.toFixed(2)} m, Ana still shows him at ${kept.toFixed(2)} m`);
  const steps = rows.slice(1).map((r, i) => (r.room - rows[i].room) - (r.wall - rows[i].wall));
  check('the game goes on without a line', during.status === 'reconnecting' && during.seconds - before.seconds > away * 0.5 && rows.every((r, i) => !i || r.room >= rows[i - 1].room), `noticed within ${(noticed / 1000).toFixed(1)} s, then ${during.status}; room clock ran ${(during.room - before.room).toFixed(2)} s, never back, largest step off real time ${(Math.max(...steps.map(Math.abs)) * 1000).toFixed(1)} ms`);
  const t0 = Date.now();
  down = false; await ben.context.setOffline(false);
  await ben.page.waitForFunction(() => window.sky.game.net.status === 'online', null, { timeout: 20_000 });
  const took = Date.now() - t0;
  await ana.page.waitForFunction(() => window.sky.game.net.remotes(() => null)[0]?.online === true, null, { timeout: 10_000 });
  await ana.page.waitForTimeout(1200);
  const after = await where(ben), [offA, offB] = await Promise.all([ana, ben].map((c) => c.page.evaluate(() => window.sky.game.net.worldTime() - (performance.timeOrigin + performance.now()) / 1000)));
  const again = await ana.page.evaluate(() => window.sky.game.net.remotes((id, l) => window.sky.game.moverPoint(id, l))[0].height);
  check('coming back costs no height', Math.abs(after.y - before.y) < 0.3 && Math.abs(again - after.y) < 0.3, `${before.y.toFixed(2)} m before, ${after.y.toFixed(2)} m after ${away} s away; back ${(took / 1000).toFixed(1)} s after the line returned; Ana sees ${again.toFixed(2)} m`);
  check('the clocks still agree', Math.abs(offA - offB) < 0.015 && Math.abs(offA - anaOff) < 0.02, `${(Math.abs(offA - offB) * 1000).toFixed(1)} ms apart`);

  // 5. A refresh in the middle of the climb.
  await ben.page.waitForTimeout(1200);
  await load(ben, `/r/${room}`); await enter(ben, room); await ben.page.waitForTimeout(800);
  const fresh = await where(ben);
  check('a refresh costs no height', Math.abs(fresh.y - before.y) < 0.5, `${fresh.y.toFixed(2)} m after the page was loaded again (step was at ${high[1].toFixed(2)} m)`);

  // 6. Leaving on purpose.
  await ben.page.evaluate(() => window.sky.game.actions().quit());
  await ana.page.waitForFunction(() => window.sky.game.net.remotes(() => null).length === 0, null, { timeout: 5000 }).then(() => check('quitting takes a friend out of the room', true, 'gone at once'), () => check('quitting takes a friend out of the room', false, 'still there after 5 s'));
} catch (e) { results.push(false); console.error('FAIL ', e.message); }
clearTimeout(kill); await browser.close(); for (const s of socks) s.destroy(); relay.close();
console.log(`${results.filter(Boolean).length} of ${results.length} checks passed`);
process.exit(results.every(Boolean) ? 0 : 1);
