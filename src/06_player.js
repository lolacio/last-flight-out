// ---- player: movement and collision, survival stats, inventory, power-up stats, view model
const keys = {};
const EYE_H = 1.62, PR = 0.38, GRAV = 24, REACH = 3.3;
const player = { pos: new V3(), vel: new V3(), inv: [], pu: {} };
const S = {};
const pstack = id => player.pu[id] || 0;
const chance = (x, n) => 1 - Math.pow(1 - x, n);

function resetPlayer() {
  Object.assign(player, {
    pos: new V3(), vel: new V3(), yaw: 0, pitch: 0, onGround: false, coyote: 0, jumpBuf: 0,
    hp: 100, maxHp: 100, st: 100, hu: 100, lastHurt: -99, stPause: 0, sprinting: false, sprintT: 0, exhausted: false, waterT: 0, dead: false,
    inv: new Array(32).fill(null), sel: 0, armor: null, pu: {}, coins: 0,
    swingT: 1, swingCd: 0, pendingHit: -1, drawing: false, draw: 0, hits: 0, windCharges: 0, bobT: 0, hurtFlash: 0, slowT: 0, invulnT: 0, eatCd: 0, eatT: 0,
    hasMap: false, pull: null,
  });
  recomputeStats();
}

function recomputeStats() {
  const n = pstack;
  Object.assign(S, {
    melee: 1 + 0.08 * n('whetstone'), speed: 1 + 0.06 * n('boots'), maxHp: 100 + 15 * n('canteen'), hunger: Math.pow(0.88, n('trailmix')),
    crit: chance(0.05, n('feather')), gather: 1 + 0.2 * n('toolbelt'), compass: n('compass') ? 40 + 20 * (n('compass') - 1) : 0,
    guard: chance(0.04, n('gloves')), ranged: 1 + 0.1 * n('sling'), jump: 1 + 0.12 * n('insoles'), fireflies: n('firefly'), atk: 1 + 0.08 * n('thermos'),
    leech: 2 * n('sharktooth'), burn: chance(0.1, n('flare')), net: n('cargonet') ? chance(0.15, n('cargonet')) : 0, scarf: n('scarf') ? 2 + n('scarf') : 0,
    reflect: 0.2 * n('coral'), coin: 1 + 0.2 * n('mapscrap'), echo: 0.3 * n('echo'), wind: n('secondwind'), revive: n('blackbox'),
    volcano: 0.4 * n('volcano'), twin: n('twin'), blades: n('propblades') ? 1 + n('propblades') : 0, drones: n('drone'),
    armor: player.armor ? ITEMS[player.armor].armor : 0,
  });
  player.maxHp = S.maxHp;
  if (player.hp > player.maxHp) player.hp = player.maxHp;
}
const twinMult = () => (S.twin && player.hp > 0.8 * player.maxHp ? 1 + 0.25 * S.twin : 1);
// passive power-up damage grows a little each day so it stays useful
const passiveScale = () => 1 + 0.15 * game.day;

// ---------- inventory ----------
const heldId = () => (player.inv[player.sel] ? player.inv[player.sel].id : null);
function invCount(id) { let c = 0; for (const s of player.inv) if (s && s.id === id) c += s.n; return c; }
function mealCount() { let c = 0; for (const s of player.inv) if (s && ITEMS[s.id].meal) c += s.n; return c; }
function invAdd(id, n) {
  const it = ITEMS[id];
  for (const s of player.inv) if (s && s.id === id && s.n < it.stack) { const k = Math.min(n, it.stack - s.n); s.n += k; n -= k; if (!n) return 0; }
  for (let i = 0; i < player.inv.length; i++) if (!player.inv[i]) { const k = Math.min(n, it.stack); player.inv[i] = { id, n: k }; n -= k; if (!n) return 0; }
  return n;
}
function invTake(id, n) {
  for (let i = player.inv.length - 1; i >= 0 && n > 0; i--) {
    const s = player.inv[i];
    if (s && s.id === id) { const k = Math.min(n, s.n); s.n -= k; n -= k; if (!s.n) player.inv[i] = null; }
  }
  invChanged();
}
function takeMeals(n) {
  for (let i = player.inv.length - 1; i >= 0 && n > 0; i--) {
    const s = player.inv[i];
    if (s && ITEMS[s.id].meal) { const k = Math.min(n, s.n); s.n -= k; n -= k; if (!s.n) player.inv[i] = null; }
  }
  invChanged();
}
function addCoins(n, x, y, z) {
  n = Math.max(1, Math.round(n));
  player.coins += n;
  if (x !== undefined) dmgNum(x, y, z, '+' + n, 'coin');
  sfx('coin');
}
// give items to the player; anything that does not fit is dropped as a pickup
function give(id, n, quiet) {
  if (n <= 0) return;
  if (id === 'coins') { addCoins(n); return; }
  const left = invAdd(id, n);
  if (n - left > 0 && !quiet) pickupToast(id, n - left);
  if (left > 0) { spawnPickup(id, left, player.pos.x, player.pos.y + 0.5, player.pos.z); toast('Your pack is full'); }
  invChanged();
}

