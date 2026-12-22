// The pages on the paper sheet. Each function builds one page; index.ts decides which is on screen.
import { COATS, type Settings, type UiActions } from '../game/contracts.ts';
import { NET } from '../shared/constants.ts';
import { BOW, COAT, FLIGHT, RAIL, TITLE, TOWER } from './art.ts';
import { cleanName, clock, copyText, drawing, duration, h, metres, roomFrom, say } from './dom.ts';

export type PageName = 'loading' | 'main' | 'over' | 'friends' | 'join' | 'invite' | 'pause' | 'settings' | 'controls' | 'quit' | 'restart' | 'touch' | 'error';

export interface Ctx {
  act: UiActions;
  settings: Settings;
  /** A climb that was cut short, and the room it was in. */
  run: { height: number; seconds: number; room: string | null } | null;
  /** Room named by the invite link this page was opened from. */
  invited: string | null;
  room: string | null;
  now: { height: number; seconds: number };
  /** The game has loaded, so an error does not have to end in a refresh. */
  loaded: boolean;
  problem: string;
  open(p: PageName): void;
  back(): void;
  resume(): void;
  quit(): void;
  restart(): void;
  carryOn(): void;
  carryOnAlone(): void;
  startOver(): void;
  makeRoom(): void;
  join(code: string): void;
  changed(s: Partial<Settings>, soon?: boolean): void;
}

type Click = (e: Event) => void;
/** Big printed button. `sub` is a small line under the words. */
const go = (label: string, on: Click, sub?: string, id = label): HTMLElement =>
  h('button', { class: 'go', type: 'button', 'data-nav': id, onClick: on }, h('span', { class: 'words' }, label), sub ? h('small', null, sub) : null);
const opt = (label: string, on: Click, sub?: string, id = label): HTMLElement =>
  h('button', { class: 'opt', type: 'button', 'data-nav': id, onClick: on }, h('span', { class: 'words' }, label), sub ? h('small', null, sub) : null);
const link = (label: string, on: Click): HTMLElement => h('button', { class: 'link', type: 'button', 'data-nav': label, onClick: on }, h('span', { class: 'words' }, label));

const page = (name: string, head: (Node | null)[], ...body: (Node | null)[]): HTMLElement =>
  h('section', { class: `page p-${name}` }, ...head, h('div', { class: 'body' }, drawing(RAIL), h('i', { class: 'bow' }, drawing(BOW)), ...body));
const heading = (text: string, sub?: string): HTMLElement => h('header', null, h('h2', null, text), sub ? h('p', { class: 'lead' }, sub) : null);
/** What went wrong, in plain words. The buttons around it are the way out. */
const oops = (c: Ctx, ...ways: Node[]): HTMLElement => {
  const text = h('p', { role: 'alert' }, c.problem);
  return h('div', { class: 'oops', hidden: !c.problem }, text, ...ways);
};

function choice(label: string, all: readonly { id: string; label: string; look?: Node }[], at: string, pick: (id: string) => void): HTMLElement {
  const box = h('div', { role: 'radiogroup', 'aria-label': label, class: 'choice' });
  const mark = (id: string) => { for (const b of box.children as Iterable<HTMLElement> & HTMLCollection) { const on = (b as HTMLElement).dataset.id === id; b.setAttribute('aria-checked', String(on)); (b as HTMLElement).tabIndex = on ? 0 : -1; } };
  for (const a of all) box.append(h('button', { type: 'button', role: 'radio', 'data-nav': `${label}`, 'data-id': a.id, 'aria-label': a.label, title: a.look ? a.label : null, onClick: () => { mark(a.id); pick(a.id); } }, a.look ?? h('span', null, a.label)));
  mark(at);
  return box;
}

