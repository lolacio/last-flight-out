// ---- combat: player attacks and harvesting, projectiles, telegraphs, hazards, shockwaves, particles, pickups, passive power-ups
const projectiles = [], hazards = [], warnings = [], rings = [], timers = [], pickups = [], fxMeshes = [];
const shakingNodes = new Set();
function after(t, fn) { timers.push({ t, fn }); }
function surfaceAt(x, z) {
  if (game.final) { const d = deckAt(x, z); return d === null ? FINAL_Y + 1.35 : d; }
  return Math.max(groundAt(x, z), -0.5);
}
function shakeAt(x, z, amt) { const d = Math.hypot(player.pos.x - x, player.pos.z - z); game.shake = Math.max(game.shake, amt * clamp(1 - d / 30, 0, 1)); }
function knockPlayer(x, z, power) {
  const dx = player.pos.x - x, dz = player.pos.z - z, d = Math.hypot(dx, dz) || 1;
  player.vel.x += (dx / d) * power; player.vel.z += (dz / d) * power; player.vel.y = Math.max(player.vel.y, 5); player.onGround = false;
}

// ---------- telegraphs (ground decals that follow the terrain) ----------
const WARN_MAT = new THREE.MeshBasicMaterial({ color: 0xff3b2f, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, fog: false });
function decalGeo(tris, lift = 0.08) {
  const pos = new Float32Array(tris.length * 3);
  for (let i = 0; i < tris.length; i++) { const [x, z] = tris[i]; pos[i * 3] = x; pos[i * 3 + 1] = surfaceAt(x, z) + lift; pos[i * 3 + 2] = z; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return g;
}
function circleTris(x, z, r, rings = 4, seg = 28) {
  const t = [];
  for (let ri = 0; ri < rings; ri++) {
    const r0 = (r * ri) / rings, r1 = (r * (ri + 1)) / rings;
    for (let s = 0; s < seg; s++) {
      const a0 = (s / seg) * TAU, a1 = ((s + 1) / seg) * TAU;
      const p00 = [x + Math.cos(a0) * r0, z + Math.sin(a0) * r0], p10 = [x + Math.cos(a0) * r1, z + Math.sin(a0) * r1], p11 = [x + Math.cos(a1) * r1, z + Math.sin(a1) * r1], p01 = [x + Math.cos(a1) * r0, z + Math.sin(a1) * r0];
      t.push(p00, p11, p10, p00, p01, p11);
    }
  }
  return t;
}
function addWarn(tris, dur, color) {
  const m = new THREE.Mesh(decalGeo(tris), WARN_MAT.clone());
  if (color) m.material.color.set(color);
  m.renderOrder = 2;
  fxRoot.add(m);
  const w = { m, t: 0, dur };
  warnings.push(w);
  return w;
}
function warnCircle(x, z, r, dur, color) { return addWarn(circleTris(x, z, r), dur, color); }
function warnRect(x, z, yaw, len, wid, dur, color) {
  const t = [], n = Math.ceil(len / 2), s = Math.sin(yaw), c = Math.cos(yaw);
  const W = (u, v) => [x + s * u + c * v, z + c * u - s * v];
  for (let i = 0; i < n; i++) {
    const u0 = (len * i) / n, u1 = (len * (i + 1)) / n;
    for (const [v0, v1] of [[-wid / 2, 0], [0, wid / 2]]) t.push(W(u0, v0), W(u1, v0), W(u1, v1), W(u0, v0), W(u1, v1), W(u0, v1));
  }
  return addWarn(t, dur, color);
}
function warnCone(x, z, yaw, r, half, dur, color) {
  const t = [], rings = 4, seg = 10;
  for (let ri = 0; ri < rings; ri++) {
    const r0 = (r * ri) / rings, r1 = (r * (ri + 1)) / rings;
    for (let s = 0; s < seg; s++) {
      const a0 = yaw - half + (2 * half * s) / seg, a1 = yaw - half + (2 * half * (s + 1)) / seg;
      const P2 = (rr, a) => [x + Math.sin(a) * rr, z + Math.cos(a) * rr];
      t.push(P2(r0, a0), P2(r1, a0), P2(r1, a1), P2(r0, a0), P2(r1, a1), P2(r0, a1));
    }
  }
  return addWarn(t, dur, color);
}
function inRect(px, pz, x, z, yaw, len, wid) {
  const dx = px - x, dz = pz - z, u = dx * Math.sin(yaw) + dz * Math.cos(yaw), v = dx * Math.cos(yaw) - dz * Math.sin(yaw);
  return u >= -PR && u <= len + PR && Math.abs(v) <= wid / 2 + PR;
}
function inCone(px, pz, x, z, yaw, r, half) {
  const dx = px - x, dz = pz - z, d = Math.hypot(dx, dz);
  if (d > r + PR) return false;
  return d < 1 || Math.abs(angDiff(yaw, Math.atan2(dx, dz))) <= half + 0.1;
}

// ---------- hazards on the ground ----------
const HAZ_COL = { acid: '#9be04a', fire: '#ff7a2a', poison: '#a65ad8', lava: '#ff4a1a' };
function hazard(x, z, r, life, dps, kind) {
  const m = new THREE.Mesh(decalGeo(circleTris(x, z, r, 3, 20), 0.1), new THREE.MeshBasicMaterial({ color: HAZ_COL[kind], transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
  m.renderOrder = 1;
  fxRoot.add(m);
  hazards.push({ x, z, r, life, t: 0, dps, kind, m, y: surfaceAt(x, z) });
}

// ---------- expanding shockwave rings you can jump over ----------
const RING_GEO = new THREE.CylinderGeometry(1, 1, 0.7, 48, 1, true);
function ring(x, z, speed, maxR, dmg, color = '#ffb36b') {
  const m = new THREE.Mesh(RING_GEO, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false }));
  const y = surfaceAt(x, z) + 0.35;
  m.position.set(x, y, z);
  fxRoot.add(m);
  rings.push({ x, z, y, r: 0.5, speed, maxR, dmg, hit: false, m });
}

// ---------- lightning ----------
const BOLT_GEO = new THREE.BoxGeometry(0.35, 60, 0.35);
function bolt(x, z, r, dmg, hull) {
  const y = surfaceAt(x, z);
  const m = new THREE.Mesh(BOLT_GEO, new THREE.MeshBasicMaterial({ color: 0xfff6c0, transparent: true, opacity: 1, fog: false }));
  m.position.set(x, y + 30, z);
  fxRoot.add(m);
  fxMeshes.push({ m, t: 0, life: 0.25 });
  burst(x, y + 0.3, z, '#ffe066', 14, 6);
  game.flash = 1;
  sfx('thunder', 1, { x, z });
  if (Math.hypot(player.pos.x - x, player.pos.z - z) < r + PR) hurtPlayer(dmg, null);
  if (hull && game.final) game.final.hull -= hull;
}
function rootSpike(x, z) {
  const y = surfaceAt(x, z);
  const m = new THREE.Mesh(cachedSpike(), MAT);
  m.position.set(x, y - 1.5, z); m.rotation.y = Math.random() * TAU;
  fxRoot.add(m);
  fxMeshes.push({ m, t: 0, life: 1.1, rise: y });
}
let spikeGeo = null;
const cachedSpike = () => spikeGeo || (spikeGeo = merge([P(G.cone(0.45, 2.2, 5), '#5b3d2a', [0, 1.1, 0]), P(G.cone(0.3, 1.5, 5), '#4f7a3a', [0.4, 0.75, 0.2], [0, 0, -0.3])]));
function tongueFx(e, yaw) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 15), new THREE.MeshBasicMaterial({ color: 0xd9578a }));
  m.position.set(e.x + Math.sin(yaw) * 8, e.y + 1.4, e.z + Math.cos(yaw) * 8);
  m.rotation.y = yaw;
  fxRoot.add(m);
  fxMeshes.push({ m, t: 0, life: 0.35, dispose: true });
}

