// ---- game state: menu, day/night, spawning, interactions, trials, crates, saving, death and victory
const game = {
  state: 'menu', day: 0, t: 0, clock: 0, night: false, dusk: false, bossNight: false, spawnT: 0, bossT: -1, dawnT: 0,
  kills: 0, creative: false, seed: 0, diffKey: 'normal', repairs: {}, final: null, shake: 0, flash: 0, lmb: false,
  tickT: 0, boarT: 0, panelRender: null, tipStation: false, startedAt: 0, playTime: 0, interact: null,
};
const SAVE_KEY = 'lastflight.save.v1';

function setState(s) {
  game.state = s;
  $('inv').classList.toggle('hidden', s !== 'inv');
  $('panel').classList.toggle('hidden', s !== 'panel');
  $('mapscreen').classList.toggle('hidden', s !== 'map');
  $('pause').classList.toggle('hidden', s !== 'pause');
  $('btn-close').classList.toggle('hidden', !(s === 'inv' || s === 'panel' || s === 'map'));
  $('menu').classList.toggle('hidden', s !== 'menu');
  $('end').classList.toggle('hidden', s !== 'end');
  $('hud').classList.toggle('hidden', s === 'menu' || s === 'end');
  if (s !== 'play') { game.lmb = false; for (const k in keys) keys[k] = false; if (document.pointerLockElement) document.exitPointerLock(); }
  $('clicktoplay').classList.toggle('hidden', !(s === 'play' && !document.pointerLockElement && !game.noLock));
}
function closeOverlays() { invPick = -1; setState('play'); requestLock(); }
function requestLock() {
  if (game.noLock) return;
  try { const r = canvasEl.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* not available */ }
}

// ---------- new run / load ----------
function newRun(diffKey, creative, seedStr) {
  const seed = seedStr ? hashStr(seedStr) : (Math.random() * 1e9) >>> 0;
  startWorld(seed, diffKey, creative);
  const sp = world.spawn;
  player.pos.set(sp.x, groundAt(sp.x, sp.z) + 0.1, sp.z);
  // face the wreck's smoke
  player.yaw = Math.atan2(-(world.wreck.x - sp.x), -(world.wreck.z - sp.z));
  if (creative) { for (const [id, n] of [['sword5', 1], ['pick5', 1], ['axe5', 1], ['bow3', 1], ['arrow', 200], ['armor5', 1], ['grilled_meat', 20]]) invAdd(id, n); }
  banner('Day 1', 'Your plane went down. Find the wreck, then survive.', 5);
  after(6, () => toast('Tip: punch palm trees and rocks for wood and stone, then press Tab to craft'));
  after(12, () => toast('Follow the smoke to your plane wreck'));
  localStorage.removeItem(SAVE_KEY);
  begin();
}
function startWorld(seed, diffKey, creative) {
  cleanupFinal(); clearEnemies(); clearFx();
  clearWorld();
  DIFF = DIFFS[diffKey];
  Object.assign(game, { day: 0, t: 0, clock: 0, night: false, dusk: false, bossNight: false, spawnT: 3, bossT: -1, dawnT: 0, kills: 0, creative, seed, diffKey, repairs: {}, final: null, shake: 0, flash: 0, playTime: 0, tickT: 0, boarT: 0 });
  worldRoot.rotation.set(0, 0, 0); worldRoot.position.set(0, 0, 0);
  generateWorld(seed);
  resetPlayer();
  refreshPU();
  invChanged();
  for (const h of world.huts) h.campDay = -1;
  for (const c of world.caves) c.campDay = -1;
}
function begin() {
  setState('play');
  requestLock();
  audioInit();
}

