# Last Flight Out

[![Play Last Flight Out](https://img.shields.io/badge/%E2%96%B6%20PLAY%20NOW-in%20your%20browser-F28C28?style=for-the-badge)](https://claude.ai/artifact/LZ9Z6bDLZ7fD7ukro5J7JH)

An original first-person survival roguelike that runs in the browser. Survive the days and nights on a low-poly island, gather and craft, beat the bosses and sentinels, repair your crashed plane, then fight the Squall on its wings.

## Play
Click **Play now** above to play in your browser (sign in to Claude with the account that owns the game). Or download `LastFlight.html` and open it in Chrome or Edge. It is one self-contained file and needs no install.

Controls: WASD move, mouse look, left click attack or harvest (hold it to draw a bow), Space jump, Shift sprint, E interact, Tab inventory, M map, 1-8 hotbar.

## Build
Sources live in `src/`. `build.mjs` joins them with Three.js (`vendor/`, MIT licence) into `LastFlight.html`:

```
node build.mjs
node serve.mjs   # http://127.0.0.1:8391
```
