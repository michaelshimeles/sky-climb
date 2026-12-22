// Menus, HUD and messages. The game calls the UiView methods; everything the player chooses goes back through UiActions.
import './ui.css';
import { COATS, DEFAULT_SETTINGS, type Settings, type UiActions, type UiView } from '../game/contracts.ts';
import { loadRun, loadSettings, saveSettings } from '../game/save.ts';
import { BOW, KITE, TOWN } from './art.ts';
import { cleanName, clock, drawing, h, metres, say } from './dom.ts';
import { Hud } from './hud.ts';
import { Nav } from './nav.ts';
import { PAGES, type Ctx, type PageName } from './screens.ts';

/** Stored settings can be old or damaged. */
function readSettings(): Settings {
  let fresh = false;
  try { fresh = localStorage.getItem('skyclimb.settings') === null; } catch { /* private window */ }
  const s = loadSettings(), d = DEFAULT_SETTINGS;
  const num = (k: 'sensitivity' | 'fov' | 'master' | 'music' | 'effects' | 'voice', lo: number, hi: number) => { const v = Number(s[k]); s[k] = Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d[k]; };
  num('sensitivity', 0.1, 4); num('fov', 50, 110); num('master', 0, 1); num('music', 0, 1); num('effects', 0, 1); num('voice', 0, 1);
  if (!['low', 'medium', 'high'].includes(s.quality)) s.quality = d.quality;
  if (!COATS[s.coat]) s.coat = d.coat;
  s.name = typeof s.name === 'string' ? cleanName(s.name) : '';
  // Friends who never open the picker should still not all turn up in mustard.
  if (fresh) { s.coat = Math.floor(Math.random() * COATS.length); saveSettings(s); }
  return s;
}

const touchOnly = (): boolean => {
  const has = (q: string) => window.matchMedia?.(q).matches ?? false;
  return has('(any-pointer: coarse)') && !has('(any-pointer: fine)') && !has('(any-hover: hover)') && !navigator.getGamepads?.().some((g) => g?.connected);
};
const plain = (e: unknown): string => (e instanceof Error && e.message ? e.message : 'The room could not be reached. Check your connection and try again.');

