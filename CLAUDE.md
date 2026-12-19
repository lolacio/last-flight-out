# Last Flight Out (working title)

Original first-person survival roguelike in the browser: survive days and nights on an island, gather, craft, beat bosses and sentinels, repair your crashed plane, then beat the Squall on top of the flying plane.

- Design doc: https://claude.ai/artifact/LEMcvqtxBFgKY77dhWKZVL (all numbers come from there)
- Originality rule: the genre and structure are borrowed from Muck, but nothing else is. Keep every name, enemy, boss, item, model, UI, sound and colour our own. No 1:1 renames of Muck content.

## Build and run
- Source is `src/NN_*.js` plus `src/00_head.html` and `src/style.css`. `build.mjs` joins them in filename order into one IIFE with Three.js r180 (`vendor/three.cjs`) inlined, runs `node --check`, and writes `LastFlight.html` (one self-contained file).
- Build from this folder: `..\tools\node\node.exe build.mjs`
- Serve: `..\tools\node\node.exe serve.mjs` serves http://127.0.0.1:8391 (the `lastflight` entry in `..\.claude\launch.json`).
- All modules share one scope, so watch for duplicate top-level names. In particular, never name a local `S`, because that is the player stats object.

## Testing
- `window.__lf` exposes game state plus helpers. `__lf.stepSim(seconds)` advances the simulation synchronously, which also works when the browser pane is hidden and requestAnimationFrame is throttled.
- When pointer lock is unavailable (the in-app browser), the game sets `game.noLock`: hold the right mouse button to look around, or use the arrow keys.

## Touch controls
- `src/12_touch.js`: Roblox-style thumbstick (left 45% of the screen), drag-to-look on the right, Hit/Jump/Run/Use and Bag/Map/Pause buttons. It turns on with the first touch or a coarse pointer, and sets `game.noLock`. Movement reads `touch.f/s/run` in `updatePlayer`.

## Not built yet (later)
- Co-op and Versus mode, and the per-player material and HP scaling (the code assumes 1 player).
- Passive power-up damage (blades, fireflies, drones, burn) scales by +15% per day, which is our own addition to the doc's base numbers.

## Hosting
- Public repo https://github.com/lolacio/last-flight-out (made public at the user's request on 2026-12-19). GitHub Pages serves https://lolacio.github.io/last-flight-out/LastFlight.html from main.
- To update the live game: rebuild, commit, `git push`. Also replace the release asset: `gh release upload v0.1 LastFlight.html --clobber`.
- Auto-update: each build stamps `BUILD_ID` and writes `version.txt`. `index.html` and the game's menu fetch `version.txt` fresh and jump to `LastFlight.html?v=<newest>`, which gets around GitHub Pages' 10-minute cache. Always commit `version.txt` with the build.
- Commits use the GitHub noreply email (set in this repo's git config) so the user's personal email stays out of the public history.
