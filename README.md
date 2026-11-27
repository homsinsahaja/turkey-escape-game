# Turkey Run — Thanksgiving Escape

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/homsinsahaja/turkey-escape-game/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/homsinsahaja/turkey-escape-game/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

An entry in [make.fun's "Make the best turkey escape game" bounty](https://make.fun/bounty/turkey-run-game-01) — a side-scrolling Canvas 2D runner. You are the turkey. The farmer is coming for Thanksgiving dinner. Outrun him 1000 m to the forest gate.

## How to play

Open `game/index.html` in a desktop browser (Chrome). No server needed, no network requests — everything is local. Or serve it: `node serve.ts`, then open http://localhost:8080.

- **Space / W / ↑** jump — press again mid-air to flap
- **S / ↓** duck under the high carving knives
- **← → / A D** nudge (the run is mostly about timing)
- **Mouse** click the buttons on the title and end screens
- **P** pause · **M** mute · **R** restart on the end screen

## The run

- **The farmer** chases from behind. Every hit lets him close the gap (the FARMER meter, top right); run clean and the gap recovers. If he reaches you, dinner is served.
- **The oven** sits on the floor with its fire mouth open — jump it.
- **The carving knife** comes low (jump it) or high (duck under it). Knives fly a little faster than the world scrolls.
- **Corn** is worth 10 points a cob; distance is 1 point a metre.
- **3 lives.** Speed rises as you run. Three stretches of dusk farm — farmyard, pumpkin patch, kitchen yard — on the way to the forest gate at 1000 m.
- **Escape** to win; get caught (or run out of lives) and the farmer gets his dinner.

## Files

- `game/` — the whole game: `index.html` plus ES modules under `game/src/` (world, rendering, input, audio, screenshot scenes). No build step, no external files.
- `screenshots/` — four real renders of the game's own code: title, gameplay, dodging the oven, and the caught end screen.
- `main.ts` — copies `game/` and `screenshots/` to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` via the vendored make.fun library. It verifies the copy by reading back the entry point and every screenshot and fails loudly on a mismatch.
- `serve.ts` — tiny static server for local play.
- `shots.json` — the four screenshot scenes.

## Sound

All sound is synthesized WebAudio (gobble, jump, flap, corn pickup, hit, caught sting, win fanfare). No audio files.

## License

MIT. See `LICENSE`.
