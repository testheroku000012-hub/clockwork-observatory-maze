# ⚙️ The Clockwork Observatory

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/testheroku000012-hub/clockwork-observatory-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/testheroku000012-hub/clockwork-observatory-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

A maze game of gears and stars. You are the astronomer of a clockwork
observatory: three procedurally generated brass-and-starlight floors stand
between you and the telescope dome, and the eclipse is coming.

## How to play

On each floor, recover **★ 5 star charts** and the **🗝 brass key**, then
escape through the glowing **EXIT** telescope door before the eclipse
timer runs out. Your **star-chart minimap fills in as you explore** —
unexplored corridors stay dark.

- **⚙ Gear gates** open and close on a 6-second cycle (watch the cycle bar
  in the sidebar). A shut gate plugs its corridor: time your route, or
  pathfind around it — loops in the maze mean there is always another way.
- **🤖 Automaton sentries** patrol fixed routes. Getting caught costs a
  heart and 15 seconds of eclipse, and sends you back to the entrance.
- **Tools:** `SPACE` lantern pulse reveals the chart around you,
  `E` telescope peek shows the full chart for 3s (2 per floor),
  `SHIFT` dash.
- Every run is **timed and step-counted**; score rewards charts, the key,
  spare eclipse time and an efficient route.

### Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move tile by tile |
| Click a tile | Pathfind there (gold route dots) |
| SPACE | Lantern pulse (reveal map, 12s cooldown) |
| E | Telescope peek (full minimap, 3s) |
| SHIFT | Dash |
| R / P / M | Restart floor / pause / mute |
| ENTER | Start / next floor / play again |

## Run it

The game is plain static files — no build step, no libraries, no network:

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080
```

Screenshot states are built into the game: `?shot=cover`, `?shot=start`,
`?shot=gates`, `?shot=victory` (add `&seed=N` for a different observatory).

## Layout

- `game/index.html` — page shell (1280×800 canvas)
- `game/src/maze-generation.js` — seeded recursive-backtracker maze + loops,
  BFS pathfinding, feature placement (charts, key, gates, sentries)
- `game/src/game-state.js` — floors, rules, timers, tools, shot states
- `game/src/render-observatory.js` — maze, gears, astronomer, sentries, EXIT
- `game/src/render-hud.js` — HUD, star-chart minimap, panels, overlays
- `game/src/input-controls.js` — keyboard + click-to-pathfind
- `game/src/sound-synth.js` — WebAudio-synthesized sound effects
- `game/src/main.js` — boot and main loop
- `main.ts` — copies `game/` + `screenshots/` to the output dir and writes
  `dossier.json` (Node 22, standard library only)

---

Built for [make.fun](https://make.fun/?ref=rcae6s1a) · referral `rcae6s1a`