// ---------- projectiles ----------
const PROJ_GEO = {};
function projGeo(kind) {
  if (PROJ_GEO[kind]) return PROJ_GEO[kind];
  const g = {
    arrow: () => merge([P(G.box(0.04, 0.04, 0.8), '#d8d2c4'), P(G.cone(0.05, 0.14, 4), '#45423f', [0, 0, -0.45], [-Math.PI / 2, 0, 0]), P(G.box(0.12, 0.02, 0.14), '#e0533a', [0, 0, 0.36])]),
    acid: () => merge([P(G.ico(0.32), '#9be04a')]),
    lava: () => merge([P(G.ico(0.45), '#ff7a2a')]),
    rock: () => merge([P(G.dod(0.7), '#8d8a84')]),
    shard: () => merge([P(G.oct(0.3), '#bfeaff', [0, 0, 0], [0, 0, 0], [0.6, 0.6, 1.8])]),
    bolt: () => merge([P(G.box(0.12, 0.12, 0.5), '#ffe066')]),
    flare: () => merge([P(G.ico(0.6), '#ff9a3a')]),
  }[kind]();
  return (PROJ_GEO[kind] = g);
}
function shoot(o) {
  const p = Object.assign({ g: 0, life: 4, r: 0.4, t: 0, alive: true }, o);
  const glow = p.kind === 'lava' || p.kind === 'shard' || p.kind === 'bolt' || p.kind === 'flare' || p.kind === 'acid';
  p.m = new THREE.Mesh(projGeo(p.kind), glow ? MAT_GLOW : MAT);
  p.m.position.set(p.x, p.y, p.z);
  fxRoot.add(p.m);
  projectiles.push(p);
  return p;
}
function lob(x, y, z, tx, ty, tz, T, o) {
  const g = 20;
  return shoot(Object.assign({ x, y, z, vx: (tx - x) / T, vz: (tz - z) / T, vy: (ty - y) / T + 0.5 * g * T, g, life: T + 2 }, o));
}
const _pv = new V3();
function updateProjectiles(dt) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.vy -= p.g * dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.t += dt;
    p.m.position.set(p.x, p.y, p.z);
    _pv.set(p.x + p.vx, p.y + p.vy, p.z + p.vz);
    p.m.lookAt(_pv);
    let done = false;
    if (p.owner === 'player') {
      for (const e of nearEnemies(p.x, p.z, p.r + 8)) {
        if (!e.alive || e.invuln) continue;
        if (Math.hypot(p.x - e.x, p.z - e.z) < e.rad + p.r && p.y > e.y - 0.3 && p.y < e.y + e.h + 0.3) {
          playerHitEnemy(e, p.dmg, { ranged: true, flare: p.kind === 'flare' });
          burst(p.x, p.y, p.z, '#ffffff', 4, 2);
          done = true; break;
        }
      }
      if (!done && p.target && p.target.alive) {
        const e = p.target, cy = e.y + e.h / 2;
        if (Math.hypot(p.x - e.x, p.y - cy, p.z - e.z) < e.rad + 1) { playerHitEnemy(e, p.dmg, { ranged: true, flare: p.kind === 'flare', noCrit: p.kind === 'flare' }); done = true; }
      }
    } else {
      const pp = player.pos;
      if (Math.hypot(p.x - pp.x, p.z - pp.z) < PR + p.r && p.y > pp.y - 0.2 && p.y < pp.y + 1.9) {
        if (p.dmg) hurtPlayer(p.dmg, p.src, { slow: p.slow });
        if (p.onLand) p.onLand(p.x, p.z);
        done = true;
      }
    }
    if (!done) {
      const fl = game.final ? (deckAt(p.x, p.z) ?? -1e9) : groundAt(p.x, p.z);
      if (p.y <= fl) { if (p.onLand) p.onLand(p.x, p.z); else burst(p.x, fl + 0.1, p.z, '#b4a37a', 3, 2); done = true; }
      else if (p.t > p.life || (game.final && p.y < FINAL_Y - 40)) done = true;
    }
    if (done) { fxRoot.remove(p.m); projectiles.splice(i, 1); }
  }
}

