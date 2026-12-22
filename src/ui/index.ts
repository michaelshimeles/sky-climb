import type { UiActions, UiView } from '../game/contracts.ts';
import { loadSettings } from '../game/save.ts';
/** Stand-in until the interface lands. */
export function createUi(root: HTMLElement, act: UiActions): UiView {
  const el = document.createElement('div'); el.style.cssText = 'position:absolute;left:16px;top:12px;font:600 20px system-ui;text-shadow:0 1px 3px #000;pointer-events:auto'; root.append(el);
  return { showMenu() { el.innerHTML = '<button id="go">Climb</button>'; el.querySelector('#go')!.addEventListener('click', () => act.solo()); }, hideMenu() { el.textContent = ''; }, loading(p, l) { el.textContent = `${l} ${Math.round(p * 100)}%`; },
    showPause() { el.innerHTML = '<button id="r">Resume</button>'; el.querySelector('#r')!.addEventListener('click', () => act.resume()); }, hidePause() { el.textContent = ''; }, hud(f) { el.textContent = `${f.height.toFixed(0)} m`; },
    subtitle() {}, sectionTitle() {}, toast() {}, fell() {}, ending() {}, error(t) { el.textContent = t; }, settings: loadSettings() };
}
