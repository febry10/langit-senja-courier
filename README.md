[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/febry10/langit-senja-courier/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/febry10/langit-senja-courier/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

# Langit Senja — Island Courier

A dusk island-courier flight game, built for the [make.fun best flight game bounty](https://make.fun/bounty/best-flight-game-20261219-1200). Fly a small prop plane through glowing rings over an island archipelago at sunset, deliver three parcels, and bring her home to the runway before the light — and the fuel — runs out.

## Play

Serve `game/` with any static server and open it in desktop Chrome:

```sh
node serve.ts
# open http://localhost:8080
```

- **◀ ▶ / A D** bank · **▲ ▼** climb / dive · **W / S** throttle · **P** pause · **R** restart · **M** mute
- Mouse steers too — hold the left button to boost the throttle.
- Thread all 18 rings (the pink ones are parcel deliveries), watch the fuel gauge, and land slow and lined up on the runway on Pulau Rumah. Near misses pay a little; a missed ring is lost for good.

## How it is built

Plain JavaScript and Canvas 2D — no libraries, no build step, no network requests. The world is seeded, so the same seed always builds the same archipelago. Sounds are synthesised with WebAudio (engine, wind, ring chimes).

- `game/src/config.js` — tuning numbers and the dusk palette
- `game/src/world.js` — the seeded archipelago, rings, runway and clouds
- `game/src/flight.js` — the arcade flight model (bank, pitch, throttle, fuel)
- `game/src/game.js` — the mission state machine: rings, deliveries, crashes, landing
- `game/src/render.js` — the chase-view renderer: sky, sea, islands, rings, plane
- `game/src/hud.js` — HUD and screens (altitude, speed, heading, rings, fuel)
- `game/src/audio.js` — synthesised engine, wind and chimes
- `game/src/input.js` — keyboard and mouse input
- `game/src/shots.js` — the autopilot and the staged screenshot scenes
- `game/src/main.js` — boot and the fixed-step game loop

Screenshots are deterministic staged renders of the real game (`?shot=start|play|approach|end&seed=1`, see `shots.json`).

## Hand-in

`main.ts` copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with the vendored make.fun library (`vendor/makefun-game.ts`, unchanged from the kit).

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed.
