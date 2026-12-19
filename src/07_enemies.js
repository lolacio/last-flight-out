// ---- creatures: spawning, elites, movement, per-type AI, bosses, sentinels, death and loot
const enemies = [];
const eGrid = new Grid(10);
const ELITE_TRAITS = ['fast', 'armored', 'regen', 'explosive'];
const TRAIT_COL = { fast: '#ffe066', armored: '#a7b0b5', regen: '#8fd14f', explosive: '#f28c28' };
const EGRAV = 22;
let enemySeq = 0;
const crownCache = {};
function eliteCrownGeo(trait) {
  if (crownCache[trait]) return crownCache[trait];
  const p = [];
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; p.push(P(G.cone(0.1, 0.5, 4), i % 2 ? '#5aa04a' : '#7DB35A', [Math.cos(a) * 0.28, 0.22, Math.sin(a) * 0.28], [Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45])); }
  p.push(P(G.oct(0.17), TRAIT_COL[trait], [0, 0.42, 0]));
  return (crownCache[trait] = merge(p, 0.05));
}
function crystalModel(c) {
  const g = new THREE.Group();
  const body = mk([P(G.oct(0.5), c, [0, 0.7, 0], [0, 0, 0], [1, 1.6, 1])], MAT_GLOW, false);
  g.add(body);
  return { g, body };
}
const nearEnemies = (x, z, r) => eGrid.query(x, z, r);

function makeEnemy(type, def, model, x, z, o = {}) {
  const elite = !!o.elite;
  let hp = o.hp !== undefined ? o.hp : def.hp * hpMult();
  if (elite && o.hp === undefined) hp *= o.trial ? 1.75 : 1.5;
  const e = {
    type, def, model, g: model.g, x, z, y: o.y !== undefined ? o.y : surfaceAt(x, z), vx: 0, vz: 0, vy: 0, yaw: o.yaw !== undefined ? o.yaw : Math.random() * TAU,
    hp, maxHp: hp, dmg: (def.dmg || 0) * dmgMult(), speed: def.speed || 0, rad: def.rad, h: def.h,
    state: o.state || 'chase', st: 0, cd: grand(0.8, 1.8), atk: 0, elite, trait: null, night: !!o.night, boss: !!def.boss, sentinel: o.sentinel || null,
    trial: o.trial || null, camp: o.camp || null, altar: o.altar || null, flying: !!def.flying, passive: !!def.passive, aggro: !def.passive, aggroT: 0,
    slowT: 0, slowAmt: 0, burnT: 0, burnDps: 0, burnTick: 0, flash: 0, anim: Math.random() * 10, alive: true, deathT: 0, invuln: false, shield: false,
    hpShowT: 0, air: false, link: null, leaving: false, bladeCd: 0, id: ++enemySeq, sink: 0,
  };
  if (elite) {
    e.trait = o.trait || gpick(ELITE_TRAITS);
    if (e.trait === 'fast') e.speed *= 1.4;
    const crown = new THREE.Mesh(eliteCrownGeo(e.trait), MAT);
    crown.userData.keep = true;
    crown.position.y = def.h + 0.1;
    e.g.add(crown);
    e.g.scale.setScalar(1.12);
  }
  e.g.position.set(x, e.y, z);
  e.g.rotation.y = e.yaw;
  e.g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  fxRoot.add(e.g);
  enemies.push(e);
  return e;
}

function spawnEnemy(type, x, z, o = {}) {
  if (o.sentinel) {
    const sd = SENTINELS[o.sentinel];
    const def = Object.assign({ name: sd.name, color: sd.color }, SENT_DEF);
    const e = makeEnemy('sentinel', def, MODELS.sentinel(sd.color), x, z, o);
    e.trailT = 0; e.summonT = 10;
    if (o.sentinel === 'stone') {
      e.crystals = 4; e.shield = true;
      for (let i = 0; i < 4; i++) {
        const c = makeEnemy('crystal', { name: 'Shield crystal', ai: 'crystal', rad: 0.6, h: 1.6, hp: 1, noKill: true }, crystalModel('#ffd08a'), x, z, { hp: e.maxHp * 0.08, y: e.y + 2 });
        c.parent = e; c.ang = (i / 4) * TAU; c.flying = true;
      }
    }
    return e;
  }
  const def = BOSSES[type] || ENEMIES[type];
  const e = makeEnemy(type, def, MODELS[type](), x, z, o);
  if (type === 'burrower') { e.model.body.visible = false; e.invuln = true; }
  if (def.flying) { e.y += 6; e.dir = Math.random() < 0.5 ? -1 : 1; }
  if (type === 'cindertoad') e.leaps = 0;
  return e;
}

function removeEnemy(e, i) {
  fxRoot.remove(e.g);
  e.g.traverse(m => { if (m.isMesh && m.geometry && !m.userData.keep) m.geometry.dispose(); });
  if (i === undefined) i = enemies.indexOf(e);
  if (i >= 0) enemies.splice(i, 1);
}
function clearEnemies() { while (enemies.length) removeEnemy(enemies[enemies.length - 1], enemies.length - 1); }

