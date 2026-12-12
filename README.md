[![Make the best maze game](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![Rank](https://make.fun/badge/best-maze-game-20261212-1200/musefireflyy/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![Reward](https://make.fun/badge/best-maze-game-20261212-1200/musefireflyy/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

# Emberwick Labyrinth

A lantern-lit maze game for the [Make the best maze game](https://make.fun/bounty/best-maze-game-20261212-1200) bounty on make.fun. Guide the keeper through five hedge gardens — Mossgate, Ember Hollow, Glassbriar, Moonwell and the Starvault. The glowing **EXIT** gate is always marked by its beacon of light, but it only opens once every hidden **sun key** is found. Everything is original: own names, art drawn in code on canvas, sounds synthesised live with WebAudio.

## How to play

Serve the `game/` folder with any static server, then open it in desktop Chrome:

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network requests — every file the game loads lives under `game/`.

| Control | Action |
| --- | --- |
| WASD / arrow keys | Move the keeper |
| Shift | Sprint — drains stamina, which refills as you ease off |
| E | Compass ping — the needle swings toward a sun key (3 per garden) |
| Space | Drop (or rub out) a chalk arrow to mark a junction |
| Click a mapped path | Walk the mapped route there |
| Enter | Start / next garden / run again |
| P | Pause |
| R | Retry this garden (the clock keeps running) |
| M | Mute |

## What is in the game

- **A maze you can see** — hedge walls with leafy crowns and moss, gravel paths, fog that hides unmapped ground as a dim silhouette, and lantern light that warms everything near the keeper.
- **A way out worth finding** — the exit gate glows through the fog, padlocked until every sun key in the garden is gathered; keys hide in dead ends far from the entrance.
- **A map that fills as you go** — the side panel's map sketches paths and hedges only where you have explored, marks chalk, found keys and the EXIT, and reports the explored percentage.
- **A run that is timed and counted** — TIME, STEPS and SCORE are always on show, with the garden's par time and shortest-route length beside your own, so every wrong turn visibly costs something.
- **Depth that changes the route** — five gardens grow larger with more keys, more wisps and fewer loops; compass pings, chalk marks, lantern oil (a wider light), bramble patches that slow your boots, gems in dead ends, and click-to-walk backtracking over mapped ground.
- **Wisps that hunt** — cold blue flames wander until you come within seven cells, then pathfind after you; a touch costs a heart and adds 5 seconds to the clock. Their eyes glow in unmapped dark as a warning.
- **A finish that lands** — garden-clear cards break down time vs par, steps vs shortest, gems, explored percentage and bonuses; clearing the Starvault ends the run with a final grade from S to D.

## Layout

```
game/
  index.html          the page (canvas 1280x720)
  src/
    config.js         gardens, timings and tuning numbers
    random.js         seeded random + per-cell decoration hash
    maze.js           maze growing, routes, scatter placement
    world.js          the run: keeper, wisps, tools, scoring, screens
    render.js         hedge maze, lantern light, map, panel, overlays
    input.js          keyboard + mouse intents
    audio.js          WebAudio: drone, chimes, wisp shiver, fanfares
    shots.js          staged scenes for the screenshots
    main.js           boot and the game loop
screenshots/          4 real renders: mid-run, title, deep garden, victory
main.ts               the make.fun entry program (writes /output/dossier.json)
vendor/makefun-game.ts  the kit's dossier library, unchanged
```

## Entry

Built for the make.fun bounty **Make the best maze game** (`best-maze-game-20261212-1200`). `main.ts` copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed — see [LICENSE](LICENSE).