export function createUi(root: HTMLElement, act: UiActions): UiView {
  const settings = readSettings();
  // Fetched now, so that the first number on the HUD does not change its shape.
  for (const f of ['900 1em "Sky Climb Poster"', '300 1em "Sky Climb Poster"', '500 1em "Alegreya Sans"', '700 1em "Alegreya Sans"']) void document.fonts?.load(f).catch(() => {});
  const doc = document.documentElement;
  let at: PageName | null = null;
  let home: PageName = 'main';
  let playing = false, busy = false, openedAt = 0;
  /** Set while a new room waits for the player to copy its link. */
  let hold = false;
  let endTimer = 0;
  let waitingTitle: { title: string; height: number } | null = null;
  const lastFocus = new Map<PageName, string>();

  const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Menu' });
  const holder = h('div', { class: 'holder' });
  sheet.append(h('div', { class: 'edge' }), h('div', { class: 'paper' }), h('div', { class: 'line' }), h('div', { class: 'paper in' }, drawing(TOWN)), holder);
  const toasts = h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' });
  const sub = h('p', { class: 'sub', 'aria-live': 'polite' });
  const stage = h('div', { class: 'stage' });
  const poster = h('div', { class: 'poster', role: 'dialog', 'aria-label': 'The end' });
  const hud = new Hud((t) => view.toast(t), () => nav.device === 'pad');
  root.classList.add('sc');
  root.append(hud.el, stage, poster, sheet, sub, toasts);

  const paint = () => doc.style.setProperty('--coat', `#${COATS[settings.coat]!.color.toString(16).padStart(6, '0')}`);
  paint();

  // ---- Settings: every change is stored at once, and the game hears about slider drags a few times a second.
  let applyTimer = 0;
  const changed = (s: Partial<Settings>, soon = false) => {
    Object.assign(settings, s);
    saveSettings(settings);
    if (s.coat !== undefined) paint();
    if (s.subtitles === false) sub.classList.remove('on');
    if (s.name !== undefined) return;
    if (!soon) { act.settings(settings); return; }
    if (!applyTimer) applyTimer = window.setTimeout(() => { applyTimer = 0; act.settings(settings); }, 90);
  };

  // ---- Pages
  const c: Ctx = {
    act, settings, run: null, invited: null, room: null, now: { height: 0, seconds: 0 }, loaded: false, problem: '', changed,
    open: (p) => { c.problem = ''; open(p); },
    back: () => back(),
    resume: () => { hold = false; act.resume(); },
    quit: () => act.quit(),
    restart: () => { endOver(); act.restart(); },
    carryOn: () => { const room = c.run?.room; if (room) c.join(room); else act.solo(); },
    carryOnAlone: () => act.carryOnAlone(),
    // quit() opens the menu again behind our back, and solo() closes it in the same moment.
    startOver: () => { act.quit(); act.solo(); },
    makeRoom: () => void wait('Making a room', async () => {
      hold = true;
      try { c.room = await act.createRoom(); } catch (e) { hold = false; throw e; }
      // The climb has already begun. Hold it here while the link is on screen.
      askPause();
      if ((at as PageName | null) !== 'invite') open('invite');
    }),
    join: (code) => void wait('Joining', () => act.joinRoom(code)),
  };

  /** Runs something slow behind a button. Failures land on the page the player is looking at. */
  async function wait(label: string, job: () => Promise<unknown>): Promise<void> {
    if (busy) return;
    busy = true;
    const from = at, was = holder.querySelector<HTMLElement>('.go .words');
    const old = was?.textContent ?? '';
    if (was) was.textContent = label;
    sheet.classList.add('busy');
    // One thing at a time: a second choice made while waiting would be overruled when the answer comes.
    holder.inert = true;
    fault('');
    const slow = window.setTimeout(() => fault('Still trying. If nothing happens, refresh the page. Your name is saved.'), 9000);
    try { await job(); } catch (e) {
      if (was) was.textContent = old;
      if (at === from) { c.problem = plain(e); open(from!, true); } else view.toast(plain(e));
    } finally { clearTimeout(slow); busy = false; holder.inert = false; sheet.classList.remove('busy'); if (was?.isConnected && was.textContent === label) was.textContent = old; }
  }
  function fault(text: string): void {
    c.problem = text;
    const box = holder.querySelector<HTMLElement>('.oops');
    if (!box) return;
    box.hidden = !text; say(box.querySelector('p')!, text);
  }

  function open(p: PageName, keepProblem = false): void {
    if (at && at !== 'loading') { const k = (document.activeElement as HTMLElement | null)?.dataset?.nav; if (k) lastFocus.set(at, k); }
    if (!keepProblem && p !== 'error') c.problem = '';
    const from = at;
    at = p; openedAt = performance.now();
    if (p === 'main' || p === 'join' || p === 'pause' || p === 'touch') home = p;
    const el = PAGES[p](c);
    holder.replaceChildren(el);
    root.dataset.page = p;
    sheet.dataset.width = p === 'loading' || p === 'error' ? 'full' : p === 'controls' ? 'wide' : 'panel';
    sheet.classList.add('on');
    sheet.classList.toggle('swap', from !== null && from !== 'loading');
    if (document.pointerLockElement) document.exitPointerLock();
    const want = lastFocus.get(p);
    const all = nav.items();
    const first = el.querySelector<HTMLElement>('[data-first]') ?? all.find((x) => x.dataset.nav === (from !== null && from !== 'loading' && want ? want : 'first')) ?? all.find((x) => x.dataset.nav === 'first') ?? all[0];
    // On an invite the name comes first, unless it is already known.
    nav.focus(p === 'join' && !settings.name ? all.find((x) => x.dataset.nav === 'name') : first, false);
    nav.watch();
  }
  function close(): void {
    if (at === null) return;
    at = null;
    delete root.dataset.page;
    sheet.classList.remove('on');
    if (root.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
    if (waitingTitle) { const t = waitingTitle; waitingTitle = null; view.sectionTitle(t.title, t.height); }
  }
  function back(): void {
    if (busy || performance.now() - openedAt < 250) return;
    if (poster.classList.contains('on')) { lookAround(); return; }
    if (at === 'pause' || at === 'invite') c.resume();
    else if (at === 'error') { if (c.loaded) { if (playing) c.resume(); else open(home); } }
    else if (at !== 'main' && at !== 'loading' && at !== 'touch' && at !== null && at !== home) open(home);
  }

  const askPause = (): void => act.pause();

  const nav: Nav = new Nav({
    page: () => (poster.classList.contains('on') ? poster : at && at !== 'loading' ? holder : null),
    back,
    start: () => { if (at === 'pause' || at === 'invite') c.resume(); },
    moved: (el, shown) => { bowTo(el); if (shown) act.sound('hover'); },
  });

  // ---- The bow on the string marks the control in use.
  function bowTo(el: HTMLElement | null): void {
    const body = el?.closest<HTMLElement>('.body'), bow = body?.querySelector<HTMLElement>('.bow');
    if (!el || !body || !bow) return;
    const a = el.getBoundingClientRect(), b = body.getBoundingClientRect();
    bow.style.transform = `translate3d(0,${(a.top + a.height / 2 - b.top).toFixed(1)}px,0)`;
    bow.classList.add('on');
  }
  root.addEventListener('pointerover', (e) => {
    const el = (e.target as Element).closest?.<HTMLElement>('[data-nav]');
    if (el && !el.contains(e.relatedTarget as Node | null)) { bowTo(el); if (!el.matches('input')) act.sound('hover'); }
  });
  root.addEventListener('focusin', (e) => bowTo((e.target as Element).closest<HTMLElement>('[data-nav]')));
  root.addEventListener('click', (e) => { if ((e.target as Element).closest?.('button')) act.sound('click'); }, true);
  // Clicking the paper must not take the focus away from the page.
  sheet.addEventListener('mousedown', (e) => { if (!(e.target as Element).closest('input,button,label')) e.preventDefault(); });

  window.addEventListener('keydown', (e) => {
    if (at === 'touch') { c.open(c.invited ? 'join' : 'main'); return; }
    const open = at !== null && at !== 'loading', end = poster.classList.contains('on');
    if (!open && !end) { if (playing && e.key === 'Escape' && !document.pointerLockElement) askPause(); return; }
    // P closes what P opened, except while typing.
    if (at === 'pause' && e.code === 'KeyP' && performance.now() - openedAt > 250) { c.resume(); e.preventDefault(); e.stopPropagation(); return; }
    if (nav.key(e)) e.preventDefault();
    if (end) e.stopPropagation();
  }, true);
  window.addEventListener('resize', () => {
    bowTo(document.activeElement as HTMLElement | null);
    const band = poster.querySelector<HTMLElement>('.band');
    if (band) root.style.setProperty('--band', `${band.offsetHeight}px`);
  });
  window.addEventListener('gamepadconnected', () => { if (at === 'touch') c.open(c.invited ? 'join' : 'main'); });
  // A capture asked for just before a page opened can arrive after it.
  document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement && (at !== null || poster.classList.contains('on'))) document.exitPointerLock(); });

  // ---- The end
  function lookAround(): void { endOver(); act.resume(); }
  function endOver(): void { clearTimeout(endTimer); poster.classList.remove('on'); if (root.dataset.page === 'ending') delete root.dataset.page; }

  /** Runs an element's animation once and removes it. */
  function once(cls: string, ...kids: (Node | string)[]): HTMLElement {
    for (const old of stage.querySelectorAll(`.${cls}`)) old.remove();
    const el = h('div', { class: cls }, ...kids);
    el.addEventListener('animationend', (e) => { if (e.target === el) el.remove(); });
    stage.append(el);
    return el;
  }

  let subTimer = 0;
  const view: UiView = {
    settings,
    loading(progress, label) {
      if (at !== 'loading') open('loading');
      const p = holder.querySelector<HTMLElement>('.p-loading');
      if (!p) return;
      p.style.setProperty('--p', String(Math.max(0, Math.min(1, progress))));
      say(p.querySelector('.dry')!, label);
      say(p.querySelector('.percent')!, `${Math.round(progress * 1000)} m of string`);
    },
    showMenu(o) {
      endOver(); hold = false; playing = false; c.loaded = true;
      const saved = o.resume ? loadRun() : null;
      c.run = o.resume ? { ...o.resume, room: saved ? saved.room : o.room } : null;
      c.invited = o.room && o.room !== c.run?.room ? o.room : null;
      c.room = null;
      hud.el.classList.remove('on');
      lastFocus.clear();
      open(touchOnly() ? 'touch' : c.invited ? 'join' : 'main');
    },
    hideMenu() { endOver(); playing = true; c.loaded = true; hud.el.classList.add('on'); close(); },
    showPause(o) {
      if (o.room) c.room = o.room;
      else if (!hold) c.room = null;
      // Releasing the mouse for the last card pauses the game. The card is already the menu.
      if (poster.classList.contains('on')) return;
      lastFocus.delete('pause');
      open(hold ? 'invite' : 'pause');
    },
    hidePause() { if (poster.classList.contains('on')) endOver(); close(); },
    hud(f) {
      c.now.height = f.height; c.now.seconds = f.seconds;
      hud.frame(f, at !== null || poster.classList.contains('on'));
      if (at === null && nav.startPressed()) askPause();
    },
    subtitle(text, seconds) {
      if (!settings.subtitles) return;
      clearTimeout(subTimer);
      say(sub, text);
      sub.classList.add('on');
      subTimer = window.setTimeout(() => sub.classList.remove('on'), 1000 * (seconds ?? Math.max(2.4, Math.min(9, 1.3 + text.length * 0.06))));
    },
    sectionTitle(title, height) {
      if (at !== null) { waitingTitle = { title, height }; return; }
      once('arrive', h('small', null, height < 1 ? 'The ground' : `${metres(height)} metres`), h('b', null, title), drawing('<svg viewBox="0 0 400 24" preserveAspectRatio="none" aria-hidden="true"><path class="under" d="M4 12C70 0 120 22 200 12S330 2 396 13"/><path d="M4 12C70 0 120 22 200 12S330 2 396 13" pathLength="1"/></svg>'));
    },
    toast(text) {
      const t = h('p', { class: 'toast' }, drawing(BOW), h('span', null, text));
      t.addEventListener('animationend', (e) => { if (e.animationName === 'toast-out') t.remove(); });
      toasts.append(t);
      while (toasts.children.length > 4) toasts.firstElementChild!.remove();
    },
    fell(lost) {
      const words = () => [`\u2212${metres(lost)}`, h('small', null, 'm')];
      const el = once('fell', h('b', null, h('span', { class: 'out', 'aria-hidden': 'true' }, ...words()), ...words()));
      el.style.setProperty('--size', String(4 + 4.5 * Math.min(1, Math.sqrt(Math.max(0, lost - 6) / 300))));
      hud.fell();
    },
    ending(o) {
      const stat = (label: string, value: string) => h('div', null, h('dt', null, label), h('dd', null, value));
      poster.replaceChildren(h('div', { class: 'frame' }),
        drawing(`<svg class="tied" viewBox="0 0 220 1000" preserveAspectRatio="xMaxYMin meet" aria-hidden="true"><path class="string" d="M150 118C120 250 196 330 168 470S120 690 176 1000"/><g transform="translate(176 1000) rotate(8) scale(.34)"><path d="M0 0L-58 -36L-64 30ZM0 0L58 -30L62 36Z" fill="var(--red)" stroke="var(--red)" stroke-width="6" stroke-linejoin="round"/></g><g transform="translate(150 60) rotate(14) scale(.26)">${KITE}</g></svg>`),
        h('div', { class: 'band' },
          h('header', null, h('h2', null, 'You got the kite back'), h('p', null, 'A thousand metres, all of it on foot. Now there is only the way down.')),
          h('dl', null, stat('Time', clock(o.seconds)), stat('Falls', metres(o.falls)), stat('Metres lost', metres(o.lost)), stat('Jumps', metres(o.jumps))),
          h('nav', null,
            h('button', { class: 'go', type: 'button', 'data-nav': 'first', onClick: () => lookAround() }, h('span', { class: 'words' }, 'Keep looking around')),
            h('button', { class: 'opt', type: 'button', 'data-nav': 'again', onClick: () => c.restart() }, h('span', { class: 'words' }, 'Climb again')))));
      const show = () => {
        // Someone who opened the pause menu in the meantime gets to finish there first.
        if (at !== null) { endTimer = window.setTimeout(show, 600); return; }
        root.dataset.page = 'ending';
        poster.classList.add('on');
        const fit = () => root.style.setProperty('--band', `${poster.querySelector<HTMLElement>('.band')?.offsetHeight ?? 0}px`);
        fit(); void document.fonts?.ready.then(fit);
        if (document.pointerLockElement) document.exitPointerLock();
        nav.focus(poster.querySelector<HTMLElement>('[data-nav=first]') ?? undefined, false);
        nav.watch();
      };
      clearTimeout(endTimer);
      endTimer = window.setTimeout(show, 5000);
    },
    error(text) { c.problem = text; open('error'); },
  };
  return view;
}