// ---------- movement helpers ----------
function faceE(e, tx, tz, dt, rate = 8) { const t = Math.atan2(tx - e.x, tz - e.z); e.yaw += angDiff(e.yaw, t) * Math.min(1, rate * dt); }
function moveE(e, tx, tz, speed, dt) {
  const dx = tx - e.x, dz = tz - e.z, d = Math.hypot(dx, dz) || 1;
  const k = 1 - Math.exp(-6 * dt);
  e.vx += ((dx / d) * speed - e.vx) * k;
  e.vz += ((dz / d) * speed - e.vz) * k;
  faceE(e, tx, tz, dt);
}
function stopE(e, dt) { const k = Math.exp(-8 * dt); e.vx *= k; e.vz *= k; }
function flyTo(e, tx, ty, tz, speed, dt) {
  const dx = tx - e.x, dy = ty - e.y, dz = tz - e.z, d = Math.hypot(dx, dy, dz) || 1;
  const k = 1 - Math.exp(-4 * dt);
  e.vx += ((dx / d) * speed - e.vx) * k; e.vz += ((dz / d) * speed - e.vz) * k; e.vy += ((dy / d) * speed - e.vy) * k;
  faceE(e, e.x + e.vx, e.z + e.vz, dt, 6);
}
const playerGrounded = () => player.pos.y - floorAt(player.pos.x, player.pos.z, player.pos.y) < 0.65;
// day camps keep their creatures close to home
function campLeash(e, dt, d) {
  if (!e.camp) return false;
  const pc = Math.hypot(player.pos.x - e.camp.x, player.pos.z - e.camp.z);
  if (pc < 32 && d < 24) return false;
  const hx = e.camp.x + e.homeX, hz = e.camp.z + e.homeZ;
  if (Math.hypot(e.x - hx, e.z - hz) > 1.5) moveE(e, hx, hz, e.speed * 0.6, dt); else stopE(e, dt);
  return true;
}

function updateEnemies(dt) {
  eGrid.clear();
  for (const e of enemies) if (e.alive) eGrid.add(e);
  const P = player.pos;
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    if (!e.alive) {
      e.deathT += dt;
      const k = 1 - e.deathT / 0.6;
      if (k <= 0) removeEnemy(e, i);
      else { e.g.scale.setScalar(Math.max(0.01, k) * (e.elite ? 1.12 : 1)); e.g.position.y -= dt * 1.5; }
      continue;
    }
    if (e.leaving) {
      e.sink += dt;
      e.g.position.y = e.y - e.sink * 2;
      if (e.sink > 1.2) removeEnemy(e, i);
      continue;
    }
    e.cd -= dt; e.flash = Math.max(0, e.flash - dt * 6); e.hpShowT -= dt; e.slowT -= dt; e.bladeCd -= dt;
    if (e.burnT > 0) {
      e.burnT -= dt; e.burnTick -= dt;
      if (e.burnTick <= 0) { e.burnTick = 0.5; burst(e.x, e.y + e.h * 0.6, e.z, '#ff7a2a', 3, 1.5); damageEnemy(e, e.burnDps * 0.5, { dot: true }); if (!e.alive) continue; }
    }
    if (e.trait === 'regen' && e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.02 * dt);
    const dx = P.x - e.x, dz = P.z - e.z, d = Math.hypot(dx, dz);
    if (!e.boss && !e.camp && !e.trial && !e.final && !e.parent && d > 150) { removeEnemy(e, i); continue; }
    AI[e.def.ai](e, dt, P, d, dx, dz);
    if (!e.alive) continue;
    ePhysics(e, dt);
    animateE(e, dt);
  }
}

function ePhysics(e, dt) {
  if (!e.flying && !e.boss && !e.air) {
    for (const o of eGrid.query(e.x, e.z, e.rad + 1.2)) {
      if (o === e || o.flying || !o.alive) continue;
      const dx = e.x - o.x, dz = e.z - o.z, d = Math.hypot(dx, dz), m = e.rad + o.rad;
      if (d < m && d > 1e-3) { const push = (m - d) * 0.5; e.x += (dx / d) * push; e.z += (dz / d) * push; }
    }
  }
  if (!e.flying && !e.invuln) {
    const pdx = e.x - player.pos.x, pdz = e.z - player.pos.z, pd = Math.hypot(pdx, pdz), pm = e.rad + PR;
    if (pd < pm && pd > 1e-3 && player.pos.y < e.y + e.h * 0.8 && player.pos.y + 1.8 > e.y) { e.x = player.pos.x + (pdx / pd) * pm; e.z = player.pos.z + (pdz / pd) * pm; }
  }
  const sf = e.slowT > 0 ? 1 - e.slowAmt : 1;
  const nx = e.x + e.vx * dt * sf, nz = e.z + e.vz * dt * sf;
  if (game.final || e.flying || e.air || groundAt(nx, nz) > -0.6) { e.x = nx; e.z = nz; }
  else { e.vx *= -0.3; e.vz *= -0.3; }
  if (!e.flying && !e.boss && !game.final) { const p = { x: e.x, z: e.z }; pushOut(p, e.y, e.rad * 0.7); e.x = p.x; e.z = p.z; }
  const gy = surfaceAt(e.x, e.z);
  if (e.flying) {
    e.y += e.vy * dt * sf;
    if (e.y < gy + 0.4 && !e.final) { e.y = gy + 0.4; if (e.vy < 0) e.vy = 0; }
  } else if (e.air) {
    e.vy -= EGRAV * dt; e.y += e.vy * dt;
    if (e.y <= gy && e.vy < 0) { e.y = gy; e.air = false; e.vy = 0; }
  } else e.y = gy;
  e.g.position.set(e.x, e.y - e.sink * 3.5, e.z);
  e.g.rotation.y = e.yaw;
}

