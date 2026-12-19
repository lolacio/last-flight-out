# Last Flight Out

[![Download the game](https://img.shields.io/badge/%E2%AC%87%20DOWNLOAD%20GAME-LastFlight.html-F28C28?style=for-the-badge)](https://github.com/lolacio/last-flight-out/releases/latest/download/LastFlight.html)

An original first-person survival roguelike that runs in the browser. Survive the days and nights on a low-poly island, gather and craft, beat the bosses and sentinels, repair your crashed plane, then fight the Squall on its wings.

## Play
Click **Download game** above, then double-click `LastFlight.html` to play in Chrome or Edge. It is one self-contained file and needs no install.

Controls: WASD move, mouse look, left click attack or harvest (hold it to draw a bow), Space jump, Shift sprint, E interact, Tab inventory, M map, 1-8 hotbar.

## Build
Sources live in `src/`. `build.mjs` joins them with Three.js (`vendor/`, MIT licence) into `LastFlight.html`:

```
node build.mjs
node serve.mjs   # http://127.0.0.1:8391
```
