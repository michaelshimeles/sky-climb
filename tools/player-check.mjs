// Plays the first minute the way a person does: clicks through the menu, captures the mouse, and uses trusted key and mouse input from the browser itself.
// Then checks pause, refresh, quit and restart. node tools/player-check.mjs [--url=http://localhost:4321] [--shots=prefix]
import os from 'node:os';
import { chromium } from 'playwright';
os.setPriority(10);
const args = process.argv.slice(2), opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=') ?? d, url = opt('url', 'http://localhost:4321'), shots = opt('shots');
const b = await chromium.launch({ env: { ...process.env, LP_NUM_THREADS: '4' }, args: ['--use-angle=gl-egl', '--ignore-gpu-blocklist'] }); const kill = setTimeout(() => { console.log('gave up after 140 s'); process.exit(2); }, 140_000);
// Pictures need the size and the light; the checks alone run faster without.
const ctx = await b.newContext({ viewport: shots ? { width: 960, height: 540 } : { width: 640, height: 360 } });
if (!shots) await ctx.addInitScript(() => { if (!localStorage.getItem('skyclimb.settings')) localStorage.setItem('skyclimb.settings', JSON.stringify({ quality: 'low' })); });
const p = await ctx.newPage(); const errors = []; p.on('pageerror', (e) => errors.push(e.message)); p.on('dialog', (d) => void d.accept());
let bad = 0, n = 0; const check = (name, ok, detail = '') => { if (!ok) bad++; console.log(`${ok ? 'pass' : 'FAIL'}  ${name}${detail ? `: ${detail}` : ''}`); };
const shot = async (name) => { if (shots) await p.screenshot({ path: `${shots}-${n++}-${name}.jpg`, type: 'jpeg', quality: 85 }); };
const state = () => p.evaluate(() => { const g = window.sky.game, s = g.state; return { x: s.x, y: s.y, z: s.z, mode: s.mode, playing: g.playing, paused: g.paused, yaw: g.input.yaw, pitch: g.input.pitch, locked: !!document.pointerLockElement, slow: g.slow, first: g.input.firstPerson, crouch: s.crouch, zoom: g.input.zoom }; });
const load = async () => { await p.goto(`${url}/?dev`); await p.waitForFunction(() => window.ready === true, null, { timeout: 60000 }); await p.waitForTimeout(600); };
/** Waits in game time, because a slow machine runs the game slower than the clock. */
const ticks = async (k) => { const t = await p.evaluate(() => window.sky.game.ticks); await p.waitForFunction((t) => window.sky.game.ticks >= t, t + k, { timeout: 30000 }); };
const click = async (text) => { await p.getByRole('button', { name: text }).first().click(); await p.waitForTimeout(700); };
await load(); await shot('menu');
await click(/climb alone/i); let s = await state();
check('the menu starts a climb and captures the mouse', s.playing && s.locked, JSON.stringify({ playing: s.playing, locked: s.locked })); await shot('start');
const yaw0 = s.yaw; await p.mouse.move(320, 180); await p.mouse.move(540, 210, { steps: 6 }); await p.waitForTimeout(250); s = await state(); check('the mouse turns the camera', Math.abs(s.yaw - yaw0) > 0.1, `${(s.yaw - yaw0).toFixed(2)} rad`);
await p.evaluate(() => { window.sky.game.input.yaw = 0; }); let a = await state();
await p.keyboard.down('KeyW'); await ticks(40); await p.keyboard.down('ShiftLeft'); await ticks(30); await p.keyboard.up('ShiftLeft'); await p.keyboard.up('KeyW'); s = await state(); check('W runs forward', a.z - s.z > 2, `${(a.z - s.z).toFixed(1)} m`);
a = await state(); await p.evaluate(() => { const g = window.sky.game; window.topY = -9; const t = setInterval(() => { window.topY = Math.max(window.topY, g.state.y); }, 1); setTimeout(() => clearInterval(t), 20000); }); await p.keyboard.press('Space'); await ticks(70); const top = await p.evaluate(() => window.topY); check('Space jumps', top - a.y > 0.8, `${(top - a.y).toFixed(2)} m`);
await p.mouse.down({ button: 'right' }); await ticks(12); s = await state(); await p.mouse.up({ button: 'right' }); check('right mouse slows time', s.slow > 0.8, s.slow.toFixed(2));
await p.keyboard.press('KeyC'); await p.waitForTimeout(200); s = await state(); check('C is first person', s.first); await shot('first-person'); await p.keyboard.press('KeyC');
await ticks(20); await p.keyboard.press('KeyQ'); await ticks(4); s = await state(); check('Q crouches', s.crouch); await ticks(24); await p.keyboard.press('KeyQ'); await ticks(30);
await p.evaluate(() => { const g = window.sky.game; window.rolled = false; const t = setInterval(() => { if (g.state.mode === 'roll') window.rolled = true; }, 1); setTimeout(() => clearInterval(t), 20000); }); await p.keyboard.press('KeyQ'); await ticks(3); await p.keyboard.press('KeyQ'); await ticks(12); check('Q twice rolls', await p.evaluate(() => window.rolled));
// Up on a high step, then an accidental refresh.
await ticks(50); await p.evaluate(() => { const r = window.sky.game.def.route.find((q) => !q.on && q.p[1] > 50); window.sky.put([r.p[0], r.p[1] + 0.05, r.p[2]]); }); await p.waitForTimeout(1600); const high = await state();
await p.keyboard.press('KeyP'); await p.waitForTimeout(600); s = await state(); check('P pauses and frees the mouse', s.paused && !s.locked); await shot('pause');
await click(/^resume|^carry on|back to/i); s = await state(); check('resume goes on', !s.paused && Math.abs(s.y - high.y) < 0.5, `${s.y.toFixed(1)} m`); await p.waitForTimeout(1200);
// A second tab must not be offered this tab's climb.
// Drawing two pages in software is slow, so the second one stops drawing once its menu is up.
{ const q = await ctx.newPage(); await q.setViewportSize({ width: 320, height: 180 }); await q.goto(`${url}/?dev`); await q.waitForFunction(() => window.ready === true, null, { timeout: 60000 });
  const words = await q.evaluate(() => { window.sky.game.renderer.setAnimationLoop(null); return document.body.innerText; }); check('a second tab is not offered the climb of the first', /climb alone/i.test(words) && !/carry on/i.test(words)); await q.close(); await p.bringToFront(); await p.waitForTimeout(400); }
await load(); await shot('after-refresh'); await click(/carry on/i); await p.waitForTimeout(500); s = await state(); check('a refresh keeps the height', Math.abs(s.y - high.y) < 0.6, `${high.y.toFixed(2)} -> ${s.y.toFixed(2)} m`);
await p.keyboard.press('KeyP'); await p.waitForTimeout(600); await click(/quit/i); await shot('quit-asks'); const words = await p.locator('body').innerText(); check('quitting says what is lost', /ground/i.test(words));
await p.getByRole('button', { name: /quit|end/i }).last().click(); await p.waitForTimeout(900); await load(); check('after quitting there is nothing to carry on', !/carry on/i.test(await p.locator('body').innerText())); await click(/climb alone/i); await p.waitForTimeout(300); s = await state(); check('the next climb starts on the ground', s.y < 1, `${s.y.toFixed(2)} m`);
check('no errors on the page', errors.length === 0, errors.slice(0, 3).join(' | ')); console.log(bad ? `${bad} failed` : 'all passed'); clearTimeout(kill); await b.close(); process.exit(bad ? 1 : 0);