function animateE(e, dt) {
  const m = e.model, sp = Math.hypot(e.vx, e.vz);
  e.anim += dt * (2 + sp * 1.6);
  const sw = Math.sin(e.anim) * Math.min(1, sp / 2);
  if (m.legs) for (let i = 0; i < m.legs.length; i++) m.legs[i].rotation.x = sw * 0.6 * (i % 2 ? 1 : -1);
  if (m.wings) { const f = Math.sin(e.anim * 2.4) * 0.7; m.wings[0].rotation.z = f; m.wings[1].rotation.z = -f; }
  if (m.arms) for (let i = 0; i < m.arms.length; i++) m.arms[i].rotation.x = -e.atk * 1.5 + (e.atk ? 0 : sw * 0.4 * (i % 2 ? 1 : -1));
  if (m.body) {
    const s = 1 + e.flash * 0.14;
    m.body.scale.set(s, 1 + e.flash * 0.06 + Math.sin(e.anim * 0.5) * 0.02, s);
    m.body.rotation.x = e.atk * 0.25 + (e.cooling ? 0.15 : 0);
  }
}

// ---------- AI ----------
const AI = {
  melee(e, dt, P, d) {
    if (e.state === 'atk') {
      e.st -= dt; e.atk = clamp(1 - e.st / 0.4, 0, 1); stopE(e, dt); faceE(e, P.x, P.z, dt, 6);
      if (e.st <= 0) {
        if (d < e.def.range + 0.8 && Math.abs(P.y - e.y) < 2) hurtPlayer(e.dmg, e, { melee: true });
        e.state = 'chase'; e.cd = e.def.cd; e.atk = 0;
      }
      return;
    }
    if (campLeash(e, dt, d)) return;
    if (d > e.def.range * 0.85) moveE(e, P.x, P.z, e.speed, dt);
    else { stopE(e, dt); faceE(e, P.x, P.z, dt); }
    if (d < e.def.range && e.cd <= 0) { e.state = 'atk'; e.st = 0.4; sfx('growl', 0.5, e); }
  },
  howler(e, dt, P, d, dx, dz) {
    switch (e.state) {
      case 'chase':
        if (campLeash(e, dt, d)) return;
        moveE(e, P.x, P.z, e.speed, dt);
        if (e.cd <= 0 && d < 9 && d > 3.5) { e.state = 'crouch'; e.st = 0.45; sfx('howl', 0.7, e); }
        else if (e.cd <= 0 && d < 2.3) { e.state = 'atk'; e.st = 0.35; }
        break;
      case 'atk':
        e.st -= dt; e.atk = clamp(1 - e.st / 0.35, 0, 1); stopE(e, dt); faceE(e, P.x, P.z, dt, 6);
        if (e.st <= 0) { if (d < 2.6) hurtPlayer(e.dmg, e, { melee: true }); e.atk = 0; e.state = 'retreat'; e.st = 1.1; }
        break;
      case 'crouch':
        stopE(e, dt); faceE(e, P.x, P.z, dt, 10); e.st -= dt; e.atk = 0.4;
        if (e.st <= 0) {
          const T = 0.65, tx = P.x + player.vel.x * 0.3, tz = P.z + player.vel.z * 0.3;
          e.vx = (tx - e.x) / T; e.vz = (tz - e.z) / T; e.vy = (EGRAV * T) / 2 + (P.y - e.y) / T;
          e.air = true; e.state = 'leap'; e.hitDone = false; e.atk = 1;
        }
        break;
      case 'leap':
        if (!e.hitDone && d < 1.7 && Math.abs(P.y + 0.9 - (e.y + 1.4)) < 1.7) { e.hitDone = true; hurtPlayer(e.dmg * 1.2, e, { melee: true }); }
        if (!e.air) { e.state = 'retreat'; e.st = 1.2; e.vx *= 0.2; e.vz *= 0.2; e.atk = 0; }
        break;
      case 'retreat':
        e.st -= dt; moveE(e, e.x - dx, e.z - dz, e.speed * 0.8, dt);
        if (e.st <= 0) { e.state = 'circle'; e.st = 1.6; e.circ = Math.random() < 0.5 ? -1 : 1; }
        break;
      case 'circle': {
        e.st -= dt;
        const k = d || 1, tx = e.x + (-dz / k) * e.circ * 4 + (dx / k) * (d - 8) * 0.4, tz = e.z + (dx / k) * e.circ * 4 + (dz / k) * (d - 8) * 0.4;
        moveE(e, tx, tz, e.speed * 0.7, dt);
        if (e.st <= 0) { e.state = 'chase'; e.cd = 0.8; }
        break;
      }
    }
  },
  brute(e, dt, P, d) {
    if (e.state === 'slam') {
      e.st -= dt; stopE(e, dt); e.atk = clamp(1 - e.st, 0, 1);
      if (e.st <= 0) {
        e.state = 'chase'; e.cd = e.def.cd; e.atk = 0;
        burst(e.sx, surfaceAt(e.sx, e.sz) + 0.2, e.sz, '#7a6a4a', 14, 5);
        sfx('slam', 1, e); shakeAt(e.x, e.z, 0.45);
        if (Math.hypot(P.x - e.sx, P.z - e.sz) < 3.3 && playerGrounded()) hurtPlayer(e.dmg, e, { melee: true });
      }
      return;
    }
    if (campLeash(e, dt, d)) return;
    if (d > 2.8) moveE(e, P.x, P.z, e.speed, dt); else { stopE(e, dt); faceE(e, P.x, P.z, dt); }
    if (d < 4.3 && e.cd <= 0) {
      e.state = 'slam'; e.st = 1.0;
      e.sx = e.x + Math.sin(e.yaw) * 2.2; e.sz = e.z + Math.cos(e.yaw) * 2.2;
      warnCircle(e.sx, e.sz, 3.3, 1.0); sfx('growl', 0.9, e);
    }
  },
  spitter(e, dt, P, d) {
    e.atk = Math.max(0, e.atk - dt * 2);
    if (e.state === 'chase') {
      if (campLeash(e, dt, d)) return;
      if (d < 15) { e.state = 'root'; stopE(e, dt); } else moveE(e, P.x, P.z, e.speed, dt);
      return;
    }
    stopE(e, dt); faceE(e, P.x, P.z, dt, 4);
    if (d > 24 || (e.camp && campLeash(e, dt, d))) { e.state = 'chase'; return; }
    if (e.cd <= 0) {
      e.cd = e.def.cd; e.atk = 1;
      const T = 0.85 + d * 0.025, tx = P.x + player.vel.x * T * 0.6, tz = P.z + player.vel.z * T * 0.6;
      const dmg = e.dmg;
      lob(e.x, e.y + 2.0, e.z, tx, surfaceAt(tx, tz), tz, T, { owner: 'enemy', kind: 'acid', dmg, r: 0.45, src: e, onLand: (x, z) => hazard(x, z, 2.2, 4, dmg * 0.4, 'acid') });
      sfx('spit', 0.8, e);
    }
  },
  burrower(e, dt, P, d) {
    const m = e.model;
    if (e.state === 'chase') {
      e.invuln = true; m.body.visible = false; m.mound.visible = true;
      if (campLeash(e, dt, d)) return;
      moveE(e, P.x, P.z, e.speed, dt);
      if (Math.random() < dt * 6) burst(e.x, e.y + 0.3, e.z, '#6b5338', 1, 1.5);
      if (d < 2.2 && e.cd <= 0) { e.state = 'warn'; e.st = 1.0; warnCircle(e.x, e.z, 2.5, 1.0); sfx('rumble', 1, e); }
    } else if (e.state === 'warn') {
      e.st -= dt; stopE(e, dt);
      m.mound.position.set((Math.random() - 0.5) * 0.15, 0, (Math.random() - 0.5) * 0.15);
      if (e.st <= 0) {
        e.state = 'up'; e.st = 2.6; e.invuln = false; m.body.visible = true; m.mound.visible = false; e.atk = 1;
        burst(e.x, e.y + 0.4, e.z, '#6b5338', 16, 5); sfx('slam', 0.7, e);
        if (Math.hypot(P.x - e.x, P.z - e.z) < 2.5 && P.y - e.y < 1.4) hurtPlayer(e.dmg * 1.3, e, { melee: true });
        e.bite = 0.8;
      }
    } else {
      e.st -= dt; e.bite -= dt; stopE(e, dt); faceE(e, P.x, P.z, dt, 5); e.atk = Math.max(0, e.atk - dt * 2);
      if (d < 2.2 && e.bite <= 0) { e.bite = 1.2; e.atk = 1; hurtPlayer(e.dmg * 0.6, e, { melee: true }); }
      if (e.st <= 0) { e.state = 'chase'; e.cd = 1.5; burst(e.x, e.y + 0.4, e.z, '#6b5338', 10, 3); }
    }
  },
  wing(e, dt, P, d) {
    if (game.final && e.final && finalWing(e, dt, P, d)) return;
    const py = P.y + 1.1;
    if (e.state === 'chase') {
      e.ang = (e.ang === undefined ? Math.random() * TAU : e.ang) + dt * 0.9 * e.dir;
      flyTo(e, P.x + Math.cos(e.ang) * 8, P.y + 6.5, P.z + Math.sin(e.ang) * 8, e.speed, dt);
      if (e.cd <= 0 && d < 16) { e.state = 'dive'; e.st = 1.6; sfx('screech', 0.8, e); }
    } else if (e.state === 'dive') {
      e.st -= dt; flyTo(e, P.x, py, P.z, 15, dt);
      if (Math.hypot(d, py - (e.y + 0.4)) < 1.6) { hurtPlayer(e.dmg, e, { melee: true }); e.state = 'climb'; e.st = 1.0; }
      else if (e.st <= 0) { e.state = 'climb'; e.st = 0.8; }
    } else {
      e.st -= dt; flyTo(e, e.x + Math.sin(e.yaw) * 5, P.y + 8, e.z + Math.cos(e.yaw) * 5, 9, dt);
      if (e.st <= 0) { e.state = 'chase'; e.cd = e.def.cd * grand(0.8, 1.3); }
    }
  },
  boar(e, dt, P, d) {
    if (e.aggro) { e.aggroT -= dt; if (e.aggroT <= 0) e.aggro = false; return AI.melee(e, dt, P, d); }
    e.st -= dt;
    if (e.st <= 0) { e.st = grand(2, 6); e.wx = e.x + grand(-10, 10); e.wz = e.z + grand(-10, 10); e.idle = Math.random() < 0.4; }
    if (e.idle) stopE(e, dt);
    else { moveE(e, e.wx, e.wz, 1.6, dt); if (Math.hypot(e.wx - e.x, e.wz - e.z) < 1) e.idle = true; }
  },
  crystal(e, dt) {
    const p = e.parent;
    if (!p || !p.alive) { killEnemy(e, { silent: true }); return; }
    e.ang += dt * 1.1;
    e.x = p.x + Math.cos(e.ang) * 3.4; e.z = p.z + Math.sin(e.ang) * 3.4;
    e.vx = e.vz = e.vy = 0;
    e.y = p.y + 1.6 + Math.sin(game.clock * 2 + e.ang) * 0.3;
    e.yaw += dt * 2;
  },

  // ---------- bosses ----------
  rootking(e, dt, P, d, dx, dz) {
    switch (e.state) {
      case 'chase': {
        e.atk = Math.max(0, e.atk - dt * 1.5);
        if (d > 5) moveE(e, P.x, P.z, e.speed, dt); else { stopE(e, dt); faceE(e, P.x, P.z, dt, 3); }
        if (e.cd > 0) return;
        sfx('roar', 1, e);
        if (d < 7.5) { e.state = 'stomp'; e.st = 1.1; warnCircle(e.x, e.z, 7, 1.1); }
        else if (Math.random() < 0.55) {
          e.state = 'roots'; e.st = 1.0; e.lines = [];
          const base = Math.atan2(dx, dz);
          for (const off of [-0.34, 0, 0.34]) { e.lines.push(base + off); warnRect(e.x, e.z, base + off, 26, 2.2, 1.0); }
        } else { e.state = 'boulders'; e.st = 0.8; }
        break;
      }
      case 'stomp':
        stopE(e, dt); e.st -= dt; e.atk = clamp(1 - e.st / 1.1, 0, 1);
        if (e.st <= 0) {
          burst(e.x, e.y + 0.3, e.z, '#6b4a35', 30, 7); sfx('slam', 1.2, e); shakeAt(e.x, e.z, 0.7);
          if (d < 7 && playerGrounded()) hurtPlayer(e.dmg * 1.2, e, { melee: true });
          ring(e.x, e.z, 10, 20, e.dmg * 0.5);
          e.state = 'chase'; e.cd = 2.2;
        }
        break;
      case 'roots':
        stopE(e, dt); e.st -= dt; e.atk = 0.6;
        if (e.st <= 0) {
          let hit = false;
          for (const yaw of e.lines) {
            for (let u = 2; u < 26; u += 2.2) rootSpike(e.x + Math.sin(yaw) * u, e.z + Math.cos(yaw) * u);
            if (!hit && inRect(P.x, P.z, e.x, e.z, yaw, 26, 2.2) && playerGrounded()) { hit = true; hurtPlayer(e.dmg, e); }
          }
          sfx('roots', 1, e);
          e.state = 'chase'; e.cd = 2.4;
        }
        break;
      case 'boulders':
        stopE(e, dt); faceE(e, P.x, P.z, dt, 4); e.st -= dt; e.atk = 1;
        if (e.st <= 0) {
          for (let i = 0; i < 3; i++) {
            const tx = P.x + (i ? grand(-4, 4) : player.vel.x * 0.8), tz = P.z + (i ? grand(-4, 4) : player.vel.z * 0.8);
            boulder(e, e.x, e.y + 9, e.z, tx, tz, 1.3 + i * 0.2, e.dmg);
          }
          e.state = 'chase'; e.cd = 2.6;
        }
        break;
    }
  },
  tidequeen(e, dt, P, d, dx, dz) {
    e.summonT = (e.summonT === undefined ? 10 : e.summonT) - dt;
    e.burrowT = (e.burrowT === undefined ? 16 : e.burrowT) - dt;
    switch (e.state) {
      case 'chase':
        e.atk = Math.max(0, e.atk - dt * 2);
        if (d > 4.5) moveE(e, P.x, P.z, e.speed, dt); else { stopE(e, dt); faceE(e, P.x, P.z, dt, 3); }
        if (e.cd > 0) return;
        if (e.summonT <= 0) { e.summonT = 24; e.state = 'summon'; e.st = 1.0; sfx('roar', 1, e); break; }
        if (e.burrowT <= 0 && e.hp < e.maxHp * 0.75) { e.burrowT = 16; e.state = 'sink'; e.st = 0.8; e.invuln = true; sfx('rumble', 1, e); break; }
        if (d < 6.5) { e.state = 'sweep'; e.st = 0.65; warnCone(e.x, e.z, e.yaw, 6.5, 1.05, 0.65); }
        else if (d > 9) { e.state = 'aim'; e.st = 0.85; e.cyaw = Math.atan2(dx, dz); warnRect(e.x, e.z, e.cyaw, 22, 4.6, 0.85); }
        break;
      case 'sweep':
        stopE(e, dt); e.st -= dt; e.atk = clamp(1 - e.st / 0.65, 0, 1);
        if (e.st <= 0) { if (inCone(P.x, P.z, e.x, e.z, e.yaw, 6.5, 1.05)) hurtPlayer(e.dmg, e, { melee: true }); sfx('swing', 1.4, e); e.state = 'chase'; e.cd = 1.4; }
        break;
      case 'aim':
        stopE(e, dt); e.yaw += angDiff(e.yaw, e.cyaw) * Math.min(1, dt * 10); e.st -= dt;
        if (e.st <= 0) { e.state = 'charge'; e.st = 1.3; e.hitDone = false; sfx('roar', 1, e); }
        break;
      case 'charge':
        e.st -= dt; e.vx = Math.sin(e.cyaw) * 17; e.vz = Math.cos(e.cyaw) * 17;
        if (Math.random() < dt * 20) burst(e.x, e.y + 0.3, e.z, '#d9c486', 2, 2);
        if (!e.hitDone && d < e.rad + 1.2) { e.hitDone = true; hurtPlayer(e.dmg * 1.3, e, { melee: true }); knockPlayer(e.x, e.z, 9); }
        if (e.st <= 0) { e.state = 'chase'; e.cd = 1.6; }
        break;
      case 'summon':
        stopE(e, dt); e.st -= dt; e.atk = 1;
        if (e.st <= 0) {
          for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; spawnEnemy('shellback', e.x + Math.cos(a) * 5, e.z + Math.sin(a) * 5, { night: true }); }
          burst(e.x, e.y + 1, e.z, '#d0603f', 20, 5);
          e.state = 'chase'; e.cd = 1.0;
        }
        break;
      case 'sink':
        stopE(e, dt); e.st -= dt; e.sink = clamp(1 - e.st / 0.8, 0, 1);
        if (e.st <= 0) { e.state = 'under'; e.st = 1.4; }
        break;
      case 'under':
        e.st -= dt; moveE(e, P.x, P.z, 12, dt);
        if (Math.random() < dt * 12) burst(e.x, surfaceAt(e.x, e.z) + 0.2, e.z, '#8a7a5a', 2, 3);
        if (e.st <= 0) { e.state = 'emerge'; e.st = 1.0; e.ex = P.x; e.ez = P.z; warnCircle(P.x, P.z, 4.2, 1.0); stopE(e, 1); }
        break;
      case 'emerge':
        e.st -= dt; stopE(e, dt);
        if (e.st <= 0) {
          e.x = e.ex; e.z = e.ez; e.sink = 0; e.invuln = false;
          burst(e.x, e.y + 0.5, e.z, '#8a7a5a', 30, 7); sfx('slam', 1.2, e); shakeAt(e.x, e.z, 0.6);
          if (Math.hypot(P.x - e.x, P.z - e.z) < 4.2 && playerGrounded()) hurtPlayer(e.dmg * 1.4, e, { melee: true });
          e.state = 'chase'; e.cd = 1.5;
        }
        break;
    }
  },
  toad(e, dt, P, d, dx, dz) {
    switch (e.state) {
      case 'chase': {
        stopE(e, dt); faceE(e, P.x, P.z, dt, 2.5); e.atk = Math.max(0, e.atk - dt * 2);
        if (e.cd > 0) return;
        const r = Math.random();
        if (r < 0.5 || d > 20) { e.state = 'crouch'; e.st = 0.5; e.tx = P.x; e.tz = P.z; warnCircle(e.tx, e.tz, 4, 1.5); }
        else if (r < 0.75 && d < 15) { e.state = 'tongueAim'; e.st = 0.65; e.cyaw = Math.atan2(dx, dz); warnRect(e.x, e.z, e.cyaw, 15, 1.8, 0.65); }
        else { e.state = 'spit'; e.st = 0.5; }
        break;
      }
      case 'crouch':
        e.st -= dt; e.atk = clamp(1 - e.st / 0.5, 0, 1);
        if (e.st <= 0) {
          const T = 1.0;
          e.vx = (e.tx - e.x) / T; e.vz = (e.tz - e.z) / T; e.vy = (EGRAV * T) / 2 + (surfaceAt(e.tx, e.tz) - e.y) / T;
          e.air = true; e.state = 'leap'; sfx('leap', 1, e);
        }
        break;
      case 'leap':
        if (!e.air) {
          e.vx = e.vz = 0;
          burst(e.x, e.y + 0.3, e.z, '#ff7a2a', 30, 7); sfx('slam', 1.3, e); shakeAt(e.x, e.z, 0.7);
          if (Math.hypot(P.x - e.x, P.z - e.z) < 4 && playerGrounded()) hurtPlayer(e.dmg * 1.2, e, { melee: true });
          ring(e.x, e.z, 9, 18, e.dmg * 0.7, '#ff8a3a');
          e.leaps++;
          if (e.leaps % 3 === 0) { e.state = 'cool'; e.st = 4; e.cooling = true; dmgNum(e.x, e.y + e.h + 1, e.z, 'Cooling!', 'crit'); }
          else { e.state = 'chase'; e.cd = 1.2; }
        }
        break;
      case 'cool':
        stopE(e, dt); e.st -= dt;
        if (Math.random() < dt * 8) burst(e.x, e.y + e.h, e.z, '#8a8f99', 1, 1.5);
        if (e.st <= 0) { e.cooling = false; e.state = 'chase'; e.cd = 0.8; }
        break;
      case 'tongueAim':
        stopE(e, dt); e.yaw += angDiff(e.yaw, e.cyaw) * Math.min(1, dt * 10); e.st -= dt;
        if (e.st <= 0) {
          tongueFx(e, e.cyaw);
          if (inRect(P.x, P.z, e.x, e.z, e.cyaw, 15, 1.8)) { hurtPlayer(e.dmg * 0.6, e); player.pull = { x: e.x, z: e.z, t: 0.9 }; }
          sfx('tongue', 1, e);
          e.state = 'chase'; e.cd = 1.4;
        }
        break;
      case 'spit':
        stopE(e, dt); e.st -= dt; e.atk = 1;
        if (e.st <= 0) {
          const dmg = e.dmg;
          for (let i = 0; i < 3; i++) {
            const tx = P.x + (i ? grand(-5, 5) : 0), tz = P.z + (i ? grand(-5, 5) : 0), T = 1.0 + i * 0.15;
            warnCircle(tx, tz, 2.4, T, '#ff6a1a');
            lob(e.x, e.y + 3, e.z, tx, surfaceAt(tx, tz), tz, T, { owner: 'enemy', kind: 'lava', dmg, r: 0.6, src: e, onLand: (x, z) => hazard(x, z, 2.4, 4, dmg * 0.5, 'lava') });
          }
          sfx('spit', 1.2, e);
          e.state = 'chase'; e.cd = 1.6;
        }
        break;
    }
  },
  sentinel(e, dt, P, d, dx, dz) {
    const m = e.model, kind = e.sentinel;
    m.ring.rotation.y += dt * (e.shield ? 2.5 : 1.2);
    m.crystal.rotation.y += dt * 2;
    m.crystal.position.y = 4.2 + Math.sin(game.clock * 2) * 0.2;
    if (kind === 'stone') e.shield = e.crystals > 0;
    if (kind === 'venom') { e.summonT -= dt; if (e.summonT <= 0) { e.summonT = 15; for (let i = 0; i < 3; i++) spawnEnemy('sproutling', e.x + grand(-3, 3), e.z + grand(-3, 3), { night: true }); burst(e.x, e.y + 2, e.z, '#8fd14f', 14, 4); } }
    switch (e.state) {
      case 'chase':
        e.atk = Math.max(0, e.atk - dt * 2);
        if (d > 5.5) moveE(e, P.x, P.z, e.speed, dt); else { stopE(e, dt); faceE(e, P.x, P.z, dt, 4); }
        if (kind === 'ember' && Math.hypot(e.vx, e.vz) > 0.5) { e.trailT -= dt; if (e.trailT <= 0) { e.trailT = 0.45; hazard(e.x, e.z, 1.3, 3, e.dmg * 0.5, 'fire'); } }
        if (e.cd > 0) return;
        if (d < 4.2) { e.state = 'slam'; e.st = 0.9; warnCircle(e.x, e.z, 4.6, 0.9); break; }
        e.state = 'cast'; e.cyaw = Math.atan2(dx, dz); e.atk = 1;
        if (kind === 'ember') { e.st = 0.7; warnCone(e.x, e.z, e.cyaw, 8.5, 0.5, 0.7, '#ff7a2a'); }
        else if (kind === 'frost') e.st = 0.6;
        else if (kind === 'venom') {
          e.st = 0.8;
          e.spots = [[P.x, P.z], [P.x + grand(-5, 5), P.z + grand(-5, 5)], [P.x + grand(-5, 5), P.z + grand(-5, 5)]];
          for (const [x, z] of e.spots) warnCircle(x, z, 3, 0.8, '#a65ad8');
        } else if (kind === 'storm') {
          e.st = 0.4;
          e.spots = [[P.x + player.vel.x * 0.6, P.z + player.vel.z * 0.6]];
          for (let i = 0; i < 4; i++) e.spots.push([P.x + grand(-7, 7), P.z + grand(-7, 7)]);
          for (const [x, z] of e.spots) warnCircle(x, z, 2.3, 1.4, '#ffe066');
        } else e.st = 0.8;
        sfx('charge', 1, e);
        break;
      case 'slam':
        stopE(e, dt); e.st -= dt; e.atk = clamp(1 - e.st / 0.9, 0, 1);
        if (e.st <= 0) {
          burst(e.x, e.y + 0.3, e.z, SENTINELS[kind].color, 20, 6); sfx('slam', 1, e); shakeAt(e.x, e.z, 0.5);
          if (d < 4.6 && playerGrounded()) hurtPlayer(e.dmg * 1.2, e, { melee: true });
          e.state = 'chase'; e.cd = 1.8;
        }
        break;
      case 'cast':
        stopE(e, dt); e.st -= dt; e.yaw += angDiff(e.yaw, e.cyaw) * Math.min(1, dt * 8);
        if (e.st > 0) return;
        if (kind === 'ember') { e.state = 'flame'; e.st = 1.4; e.tick = 0; sfx('flame', 1, e); return; }
        if (kind === 'frost') {
          const base = Math.atan2(dx, dz);
          for (let i = -2; i <= 2; i++) {
            const a = base + i * 0.2, sp = 18;
            shoot({ x: e.x + Math.sin(a), y: e.y + 2.2, z: e.z + Math.cos(a), vx: Math.sin(a) * sp, vy: (P.y + 1 - (e.y + 2.2)) / (d / sp + 0.01), vz: Math.cos(a) * sp, owner: 'enemy', kind: 'shard', dmg: e.dmg * 0.8, r: 0.4, slow: 2, src: e, life: 2 });
          }
          sfx('shard', 1, e);
        } else if (kind === 'venom') { for (const [x, z] of e.spots) hazard(x, z, 3, 5, e.dmg * 0.35, 'poison'); sfx('spit', 1, e); }
        else if (kind === 'storm') { const dmg = e.dmg; const spots = e.spots; after(1.0, () => { for (const [x, z] of spots) bolt(x, z, 2.3, dmg); }); }
        else { for (let i = 0; i < 3; i++) boulder(e, e.x, e.y + 4, e.z, P.x + (i ? grand(-4, 4) : 0), P.z + (i ? grand(-4, 4) : 0), 1.2 + i * 0.15, e.dmg); }
        e.state = 'chase'; e.cd = kind === 'storm' ? 2.6 : 2.2;
        break;
      case 'flame':
        stopE(e, dt); e.st -= dt; e.tick -= dt;
        for (let i = 0; i < 3; i++) { const a = e.cyaw + grand(-0.45, 0.45), r = grand(1, 8.5); burst(e.x + Math.sin(a) * r, e.y + grand(0.3, 2), e.z + Math.cos(a) * r, Math.random() < 0.5 ? '#ff7a2a' : '#ffe066', 1, 1.5); }
        if (e.tick <= 0) { e.tick = 0.3; if (inCone(P.x, P.z, e.x, e.z, e.cyaw, 8.5, 0.5) && P.y - e.y < 3) hurtPlayer(e.dmg * 0.45, e, { quiet: false }); }
        if (e.st <= 0) { e.state = 'chase'; e.cd = 2.0; }
        break;
    }
  },
};

