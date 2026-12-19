# Last Flight Out

An original first-person survival roguelike that runs in the browser. Survive the days and nights on a low-poly island, gather and craft, beat the bosses and sentinels, repair your crashed plane, then fight the Squall on its wings.

## Play
Open `LastFlight.html` in Chrome or Edge. It is one self-contained file and needs no install.

Controls: WASD move, mouse look, left click attack or harvest, right click aim the bow, Space jump, Shift sprint, E interact, Tab inventory, M map, 1-8 hotbar.

## Build
Sources live in `src/`. `build.mjs` joins them with Three.js (`vendor/`, MIT licence) into `LastFlight.html`:

```
node build.mjs
node serve.mjs   # http://127.0.0.1:8391
```