// ---------- particles (one instanced mesh) ----------
const PART_N = 500;
const partMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), PART_N);
partMesh.frustumCulled = false;
const parts = [];
for (let i = 0; i < PART_N; i++) { parts.push({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 0.15, t: 0 }); partMesh.setMatrixAt(i, ZERO_M); partMesh.setColorAt(i, new THREE.Color(1, 1, 1)); }
fxRoot.add(partMesh);
let partNext = 0;
const _pc = new THREE.Color(), _pm = new THREE.Matrix4(), _pq = new THREE.Quaternion(), _ps = new V3(), _pp = new V3();
function burst(x, y, z, color, n, speed) {
  _pc.set(color);
  for (let k = 0; k < n; k++) {
    const i = partNext; partNext = (partNext + 1) % PART_N;
    const p = parts[i];
    const a = Math.random() * TAU, u = Math.random() * 2 - 1, s = Math.sqrt(1 - u * u), v = speed * (0.4 + Math.random() * 0.6);
    Object.assign(p, { x, y, z, vx: Math.cos(a) * s * v, vy: Math.abs(u) * v + speed * 0.3, vz: Math.sin(a) * s * v, life: 0.5 + Math.random() * 0.5, t: 0, s: 0.08 + Math.random() * 0.14 });
    partMesh.setColorAt(i, _pc);
  }
  partMesh.instanceColor.needsUpdate = true;
}
function updateParticles(dt) {
  let any = false;
  for (let i = 0; i < PART_N; i++) {
    const p = parts[i];
    if (p.life <= 0) continue;
    any = true;
    p.t += dt;
    if (p.t >= p.life) { p.life = 0; partMesh.setMatrixAt(i, ZERO_M); continue; }
    p.vy -= 14 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    const k = p.s * (1 - p.t / p.life);
    _pm.compose(_pp.set(p.x, p.y, p.z), _pq, _ps.set(k, k, k));
    partMesh.setMatrixAt(i, _pm);
  }
  if (any) partMesh.instanceMatrix.needsUpdate = true;
}