// ---------- damage, death and loot ----------
function damageEnemy(e, amt, o = {}) {
  if (!e.alive || e.invuln) return 0;
  let m = 1;
  const ax = player.pos.x - e.x, az = player.pos.z - e.z, al = Math.hypot(ax, az) || 1;
  const facing = (Math.sin(e.yaw) * ax + Math.cos(e.yaw) * az) / al;
  if (e.def.shell && facing > 0.35 && !o.dot && !o.reflect && !o.aoe) { m *= 1 - e.def.shell; o.blocked = true; }
  if (e.type === 'rootking' && o.axe) m *= 2;
  if (e.type === 'tidequeen' && o.fromPlayer && facing < -0.25) { m *= 2; o.weak = true; }
  if (e.cooling) { m *= 1.5; o.weak = true; }
  if (e.trait === 'armored') m *= 0.7;
  if (e.mult) m *= e.mult(o);
  if (e.shield) { if (!o.dot && !o.aoe) { dmgNum(e.x, e.y + e.h + 0.5, e.z, 'Shielded', 'block'); sfx('clank', 0.8, e); } return 0; }
  const d = amt * m;
  e.hp -= d; e.flash = 1; e.hpShowT = 4;
  if (!o.silent) dmgNum(e.x, e.y + e.h + 0.3, e.z, Math.max(1, Math.round(d)), o.crit || o.weak ? 'crit' : '');
  if (o.blocked) sfx('clank', 0.7, e);
  if (e.passive) { e.aggro = true; e.aggroT = 8; }
  if (e.link) e.link(d, o);
  if (e.hp <= 0) killEnemy(e, o);
  return d;
}