// ---------- ground and collision ----------
function floorAt(x, z, feet) {
  if (game.final) { const d = deckAt(x, z); return d === null ? -1e9 : d; }
  let h = groundAt(x, z);
  for (const s of world.solid.query(x, z, PR * 0.6)) if (s.top > h && feet >= s.top - 0.55) h = s.top;
  return h;
}
function pushOut(p, feet, rad) {
  if (game.final) return;
  for (const s of world.solid.query(p.x, p.z, rad)) {
    if (feet >= s.top - 0.55) continue;
    const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz), min = s.rad + rad;
    if (d >= min) continue;
    if (d < 1e-4) { p.x += min; continue; }
    p.x = s.x + (dx / d) * min; p.z = s.z + (dz / d) * min;
  }
}

function updatePlayer(dt) {
  const p = player;
  if (p.dead) return;
  const creative = game.creative;
  const lookX = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0), lookY = (keys.ArrowDown ? 1 : 0) - (keys.ArrowUp ? 1 : 0);
  if (lookX || lookY) { p.yaw -= lookX * 2.2 * settings.sens * dt; p.pitch = clamp(p.pitch - lookY * 1.8 * settings.sens * dt, -1.5, 1.5); }
  let f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  if (touch.active) { f += touch.f; s += touch.s; }
  const moving = Math.abs(f) > 0.05 || Math.abs(s) > 0.05;
  const push = Math.min(1, Math.hypot(f, s)); // a half-pushed thumbstick walks slower
  const swim = !game.final && p.pos.y < -1.05;

  // sprint and stamina
  let sprint = (keys.ShiftLeft || keys.ShiftRight || touch.run) && moving && f >= -0.3 && !swim && !p.exhausted && !p.drawing;
  if (sprint) {
    p.sprintT += dt;
    if (!creative && !(S.scarf && p.sprintT < S.scarf)) p.st -= 12 * dt;
    p.stPause = 0.6;
    if (p.st <= 0) { p.st = 0; p.exhausted = true; sprint = false; }
  } else p.sprintT = 0;
  p.stPause -= dt;
  if (p.stPause <= 0 && (p.hu > 0 || creative)) p.st = Math.min(100, p.st + 30 * dt);
  if (p.exhausted && p.st > 25) p.exhausted = false;
  p.sprinting = sprint;

  let speed = (sprint ? 9 : 5) * S.speed * twinMult();
  if (p.slowT > 0) speed *= 0.7;
  if (swim) speed *= 0.62;
  if (p.drawing) speed *= 0.6;
  if (creative && sprint) speed *= 1.8;
  const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
  let wx = -sy * f + cy * s, wz = -cy * f - sy * s;
  const wl = Math.hypot(wx, wz);
  if (wl > 0) { const sp = speed * (sprint ? 1 : Math.max(0.35, push)); wx = (wx / wl) * sp; wz = (wz / wl) * sp; }
  const k = 1 - Math.exp(-(p.onGround || swim ? 14 : 2.5) * dt);
  p.vel.x += (wx - p.vel.x) * k;
  p.vel.z += (wz - p.vel.z) * k;
  if (p.pull) { // dragged by a tongue
    p.pull.t -= dt;
    const dx = p.pull.x - p.pos.x, dz = p.pull.z - p.pos.z, d = Math.hypot(dx, dz);
    if (p.pull.t <= 0 || d < 3.5) p.pull = null;
    else { p.vel.x = (dx / d) * 16; p.vel.z = (dz / d) * 16; }
  }

  // jump, gravity, swimming
  p.jumpBuf -= dt;
  if (p.jumpBuf > 0 && (p.onGround || p.coyote > 0) && !swim) {
    p.vel.y = Math.sqrt(2 * GRAV * 1.6 * S.jump);
    if (!creative) { p.st = Math.max(0, p.st - 8); p.stPause = 0.6; }
    p.onGround = false; p.jumpBuf = 0; p.coyote = 0;
    sfx('jump');
  }
  if (swim) {
    p.vel.y += ((-1.25 - p.pos.y) * 7 - p.vel.y * 2.5) * dt;
    if (keys.Space) p.vel.y = Math.max(p.vel.y, 2.2);
  } else p.vel.y -= GRAV * dt;

  p.pos.x += p.vel.x * dt;
  p.pos.z += p.vel.z * dt;
  pushOut(p.pos, p.pos.y, PR);
  if (!game.final) { const r = Math.hypot(p.pos.x, p.pos.z); if (r > 300) { p.pos.x *= 300 / r; p.pos.z *= 300 / r; } }
  p.pos.y += p.vel.y * dt;
  const fl = floorAt(p.pos.x, p.pos.z, p.pos.y);
  if (p.pos.y <= fl) {
    if (!p.onGround && p.vel.y < -6) sfx('land');
    p.pos.y = fl; if (p.vel.y < 0) p.vel.y = 0; p.onGround = true; p.coyote = 0.12;
  } else if (p.onGround && p.vel.y <= 0 && p.pos.y - fl < 0.45) {
    p.pos.y = fl; p.vel.y = 0;
  } else { p.onGround = false; p.coyote -= dt; }

  // deep ocean hurts after 3 s
  const deep = !game.final && heightAt(p.pos.x, p.pos.z) < -2.2 && p.pos.y < -0.5;
  if (deep) { p.waterT += dt; if (p.waterT > 3) hurtPlayer(5 * dt, null, { raw: true, quiet: true }); if (p.waterT > 3 && p.waterT - dt <= 3) toast('The deep water is dragging you down'); }
  else p.waterT = 0;

  // hunger and regeneration
  if (!creative) p.hu = Math.max(0, p.hu - (100 / 720) * S.hunger * dt);
  if (game.clock - p.lastHurt > 5 && p.hu > 50 && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + dt);
  p.slowT -= dt; p.invulnT -= dt; p.eatCd -= dt; p.eatT -= dt;
  p.hurtFlash = Math.max(0, p.hurtFlash - dt * 1.6);
}