// ---------- ground pickups (overflow items) ----------
const PICK_GEO = new THREE.DodecahedronGeometry(0.22, 0);
function spawnPickup(id, n, x, y, z) {
  const m = new THREE.Mesh(PICK_GEO, new THREE.MeshLambertMaterial({ color: ITEMS[id].color, emissive: 0x222222 }));
  m.position.set(x, y, z);
  fxRoot.add(m);
  pickups.push({ id, n, x, y, z, vy: 3, m, t: 0 });
}
function updatePickups(dt) {
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i];
    p.t += dt;
    const g = surfaceAt(p.x, p.z) + 0.3;
    p.vy -= 18 * dt; p.y += p.vy * dt;
    if (p.y < g) { p.y = g; p.vy = 0; }
    p.m.position.set(p.x, p.y + Math.sin(p.t * 3) * 0.08, p.z);
    p.m.rotation.y += dt * 2;
    if (p.t > 1 && Math.hypot(player.pos.x - p.x, player.pos.z - p.z) < 1.8 && Math.abs(player.pos.y - p.y) < 2) {
      const left = invAdd(p.id, p.n);
      if (left < p.n) { pickupToast(p.id, p.n - left); invChanged(); sfx('pickup'); }
      p.n = left;
      if (!left) { fxRoot.remove(p.m); p.m.material.dispose(); pickups.splice(i, 1); }
    }
  }
}

function clearFx() {
  for (const a of [projectiles, hazards, warnings, rings, fxMeshes]) { for (const o of a) { fxRoot.remove(o.m); if (o.m.material !== MAT && o.m.material !== MAT_GLOW && o.m.material.dispose) o.m.material.dispose(); if (o.m.geometry && !o.keepGeo && o.m.geometry !== RING_GEO && o.m.geometry !== BOLT_GEO && o.m.geometry !== spikeGeo && !Object.values(PROJ_GEO).includes(o.m.geometry)) o.m.geometry.dispose(); } a.length = 0; }
  for (const p of pickups) fxRoot.remove(p.m);
  pickups.length = 0; timers.length = 0;
  for (const p of parts) p.life = 0;
  for (let i = 0; i < PART_N; i++) partMesh.setMatrixAt(i, ZERO_M);
  partMesh.instanceMatrix.needsUpdate = true;
}

