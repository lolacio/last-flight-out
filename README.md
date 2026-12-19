# Last Flight Out

[![Play in your browser](https://img.shields.io/badge/%E2%96%B6%20PLAY-in%20your%20browser-F28C28?style=for-the-badge)](https://lolacio.github.io/last-flight-out/LastFlight.html?v=3) [![Download the game](https://img.shields.io/badge/%E2%AC%87%20DOWNLOAD-LastFlight.html-2E3A59?style=for-the-badge)](https://github.com/lolacio/last-flight-out/releases/latest/download/LastFlight.html)

An original first-person survival roguelike that runs in the browser. Survive the days and nights on a low-poly island, gather and craft, beat the bosses and sentinels, repair your crashed plane, then fight the Squall on its wings.

## Play
Click **Play** above to play in your browser, or **Download** to get `LastFlight.html` and double-click it to play offline in Chrome or Edge. It is one self-contained file and needs no install.

iPad and phones: drag the circle on the left to walk, drag anywhere on the right to look, tap **Run** to toggle running, hold **Hit** to attack (drag off it to aim), **Jump**, **Use**, and tap a hotbar slot to hold it. Double-tap an inventory item to use it.

Keyboard: WASD move, mouse look, left click attack or harvest (hold it to draw a bow), Space jump, Shift sprint, E interact, Tab inventory, M map, 1-8 hotbar.

## Build
Sources live in `src/`. `build.mjs` joins them with Three.js (`vendor/`, MIT licence) into `LastFlight.html`:

```
node build.mjs
node serve.mjs   # http://127.0.0.1:8391
```
