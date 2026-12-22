<img src="assets/icon.svg" width="64" height="64" alt="">

# Sky Climb

A third-person climbing game for the browser. A kite got away, and you follow its red string from a run-down neighbourhood up through a kilometre of floating pipes, trains, containers, streets, furniture and statues. There are no checkpoints. If you fall, you land on whatever is below you.

It plays like Only Up! (SCKR Games, 2023), with an original world, character, story and sound. You can climb alone or send friends a link and climb the same tower together.

"Sky Climb" is a working title.

| | |
|---|---|
| ![Tin Town](docs/media/town.webp) | ![Loose Rails](docs/media/rails.webp) |
| ![Marble Garden](docs/media/marble.webp) | ![Night Fair](docs/media/fair.webp) |
| ![The Far Quiet](docs/media/quiet.webp) | ![Looking down from 958 metres](docs/media/down.webp) |

## Play it on this machine

You need Node 22 or newer.

```bash
npm install
npm run build
npm start          # http://localhost:4321
```

Set `PORT` to use another port. For development, run `npm run dev:server` and `npm run dev` in two terminals and open http://localhost:4320.

With Docker:

```bash
docker build -t sky-climb .
docker run --rm -p 4321:4321 sky-climb
```

One process serves the game and the multiplayer rooms, so one container on any host that supports WebSockets is enough.

The server limits connections and new rooms per address. Behind a proxy it needs to know who is really calling. One proxy with a private address works without any setting. Otherwise set `TRUST_PROXY` to the number of proxies in front, or to the header that carries the caller, such as `cf-connecting-ip`.

### The live site

Sky Climb is played through Console, together with the other games: https://console-production-d16c9378.up.railway.app. Console runs its own copy, so a change here reaches players only when someone updates Console.

The game also has a Railway project of its own, `sky-climb`, which is switched off. To bring it back from this folder:

```bash
npx @railway/cli login      # once
npx @railway/cli link       # once, choose sky-climb
npx @railway/cli up
```

That service has two variables, `TRUST_PROXY=x-real-ip` and `PORT=4321`, and a health check on `/healthz`. Keep it at one replica, because rooms live in the memory of one process.

## Controls

| | Keyboard and mouse | Gamepad |
|---|---|---|
| Move | WASD or arrow keys | Left stick |
| Look | Mouse, wheel to zoom | Right stick |
| Sprint | Shift | Right trigger or RB |
| Jump | Space | A |
| Climb a ledge | Jump at it and keep holding W | Keep the stick forward |
| Slow motion | Hold right mouse button or F | Left trigger or LB |
| Walk slowly | Hold left mouse button or Alt | Tilt the stick a little |
| Crouch | Q or X | B |
| Roll | Q or X twice. In the air it softens the landing | B twice |
| First person | C | |
| Look straight ahead | 1 | |
| Pause | Esc or P | |

The original puts crouch on Ctrl. In a browser Ctrl+W closes the tab, so crouch lives on Q and X here.

## What happens when you quit

The original does not save. Quit, and your next climb starts on the ground. Sky Climb does the same when you choose Quit or Restart.

A browser tab can also disappear by accident, so a refresh, a crash or a lost connection keeps your place for 30 minutes. The game only ever stores where you are now, so this cannot undo a fall.

## Friends

Choose "Climb with friends" and send the link. A climb you started alone comes with you. Up to 16 people share a room. Nobody needs an account, and players pass through each other, so a friend cannot knock you off.

Everyone sees moving platforms in the same place at the same moment. That is why slow motion works differently in a room: it slows you, while the platforms keep their pace. When you climb alone it slows everything.

## How it works

`src/sim` holds the player controller, which runs at a fixed 60 steps a second on Rapier. `src/world` builds the tower from code and gives the same result in Node and in the browser. Because of that, a bot can climb the real level in a terminal, using only the inputs a player has.

[docs/BUILDING.md](docs/BUILDING.md) covers the movement limits, the rules for building sections and the tools.

## Checks

```bash
npm run check                       # typecheck, tests and production build
npm run climb                       # the bot climbs all ten sections of the complete tower, side by side
npm run climb -- --full             # one unbroken climb from the ground to the ending
npx tsx tools/falls.ts              # what a slip costs at each height, and whether anyone can get stuck
node tools/browser-climb.mjs        # the bot plays in a browser through real key and mouse events
node tools/player-check.mjs         # menus, controls, pause, refresh and quit, with trusted key and mouse input
node tools/rules-check.mjs          # grip kept through a refresh, and a new climb after the ending
node tools/two-clients.mjs          # two browsers in one room (needs both development servers)
node tools/perf.mjs --url=...       # frame rate, on a machine with a GPU
```

The browser tools use Playwright. Run `npx playwright install chromium` once.

## Credits

Models and textures come from [Poly Haven](https://polyhaven.com) under CC0. [CREDITS.md](CREDITS.md) lists every outside asset and library with its licence.