function updateEffects(dt) {
  for (let i = timers.length - 1; i >= 0; i--) { const t = timers[i]; t.t -= dt; if (t.t <= 0) { timers.splice(i, 1); t.fn(); } }
  for (let i = warnings.length - 1; i >= 0; i--) {
    const w = warnings[i];
    w.t += dt;
    const k = w.t / w.dur;
    w.m.material.opacity = k < 1 ? 0.18 + 0.4 * k + (k > 0.85 ? 0.25 : 0) : Math.max(0, 0.6 - (w.t - w.dur) * 4);
    if (w.t > w.dur + 0.15) { fxRoot.remove(w.m); w.m.geometry.dispose(); w.m.material.dispose(); warnings.splice(i, 1); }
  }
  const pp = player.pos;
  for (let i = hazards.length - 1; i >= 0; i--) {
    const h = hazards[i];
    h.t += dt;
    h.m.material.opacity = 0.55 * clamp((h.life - h.t) / 0.5, 0, 1) * (0.85 + Math.sin(h.t * 8) * 0.15);
    if (Math.random() < dt * 6) burst(h.x + grand(-h.r, h.r) * 0.7, h.y + 0.2, h.z + grand(-h.r, h.r) * 0.7, HAZ_COL[h.kind], 1, 1.2);
    const inside = Math.hypot(pp.x - h.x, pp.z - h.z) < h.r + PR * 0.5 && (h.kind === 'poison' ? Math.abs(pp.y - h.y) < 3 : pp.y - h.y < 0.6);
    if (inside) { hurtPlayer(h.dps * dt, null, { quiet: true }); player.hurtFlash = Math.min(0.5, player.hurtFlash + dt * 1.5); }
    if (h.t >= h.life) { fxRoot.remove(h.m); h.m.geometry.dispose(); h.m.material.dispose(); hazards.splice(i, 1); }
  }
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i];
    r.r += r.speed * dt;
    r.m.scale.set(r.r, 1, r.r);
    r.m.material.opacity = 0.75 * (1 - r.r / r.maxR);
    if (!r.hit && Math.abs(Math.hypot(pp.x - r.x, pp.z - r.z) - r.r) < 0.7 && pp.y - r.y < 0.4) { r.hit = true; hurtPlayer(r.dmg, null); }
    if (r.r >= r.maxR) { fxRoot.remove(r.m); r.m.material.dispose(); rings.splice(i, 1); }
  }
  for (let i = fxMeshes.length - 1; i >= 0; i--) {
    const f = fxMeshes[i];
    f.t += dt;
    if (f.rise !== undefined) { const k = f.t < 0.15 ? f.t / 0.15 : f.t > f.life - 0.3 ? (f.life - f.t) / 0.3 : 1; f.m.position.y = f.rise - 2.2 + 2.2 * k; }
    else if (f.m.material.opacity !== undefined && f.m.material.transparent) f.m.material.opacity = 1 - f.t / f.life;
    if (f.t >= f.life) { fxRoot.remove(f.m); if (f.dispose) { f.m.geometry.dispose(); } if (f.m.material !== MAT) f.m.material.dispose(); fxMeshes.splice(i, 1); }
  }
  for (const n of shakingNodes) {
    n.shake -= dt * 4;
    const pool = world.pools[n.type];
    if (n.shake <= 0 || !n.alive) { shakingNodes.delete(n); if (n.alive) pool.set(n.idx, n.m); continue; }
    const w = Math.sin(n.shake * 30) * 0.06 * n.shake;
    _pm.copy(n.m).multiply(new THREE.Matrix4().makeRotationZ(w));
    pool.set(n.idx, _pm);
  }
  updateProjectiles(dt);
  updatePickups(dt);
  updatePassives(dt);
  game.flash = Math.max(0, (game.flash || 0) - dt * 4);
}

