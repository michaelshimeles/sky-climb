# Building Sky Climb

Sky Climb is a third-person climbing game in the browser: one continuous route from a run-down neighbourhood to somewhere otherworldly, no
checkpoints, and falls that cost real height. The reference for feel is Only Up! (SCKR Games, 2023). We copy how it plays, never its assets,
script or map.

## The idea that ties it together

A kite got away. Its red string runs from Tin Town up into the sky, and the player, a small courier in a bright raincoat, follows it. The game
hangs paper bows on that string beside the route (`src/render/guide.ts` does this from the route data), so there is always something red to look
for. The kite is waiting at the top.

Tone: dry, warm, a little absurd. Everyday things at the wrong size in the wrong place, treated as normal.

## Where things live

| Folder | What |
|---|---|
| `src/shared` | types, movement numbers, motion of moving pieces (pure functions of time) |
| `src/sim` | Rapier world, player controller, route bot. Runs in Node and in the browser |
| `src/world` | builder, materials, sections. Runs in Node and in the browser: no DOM, no `Math.random`, no clock |
| `src/render` | drawing the world, sky and light |
| `src/character`, `src/net`, `src/audio`, `src/ui` | one subsystem each, behind an interface in `src/game/contracts.ts` |
| `src/game` | the loop that joins them |
| `server` | one Node process: static files plus WebSocket rooms |
| `tools` | route checker, screenshots, asset download |

## Movement limits

Player: 1.6 m tall, 0.28 m radius. Run 4.6 m/s, sprint 7.2 m/s. Jump apex 1.29 m, about 0.86 s in the air on flat ground.

| | Comfortable | Hard | Limit |
|---|---|---|---|
| Sprint jump, edge to edge, level | 3.5 m | 4.6 m | 5.2 m |
| Run jump, edge to edge, level | 2.0 m | 2.8 m | 3.2 m |
| Climb a ledge from standing below it | 2.2 m | 2.5 m | 2.8 m |
| Sprint jump to a ledge 1.5 m higher | 3.0 m | 4.0 m | 4.6 m |
| Beam width | 0.6 m | 0.3 m | 0.2 m |

Hands catch ledges between 0.2 m and 1.62 m above the feet while falling or near the top of a jump. Steps up to 0.34 m are walked over. Slopes up
to 48 degrees can be walked (design to 40), and `b.stairs` can be run up at full speed. A bed with `bounce: 11` throws the player about 4.6 m up; `bounce: 14` about 7.5 m.

## Rules for sections

1. **Own your folder.** Edit only `src/world/sections/<yours>/`. Split it into several files if it gets long. Do not touch the builder, other
   sections or shared code. If you need something changed there, say so in your report and work around it for now.
2. **Stay in your space.** Keep everything between `y0 - 1` and `y1 + 1` and within 62 m of the centre axis. The section starts on its `entry`
   platform (built by the section below) and must end by building the next section's `entry` platform as a solid piece at least 3 x 3 m whose top
   centre is exactly on that point (`SECTIONS` in `src/world/index.ts`; the last section ends at `FINISH`). Leave 4 m of free air above both.
3. **Call `b.way(...)` for every place the feet should go**, in order, ending on the exit platform. This is the climb the bot must complete.
4. **Wind over yourself.** Go round the axis at least one and a half times, cross above your own earlier route, and vary the radius between about
   12 and 58 m. Roughly a third of the route should have something to land on 4 to 25 m below, a third should drop most of a section, and a third
   should hang out over nothing. No invisible walls, no rails that make a hard part safe.
5. **Every jump readable.** The next landing is visible from the take-off, looks different from what is behind it, and its edge is where it looks
   to be. No blind drops, no guessing. The checker prints how long the window for pressing jump is: aim for 200 ms or more on most jumps in the
   lower half of the tower, 130 ms in the upper half, and never below 90 ms.
6. **Vary the climbing.** At least eight kinds of movement in a section: walking tight beams, sprint gaps, ledge chains, climbing the outside of
   something big, moving pieces, bounces, slopes, zigzags inside a frame, squeezing past things. Do not lay out a string of similar platforms.
   Three to eight moving pieces, never a wait over 8 s. Give the player a flat place to breathe every 15 to 20 steps.
7. **45 to 80 route steps**, roughly 80 to 160 s for the bot.
8. **One landmark** at least 15 m tall that reads from far below, and two or three smaller jokes. Most pieces should be recognisable objects made
   of several parts (a bench has legs, slats and bolts), not bare boxes.
9. **Do not hide the player.** The camera sits 3.9 m behind and slightly above. Avoid ceilings under 2.6 m and walls right behind long jumps.
10. **Nobody gets stuck.** Any place a falling player can land must have a way off: no closed boxes, no pits deeper than 2.3 m.
11. **Budget per section:** at most 1500 visuals, 500 colliders, 90k triangles without `detail`, 160k with, 20 model placements. Mark trim
    (bolts, handles, labels, wires) `detail: true` so that it drops out in the distance and does not cost collision.
12. **Three narration triggers**, near the route: `b.trigger('view', p, 4, '<id>-view')` at the best view, `'<id>-odd'` at the strangest object,
    `'<id>-hard'` just before the scariest stretch.

Colour: give the section its own palette of three or four tints plus one accent, set with `tint`. `container`, `cloth` and `velvet` are neutral
grey textures that take their colour from the tint; the others are only shaded by it. Avoid red pieces near the route: red belongs to the string.

## Tools

Everything runs from the repository root. A dev server is already running on port 4320 and always serves the current files.

```bash
npm run climb -- tintown                 # climb a section with the bot; prints failures and tight jumps (-v for every step)
node tools/shot.mjs .artifacts/shots/tt --only=tintown n:12 n:30 40,60,40:0,45,0 p:3,20,8,90,-60
node tools/sheet.mjs .artifacts/shots/tt.jpg 2 .artifacts/shots/tt-0.jpg .artifacts/shots/tt-1.jpg
npx tsc --noEmit
```

`n:12` stands the player on route step 12 and shows what they see. Look at your pictures and be hard on them.

Keep every command under about a minute. Take several views in one `shot.mjs` call instead of starting it again for each one. Other people are working in the same folder: do
not run git commands that change anything, do not restart the dev server, do not install packages without a real need.
