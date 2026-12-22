import { Game } from './game/game.ts';

const q = new URLSearchParams(location.search);
const dev = import.meta.env.DEV || q.has('dev');
const room = /^\/r\/([a-z0-9-]{3,24})\/?$/i.exec(location.pathname)?.[1]?.toLowerCase() ?? null;
const game = new Game(document.querySelector<HTMLCanvasElement>('#view')!, document.querySelector<HTMLElement>('#ui')!, { only: q.get('only')?.split(',').filter(Boolean), dev });

if (dev) {
  const { attachDev } = await import('./dev/index.ts');
  attachDev(game, q);
}
try {
  await game.load();
  if (!q.has('autostart')) game.menu(room); else game.begin(null);
  (window as unknown as { ready: boolean }).ready = true;
} catch (e) {
  console.error(e);
  game.ui.error('The sky failed to load. Refresh to try again.');
}