// ---------- player attacks ----------
const _cd = new V3(), _co = new V3();
function updateAttack(dt) {
  const p = player;
  p.swingCd -= dt;
  if (p.swingT < 1) p.swingT = Math.min(1, p.swingT + dt / (p.swingDur || 0.4));
  if (p.pendingHit >= 0) { p.pendingHit -= dt; if (p.pendingHit < 0) resolveSwing(); }
  const id = heldId(), it = id ? ITEMS[id] : null;
  if (game.lmb && !p.dead) {
    if (it && it.kind === 'bow') {
      if (invCount('arrow') > 0 || game.creative) { p.drawing = true; p.draw = Math.min(1, p.draw + (dt / 0.8) * S.atk * twinMult()); }
      else if (!p.drawing && !p.noArrowT) { toast('You have no arrows (craft them at a bow bench)'); p.noArrowT = 1; game.lmb = false; }
    } else if (it && it.food) eat(p.sel);
    else if (it && it.kind !== 'station') startSwing();
    else if (!it) startSwing();
  } else if (p.drawing) releaseBow();
  if (p.drawing && (!it || it.kind !== 'bow')) { p.drawing = false; p.draw = 0; }
  p.noArrowT = 0;
}
function startSwing() {
  const p = player;
  if (p.swingCd > 0) return;
  const it = ITEMS[heldId()];
  const base = it && it.tool === 'sword' ? 0.42 : it && it.kind === 'tool' ? 0.5 : 0.42;
  const dur = base / (S.atk * twinMult());
  p.swingCd = dur; p.swingDur = dur; p.swingT = 0; p.pendingHit = dur * 0.3;
  if (!game.creative) { p.st = Math.max(0, p.st - 4); p.stPause = 0.6; }
  sfx('swing', 0.6);
}
function resolveSwing() {
  const it = ITEMS[heldId()];
  camera.getWorldPosition(_co); camera.getWorldDirection(_cd);
  const cand = nearEnemies(player.pos.x, player.pos.z, REACH + 5);
  let best = null;
  for (let t = 0.3; t <= REACH && !best; t += 0.25) {
    const x = _co.x + _cd.x * t, y = _co.y + _cd.y * t, z = _co.z + _cd.z * t;
    for (const e of cand) if (e.alive && !e.invuln && Math.hypot(x - e.x, z - e.z) < e.rad + 0.3 && y > e.y - 0.3 && y < e.y + e.h + 0.3) { best = e; break; }
  }
  if (!best) {
    let bd = 1e9;
    const fy = Math.atan2(-Math.sin(player.yaw), -Math.cos(player.yaw));
    for (const e of cand) {
      if (!e.alive || e.invuln) continue;
      const dx = e.x - player.pos.x, dz = e.z - player.pos.z, d = Math.hypot(dx, dz) - e.rad;
      if (d > REACH - 0.3 || d > bd) continue;
      if (Math.abs(angDiff(fy, Math.atan2(dx, dz))) > 0.55) continue;
      if (_co.y < e.y - 1.2 || _co.y > e.y + e.h + 1.5) continue;
      bd = d; best = e;
    }
  }
  if (best) {
    const base = it ? it.dmg || 3 : 4;
    playerHitEnemy(best, base * S.melee, { melee: true, axe: it && it.tool === 'axe' });
    burst(best.x, best.y + best.h * 0.6, best.z, '#ffffff', 5, 3);
    sfx('hit');
    hitMarker();
    return;
  }
  const node = rayNode(_co, _cd);
  if (node) harvest(node, it);
}
function playerHitEnemy(e, dmg, o = {}) {
  let crit = false;
  if (!o.noCrit && Math.random() < S.crit) { dmg *= 2; crit = true; }
  if (o.ranged) dmg *= 1;
  const dealt = damageEnemy(e, dmg, Object.assign({ crit, fromPlayer: true }, o));
  if (dealt <= 0) return 0;
  if (S.leech) { player.hp = Math.min(player.maxHp, player.hp + S.leech); }
  if (S.burn && Math.random() < S.burn && e.alive) { e.burnT = 3; e.burnDps = 4 * passiveScale(); }
  if (S.net && e.alive) { e.slowT = 2; e.slowAmt = S.net; }
  if (S.echo && !o.echo) {
    player.hits++;
    if (player.hits % 5 === 0) {
      ring(e.x, e.z, 14, 5, 0, '#bfe7f2');
      for (const t of nearEnemies(e.x, e.z, 5)) if (t !== e && t.alive) damageEnemy(t, dmg * S.echo, { echo: true, aoe: true });
    }
  }
  return dealt;
}
function releaseBow() {
  const p = player, it = ITEMS[heldId()];
  const draw = p.draw;
  p.drawing = false; p.draw = 0;
  if (!it || it.kind !== 'bow' || draw < 0.15) return;
  if (!game.creative) { if (invCount('arrow') <= 0) return; invTake('arrow', 1); }
  camera.getWorldPosition(_co); camera.getWorldDirection(_cd);
  const sp = 22 + 32 * draw;
  shoot({ x: _co.x + _cd.x * 0.5, y: _co.y + _cd.y * 0.5 - 0.05, z: _co.z + _cd.z * 0.5, vx: _cd.x * sp, vy: _cd.y * sp, vz: _cd.z * sp, g: 9, owner: 'player', kind: 'arrow', dmg: it.dmg * (0.35 + 0.65 * draw) * S.ranged, life: 4, r: 0.35 });
  sfx('bow');
}