function saveGame() {
  if (game.final || player.dead) return;
  const p = player;
  const data = {
    v: 1, seed: game.seed, diff: game.diffKey, creative: game.creative, day: game.day, t: game.t, clock: game.clock, kills: game.kills, playTime: game.playTime,
    repairs: game.repairs, tipStation: game.tipStation,
    player: { x: p.pos.x, y: p.pos.y, z: p.pos.z, yaw: p.yaw, hp: p.hp, st: p.st, hu: p.hu, inv: p.inv, sel: p.sel, armor: p.armor, pu: p.pu, coins: p.coins, hasMap: p.hasMap },
    dead: world.dead.filter(n => !n.alive).map(n => [n.id, Math.round(n.respawnAt - game.clock)]),
    crates: world.crates.filter(c => c.open).map(c => c.id),
    stones: world.stones.filter(s => s.used).map(s => s.id),
    sents: world.sents.filter(s => s.done).map(s => s.kind),
    altars: world.altars.filter(a => a.used).map(a => a.kind),
    stations: world.stations.map(s => [s.id, +s.x.toFixed(2), +s.y.toFixed(2), +s.z.toFixed(2), +s.ry.toFixed(3)]),
    seen: world.markers.map(m => (m.seen ? 1 : 0)).join(''),
  };
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch (e) { /* storage full or blocked */ }
}
function loadSave() { try { const s = localStorage.getItem(SAVE_KEY); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
function continueRun() {
  const d = loadSave();
  if (!d) return;
  startWorld(d.seed, d.diff, d.creative);
  Object.assign(game, { day: d.day, t: d.t, clock: d.clock, kills: d.kills, playTime: d.playTime || 0, repairs: d.repairs || {}, tipStation: !!d.tipStation });
  game.night = game.t >= DIFF.day; game.dusk = game.t >= DIFF.day - 30;
  const p = player, s = d.player;
  p.pos.set(s.x, s.y, s.z); p.yaw = s.yaw; p.inv = s.inv; p.sel = s.sel; p.armor = s.armor; p.pu = s.pu; p.coins = s.coins; p.hasMap = s.hasMap;
  recomputeStats();
  p.hp = Math.min(s.hp, p.maxHp); p.st = s.st; p.hu = s.hu;
  for (const [id, left] of d.dead) { const n = world.nodes[id]; if (n && n.alive) { killNodeQuiet(n); n.respawnAt = game.clock + left; } }
  for (const id of d.crates) { const c = world.crates[id]; if (c) openCrateVisual(c); }
  for (const id of d.stones) { const s2 = world.stones[id]; if (s2) { s2.used = true; } }
  for (const k of d.sents) { const a = world.sents.find(x => x.kind === k); if (a) a.done = true; }
  for (const k of d.altars || []) { const a = world.altars.find(x => x.kind === k); if (a) a.used = true; }
  for (const [id, x, y, z, ry] of d.stations) addStationAt(id, x, y, z, ry);
  if (d.seen) world.markers.forEach((m, i) => { m.seen = d.seen[i] === '1'; });
  if (REPAIRS.every(r => game.repairs[r.id])) showRepairedPlane();
  tintStones();
  refreshPU(); invChanged();
  banner('Day ' + (game.day + 1), 'Run continued', 3);
  begin();
}
function killNodeQuiet(n) { n.alive = false; world.pools[n.type].hide(n.idx); if (n.solid) world.solid.remove(n.solid); world.dead.push(n); }

// ---------- day and night ----------
const eliteChance = () => Math.min(0.3, 0.05 + 0.01 * game.day);
function updateDayNight(dt) {
  const D = DIFF.day, N = DIFF.night;
  game.t += dt;
  if (!game.dusk && game.t >= D - 30 && game.t < D) { game.dusk = true; toast('<b>Dusk.</b> Night falls in 30 seconds'); sfx('warn'); }
  if (!game.night && game.t >= D) startNight();
  if (game.t >= D + N) startDay();
  if (game.night) nightSpawns(dt);
  if (game.bossT > 0) { game.bossT -= dt; if (game.bossT <= 0) spawnNightBosses(); }
  if (game.dawnT > 0) {
    game.dawnT -= dt;
    if (game.dawnT <= 0) for (const e of enemies) if (e.alive && e.night && !e.boss && !e.sentinel) e.leaving = true;
  }
  updateSky(game.t, player.pos);
  setAmbience(clamp(1 - Math.abs(player.pos.y) / 30, 0.3, 1), game.night ? 1 : 0);
}
function startNight() {
  game.night = true;
  const n = game.day + 1;
  game.bossNight = n % DIFF.bossEvery === 0 || (game.day >= 8 && Math.random() < 0.15);
  player.windCharges = S.wind;
  banner('Night ' + n, game.bossNight ? 'The ground is shaking. Something big is coming.' : 'Survive until dawn', 3.5);
  sfx('horn');
  game.spawnT = 4;
  if (game.bossNight) game.bossT = 8;
}
function startDay() {
  game.day++; game.t = 0; game.night = false; game.dusk = false; game.bossNight = false; game.dawnT = 20;
  banner('Day ' + (game.day + 1), game.day === 1 ? 'You made it through the first night' : 'Dawn breaks', 3);
  sfx('dawn');
  tintStones();
  if (game.day === DIFF.trialBossDay) toast('Some trial stones now hum red: they can summon a boss');
  saveGame();
}
function spawnSpot(minR, maxR) {
  const fwd = player.yaw + Math.PI;
  for (let i = 0; i < 30; i++) {
    const a = Math.random() * TAU, r = grand(minR, maxR), x = player.pos.x + Math.sin(a) * r, z = player.pos.z + Math.cos(a) * r;
    if (i < 20 && Math.abs(angDiff(a, fwd)) < 1.25) continue;
    if (Math.hypot(x, z) > 290 || groundAt(x, z) < 0.6) continue;
    return { x, z };
  }
  return null;
}
function nightSpawns(dt) {
  game.spawnT -= dt;
  if (game.spawnT > 0) return;
  game.spawnT = 2;
  let cap = Math.min(120, DIFF.mobBase + 0.4 * DIFF.mobBase * game.day);
  if (game.bossNight) cap /= 3;
  let alive = 0;
  for (const e of enemies) if (e.alive && e.night && !e.boss) alive++;
  if (alive >= cap) return;
  const types = Object.keys(ENEMIES).filter(k => !ENEMIES[k].passive && ENEMIES[k].day <= game.day);
  const type = gpick(types);
  const n = type === 'sproutling' ? grandi(3, 5) : type === 'razorwing' ? 3 : 1;
  const spot = spawnSpot(45, 70);
  if (!spot) return;
  for (let i = 0; i < n && alive + i < cap + 2; i++) spawnEnemy(type, spot.x + grand(-3, 3), spot.z + grand(-3, 3), { night: true, elite: Math.random() < eliteChance() });
}
function spawnNightBosses() {
  const count = 1 + Math.floor(game.day / 12);
  for (let i = 0; i < count; i++) {
    const spot = spawnSpot(50, 65) || { x: player.pos.x + 50, z: player.pos.z };
    const type = gpick(Object.keys(BOSSES));
    spawnEnemy(type, spot.x, spot.z, { night: true });
    toast(`<b>${BOSSES[type].name}</b> has appeared`);
  }
  sfx('roar');
}

// ---------- island upkeep: day camps, boars, regrowth, landmarks ----------
function updateWorldTick(dt) {
  for (const s of world.smoke) {
    s.t = (s.t + dt * 0.06) % 1;
    const on = game.day < 3;
    s.m.visible = on;
    if (on) { s.m.position.y = 2 + s.t * 60; s.m.position.x = world.wreck.x + Math.sin(s.t * 6 + game.clock * 0.2) * s.t * 4; s.m.scale.setScalar(0.6 + s.t * 2.4); s.m.material.opacity = 0.55 * (1 - s.t); }
  }
  for (const f of world.flames) { const k = 1 + Math.sin(game.clock * 13 + f.position.x) * 0.12; f.scale.set(k, 1 + Math.sin(game.clock * 9) * 0.2, k); }
  game.tickT -= dt;
  if (game.tickT > 0) return;
  game.tickT = 0.5;
  const px = player.pos.x, pz = player.pos.z;
  for (const m of world.markers) if (!m.seen && Math.hypot(m.x - px, m.z - pz) < 70) m.seen = true;
  if (!game.night) {
    for (const list of [world.huts, world.caves]) for (const c of list) {
      if (c.campDay === game.day || Math.hypot(c.x - px, c.z - pz) > 60) continue;
      c.campDay = game.day;
      const types = Object.keys(ENEMIES).filter(k => !ENEMIES[k].passive && !ENEMIES[k].flying && ENEMIES[k].day <= game.day);
      const n = list === world.caves ? grandi(1, 2) : grandi(2, 3);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU, hx = Math.cos(a) * 4, hz = Math.sin(a) * 4;
        if (groundAt(c.x + hx, c.z + hz) < 0.5) continue;
        const e = spawnEnemy(gpick(types), c.x + hx, c.z + hz, { camp: c, elite: Math.random() < eliteChance() * 0.5 });
        e.homeX = hx; e.homeZ = hz;
      }
    }
  }
  game.boarT -= 0.5;
  if (game.boarT <= 0) {
    game.boarT = 5;
    if (enemies.filter(e => e.type === 'boar' && e.alive).length < 10) { const s = spawnSpot(60, 120); if (s) spawnEnemy('boar', s.x, s.z); }
  }
  for (let i = world.dead.length - 1; i >= 0; i--) {
    const n = world.dead[i];
    if (n.alive) { world.dead.splice(i, 1); continue; }
    if (game.clock >= n.respawnAt && Math.hypot(n.x - px, n.z - pz) > 25) { restoreNode(n); world.dead.splice(i, 1); }
  }
}

// ---------- interactions (E) ----------
function cratePrice(c) {
  const base = CRATES[c.kind].price;
  if (!base) return 0;
  return Math.ceil(base * (1 + Math.max(0, game.day - 3) / DIFF.priceK));
}
function findInteract() {
  const px = player.pos.x, pz = player.pos.z, fy = player.yaw + Math.PI;
  let best = null, bs = 1e9;
  const consider = (kind, ref, x, z, r) => {
    const d = Math.hypot(x - px, z - pz);
    if (d > r) return;
    const ang = Math.abs(angDiff(fy, Math.atan2(x - px, z - pz)));
    if (d > 1.6 && ang > 0.9) return;
    const score = d + ang * 2;
    if (score < bs) { bs = score; best = { kind, ref }; }
  };
  if (game.final) {
    const f = game.final;
    consider('flare', null, 0, -5.8, 2.6);
    return best;
  }
  for (const c of world.crates) if (!c.open) consider('crate', c, c.x, c.z, 2.8);
  for (const s of world.stones) if (!s.used) consider('stone', s, s.x, s.z, 3.2);
  for (const a of world.altars) if (!a.used && !a.active) consider('altar', a, a.x, a.z, 4.2);
  for (const a of world.sents) if (!a.done && !a.active) consider('sent', a, a.x, a.z, 4.2);
  for (const t of world.traders) consider('trader', t, t.x, t.z, 3);
  for (const st of world.stations) consider('station', st, st.x, st.z, 2.8);
  if (world.wreck) consider('plane', world.wreck, world.wreck.x, world.wreck.z, 11);
  return best;
}
function interactPrompt(it) {
  if (!it) return '';
  const r = it.ref;
  switch (it.kind) {
    case 'crate': {
      if (r.kind === 'cockpit') return '<b>E</b> Search the cockpit';
      const pr = cratePrice(r);
      return `<b>E</b> Open ${CRATES[r.kind].name}${pr ? ` (<span class="${player.coins >= pr ? '' : 'bad'}">${pr} coins</span>)` : ''}`;
    }
    case 'stone': return `<b>E</b> Start a trial${r.red && game.day >= DIFF.trialBossDay ? ' <span class="bad">(it hums red)</span>' : ''}`;
    case 'altar': return `<b>E</b> Summon ${BOSSES[r.kind].name}`;
    case 'sent': return `<b>E</b> Wake the ${SENTINELS[r.kind].name}`;
    case 'trader': return '<b>E</b> Trade';
    case 'station': return `<b>E</b> Craft at the ${STATIONS[r.id].toLowerCase()}`;
    case 'plane': return '<b>E</b> Repair the plane';
    case 'flare': { const cd = game.final.flareCd; return cd > 0 ? `Flare cannon reloading (${cd.toFixed(1)} s)` : '<b>E</b> Fire the flare cannon'; }
  }
  return '';
}
function doInteract() {
  const it = game.interact;
  if (!it) return;
  const r = it.ref;
  switch (it.kind) {
    case 'crate': openCrate(r); break;
    case 'stone': startTrial(r); break;
    case 'altar': {
      const e = spawnEnemy(r.kind, r.x + 6, r.z + 6, { elite: true, altar: r });
      r.active = e; banner(BOSSES[r.kind].name, 'Summoned at its altar', 2.5); sfx('roar');
      break;
    }
    case 'sent': {
      const e = spawnEnemy('sentinel', r.x, r.z + 7, { sentinel: r.kind, elite: true, altar: r });
      r.active = e; banner(SENTINELS[r.kind].name, `It guards the ${ITEMS[SENTINELS[r.kind].part].name.toLowerCase()}`, 3); sfx('roar');
      break;
    }
    case 'trader': openTrader(); break;
    case 'station': openInventory(); break;
    case 'plane': openPlane(); break;
    case 'flare': fireFlare(); break;
  }
}
function openCrateVisual(c) { c.open = true; world.cratePools[c.kind].hide(c.idx); if (c.solid) world.solid.remove(c.solid); }
function openCrate(c) {
  if (c.kind === 'cockpit') {
    openCrateVisual(c);
    player.hasMap = true;
    for (const m of world.markers) m.seen = true;
    give('rope', 3); give('grilled_meat', 2);
    banner('Flight map recovered', 'Every landmark is now on your map (M)', 4);
    sfx('open');
    return;
  }
  const pr = cratePrice(c);
  if (pr && player.coins < pr && !game.creative) { toast(`You need ${pr} coins`); sfx('deny'); return; }
  if (pr && !game.creative) player.coins -= pr;
  openCrateVisual(c);
  burst(c.x, c.y + 0.6, c.z, CRATE_LOOK[c.kind][0], 14, 4);
  sfx('open');
  gainPU(rollPU(CRATES[c.kind].odds));
}
function rollPU(odds) { const x = Math.random() * 100; return randomPU(x < odds[0] ? 0 : x < odds[0] + odds[1] ? 1 : 2); }
function randomPU(r) { return gpick(POWERUPS.filter(p => p.r === r)).id; }
function gainPU(id) {
  player.pu[id] = (player.pu[id] || 0) + 1;
  const hpBefore = player.maxHp;
  recomputeStats();
  if (player.maxHp > hpBefore) player.hp += player.maxHp - hpBefore;
  if (id === 'secondwind' && game.night) player.windCharges++;
  const p = PU[id];
  toast(`<b>${esc(p.name)}</b> ${RARITY[p.r].name.toLowerCase()}: ${esc(p.desc)}`, 'r' + p.r);
  sfx(p.r === 2 ? 'legendary' : p.r === 1 ? 'rare' : 'powerup');
  refreshPU();
}

// ---------- trials ----------
const trials = [];
function tintStones() {
  const c = new THREE.Color();
  for (const s of world.stones) {
    if (s.used) c.setRGB(0.35, 0.35, 0.4);
    else if (s.red && game.day >= DIFF.trialBossDay) c.setRGB(1.4, 0.55, 0.5);
    else c.setRGB(1, 1, 1);
    world.stonePool.tint(s.idx, c);
  }
}
function startTrial(s) {
  s.used = true;
  tintStones();
  const tr = { stone: s, left: 0 };
  trials.push(tr);
  sfx('trial');
  if (s.red && game.day >= DIFF.trialBossDay && Math.random() < 1) {
    const type = gpick(Object.keys(BOSSES));
    spawnEnemy(type, s.x + 7, s.z + 7, { trial: tr, elite: true });
    tr.left = 1;
    banner('Boss trial', `${BOSSES[type].name} answers the stone`, 3);
    return;
  }
  const types = Object.keys(ENEMIES).filter(k => !ENEMIES[k].passive && ENEMIES[k].day <= game.day);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + Math.random(), x = s.x + Math.cos(a) * 8, z = s.z + Math.sin(a) * 8;
    spawnEnemy(gpick(types), x, z, { trial: tr, elite: true });
    tr.left++;
  }
  banner('Trial', 'Defeat the three Overgrown', 2.5);
}
function trialKilled(e) {
  const tr = e.trial;
  tr.left--;
  if (tr.left > 0) return;
  trials.splice(trials.indexOf(tr), 1);
  addCoins(grandi(10, 30) * S.coin, tr.stone.x, tr.stone.y + 3.5, tr.stone.z);
  gainPU(rollPU(CRATES.supply.odds));
  banner('Trial cleared', '', 2);
}

