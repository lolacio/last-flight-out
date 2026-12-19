// ---- the ending: repaired plane, take-off, and the fight against the Squall on top of the plane
const FINAL_Y = 150;
// walkable surfaces of the flying plane (plane sits at 0, FINAL_Y, 0 with its nose toward -z)
function deckAt(x, z) {
  let h = null;
  if (Math.abs(x) < 1.25 && z > -7.2 && z < 7) h = FINAL_Y + 1.3 + Math.sqrt(Math.max(0, 1.69 - x * x));
  if (Math.abs(x) < 11 && z > -3 && z < 0) h = Math.max(h === null ? -1e9 : h, FINAL_Y + 1.35);
  if (Math.abs(x) < 3.5 && z > 9.6 && z < 11.2) h = Math.max(h === null ? -1e9 : h, FINAL_Y + 2.0);
  return h;
}
function showRepairedPlane() {
  if (!world.wreck || world.repaired) return;
  world.wreck.g.visible = false;
  const { g } = buildPlane(false);
  g.position.copy(world.wreck.g.position); g.position.y += 0.35;
  g.rotation.y = world.wreck.ry;
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  worldRoot.add(g);
  world.repaired = g;
}
function cleanupFinal() {
  if (game.final && game.final.plane) scene.remove(game.final.plane);
  game.final = null;
  worldRoot.rotation.set(0, 0, 0);
}
function startFinal() {
  const fade = $('fade');
  fade.style.opacity = 1;
  sfx('wind');
  setTimeout(() => {
    clearEnemies(); clearFx();
    const { g, props } = buildPlane(false);
    g.position.set(0, FINAL_Y, 0);
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    scene.add(g);
    game.final = { t: 0, hull: 1000, flareCd: 0, lightT: 7, wingT: 16, tendrilT: 12, eyeT: 0, eyeOpen: 0, eyeK: 0, sway: 0, squall: null, tendrils: [], plane: g, props, won: false, lost: false };
    player.pos.set(0, deckAt(0, 3), 3); player.vel.set(0, 0, 0); player.yaw = 0; player.pitch = 0.12; player.pull = null;
    fade.style.opacity = 0;
    banner('Take off!', 'Hold on. Something is following you up.', 3.5);
    after(5, spawnSquall);
    after(9, () => toast('Stand by the cockpit (front of the plane) and press <b>E</b> to fire the flare cannon'));
  }, 900);
}
function spawnSquall() {
  const f = game.final;
  if (!f) return;
  const m = buildSquall();
  m.g.position.y = 7;
  const outer = new THREE.Group();
  outer.add(m.g);
  const model = Object.assign({}, m, { g: outer });
  const def = { name: 'The Squall', hp: 2500, dmg: 20, ai: 'squall', rad: 7.5, h: 14, boss: true, color: '#5a5f7a' };
  const e = makeEnemy('squall', def, model, 0, -32, { y: FINAL_Y + 2, yaw: 0 });
  e.flying = true; e.final = true;
  e.mult = o => (f.eyeOpen > 0 && (o.ranged || o.flare) ? 3 : 1);
  e.onDeath = finalWon;
  f.squall = e;
  banner('The Squall', 'The storm that downed you has come back', 3.5);
  sfx('roar'); sfx('thunder');
}
function deckSpot() {
  if (Math.random() < 0.55) return [grand(-10, 10), grand(-2.7, -0.3)];
  return [grand(-0.8, 0.8), grand(-6.8, 6.5)];
}
AI.squall = (e, dt, P) => {
  const f = game.final, m = e.model;
  f.sway += dt * 0.35;
  const tx = Math.sin(f.sway) * 10, ty = FINAL_Y + 2 + Math.sin(f.sway * 1.7) * 2;
  e.vx = (tx - e.x) * 1.5; e.vz = (-32 - e.z) * 1.5; e.vy = (ty - e.y) * 1.5;
  e.yaw = 0;
  m.cloud.rotation.y += dt * 0.15;
  const phase2 = e.hp < e.maxHp * 0.5;
  if (phase2) {
    f.eyeT -= dt;
    if (f.eyeT <= 0 && f.eyeOpen <= 0) { f.eyeOpen = 6; f.eyeT = 30; banner('The eye is open', 'Arrows and the flare cannon do triple damage', 2.5); sfx('roar'); }
  }
  if (f.eyeOpen > 0) f.eyeOpen -= dt;
  f.eyeK += ((f.eyeOpen > 0 ? 1 : 0) - f.eyeK) * Math.min(1, dt * 5);
  m.lidTop.position.y = lerp(0.9, 2.4, f.eyeK); m.lidBot.position.y = lerp(-0.9, -2.4, f.eyeK);
  m.eye.lookAt(P.x, P.y + 1, P.z);
  m.pupil.material.color.set(f.eyeOpen > 0 ? 0xff5a3a : 0xffe066);
  f.lightT -= dt;
  if (f.lightT <= 0) {
    f.lightT = phase2 ? 2.6 : 3.8;
    const spots = [[P.x + grand(-1, 1), P.z + grand(-1, 1)], deckSpot(), deckSpot()];
    if (phase2) spots.push(deckSpot());
    for (const [x, z] of spots) warnCircle(x, z, 2, 1.1, '#ffe066');
    const dmg = e.dmg;
    after(1.1, () => { if (game.final && !game.final.won) for (const [x, z] of spots) bolt(x, z, 2, dmg, 8); });
  }
  f.wingT -= dt;
  if (f.wingT <= 0) { f.wingT = phase2 ? 16 : 22; spawnFinalWings(3); }
  f.tendrilT -= dt;
  if (f.tendrilT <= 0) {
    f.tendrilT = 24;
    for (const side of [-1, 1]) if (!f.tendrils.some(t => t.side === side)) spawnTendril(side);
    toast('Tendrils are gripping the wings: cut them loose');
  }
};
function spawnFinalWings(n) {
  for (let i = 0; i < n; i++) {
    const e = spawnEnemy('razorwing', grand(-15, 15), -45, {});
    e.y = FINAL_Y + 14; e.final = true; e.state = 'perchFly';
    const side = Math.random() < 0.5 ? -1 : 1;
    e.px = side * grand(3, 10); e.pz = grand(-2.6, -0.4);
  }
  sfx('screech');
}
function finalWing(e, dt, P, d) {
  const f = game.final;
  if (e.state === 'perchFly') {
    const dy = deckAt(e.px, e.pz) + 0.35;
    flyTo(e, e.px, dy, e.pz, 12, dt);
    if (Math.hypot(e.x - e.px, e.y - dy, e.z - e.pz) < 0.8) e.state = 'perch';
    if (d < 4) e.state = 'chase';
    return true;
  }
  if (e.state === 'perch') {
    e.vx = e.vy = e.vz = 0;
    e.y = deckAt(e.px, e.pz) + 0.35;
    f.hull -= 1.5 * dt;
    if (Math.random() < dt * 3) burst(e.x, e.y, e.z, '#c9c3b5', 2, 2);
    if (d < 5) e.state = 'chase';
    return true;
  }
  return false;
}
function spawnTendril(side) {
  const f = game.final;
  if (!f || !f.squall || !f.squall.alive) return;
  const def = { name: 'Storm tendril', hp: 1, dmg: 14, ai: 'tendril', rad: 0.95, h: 8, noBar: true, noKill: true };
  const e = makeEnemy('tendril', def, buildTendril(), side * 10.3, -1.5, { hp: f.squall.maxHp * 0.06, y: FINAL_Y - 9 });
  e.flying = true; e.final = true; e.side = side; e.rise = 0; e.cd = 2;
  e.link = d => { if (f.squall && f.squall.alive) damageEnemy(f.squall, d, { silent: true, link: true }); };
  e.onDeath = () => { f.tendrils = f.tendrils.filter(t => t !== e); toast('A tendril lets go'); };
  f.tendrils.push(e);
}
AI.tendril = (e, dt, P, d) => {
  const f = game.final;
  e.vx = e.vz = e.vy = 0;
  e.rise = Math.min(1, e.rise + dt * 0.5);
  e.y = FINAL_Y - 9 + e.rise * 8.5;
  e.g.rotation.z = Math.sin(game.clock * 2 + e.side) * 0.12 * -e.side;
  if (e.rise < 1) return;
  f.hull -= 3.5 * dt;
  if (d < 3.4 && e.cd <= 0) {
    e.cd = 2.2;
    const x = e.x, z = e.z, dmg = e.dmg;
    warnCircle(x, z, 3.4, 0.6, '#ffe066');
    after(0.6, () => { if (e.alive && Math.hypot(player.pos.x - x, player.pos.z - z) < 3.4) { hurtPlayer(dmg, e, { melee: true }); knockPlayer(x, z, 4); } });
  }
};
function fireFlare() {
  const f = game.final;
  if (!f || f.flareCd > 0) return;
  const s = f.squall;
  if (!s || !s.alive) { toast('Nothing to shoot at yet'); return; }
  f.flareCd = 4;
  const ox = 0, oy = FINAL_Y + 3, oz = -9.5, cy = s.y + 7;
  const dx = s.x - ox, dy = cy - oy, dz = s.z - oz, l = Math.hypot(dx, dy, dz);
  shoot({ x: ox, y: oy, z: oz, vx: (dx / l) * 45, vy: (dy / l) * 45, vz: (dz / l) * 45, owner: 'player', kind: 'flare', dmg: s.maxHp * 0.03, r: 0.6, life: 3, target: s });
  burst(ox, oy, oz, '#ff9a3a', 16, 5);
  sfx('flare');
}
function updateFinal(dt) {
  const f = game.final;
  if (!f) return;
  f.t += dt;
  f.flareCd = Math.max(0, f.flareCd - dt);
  worldRoot.rotation.y += dt * 0.04;
  for (const p of f.props) p.rotation.z += dt * 40;
  stormSky(player.pos, game.flash);
  setAmbience(0.25, 1);
  if (player.pos.y < FINAL_Y - 12 && !f.won) {
    player.pos.set(0, deckAt(0, 2), 2); player.vel.set(0, 0, 0);
    hurtPlayer(15, null, { raw: true });
    toast('You fell off! The wind threw you back onto the plane');
  }
  if (f.hull <= 0 && !f.lost && !f.won) {
    f.lost = true; f.hull = 0;
    banner('The plane is going down', '', 2);
    sfx('bossDie');
    player.dead = true;
    localStorage.removeItem(SAVE_KEY);
    setTimeout(() => {
      $('end-title').textContent = 'The storm took the plane';
      $('end-body').innerHTML = `So close. The Squall tore your plane apart on day ${game.day + 1}.<br>${game.kills} creatures defeated &middot; time played ${fmtTime(game.playTime)}`;
      setState('end');
    }, 2200);
  }
}
function finalWon() {
  const f = game.final;
  if (!f || f.won) return;
  f.won = true;
  for (const e of enemies) if (e.alive && e.type !== 'squall') killEnemy(e, { silent: true });
  banner('The storm breaks', 'Clear skies ahead', 3.5);
  sfx('legendary');
  setTimeout(() => { $('fade').style.opacity = 1; }, 2600);
  setTimeout(() => { $('fade').style.opacity = 0; victory(); }, 3600);
}