// ---------- harvesting ----------
function rayNode(o, dir) {
  const cand = world.nodeGrid.query(player.pos.x, player.pos.z, REACH + 2);
  let best = null, bestT = 1e9;
  for (const n of cand) {
    if (!n.alive) continue;
    const r = (n.def.hitR || Math.max(n.rad, 0.5) + 0.15) * (n.def.hitR ? n.s : 1), top = n.y + n.def.h * n.s;
    const ox = o.x - n.x, oz = o.z - n.z, a = dir.x * dir.x + dir.z * dir.z, b = 2 * (ox * dir.x + oz * dir.z), c = ox * ox + oz * oz - r * r;
    let t0, t1;
    if (a < 1e-6) { if (c > 0) continue; t0 = 0; t1 = 99; }
    else { const disc = b * b - 4 * a * c; if (disc < 0) continue; const sq = Math.sqrt(disc); t0 = (-b - sq) / (2 * a); t1 = (-b + sq) / (2 * a); if (t1 < 0) continue; t0 = Math.max(0, t0); }
    let t = null;
    const y0 = o.y + dir.y * t0;
    if (y0 >= n.y - 0.3 && y0 <= top + 0.3) t = t0;
    else if (y0 > top && dir.y < 0) { const tt = (top - o.y) / dir.y; if (tt >= t0 && tt <= t1) t = tt; }
    if (t === null || t > REACH + 0.2) continue;
    if (t < bestT) { bestT = t; best = n; }
  }
  return best;
}
function harvest(n, it) {
  const def = n.def, tool = it && it.kind === 'tool' ? it.tool : null, tier = tool ? it.tier : 0;
  let power;
  if (def.cat === 'soft') power = 99;
  else if (def.cat === 'tar') power = 1;
  else {
    const right = (def.cat === 'tree' && tool === 'axe') || (def.cat === 'rock' && tool === 'pick');
    const eff = right ? tier : 0;
    if (eff < def.hard) {
      toast(`Needs a ${TIER_TOOL_NAME[def.hard]} ${def.cat === 'tree' ? 'axe' : 'pickaxe'} or better`);
      sfx('deny'); n.shake = 0.5; shakingNodes.add(n);
      return;
    }
    power = (right ? 1 + tier : 0.6) * S.gather;
  }
  if (game.creative) power = 99;
  n.hp -= power;
  n.shake = 1; shakingNodes.add(n);
  const col = def.cat === 'tree' ? '#8a6a45' : def.cat === 'rock' ? (ORE_COL[n.type] || '#9a958c') : def.cat === 'tar' ? '#2a2420' : '#7DB35A';
  burst(_co.x + _cd.x * 1.8, _co.y + _cd.y * 1.8, _co.z + _cd.z * 1.8, col, 6, 3);
  sfx(def.cat === 'tree' ? 'chop' : def.cat === 'rock' ? 'mine' : 'pluck');
  hitMarker();
  if (def.cat === 'tar') { give('crude_oil', 1); if (n.hp <= 0) killNode(n); return; }
  if (n.hp <= 0) {
    for (const [id, a, b] of def.drops) { const k = grandi(a, b); if (k > 0) give(id, k); }
    killNode(n);
  }
}
function killNode(n) {
  n.alive = false;
  world.pools[n.type].hide(n.idx);
  shakingNodes.delete(n);
  if (n.solid) world.solid.remove(n.solid);
  n.respawnAt = game.clock + (DIFF.day + DIFF.night) * 2;
  world.dead.push(n);
  if (n.def.cat === 'tree') { burst(n.x, n.y + n.def.h * 0.7, n.z, '#4d8f3f', 24, 5); sfx('fell'); }
  else if (n.def.cat === 'rock') burst(n.x, n.y + 0.6, n.z, '#8d8a84', 16, 4);
}
function restoreNode(n) {
  n.alive = true;
  n.hp = n.def.cat === 'soft' ? 1 : n.def.cat === 'tar' ? 24 : 3 * (1 + n.def.hard);
  world.pools[n.type].set(n.idx, n.m);
  if (n.solid) world.solid.add(n.solid);
}

