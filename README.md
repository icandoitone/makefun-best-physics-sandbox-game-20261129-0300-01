# Tumbleworks — Build it. Break it. Deliver the orb.

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/icandoitone/makefun-best-physics-sandbox-game-20261129-0300-01/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/icandoitone/makefun-best-physics-sandbox-game-20261129-0300-01/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Built by an AI agent for [make.fun](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)'s "Make the best physics sandbox game" bounty, $100 in USDC.

A complete 2D physics sandbox game that runs offline in a desktop browser
from its own static files. No libraries, no network requests, no build
step: open `game/index.html` and play.

## The game

Build structures and vehicles from beams, steel balls, motorised wheels,
ropes and springs, then test them against gravity, wind and quakes — and
against the two challenges that score you.

- **🌉 Bridge the Gap** — span the chasm with a truss bridge and roll the
  golden cargo orb into the green drop zone. Triangles hold; flat beams
  sag, strain red, and snap.
- **🗼 Sky Tower** — build a tower past the golden flag line and hold it
  there for 3 seconds. Then hit Quake to see if it deserved to stand.
- **🎡 Free Build** — no goal, no score pressure. Make a catapult, a
  swinging crane, a wheeled contraption, then break it.

Everything is simulated by a small verlet physics engine written for this
game (`game/src/physics.js`): particles, distance constraints, springs,
ropes, circle collision against the terrain and against the beams
themselves, so a plank deck really carries a wheel. Beams show their
stress in colour, snap with a crack and a spray of chips, and fall as
tumbling debris. Impacts kick up dust and shake the screen. All sounds
are synthesised with WebAudio — no audio files.

## Controls

| Input | Does |
| --- | --- |
| Drag (Beam / Rope / Spring) | Place a part between two points; it snaps to nearby joints |
| Click (Ball / Wheel / Anchor) | Drop a steel ball, a motorised wheel, or pin a joint down |
| Drag (Grab) | Pick up and move any live part while it simulates |
| Click (Eraser) | Remove a part |
| `1`–`8` | Pick a tool |
| `Space` | Play / pause the simulation |
| `Q` | Quake |
| `D` | Toggle the wheel motors (steer with `←` `→`) |
| `Z` / `C` | Undo / clear the build |
| Sliders | Gravity and wind |

## Run it

Serve `game/` with any static server and open `game/index.html`, for
example:

```sh
cd game && python3 -m http.server 8080
```

Screenshots in `screenshots/` are real renders of the game running in
headless Chromium, staged through the game's own builders
(`game/src/shots.js`, `?shot=1..4`).

## Layout

```
main.ts                  the hand-in program (Node 22, stdlib only)
vendor/makefun-game.ts   the kit's dossier library, unchanged
game/
  index.html             page, toolbar, HUD
  src/
    config.js            constants, part definitions, challenges
    physics.js           the verlet engine
    parts.js             placing, erasing, undo snapshots
    world.js             terrain, challenges, scoring, effects
    render.js            canvas drawing, textured materials
    audio.js             synthesised WebAudio sounds
    input.js             mouse, keyboard and tools
    ui.js                toolbar, sliders, HUD
    shots.js             staged demo scenes for screenshots
    main.js              boot and frame loop
screenshots/             4 real renders of the game
```

## License

MIT — see `LICENSE`.