function killEnemy(e, o = {}) {
  if (!e.alive) return;
  e.alive = false; e.deathT = 0; e.invuln = true; e.hp = 0;
  e.g.visible = true;
  const col = e.boss ? (e.def.color || '#b4664a') : '#9fd36b';
  if (!o.silent) { burst(e.x, e.y + e.h * 0.5, e.z, col, e.boss ? 40 : 10, e.boss ? 8 : 4); sfx(e.boss ? 'bossDie' : 'die', 1, e); }
  if (!e.def.noKill && !o.silent) game.kills++;
  if (!o.silent) {
    if (e.def.coins && e.def.coins[1] > 0) addCoins(grandi(e.def.coins[0], e.def.coins[1]) * S.coin, e.x, e.y + e.h, e.z);
    if (e.type === 'boar') { give('raw_meat', grandi(1, 2)); give('hide', 1); }
    if (BOSSES[e.type]) bossLoot(e);
    if (e.sentinel) sentinelLoot(e);
  }
  if (e.parent) { e.parent.crystals--; if (e.parent.crystals <= 0) { dmgNum(e.parent.x, e.parent.y + e.parent.h + 1, e.parent.z, 'Shield broken!', 'crit'); sfx('shatter', 1, e); } }
  if (S.volcano > 0 && !o.volcano && !e.def.noKill) {
    const dmg = e.maxHp * S.volcano;
    burst(e.x, e.y + 0.6, e.z, '#ff7a2a', 18, 6); sfx('boom', 0.7, e);
    for (const t of nearEnemies(e.x, e.z, 4)) if (t !== e && t.alive) damageEnemy(t, dmg, { volcano: true, aoe: true });
  }
  if (e.trait === 'explosive') {
    const x = e.x, z = e.z, dmg = e.dmg * 1.5;
    warnCircle(x, z, 3.5, 0.8, '#f28c28');
    after(0.8, () => { burst(x, surfaceAt(x, z) + 0.5, z, '#f28c28', 24, 7); sfx('boom', 1, { x, z }); if (Math.hypot(player.pos.x - x, player.pos.z - z) < 3.5) hurtPlayer(dmg, null); });
  }
  if (e.trial) trialKilled(e);
  if (e.altar) { e.altar.active = null; if (!e.sentinel) e.altar.used = true; }
  if (e.onDeath) e.onDeath(e);
}