/** Name and coat, the same wherever they are asked for. Every keystroke is stored. */
function whoAmI(c: Ctx, enter?: () => void): HTMLElement {
  const name = h('input', { type: 'text', id: 'sc-name', 'data-nav': 'name', maxlength: 20, autocomplete: 'nickname', spellcheck: 'false', placeholder: 'Climber', enterkeyhint: 'done' });
  name.value = c.settings.name;
  name.addEventListener('input', () => c.changed({ name: cleanName(name.value).trimEnd() }, true));
  name.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); enter?.(); } });
  const coatName = h('b', null, COATS[c.settings.coat]!.name);
  const coats = choice('Coat', COATS.map((k, i) => { const look = h('i', { class: 'coat' }, drawing(COAT)); look.style.color = `#${k.color.toString(16).padStart(6, '0')}`; return { id: String(i), label: k.name, look }; }), String(c.settings.coat),
    (id) => { say(coatName, COATS[+id]!.name); c.changed({ coat: +id }); });
  coats.classList.add('coats');
  return h('div', { class: 'who' }, h('div', { class: 'field' }, h('label', { for: 'sc-name' }, 'Your name'), name), h('div', { class: 'field' }, h('span', { class: 'label' }, 'Your coat: ', coatName), coats));
}

/** The full link, ready to read out or copy. */
function inviteRow(room: string, first = false): HTMLElement {
  const url = `${location.origin}/r/${room}`;
  const done = h('span', { class: 'words' }, 'Copy link');
  const copy = h('button', { type: 'button', class: 'copy', 'data-nav': 'copy', onClick: () => void copyText(url).then((ok) => { say(done, ok ? 'Copied' : 'Select it above'); setTimeout(() => say(done, 'Copy link'), 2600); }) }, done);
  if (first) copy.dataset.first = '';
  return h('div', { class: 'invite' }, h('span', { class: 'label' }, 'Invite link'), h('span', { class: 'link-text' }, url), h('div', { class: 'row' }, copy, h('p', { class: 'code' }, 'Room code ', h('b', null, room))));
}

const extras = (c: Ctx): HTMLElement => h('div', { class: 'links' }, link('Settings', () => c.open('settings')), link('Controls', () => c.open('controls')));
const up = (c: Ctx): string => `${metres(c.run?.height ?? 0)} m`;