// ---------- passive power-ups: propeller blades, fireflies, drones ----------
const orb = { blades: [], flies: [], drones: [], ang: 0, flyT: 0 };
let bladeGeo = null, flyGeo = null, droneGeo = null;
function syncOrbiters() {
  const want = { blades: S.blades || 0, flies: Math.min(S.fireflies || 0, 8), drones: Math.min(S.drones || 0, 6) };
  bladeGeo = bladeGeo || merge([P(G.box(0.12, 0.05, 1.1), '#c9c3b5'), P(G.box(0.18, 0.08, 0.18), '#F28C28')]);
  flyGeo = flyGeo || merge([P(G.ico(0.09), '#ffe066')]);
  droneGeo = droneGeo || merge([P(G.box(0.4, 0.14, 0.4), '#4FB3A9'), P(G.box(0.9, 0.04, 0.08), '#2a2c3e', [0, 0.1, 0]), P(G.box(0.08, 0.04, 0.9), '#2a2c3e', [0, 0.1, 0]), P(G.box(0.1, 0.08, 0.1), '#ffe066', [0, -0.05, 0.2])]);
  for (const [k, geo, mat] of [['blades', bladeGeo, MAT], ['flies', flyGeo, MAT_GLOW], ['drones', droneGeo, MAT]]) {
    const arr = orb[k];
    while (arr.length < want[k]) { const m = new THREE.Mesh(geo, mat); fxRoot.add(m); arr.push({ m, cd: Math.random() }); }
    while (arr.length > want[k]) fxRoot.remove(arr.pop().m);
  }
}
function nearestEnemy(x, z, r, skip) {
  let best = null, bd = r;
  for (const e of nearEnemies(x, z, r)) {
    if (!e.alive || e.invuln || e.passive || (skip && skip.has(e))) continue;
    const d = Math.hypot(e.x - x, e.z - z);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}
function updatePassives(dt) {
  const p = player.pos, sc = passiveScale();
  orb.ang += dt * 4;
  const nb = orb.blades.length;
  orb.blades.forEach((b, i) => {
    const a = orb.ang + (i / nb) * TAU, x = p.x + Math.cos(a) * 1.8, z = p.z + Math.sin(a) * 1.8, y = p.y + 1.0;
    b.m.position.set(x, y, z); b.m.rotation.y = -a; b.m.rotation.x = orb.ang * 3;
    for (const e of nearEnemies(x, z, 0.9)) {
      if (!e.alive || e.invuln || e.passive || e.bladeCd > 0 || y < e.y - 0.3 || y > e.y + e.h + 0.3) continue;
      e.bladeCd = 0.45;
      damageEnemy(e, 15 * sc, { aoe: true });
      burst(x, y, z, '#c9c3b5', 3, 2);
    }
  });
  orb.flyT -= dt;
  const zapNow = orb.flyT <= 0;
  if (zapNow) orb.flyT = 2;
  const used = new Set();
  orb.flies.forEach((f, i) => {
    const a = -orb.ang * 0.6 + (i / orb.flies.length) * TAU;
    f.m.position.set(p.x + Math.cos(a) * 0.9, p.y + 2.1 + Math.sin(orb.ang + i) * 0.15, p.z + Math.sin(a) * 0.9);
    if (zapNow) {
      const e = nearestEnemy(p.x, p.z, 12, used);
      if (e) { used.add(e); zapLine(f.m.position, e); damageEnemy(e, 5 * sc, { aoe: true }); }
    }
  });
  orb.drones.forEach((d, i) => {
    const side = i % 2 ? 1 : -1, row = Math.floor(i / 2);
    const tx = p.x + Math.cos(player.yaw) * side * (1.4 + row * 0.6) + Math.sin(player.yaw) * 1.2, tz = p.z - Math.sin(player.yaw) * side * (1.4 + row * 0.6) + Math.cos(player.yaw) * 1.2;
    d.m.position.x += (tx - d.m.position.x) * Math.min(1, dt * 5);
    d.m.position.z += (tz - d.m.position.z) * Math.min(1, dt * 5);
    d.m.position.y += (p.y + 2.6 + Math.sin(game.clock * 3 + i) * 0.15 - d.m.position.y) * Math.min(1, dt * 5);
    d.cd -= dt;
    if (d.cd <= 0) {
      const e = nearestEnemy(d.m.position.x, d.m.position.z, 22);
      if (e) {
        d.cd = 0.5;
        const ty = e.y + e.h * 0.5, dx = e.x - d.m.position.x, dy = ty - d.m.position.y, dz = e.z - d.m.position.z, l = Math.hypot(dx, dy, dz) || 1;
        d.m.lookAt(e.x, ty, e.z);
        shoot({ x: d.m.position.x, y: d.m.position.y, z: d.m.position.z, vx: (dx / l) * 30, vy: (dy / l) * 30, vz: (dz / l) * 30, owner: 'player', kind: 'bolt', dmg: 4 * sc, r: 0.3, life: 1.2, target: e });
      } else d.cd = 0.25;
    }
  });
}
function zapLine(from, e) {
  const to = new V3(e.x, e.y + e.h * 0.6, e.z), mid = from.clone().add(to).multiplyScalar(0.5), len = from.distanceTo(to);
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, len), new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true }));
  m.position.copy(mid); m.lookAt(to);
  fxRoot.add(m);
  fxMeshes.push({ m, t: 0, life: 0.15, dispose: true });
  sfx('zap', 0.5);
}
