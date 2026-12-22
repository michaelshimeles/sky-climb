// Small helpers. Text always goes in as text nodes: names come from other people and must never be read as markup.

type Child = Node | string | null | false | undefined;
type Props = Record<string, string | number | boolean | null | undefined | ((e: Event) => void)>;

/** `on...` props become listeners, everything else becomes an attribute. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props?: Props | null, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v !== null && v !== undefined && v !== false) el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children) if (c) el.append(c);
  return el;
}

/** Turns one of our own constant drawings into an element. Never call it with anything a player typed. */
export function drawing(svg: string): SVGElement {
  const t = document.createElement('template');
  t.innerHTML = svg.trim();
  return t.content.firstElementChild as SVGElement;
}

const said = new WeakMap<Element, string>();
/** Writes only when the text is new, so it is free to call every frame. */
export function say(el: Element, text: string): void {
  if (said.get(el) === text) return;
  said.set(el, text);
  el.textContent = text;
}

export const metres = (m: number): string => Math.round(m).toLocaleString('en-US');
export function clock(s: number): string {
  const t = Math.max(0, Math.floor(s)), hh = Math.floor(t / 3600), mm = Math.floor(t / 60) % 60, ss = String(t % 60).padStart(2, '0');
  return hh ? `${hh}:${String(mm).padStart(2, '0')}:${ss}` : `${mm}:${ss}`;
}
export function duration(s: number): string {
  const m = Math.floor(s / 60);
  if (m < 1) return 'less than a minute';
  if (m < 60) return `${m} min`;
  return m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${Math.floor(m / 60)} h`;
}

/** Tidies a typed name without changing what the player sees while typing. */
export const cleanName = (s: string): string => s.replace(/[\p{Cc}\p{Zl}\p{Zp}\u200b-\u200f\u202a-\u202e\u2066-\u2069]/gu, '').replace(/\s+/g, ' ').trimStart().slice(0, 20);

/** Room code from a code or a pasted invite link, or null when it is neither. */
export function roomFrom(text: string): string | null {
  const t = text.trim();
  const link = /\/r\/([a-z0-9-]{3,24})(?:[/?#]|$)/i.exec(t);
  if (link) return link[1]!.toLowerCase();
  const code = t.toLowerCase().replace(/\s+/g, '-');
  return /^[a-z0-9-]{3,24}$/.test(code) ? code : null;
}

export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* no permission, or a plain http address */ }
  const back = document.activeElement as HTMLElement | null, t = h('textarea', { readonly: true, style: 'position:fixed;opacity:0' });
  t.value = text;
  document.body.append(t);
  t.select();
  try { return document.execCommand('copy'); } catch { return false; } finally { t.remove(); back?.focus(); }
}
