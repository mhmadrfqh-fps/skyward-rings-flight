# Skyward Rings

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
![rank](https://make.fun/badge/best-flight-game-20261219-1200/mhmadrfqh-fps/skyward-rings-flight/rank.svg)
![reward](https://make.fun/badge/best-flight-game-20261219-1200/mhmadrfqh-fps/skyward-rings-flight/reward.svg)

A small-plane sortie game for the [make.fun best flight game bounty](https://make.fun/bounty/best-flight-game-20261219-1200).
Thread the amber rings over a river valley, drop a supply crate into the target,
then grease a precision landing on runway 36 — watching fuel, hull and airspeed
the whole way. Each completed circuit starts a harder one.

## Play

Serve the `game/` folder with any static file server and open `index.html`
in a desktop browser. No build step, no network requests: every script,
style and sound is local or generated in the browser.

- **W / S** or **Shift / Ctrl** — throttle
- **Arrow keys / A, D** — climb, dive, bank (banking turns the plane)
- **Hold the mouse** — steer toward the pointer
- **SPACE / F** — drop the delivery crate
- **P** pause · **M** sound on/off · **R** restart

Steep banks bleed speed and lift; fly too slowly and the wing stalls.
Hard arrivals damage the hull, an empty tank means gliding home, and a
gentle centred touchdown earns the biggest landing bonus.

## Layout

- `game/index.html` — page shell; `game/css/hud.css` — full-window canvas styling
- `game/js/main.js` — game loop, scene composition, objective guide
- `game/js/flight-model.js` — throttle/lift/turn physics, fuel, damage, landings
- `game/js/terrain.js` — sky, valley, river, runway and ring gates (pseudo-3D)
- `game/js/aircraft.js` — the chase-view monoplane and its shadow
- `game/js/hud.js` — ALT/SPD tapes, heading compass, gauges, minimap, overlays
- `game/js/missions.js` — ring courses, delivery drop, landing, scoring
- `game/js/input.js` — keyboard and mouse controls
- `game/js/audio.js` — procedural WebAudio engine hum, chimes and thuds
- `main.ts` — copies `game/` and `screenshots/` to the output and writes the dossier

## License

MIT — see `LICENSE`.