// ---------- death and victory ----------
function playerDied() {
  player.dead = true;
  sfx('bossDie');
  localStorage.removeItem(SAVE_KEY);
  const fade = $('fade');
  fade.style.opacity = 0.85;
  setTimeout(() => {
    fade.style.opacity = 0;
    $('end-title').textContent = 'You did not make it';
    $('end-body').innerHTML = `You survived until day ${game.day + 1} on ${DIFF.name}.<br>${game.kills} creatures defeated &middot; ${REPAIRS.filter(r => game.repairs[r.id]).length}/8 plane repairs<br>Time played: ${fmtTime(game.playTime)}`;
    setState('end');
  }, 1300);
}
function victory() {
  localStorage.removeItem(SAVE_KEY);
  $('end-title').textContent = 'You flew out';
  $('end-body').innerHTML = `The storm broke and the island fell away behind you.<br>Escaped on day ${game.day + 1} on ${DIFF.name}${game.creative ? ' (creative)' : ''}.<br>${game.kills} creatures defeated &middot; time played ${fmtTime(game.playTime)}`;
  setState('end');
}
const fmtTime = s => Math.floor(s / 3600) + 'h ' + String(Math.floor((s % 3600) / 60)).padStart(2, '0') + 'm ' + String(Math.floor(s % 60)).padStart(2, '0') + 's';

