# NEON TIDE

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/pempek2876-maker/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/pempek2876-maker/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

An original arcade game for the [make.fun best arcade game bounty](https://make.fun/bounty/best-arcade-game-20261201-2000): ride a skiff across a neon sea and survive the waves.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static server). No network, no libraries — just canvas + WebAudio.

- **WASD / arrows** — move
- **Mouse** — aim · **click / space** — shoot
- **B** — tide bomb (clears the screen, max 2 in stock)
- **P** — pause · **M** — mute · **R** — restart after game over

## The game

Three enemy kinds close in from the edges in escalating waves: **Drifter**
(slow, straight, 10 pts), **Dart** (fast, zig-zag, 25 pts), **Spitter**
(keeps its distance and shoots back, 50 pts). Clearing a wave pays
**+100 × wave**. Five kills without taking a hit doubles every score.
Fallen enemies drop pickups: **Shield** (one free hit), **Rapid** (fast
fire for 8s), **Bomb** (+1 stock). Three lives; the game-over screen shows
the final score, the wave reached, enemies sunk and the best score.

## Layout

- `game/` — the playable game: `index.html`, `style.css`, `main.js`
  (loop, states, collisions, scoring, HUD), `config.js` (tuning),
  `audio.js` (procedural WebAudio), `input.js` (keyboard + mouse),
  `entities.js` (player, enemies, bullets, pickups, particles),
  `waves.js` (wave director)
- `screenshots/` — four real renders of the game's own code: cover
  (wave-5 action), menu, wave 5, game over
- `main.ts` — the make.fun entrypoint: copies `game/` + `screenshots/`
  to `/output` and writes `/output/dossier.json` via `buildDossier`
  from `vendor/makefun-game.ts` (the kit's copy, unchanged)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## Checks

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```
