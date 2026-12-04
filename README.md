# Veyl Reach — a deep-space survey expedition

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/zenryumaken/veyl-reach/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/zenryumaken/veyl-reach/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Pilot the survey ship **SSV Kestrel** across a procedurally seeded star
system. Eight sites are worth reaching — a rust-red world, a fuel cache, a
silent derelict, a banded gas giant, an ice moon, a singing anomaly, an
ancient comet, and a hidden vault the artifact reveals. Fly close, hold **E**
to scan, and log what you find. Fuel and a five-minute mission clock make
every route a decision; the asteroid belt and the star's solar flares make
every route a risk. Survey all eight sites to complete the mission.

## How to run

```sh
node serve.ts
# open http://localhost:8080
```

Static files only — no build step, no network requests, no libraries.
Node 22 for `main.ts` (the make.fun entrypoint) and `serve.ts`.

## Controls

- **WASD / arrow keys** — thrust (with drift; there is no brake)
- **Hold mouse** — steer and burn toward the cursor
- **Hold E** (or hold the on-screen SCAN button) — scan a site in range
- **Click empty space** — set a nav marker
- **P** — pause / resume · **M** — mute · **R** — restart · **Enter** — launch

## Rules in brief

- Fuel drains while thrusting; fuel caches (+35) and the ice moon (+25)
  extend your range. Scanning costs a little fuel but works on empty tanks.
- The star pulls you in and flares on a cycle — keep clear when warned.
- Asteroid hits cost 12 hull. Hull at zero, fuel spent adrift, or the clock
  at zero ends the mission; surveying all eight sites completes it.
- The system is deterministic from `?seed=` (default 7): same seed, same
  map, same belt, same stars.

## Screenshots

Staged deterministically with `?shot=cover|title|scan|complete&seed=7`
(see `shots.json`). Every screenshot is a real render of this code.

## Files

- `game/index.html` + `game/src/` — the game (config, random, input,
  audio, world, render, shots, main; one clear job per file)
- `main.ts` — copies `game/` + `screenshots/` to `/output` and writes
  `dossier.json` with `buildDossier` from `vendor/makefun-game.ts`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `screenshots/` — the four judged screenshots, 1280×720 JPEG

Original game, art, names and sounds — nothing copied from a commercial game.

---

<sub>Entered on [make.fun](https://make.fun/?ref=eeggzeyh&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