function bossLoot(e) {
  addCoins(grandi(50, 80) * S.coin, e.x, e.y + e.h + 1, e.z);
  gainPU(randomPU(Math.random() < 0.7 ? 1 : 2));
  if (e.type === 'rootking') give('heartwood', 4);
  if (e.type === 'tidequeen') give('hide', 8);
  if (e.type === 'cindertoad') give('skysteel_ore', 6);
  banner(`${e.def.name} defeated`, 'Its treasure is yours', 3);
}
function sentinelLoot(e) {
  const sd = SENTINELS[e.sentinel];
  give(sd.part, 1);
  gainPU(randomPU(Math.random() < 0.7 ? 1 : 2));
  const a = world.sents.find(s => s.kind === e.sentinel);
  if (a) a.done = true;
  banner(`${sd.name} defeated`, `You recovered the ${ITEMS[sd.part].name.toLowerCase()}`, 3.5);
  addCoins(grandi(40, 60) * S.coin, e.x, e.y + e.h + 1, e.z);
}

// a boulder lobbed by Rootking or the Stone Sentinel, with a landing warning
function boulder(src, x, y, z, tx, tz, T, dmg) {
  const ty = surfaceAt(tx, tz);
  warnCircle(tx, tz, 2.4, T);
  lob(x, y, z, tx, ty, tz, T, { owner: 'enemy', kind: 'rock', dmg: 0, r: 0.1, src, onLand: (lx, lz) => {
    burst(lx, ty + 0.4, lz, '#8d8a84', 14, 5); sfx('slam', 0.8, { x: lx, z: lz });
    if (Math.hypot(player.pos.x - lx, player.pos.z - lz) < 2.4 && player.pos.y - ty < 1.8) hurtPlayer(dmg, src);
  } });
}
