# Astral Tide — a survey voyage in the Veyra Sector

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Erwinsays12/makefun-space-exploration-game/rank.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Erwinsays12/makefun-space-exploration-game/reward.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)

An original 2D space exploration game built for the [make.fun best space exploration game bounty](https://make.fun/c/best-space-exploration-game-20261204-1200). Pilot the survey skiff **SS Kestrel** across the Veyra Sector: scan six worlds, a derelict ark and a singing anomaly, then bring the charts home to Port Meridian before the tanks run dry.

## How to play

- **WASD / arrows** — thrust (the ship drifts; you steer a drift, not a car)
- **Shift** — boost (burns fuel fast)
- **Click** — set a course; the autopilot flies there
- **E / Space** — scan pulse: reveals what the nearest world hides
- **F** — survey a world in range (hold still inside the ring) or dock at the station
- **P** — pause · **M** — mute · **R** — fly again

## The voyage

- **Fuel is the decision.** Every burn buys distance; every survey buys data. Docking at Port Meridian refuels and repairs — at the cost of data. Skimming the gas giant Zephyrus scoops free fuel, but its radiation eats the hull. The star Solara cooks anything that flies too close.
- **Six sites worth reaching.** Volcanic Pyrrhos, ocean Thalassa with its first biosigns, ice world Glacies, the derelict Hollow Ark (its old charts halve your scan cooldown), and the anomaly called The Choir — a signal with grammar.
- **Discoveries change the next move.** Surveys can trigger eruptions, ice storms and feedback surges. The discovery log records everything found, with the mission clock.
- **Win** by surveying all six sites and returning to Port Meridian. **Lose** the hull — or run dry, adrift, with nowhere to go.

## Play it

Serve `game/` with any static HTTP server and open `game/index.html` in desktop Chrome. No build step, no network requests — every sound is synthesised with WebAudio and every sprite is drawn in code.

## Layout

- `game/index.html` — the page
- `game/src/config.js` — sector, sites and tuning
- `game/src/random.js` — seeded randomness
- `game/src/world.js` — sector generation, asteroids, camera
- `game/src/ship.js` — thrust physics, fuel, hull
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesised sounds
- `game/src/log.js` — the discovery log
- `game/src/render.js` — all drawing: sector, ship, HUD, minimap, screens
- `game/src/game.js` — states, scan, survey, dock, win/lose
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=start|play|survey|end`)
- `game/src/main.js` — bootstrap and game loop
- `main.ts` — the make.fun entrypoint: copies `game/` and `screenshots/` to `/output` and writes the dossier