function updateCamera(dt) {
  const p = player;
  const sp = Math.hypot(p.vel.x, p.vel.z);
  if (p.onGround && sp > 0.5) p.bobT += dt * sp * 1.35;
  const bob = p.onGround ? Math.sin(p.bobT) * 0.045 * clamp(sp / 5, 0, 1.4) : 0;
  const sh = game.shake || 0;
  camera.position.set(p.pos.x + (Math.random() - 0.5) * sh * 0.3, p.pos.y + EYE_H + bob + (Math.random() - 0.5) * sh * 0.3, p.pos.z + (Math.random() - 0.5) * sh * 0.3);
  camera.rotation.set(p.pitch, p.yaw, 0);
  game.shake = Math.max(0, sh - dt * 1.5);
  const fov = 75 + (p.sprinting ? 7 : 0) - p.draw * 8;
  if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = lerp(camera.fov, fov, 1 - Math.exp(-10 * dt)); camera.updateProjectionMatrix(); }
  updateViewModel(dt, sp);
}

// ---------- damage to the player ----------
function hurtPlayer(dmg, src, o = {}) {
  const p = player;
  if (p.dead || game.creative || game.state !== 'play' || p.invulnT > 0) return;
  const d = o.raw ? dmg : dmg * (1 - S.armor) * (1 - S.guard);
  if (o.melee && src && src.alive && S.reflect > 0) damageEnemy(src, dmg * S.reflect, { reflect: true });
  p.hp -= d;
  p.lastHurt = game.clock;
  if (o.slow) p.slowT = Math.max(p.slowT, o.slow);
  if (!o.quiet) {
    p.hurtFlash = Math.min(1, p.hurtFlash + 0.3 + d / p.maxHp);
    game.shake = Math.max(game.shake, 0.22);
    sfx('hurt');
    hudFloat('-' + Math.max(1, Math.round(d)), 'player');
  }
  if (p.hp > 0) return;
  if (p.windCharges > 0) { p.windCharges--; p.hp = 1; p.invulnT = 1; toast('<b>Second Wind</b> kept you standing'); sfx('wind'); return; }
  if (pstack('blackbox') > 0) {
    p.pu.blackbox--; if (!p.pu.blackbox) delete p.pu.blackbox;
    recomputeStats(); p.hp = p.maxHp; p.invulnT = 2;
    banner('Revived', 'The Black Box brought you back', 1.8); sfx('revive'); refreshPU();
    return;
  }
  p.hp = 0;
  playerDied();
}