function openInventory() { invPick = -1; setState('inv'); renderInv(); }
function openMap() { setState('map'); drawBigMap(); }

// ---------- main loop ----------
let lastT = performance.now(), menuAng = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  if (game.state === 'play' && !player.dead) simulate(dt);
  else if (game.state === 'menu') {
    menuAng += dt * 0.05;
    const r = 120;
    camera.position.set(Math.cos(menuAng) * r, 55, Math.sin(menuAng) * r);
    camera.lookAt(0, 8, 0);
    camera.rotation.order = 'YXZ';
    updateSky(DIFF.day * 0.35, camera.position);
    updateClouds(dt);
    viewRoot.visible = false;
  }
  if (game.state !== 'menu') viewRoot.visible = !player.dead;
  if (game.state !== 'menu' && game.state !== 'end') updateHud(game.state === 'play' ? dt : 0);
  updateParticles(dt);
  render();
}

function simulate(dt) {
  game.clock += dt; game.playTime += dt;
    if (game.final) updateFinal(dt); else updateDayNight(dt);
    updatePlayer(dt);
    updateAttack(dt);
    updateEnemies(dt);
    updateEffects(dt);
    if (!game.final) updateWorldTick(dt);
    game.interact = findInteract();
    setPrompt(interactPrompt(game.interact));
    updateCamera(dt);
    updateClouds(dt, !!game.final);
}
// advance the game by a number of seconds without rendering (used by automated playtests)
function stepSim(sec, dt = 1 / 30) { for (let t = 0; t < sec; t += dt) if (game.state === 'play' && !player.dead) simulate(dt); updateHud(0); updateParticles(dt); render(); }