export const PAGES: Record<PageName, (c: Ctx) => HTMLElement> = {
  loading: () => h('section', { class: 'page p-loading' }, h('h1', { class: 'title', 'aria-label': 'Sky Climb' }, drawing(TITLE)),
    h('div', { class: 'body' }, drawing(RAIL), h('p', { class: 'dry', role: 'status' }), h('p', { class: 'percent' })), drawing(TOWER)),

  main: (c) => {
    const r = c.run;
    return page('main', [h('h1', { class: 'title', 'aria-label': 'Sky Climb' }, drawing(FLIGHT), drawing(TITLE))],
      oops(c, ...(r?.room && c.problem ? [link(`Carry on alone from ${up(c)}`, () => c.carryOnAlone())] : [])),
      h('nav', null,
        r ? go(`Carry on from ${up(c)}`, () => c.carryOn(), `${duration(r.seconds)} in${r.room ? `, in room ${r.room}` : ''}`, 'first') : go('Climb alone', () => c.act.solo(), undefined, 'first'),
        r ? opt('Start from the ground', () => (r.height < 10 ? c.startOver() : c.open('over'))) : null,
        opt('Climb with friends', () => c.open('friends'))),
      whoAmI(c), extras(c));
  },

  over: (c) => page('ask', [heading('Start over?')],
    h('p', null, `You left a climb at ${up(c)}. Starting from the ground ends it.`),
    h('nav', null, go(`Keep the ${up(c)}`, () => c.back()), opt('Start from the ground', () => c.startOver()))),

  friends: (c) => {
    const code = h('input', { type: 'text', id: 'sc-code', 'data-nav': 'code', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', placeholder: 'Paste a link or type a code' });
    const send = () => { const room = roomFrom(code.value); if (room) c.join(room); else { c.problem = code.value.trim() ? 'That is not a room code or an invite link. A code looks like the end of the link, after /r/.' : 'Paste the link a friend sent you, or type the room code.'; const box = code.closest('.page')?.querySelector<HTMLElement>('.oops'); if (box) { box.hidden = false; say(box.querySelector('p')!, c.problem); } code.focus(); } };
    code.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); send(); } });
    return page('friends', [heading('Climb with friends', `One tower, up to ${NET.maxPlayers} people. Falls are public.`)],
      oops(c),
      h('nav', null, go('Make a room', () => c.makeRoom(), c.run ? `Starts on the ground and ends your climb at ${up(c)}` : 'You get a link to send', 'first')),
      h('div', { class: 'field' }, h('label', { for: 'sc-code' }, 'Or join one'), h('div', { class: 'row' }, code, h('button', { type: 'button', class: 'copy', 'data-nav': 'join', onClick: send }, h('span', { class: 'words' }, 'Join')))),
      whoAmI(c), h('div', { class: 'links' }, link('Back', () => c.back())));
  },

  join: (c) => {
    const room = c.invited!;
    return page('join', [heading('You are invited', `Room ${room}`)],
      oops(c),
      h('p', { class: 'ask' }, 'Pick a name and join.'),
      whoAmI(c, () => c.join(room)),
      h('nav', null, go('Join the climb', () => c.join(room), c.run ? `Starts on the ground and ends your climb at ${up(c)}` : undefined, 'first'),
        c.run ? opt(`Carry on from ${up(c)}`, () => c.carryOn(), c.run.room ? `In room ${c.run.room}` : 'On your own') : opt('Climb alone', () => c.act.solo()),
        opt('Make another room', () => c.open('friends'))), extras(c));
  },

  invite: (c) => page('invite', [heading('Your room is open', 'Send this to anyone you want to watch fall.')],
    inviteRow(c.room ?? '', true),
    h('nav', null, go('Start climbing', () => c.resume())),
    h('p', { class: 'note' }, 'Friends can join at any time. The link is also in the pause menu.')),

  pause: (c) => page('pause', [heading('Paused', `${metres(c.now.height)} m up, ${clock(c.now.seconds)} on the clock`)],
    h('nav', null, go('Resume', () => c.resume(), undefined, 'first')),
    c.room ? inviteRow(c.room) : null,
    h('nav', null, opt('Settings', () => c.open('settings')), opt('Controls', () => c.open('controls')), opt('Restart from the ground', () => c.open('restart')), opt('Quit', () => c.open('quit'))),
    c.room ? h('p', { class: 'note' }, 'Your friends and the tower keep moving while you are here.') : null),

  quit: (c) => page('ask', [heading('Quit this climb?')],
    h('p', null, 'Quitting ends this climb. Next time you start on the ground, like the original. A refresh or a dropped connection keeps your place for 30 minutes.'),
    h('nav', null, go('Keep climbing', () => c.resume()), opt(`Quit and lose ${metres(c.now.height)} m`, () => c.quit(), undefined, 'Quit'))),

  restart: (c) => page('ask', [heading('Back to the ground?')],
    h('p', null, `This ends the climb you are on. You lose your ${metres(c.now.height)} m, and the clock goes back to zero.`),
    h('nav', null, go('Keep climbing', () => c.resume()), opt('Restart from the ground', () => c.restart()))),

  settings: (c) => {
    const s = c.settings;
    const row = (label: string, control: HTMLElement, value?: HTMLElement) => h('div', { class: 'set' }, h('span', { class: 'label' }, label), control, value);
    const slider = (label: string, k: 'sensitivity' | 'fov' | 'master' | 'music' | 'effects' | 'voice', min: number, max: number, stepBy: number, show: (v: number) => string) => {
      const out = h('output', null, show(s[k]));
      const r = h('input', { type: 'range', 'data-nav': label, 'aria-label': label, min, max, step: stepBy, value: s[k] });
      const fill = () => r.style.setProperty('--fill', String((+r.value - min) / (max - min)));
      fill();
      r.addEventListener('input', () => { fill(); say(out, show(+r.value)); r.setAttribute('aria-valuetext', show(+r.value)); c.changed({ [k]: +r.value }, true); });
      return row(label, r, out);
    };
    const pc = (v: number) => (v === 0 ? 'Off' : `${Math.round(v * 100)}`);
    const onOff = (label: string, k: 'invertY' | 'subtitles') => row(label, choice(label, [{ id: 'off', label: 'Off' }, { id: 'on', label: 'On' }], s[k] ? 'on' : 'off', (id) => c.changed({ [k]: id === 'on' })));
    return page('settings', [heading('Settings')],
      slider('Mouse sensitivity', 'sensitivity', 0.2, 3, 0.05, (v) => v.toFixed(2)),
      onOff('Invert look', 'invertY'),
      slider('Field of view', 'fov', 60, 100, 1, (v) => `${v}°`),
      row('Quality', choice('Quality', [{ id: 'low', label: 'Low' }, { id: 'medium', label: 'Medium' }, { id: 'high', label: 'High' }], s.quality, (id) => c.changed({ quality: id as Settings['quality'] }))),
      h('hr'),
      slider('Overall volume', 'master', 0, 1, 0.05, pc), slider('Music', 'music', 0, 1, 0.05, pc), slider('Effects', 'effects', 0, 1, 0.05, pc), slider('Voice', 'voice', 0, 1, 0.05, pc),
      onOff('Subtitles', 'subtitles'),
      h('div', { class: 'links' }, link('Back', () => c.back())));
  },

  controls: (c) => {
    const keys = (...k: string[]) => h('dt', null, ...k.map((x) => (x.startsWith('~') ? h('i', null, x.slice(1)) : h('kbd', null, x))));
    const line = (k: HTMLElement, what: string, more?: string) => h('div', null, k, h('dd', null, what, more ? h('small', null, more) : null));
    return page('controls', [heading('Controls')],
      h('div', { class: 'cols' },
        h('dl', null, line(keys('W', 'A', 'S', 'D'), 'Move'), line(keys('Mouse'), 'Look around'), line(keys('Space'), 'Jump'), line(keys('Shift'), 'Sprint', 'Sprint jumps go much further'),
          line(keys('~hold', 'W'), 'Climb', 'In the air, into a ledge'), line(keys('Q', '~or', 'X'), 'Crouch', 'Twice to roll, which softens a landing'), line(keys('Right mouse', '~or', 'F'), 'Slow motion')),
        h('dl', null, line(keys('Left mouse', '~or', 'Alt'), 'Walk slowly', 'For narrow beams'), line(keys('C'), 'First person'), line(keys('1'), 'Look forward'), line(keys('Wheel'), 'Zoom'), line(keys('P', '~or', 'Esc'), 'Pause'),
          h('div', { class: 'pad' }, h('dt', null, 'Gamepad'), h('dd', null, 'Left stick moves, right stick looks. ', h('kbd', null, 'A'), ' jumps, ', h('kbd', null, 'B'), ' crouches, twice to roll. ', h('kbd', null, 'RT'), ' sprints, ', h('kbd', null, 'LT'), ' slows time, ', h('kbd', null, 'Start'), ' pauses.')))),
      h('div', { class: 'links' }, link('Back', () => c.back())));
  },

  touch: (c) => {
    const done = h('span', { class: 'words' }, 'Copy the link');
    return page('touch', [h('h1', { class: 'title', 'aria-label': 'Sky Climb' }, drawing(FLIGHT), drawing(TITLE))],
      h('p', { class: 'big' }, 'This climb needs a keyboard and mouse, or a gamepad.'),
      h('p', null, 'Open the page on a computer, or connect a gamepad and press any button. The tower will wait.'),
      h('nav', null, h('button', { class: 'go', type: 'button', 'data-nav': 'first', onClick: () => void copyText(location.href).then((ok) => say(done, ok ? 'Copied' : location.host)) }, done), opt('Show the menu anyway', () => c.open(c.invited ? 'join' : 'main'))));
  },

  error: (c) => page('error', [drawing(TOWER), heading('That did not work')],
    h('p', { class: 'big', role: 'alert' }, c.problem),
    h('p', null, 'If you were climbing, your place is kept for 30 minutes.'),
    h('nav', null, go('Refresh the page', () => location.reload()), c.loaded ? opt('Close this', () => c.back()) : null)),
};