function eat(slotIdx) {
  const p = player, s = p.inv[slotIdx];
  if (!s || p.eatCd > 0) return;
  const it = ITEMS[s.id];
  if (!it.food) return;
  const f = it.food;
  if (f.hu) p.hu = Math.min(100, p.hu + f.hu);
  if (f.hp) { p.hp = Math.min(p.maxHp, p.hp + f.hp); hudFloat('+' + f.hp, 'heal'); }
  if (f.st) p.st = Math.min(100, p.st + f.st);
  s.n--; if (!s.n) p.inv[slotIdx] = null;
  p.eatCd = 0.55; p.eatT = 0.45;
  sfx('eat');
  invChanged();
}

function placeStation(slotIdx) {
  const s = player.inv[slotIdx];
  if (!s) return;
  const id = s.id, fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
  const x = player.pos.x + fx * 2.4, z = player.pos.z + fz * 2.4;
  if (game.final || world.solid.query(x, z, 0.9).length || heightAt(x, z) < 0.2) { toast("You can't place that here"); sfx('deny'); return; }
  const y = groundAt(x, z), ry = player.yaw;
  addStationAt(id, x, y, z, ry);
  s.n--; if (!s.n) player.inv[slotIdx] = null;
  sfx('place');
  toast(`Placed <b>${ITEMS[id].name}</b>`);
  invChanged();
}
function addStationAt(id, x, y, z, ry) {
  const mesh = addStatic('st_' + id, STRUCT_GEO[id], x, y, z, ry);
  const st = { id, x, z, y, ry, mesh, rad: 0 };
  st.solid = addSolid(x, z, 0.75, y + 1.05);
  world.stations.push(st);
  return st;
}
function nearStations() {
  const set = new Set();
  for (const st of world.stations) if (Math.hypot(st.x - player.pos.x, st.z - player.pos.z) < 5) set.add(st.id);
  return set;
}

// ---------- first-person view model ----------
let heldMesh = null, heldShown;
function refreshHeld() {
  const id = heldId();
  if (id === heldShown && heldMesh) return;
  heldShown = id;
  if (heldMesh) { viewRoot.remove(heldMesh); heldMesh.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
  heldMesh = buildHeld(id);
  viewRoot.add(heldMesh);
}
function updateViewModel(dt, sp) {
  const p = player;
  let x = 0.42, y = -0.36, z = -0.62, rx = 0, ry = 0, rz = 0;
  const bobA = clamp(sp / 5, 0, 1.4);
  if (p.onGround) { x += Math.cos(p.bobT * 0.5) * 0.014 * bobA; y += Math.abs(Math.sin(p.bobT * 0.5)) * 0.02 * bobA; }
  if (p.swingT < 1) {
    const t = p.swingT, a = t < 0.3 ? -t / 0.3 * 0.35 : Math.sin(((t - 0.3) / 0.7) * Math.PI);
    rx -= 1.5 * Math.max(0, a) - (a < 0 ? a * 0.8 : 0);
    rz += 0.5 * Math.max(0, a);
    x -= 0.2 * Math.max(0, a); z -= 0.12 * Math.max(0, a);
  }
  if (p.drawing) { x = lerp(x, 0.08, 0.8); y = lerp(y, -0.22, 0.8); z = -0.5 + p.draw * 0.1; rz = 0.1; }
  if (p.eatT > 0) { const a = Math.sin((p.eatT / 0.45) * Math.PI); x -= 0.25 * a; y += 0.18 * a; z += 0.15 * a; }
  if (p.placeT > 0) y -= 0.15;
  viewRoot.position.set(x, y, z);
  viewRoot.rotation.set(rx, ry, rz);
}
