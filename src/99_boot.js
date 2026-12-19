// ---- start-up: menu wiring, keyboard and mouse input, first frame
let menuDiff = 'normal', menuMode = 'survival';
// close button and tapping outside a window close the inventory, map and trader panels
$('btn-close').onclick = () => closeOverlays();
for (const id of ['inv', 'panel', 'mapscreen']) $(id).addEventListener('click', ev => { if (ev.target === $(id)) closeOverlays(); });
// look speed slider (main menu and pause menu), remembered on this device
function showSens() {
  for (const r of document.querySelectorAll('.sens')) r.value = settings.sens;
  for (const v of document.querySelectorAll('.sens-val')) v.textContent = settings.sens.toFixed(1) + 'x';
}
for (const r of document.querySelectorAll('.sens')) r.addEventListener('input', () => {
  settings.sens = clamp(+r.value || 1, 0.2, 3);
  saveSettings(); showSens();
});
showSens();
for (const seg of ['seg-diff', 'seg-mode']) {
  $(seg).addEventListener('click', ev => {
    const b = ev.target.closest('button');
    if (!b) return;
    for (const x of $(seg).children) x.classList.toggle('on', x === b);
    if (seg === 'seg-diff') menuDiff = b.dataset.v; else menuMode = b.dataset.v;
  });
}
function refreshContinue() {
  const d = loadSave();
  $('btn-continue').classList.toggle('hidden', !d);
  if (d) $('btn-continue').textContent = `Continue run (day ${d.day + 1}, ${DIFFS[d.diff].name}${d.creative ? ', creative' : ''})`;
}
function toMenu() {
  cleanupFinal(); clearEnemies(); clearFx();
  player.dead = false;
  setState('menu');
  refreshContinue();
}
$('btn-new').onclick = () => { audioInit(); newRun(menuDiff, menuMode === 'creative', $('seed').value.trim()); };
$('btn-continue').onclick = () => { audioInit(); continueRun(); };
$('btn-resume').onclick = () => closeOverlays();
$('btn-save-quit').onclick = () => { saveGame(); toMenu(); };
$('btn-end').onclick = () => toMenu();
$('clicktoplay').onclick = () => requestLock();

document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === canvasEl;
  if (!locked && game.state === 'play' && !game.noLock && !player.dead) setState('pause');
  $('clicktoplay').classList.toggle('hidden', !(game.state === 'play' && !locked && !game.noLock));
});
document.addEventListener('pointerlockerror', () => {
  if (game.noLock) return;
  game.noLock = true;
  $('clicktoplay').classList.add('hidden');
  toast('Mouse lock is not available here: hold the right mouse button to look, or use the arrow keys');
});
addEventListener('mousemove', ev => {
  if (game.state !== 'play') return;
  if (document.pointerLockElement === canvasEl || (game.noLock && game.rmb)) {
    const sens = 0.0022 * settings.sens;
    player.yaw -= ev.movementX * sens;
    player.pitch = clamp(player.pitch - ev.movementY * sens, -1.5, 1.5);
  }
});
canvasEl.addEventListener('mousedown', ev => {
  audioInit();
  if (game.state !== 'play') return;
  if (!document.pointerLockElement && !game.noLock) { requestLock(); return; }
  if (ev.button === 0) {
    game.lmb = true;
    const it = ITEMS[heldId()];
    if (it && it.kind === 'station') placeStation(player.sel);
  }
  if (ev.button === 2) game.rmb = true;
});
addEventListener('mouseup', ev => { if (ev.button === 0) game.lmb = false; if (ev.button === 2) game.rmb = false; });
canvasEl.addEventListener('contextmenu', ev => ev.preventDefault());
addEventListener('wheel', ev => {
  if (game.state !== 'play') return;
  player.sel = (player.sel + (ev.deltaY > 0 ? 1 : 7)) % 8;
  invChanged();
}, { passive: true });
addEventListener('keydown', ev => {
  const c = ev.code;
  if (c === 'Tab' || c === 'Space') ev.preventDefault();
  if (game.state === 'play') {
    keys[c] = true;
    if (c === 'Space') player.jumpBuf = 0.15;
    if (c.startsWith('Digit')) { const n = +c.slice(5); if (n >= 1 && n <= 8) { player.sel = n - 1; invChanged(); } }
    if (c === 'KeyE' && !ev.repeat) doInteract();
    if ((c === 'Tab' || c === 'KeyI') && !ev.repeat && !player.dead) openInventory();
    if (c === 'KeyM' && !ev.repeat && !game.final) openMap();
    if (c === 'Escape' && game.noLock) setState('pause');
  } else if (ev.repeat) {
    return;
  } else if (game.state === 'inv') { if (c === 'Tab' || c === 'KeyI' || c === 'Escape' || c === 'KeyE') closeOverlays(); }
  else if (game.state === 'panel') { if (c === 'Escape' || c === 'KeyE') closeOverlays(); }
  else if (game.state === 'map') { if (c === 'KeyM' || c === 'Escape') closeOverlays(); }
  else if (game.state === 'pause') { if (c === 'Escape') closeOverlays(); }
});
addEventListener('keyup', ev => { keys[ev.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; game.lmb = false; game.rmb = false; });
addEventListener('beforeunload', () => { if (game.state !== 'menu' && game.state !== 'end' && !game.final) saveGame(); });

// island behind the menu
startWorld(hashStr('last-flight-menu'), 'normal', false);
setState('menu');
refreshContinue();
requestAnimationFrame(frame);

// online copies check for a newer build and switch to it while still on the menu, so no progress is lost
function checkForUpdate() {
  if (!/^https?:$/.test(location.protocol)) return;
  fetch('version.txt?t=' + Date.now(), { cache: 'no-store' })
    .then(r => (r.ok ? r.text() : ''))
    .then(v => {
      v = v.trim();
      if (/^\d{14}$/.test(v) && v > BUILD_ID && game.state === 'menu') location.replace('LastFlight.html?v=' + v);
    })
    .catch(() => {});
}
checkForUpdate();
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkForUpdate(); });
// handle for debugging and automated playtests
window.__lf = { game, player, world, enemies, S, spawnEnemy, give, gainPU, ITEMS, startFinal, newRun, killEnemy, invAdd, invChanged, recomputeStats, saveGame, stepSim, AI, world, BOSSES };
