// ---- interface: item icons, HUD, hotbar, toasts, floating numbers, minimap and map, inventory and crafting, trader, plane repair
const $ = id => document.getElementById(id);
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${clamp(((n >> 16) & 255) * k, 0, 255) | 0},${clamp(((n >> 8) & 255) * k, 0, 255) | 0},${clamp((n & 255) * k, 0, 255) | 0})`;
}
function rrect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function poly(c, pts, fill, stroke) { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fillStyle = fill; c.fill(); if (stroke) { c.strokeStyle = stroke; c.lineWidth = 2.5; c.stroke(); } }
function circ(c, x, y, r, fill) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = fill; c.fill(); }

// ---------- item icons drawn once on a canvas ----------
const ICONS = {};
function drawTool(c, tool, col) {
  c.save(); c.translate(32, 32); c.rotate(-Math.PI / 4);
  c.fillStyle = '#8a6a45'; rrect(c, -3.5, -6, 7, 34, 3); c.fill();
  if (tool === 'pick') { poly(c, [[-22, -10], [0, -18], [22, -10], [18, -6], [0, -12], [-18, -6]], col, shade(col, 0.6)); }
  else if (tool === 'axe') { poly(c, [[2, -20], [16, -24], [20, -8], [16, 4], [2, -2]], col, shade(col, 0.6)); }
  else { c.fillStyle = '#4a4a55'; rrect(c, -10, 14, 20, 5, 2); c.fill(); poly(c, [[-4, 14], [-4, -20], [0, -28], [4, -20], [4, 14]], col, shade(col, 0.6)); }
  c.restore();
}
function itemIcon(id) {
  if (ICONS[id]) return ICONS[id];
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const c = cv.getContext('2d'), it = ITEMS[id], col = it ? it.color : '#f2c94c', dark = shade(col, 0.62), light = shade(col, 1.3);
  c.lineJoin = 'round'; c.lineCap = 'round';
  const kind = it ? it.kind : 'coin';
  switch (kind) {
    case 'coin': circ(c, 32, 32, 20, '#c9a030'); circ(c, 32, 32, 16, '#f2c94c'); c.fillStyle = '#c9a030'; c.font = 'bold 18px sans-serif'; c.textAlign = 'center'; c.fillText('C', 32, 39); break;
    case 'wood': c.fillStyle = dark; rrect(c, 8, 22, 48, 22, 9); c.fill(); c.fillStyle = col; rrect(c, 8, 22, 42, 22, 9); c.fill(); c.fillStyle = light; c.beginPath(); c.ellipse(49, 33, 7, 11, 0, 0, TAU); c.fill(); c.strokeStyle = dark; c.lineWidth = 2; c.beginPath(); c.ellipse(49, 33, 3.5, 6, 0, 0, TAU); c.stroke(); break;
    case 'stone': poly(c, [[12, 44], [18, 22], [34, 14], [50, 22], [54, 42], [40, 50], [22, 50]], col, dark); poly(c, [[20, 24], [34, 17], [44, 24], [30, 30]], light); break;
    case 'powder': c.fillStyle = col; c.beginPath(); c.moveTo(8, 50); c.quadraticCurveTo(32, 4, 56, 50); c.closePath(); c.fill(); for (let i = 0; i < 9; i++) circ(c, 18 + ((i * 17) % 30), 40 - ((i * 7) % 16), 1.6, dark); break;
    case 'fiber': c.strokeStyle = col; c.lineWidth = 3.5; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(20 + i * 4, 54); c.quadraticCurveTo(14 + i * 7, 30, 22 + i * 5, 10); c.stroke(); } break;
    case 'rope': c.strokeStyle = col; c.lineWidth = 5; for (let r = 18; r > 4; r -= 6) { c.beginPath(); c.arc(32, 32, r, 0, TAU); c.stroke(); } c.strokeStyle = dark; c.lineWidth = 1.5; c.beginPath(); c.arc(32, 32, 21, 0, TAU); c.stroke(); break;
    case 'ore': poly(c, [[12, 44], [18, 22], [34, 14], [50, 22], [54, 42], [40, 50], [22, 50]], '#7b776f', '#55524c'); [[24, 28], [38, 24], [30, 40], [44, 38]].forEach(([x, y]) => poly(c, [[x, y - 6], [x + 5, y], [x, y + 6], [x - 5, y]], col)); break;
    case 'bar': poly(c, [[10, 44], [18, 26], [46, 26], [54, 44]], col, dark); poly(c, [[18, 26], [46, 26], [42, 20], [22, 20]], light); break;
    case 'glass': c.fillStyle = 'rgba(191,231,242,.75)'; rrect(c, 14, 10, 36, 44, 4); c.fill(); c.strokeStyle = '#7fb3c4'; c.lineWidth = 2.5; c.stroke(); c.strokeStyle = '#fff'; c.beginPath(); c.moveTo(22, 20); c.lineTo(30, 14); c.moveTo(22, 30); c.lineTo(38, 18); c.stroke(); break;
    case 'oil': c.fillStyle = '#2a2420'; c.beginPath(); c.moveTo(32, 8); c.bezierCurveTo(52, 34, 50, 54, 32, 54); c.bezierCurveTo(14, 54, 12, 34, 32, 8); c.fill(); circ(c, 26, 40, 4, '#5a4a40'); break;
    case 'fuelcan': c.fillStyle = col; rrect(c, 14, 16, 34, 40, 5); c.fill(); c.fillStyle = dark; rrect(c, 20, 8, 16, 10, 3); c.fill(); c.strokeStyle = light; c.lineWidth = 3; c.beginPath(); c.moveTo(18, 22); c.lineTo(44, 50); c.moveTo(44, 22); c.lineTo(18, 50); c.stroke(); break;
    case 'hide': poly(c, [[14, 14], [24, 20], [40, 20], [50, 14], [48, 30], [52, 50], [38, 46], [26, 46], [12, 50], [16, 30]], col, dark); break;
    case 'arrow': c.save(); c.translate(32, 32); c.rotate(-Math.PI / 4); c.fillStyle = '#d8d2c4'; c.fillRect(-2, -22, 4, 44); poly(c, [[0, -30], [6, -20], [-6, -20]], '#45423f'); poly(c, [[-2, 18], [-8, 26], [-2, 24]], '#e0533a'); poly(c, [[2, 18], [8, 26], [2, 24]], '#e0533a'); c.restore(); break;
    case 'food':
      if (id === 'berries') { [[24, 28], [38, 26], [30, 40], [42, 40], [20, 42]].forEach(([x, y]) => { circ(c, x, y, 8, col); circ(c, x - 2, y - 3, 2.5, '#f08a9a'); }); circ(c, 32, 16, 4, '#4d8f3f'); }
      else if (id === 'glowcap') { c.fillStyle = '#e8e0d0'; c.fillRect(28, 30, 8, 22); c.fillStyle = col; c.beginPath(); c.ellipse(32, 30, 20, 13, 0, Math.PI, 0); c.fill(); circ(c, 24, 25, 3, '#d6fff3'); circ(c, 38, 22, 2.5, '#d6fff3'); }
      else if (id === 'jungle_stew') { c.fillStyle = '#6b4a2a'; c.beginPath(); c.ellipse(32, 36, 24, 16, 0, 0, Math.PI); c.fill(); c.fillStyle = col; c.beginPath(); c.ellipse(32, 36, 22, 7, 0, 0, TAU); c.fill(); circ(c, 26, 35, 3, '#f2a23a'); circ(c, 38, 36, 3, '#9a4f2c'); }
      else if (id.indexOf('meat') >= 0) { c.fillStyle = '#e8e0d0'; rrect(c, 36, 28, 18, 7, 3); c.fill(); circ(c, 54, 28, 4, '#e8e0d0'); circ(c, 54, 35, 4, '#e8e0d0'); c.fillStyle = col; c.beginPath(); c.ellipse(26, 32, 17, 14, -0.3, 0, TAU); c.fill(); c.strokeStyle = dark; c.lineWidth = 2; c.stroke(); }
      else { c.fillStyle = col; c.beginPath(); c.ellipse(32, 34, 17, 20, 0.4, 0, TAU); c.fill(); circ(c, 26, 26, 4, light); c.fillStyle = '#4d8f3f'; c.fillRect(31, 10, 3, 8); }
      break;
    case 'tool': drawTool(c, it.tool, col); break;
    case 'armor': poly(c, [[16, 12], [26, 16], [38, 16], [48, 12], [56, 22], [48, 28], [46, 54], [18, 54], [16, 28], [8, 22]], col, dark); c.strokeStyle = light; c.lineWidth = 2.5; c.beginPath(); c.moveTo(32, 20); c.lineTo(32, 50); c.stroke(); break;
    case 'bow': c.strokeStyle = col; c.lineWidth = 5; c.beginPath(); c.arc(16, 32, 26, -1.1, 1.1); c.stroke(); c.strokeStyle = '#f3ead2'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(16 + Math.cos(-1.1) * 26, 32 + Math.sin(-1.1) * 26); c.lineTo(16 + Math.cos(1.1) * 26, 32 + Math.sin(1.1) * 26); c.stroke(); break;
    case 'station': c.fillStyle = '#7d5f3d'; rrect(c, 10, 30, 44, 22, 3); c.fill(); c.fillStyle = '#a5814f'; rrect(c, 8, 24, 48, 8, 3); c.fill(); c.fillStyle = '#F28C28'; c.font = 'bold 15px sans-serif'; c.textAlign = 'center'; c.fillText(it.name.split(' ').map(w => w[0]).join('').toUpperCase(), 32, 47); break;
    case 'part': { c.save(); c.translate(32, 32); c.fillStyle = col; for (let i = 0; i < 8; i++) { c.rotate(TAU / 8); c.fillRect(-4, -24, 8, 10); } circ(c, 0, 0, 17, col); circ(c, 0, 0, 7, '#2a2c3e'); c.restore(); break; }
    default: circ(c, 32, 32, 16, col);
  }
  return (ICONS[id] = cv.toDataURL());
}
function puIcon(id) {
  const key = 'pu_' + id;
  if (ICONS[key]) return ICONS[key];
  const p = PU[id], cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const c = cv.getContext('2d');
  c.fillStyle = shade(p.c, 0.45); rrect(c, 4, 4, 56, 56, 12); c.fill();
  circ(c, 32, 32, 22, p.c);
  c.fillStyle = 'rgba(0,0,0,.55)'; c.font = 'bold 22px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(p.ab, 32, 33);
  return (ICONS[key] = cv.toDataURL());
}
const itemName = id => (id === 'coins' ? 'Coins' : ITEMS[id].name);

// ---------- HUD ----------
let uiDirty = true, miniT = 0, bannerT = 0, hitT = 0;
const G_EL = {};
function gaugeEl(id) { if (!G_EL[id]) { const el = $(id); G_EL[id] = { el, ring: el.querySelector('.ring'), val: el.querySelector('.val'), last: -1 }; } return G_EL[id]; }
function setGauge(id, v, max) {
  const g = gaugeEl(id), r = Math.ceil(v);
  g.ring.style.setProperty('--p', clamp(v / max, 0, 1).toFixed(3));
  if (r !== g.last) { g.val.textContent = r; g.last = r; g.el.classList.toggle('low', v / max < 0.25); }
}
function invChanged() {
  uiDirty = true;
  refreshHeld();
  if (game.state === 'inv') renderInv();
}
function renderHotbar() {
  const hb = $('hotbar');
  let h = '';
  for (let i = 0; i < 8; i++) {
    const s = player.inv[i];
    h += `<div class="slot${i === player.sel ? ' sel' : ''}"><span class="k">${i + 1}</span>${s ? `<img src="${itemIcon(s.id)}"><span class="n">${s.n > 1 ? s.n : ''}</span>` : ''}</div>`;
  }
  hb.innerHTML = h;
}
function refreshPU() {
  const ids = Object.keys(player.pu).sort((a, b) => PU[b].r - PU[a].r);
  $('powerups').innerHTML = ids.map(id => `<div class="pu" style="--rc:${RARITY[PU[id].r].color}" title="${esc(PU[id].name)}: ${esc(PU[id].desc)}"><img src="${puIcon(id)}"><span class="n">${player.pu[id] > 1 ? player.pu[id] : ''}</span></div>`).join('');
  syncOrbiters();
}
function hitMarker() { hitT = 0.12; $('crosshair').classList.add('hit'); }

function toast(html, cls = '') {
  const box = $('toasts'), d = document.createElement('div');
  d.className = 'toast ' + cls; d.innerHTML = html;
  box.appendChild(d);
  while (box.children.length > 6) box.firstChild.remove();
  setTimeout(() => { d.style.opacity = 0; setTimeout(() => d.remove(), 400); }, 3200);
  return d;
}
const recentPick = {};
function pickupToast(id, n) {
  const r = recentPick[id];
  if (r && r.el.isConnected && performance.now() - r.t < 2500) { r.n += n; r.t = performance.now(); r.el.innerHTML = `+${r.n} <b>${esc(itemName(id))}</b>`; return; }
  recentPick[id] = { n, t: performance.now(), el: toast(`+${n} <b>${esc(itemName(id))}</b>`, 'r0') };
  sfx('pickup', 0.6);
}
function banner(title, sub = '', dur = 2.6) {
  const b = $('banner');
  b.innerHTML = esc(title) + (sub ? `<small>${esc(sub)}</small>` : '');
  b.style.opacity = 1; bannerT = dur;
}
function setPrompt(html) { const p = $('prompt'); if (p._h !== html) { p.innerHTML = html; p._h = html; } }

// floating numbers (world space) and screen floats
const floats = [];
const _fv = new V3();
function dmgNum(x, y, z, text, cls = '') {
  const el = document.createElement('div');
  el.className = 'dmg ' + cls; el.textContent = text;
  $('floaters').appendChild(el);
  floats.push({ el, x: x + grand(-0.3, 0.3), y, z: z + grand(-0.3, 0.3), t: 0, life: 0.9 });
  while (floats.length > 40) floats.shift().el.remove();
}
function hudFloat(text, cls) {
  const el = document.createElement('div');
  el.className = 'dmg ' + cls; el.textContent = text;
  $('floaters').appendChild(el);
  floats.push({ el, screen: true, sx: innerWidth / 2 + grand(-40, 40), sy: innerHeight * 0.62, t: 0, life: 0.9 });
}
const ehpPool = [];
function updateFloats(dt) {
  for (let i = floats.length - 1; i >= 0; i--) {
    const f = floats[i];
    f.t += dt;
    if (f.t >= f.life) { f.el.remove(); floats.splice(i, 1); continue; }
    let sx, sy;
    if (f.screen) { sx = f.sx; sy = f.sy - f.t * 50; }
    else {
      _fv.set(f.x, f.y + f.t * 1.2, f.z).project(camera);
      if (_fv.z > 1) { f.el.style.display = 'none'; continue; }
      sx = (_fv.x * 0.5 + 0.5) * innerWidth; sy = (-_fv.y * 0.5 + 0.5) * innerHeight;
    }
    f.el.style.display = '';
    f.el.style.left = sx + 'px'; f.el.style.top = sy + 'px';
    f.el.style.opacity = f.t > f.life * 0.6 ? 1 - (f.t - f.life * 0.6) / (f.life * 0.4) : 1;
  }
  // small health bars over hurt creatures
  let used = 0;
  for (const e of enemies) {
    if (used >= 14) break;
    if (!e.alive || e.boss || e.hpShowT <= 0 || e.invuln) continue;
    if (Math.hypot(e.x - player.pos.x, e.z - player.pos.z) > 40) continue;
    _fv.set(e.x, e.y + e.h * (e.elite ? 1.12 : 1) + 0.6, e.z).project(camera);
    if (_fv.z > 1) continue;
    let b = ehpPool[used];
    if (!b) { b = document.createElement('div'); b.className = 'ehp'; b.innerHTML = '<div></div>'; $('floaters').appendChild(b); ehpPool.push(b); }
    b.style.display = '';
    b.className = 'ehp' + (e.elite ? ' elite' : '');
    b.style.left = (_fv.x * 0.5 + 0.5) * innerWidth + 'px'; b.style.top = (-_fv.y * 0.5 + 0.5) * innerHeight + 'px';
    b.firstChild.style.width = clamp(e.hp / e.maxHp, 0, 1) * 100 + '%';
    used++;
  }
  for (let i = used; i < ehpPool.length; i++) ehpPool[i].style.display = 'none';
}

function bossFocus() {
  let best = null, bd = 90;
  for (const e of enemies) {
    if (!e.alive || !e.boss || e.def.noBar) continue;
    const d = Math.hypot(e.x - player.pos.x, e.z - player.pos.z);
    if (d < bd || e.type === 'squall') { bd = e.type === 'squall' ? -1 : d; best = e; }
  }
  return best;
}
function updateHud(dt) {
  const p = player;
  setGauge('g-hp', p.hp, p.maxHp); setGauge('g-st', p.st, 100); setGauge('g-hu', p.hu, 100);
  const ct = fmt(p.coins) + ' coins';
  if ($('coins')._t !== ct) { $('coins').textContent = ct; $('coins')._t = ct; }
  if (uiDirty) { renderHotbar(); uiDirty = false; }
  // day dial
  const D = DIFF.day, N = DIFF.night;
  $('dial').style.setProperty('--dayDeg', ((D / (D + N)) * 360).toFixed(1) + 'deg');
  $('dial-needle').style.transform = `rotate(${game.final ? 0 : ((game.t / (D + N)) * 360).toFixed(1)}deg)`;
  const dayTxt = game.final ? 'Squall' : 'Day ' + (game.day + 1);
  if ($('dial-day')._t !== dayTxt) { $('dial-day').textContent = dayTxt; $('dial-day')._t = dayTxt; }
  const left = game.night ? D + N - game.t : D - game.t;
  const sub = game.final ? 'storm' : (game.night ? (game.bossNight ? 'boss night ' : 'night ') : 'day ') + Math.floor(left / 60) + ':' + String(Math.floor(left % 60)).padStart(2, '0');
  if ($('dial-sub')._t !== sub) { $('dial-sub').textContent = sub; $('dial-sub')._t = sub; }
  // boss and hull bars
  const b = bossFocus();
  $('bossbar').classList.toggle('hidden', !b);
  if (b) {
    const nm = b.def.name + (b.elite && b.type !== 'squall' ? ' (Overgrown)' : '');
    if ($('boss-name')._t !== nm) { $('boss-name').textContent = nm; $('boss-name')._t = nm; }
    $('boss-fill').style.width = clamp(b.hp / b.maxHp, 0, 1) * 100 + '%';
    $('boss-fill').classList.toggle('shield', !!b.shield);
  }
  $('hullbar').classList.toggle('hidden', !game.final);
  if (game.final) $('hull-fill').style.width = clamp(game.final.hull / 1000, 0, 1) * 100 + '%';
  $('vignette').style.setProperty('--hurt', Math.max(p.hurtFlash, p.hp / p.maxHp < 0.25 ? 0.35 + Math.sin(game.clock * 5) * 0.1 : 0).toFixed(3));
  if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) $('banner').style.opacity = 0; }
  if (hitT > 0) { hitT -= dt; if (hitT <= 0) $('crosshair').classList.remove('hit'); }
  updateFloats(dt);
  miniT -= dt;
  if (miniT <= 0) { miniT = 0.1; drawMini(); }
}

// ---------- maps ----------
const MARK = {
  wreck: ['#F28C28', 5, 'Plane wreck'], stone: ['#7ff0ff', 3, 'Trial stone'], altar: ['#e0533a', 5, 'Boss altar'], sent: ['#ffe066', 5, 'Sentinel altar'],
  camp: ['#8fd14f', 4.5, 'Survivor camp'], hut: ['#d8b96a', 3.5, 'Hut'], cave: ['#9a958c', 3.5, 'Cave'],
};
function markColor(m) {
  if (m.kind === 'stone') return m.ref.used ? '#5a5f66' : m.ref.red && game.day >= DIFF.trialBossDay ? '#ff5a4a' : MARK.stone[0];
  if (m.kind === 'sent') return m.ref.done ? '#5a5f66' : SENTINELS[m.ref.kind].color;
  if (m.kind === 'altar') return m.ref.used ? '#5a5f66' : BOSSES[m.ref.kind].color === '#4f7a3a' ? '#6fbf4a' : BOSSES[m.ref.kind].color;
  return MARK[m.kind][0];
}
function drawMarker(c, m, x, y, s) {
  const col = markColor(m), r = MARK[m.kind][1] * s;
  c.fillStyle = col; c.strokeStyle = 'rgba(0,0,0,.7)'; c.lineWidth = 1.5;
  c.beginPath();
  if (m.kind === 'stone') { c.moveTo(x, y - r); c.lineTo(x + r, y); c.lineTo(x, y + r); c.lineTo(x - r, y); }
  else if (m.kind === 'altar' || m.kind === 'sent') { c.moveTo(x, y - r * 1.2); c.lineTo(x + r, y + r * 0.8); c.lineTo(x - r, y + r * 0.8); }
  else if (m.kind === 'wreck') { c.moveTo(x, y - r * 1.3); c.lineTo(x + r * 0.35, y + r); c.lineTo(x - r * 0.35, y + r); c.closePath(); c.moveTo(x - r * 1.3, y - r * 0.1); c.lineTo(x + r * 1.3, y - r * 0.1); c.lineTo(x + r * 1.3, y + r * 0.35); c.lineTo(x - r * 1.3, y + r * 0.35); }
  else if (m.kind === 'camp') { c.moveTo(x, y - r); c.lineTo(x + r, y + r); c.lineTo(x - r, y + r); }
  else c.rect(x - r * 0.8, y - r * 0.8, r * 1.6, r * 1.6);
  c.closePath(); c.fill(); c.stroke();
}
const toMap = (v, S) => ((v + WHALF) / WSIZE) * S;
function drawMini() {
  const cv = $('mini'), c = cv.getContext('2d'), SZ = cv.width, R = SZ / 2;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = '#1E7F86'; c.fillRect(0, 0, SZ, SZ);
  if (!world.mapCanvas || game.final) {
    c.fillStyle = '#4a4f68'; c.fillRect(0, 0, SZ, SZ);
    c.fillStyle = '#ebd9a5'; c.font = 'bold 13px sans-serif'; c.textAlign = 'center'; c.fillText(game.final ? 'Airborne' : '', R, R + 4);
    return;
  }
  const ppm = R / 110, k = ppm / (256 / WSIZE);
  c.save();
  c.translate(R, R); c.rotate(player.yaw); c.scale(k, k);
  c.translate(-toMap(player.pos.x, 256), -toMap(player.pos.z, 256));
  c.imageSmoothingEnabled = false;
  c.drawImage(world.mapCanvas, 0, 0);
  c.restore();
  // markers and creatures, rotated with the map but drawn upright
  const rot = (x, z) => {
    const dx = (x - player.pos.x) * ppm, dz = (z - player.pos.z) * ppm, cs = Math.cos(player.yaw), sn = Math.sin(player.yaw);
    return [R + dx * cs - dz * sn, R + dx * sn + dz * cs];
  };
  for (const m of world.markers) {
    if (!(m.seen || player.hasMap)) continue;
    if (Math.hypot(m.x - player.pos.x, m.z - player.pos.z) > 120) continue;
    const [x, y] = rot(m.x, m.z); drawMarker(c, m, x, y, 1);
  }
  if (S.compass) for (const cr of world.crates) {
    if (cr.open || Math.hypot(cr.x - player.pos.x, cr.z - player.pos.z) > S.compass) continue;
    const [x, y] = rot(cr.x, cr.z); c.fillStyle = '#f2c94c'; c.strokeStyle = '#000'; c.lineWidth = 1; c.fillRect(x - 2.5, y - 2.5, 5, 5); c.strokeRect(x - 2.5, y - 2.5, 5, 5);
  }
  for (const e of enemies) {
    if (!e.alive || e.passive || e.parent) continue;
    const d = Math.hypot(e.x - player.pos.x, e.z - player.pos.z);
    if (d > 100) continue;
    const [x, y] = rot(e.x, e.z);
    circ(c, x, y, e.boss ? 5 : 2.2, e.boss ? '#ff3b2f' : '#ff6b5a');
  }
  c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(R, R - 7); c.lineTo(R + 5, R + 5); c.lineTo(R, R + 2); c.lineTo(R - 5, R + 5); c.closePath(); c.fill(); c.stroke();
}
function drawBigMap() {
  const cv = $('bigmap'), c = cv.getContext('2d'), SZ = cv.width;
  c.imageSmoothingEnabled = false;
  c.drawImage(world.mapCanvas, 0, 0, SZ, SZ);
  for (const m of world.markers) if (m.seen || player.hasMap) drawMarker(c, m, toMap(m.x, SZ), toMap(m.z, SZ), 1.5);
  if (S.compass) for (const cr of world.crates) if (!cr.open && Math.hypot(cr.x - player.pos.x, cr.z - player.pos.z) < S.compass) { c.fillStyle = '#f2c94c'; c.fillRect(toMap(cr.x, SZ) - 3, toMap(cr.z, SZ) - 3, 6, 6); }
  for (const st of world.stations) { c.fillStyle = '#b08a5a'; c.fillRect(toMap(st.x, SZ) - 2.5, toMap(st.z, SZ) - 2.5, 5, 5); }
  const px = toMap(player.pos.x, SZ), py = toMap(player.pos.z, SZ);
  c.save(); c.translate(px, py); c.rotate(-player.yaw);
  c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(0, -10); c.lineTo(7, 7); c.lineTo(0, 3); c.lineTo(-7, 7); c.closePath(); c.fill(); c.stroke();
  c.restore();
  const done = REPAIRS.filter(r => game.repairs[r.id]).length;
  $('map-legend').innerHTML = Object.entries(MARK).map(([k, v]) => `<span style="color:${v[0]}">&#9632;</span> ${v[2]}`).join(' &nbsp; ') +
    `<br>${player.hasMap ? 'Flight map recovered: every landmark is marked.' : 'Landmarks appear as you find them. The cockpit of the wreck holds a flight map.'} &nbsp; Plane repairs: ${done}/8`;
}

// ---------- inventory and crafting ----------
let invPick = -1;
function renderInv() {
  const grid = $('inv-grid');
  grid.innerHTML = '';
  for (let i = 0; i < 32; i++) {
    const s = player.inv[i], d = document.createElement('div');
    d.className = 'slot' + (i < 8 ? ' hot' : '') + (i === invPick ? ' pick' : '');
    d.innerHTML = (i < 8 ? `<span class="k">${i + 1}</span>` : '') + (s ? `<img src="${itemIcon(s.id)}"><span class="n">${s.n > 1 ? s.n : ''}</span>` : '');
    if (s) d.title = ITEMS[s.id].name + (ITEMS[s.id].food ? ' (double-click to eat)' : ITEMS[s.id].kind === 'armor' ? ' (double-click to wear)' : '');
    d.onclick = () => clickSlot(i);
    d.ondblclick = () => useSlot(i);
    d.oncontextmenu = ev => { ev.preventDefault(); throwSlot(i); };
    grid.appendChild(d);
  }
  $('inv-armor').innerHTML = player.armor ? `Wearing ${esc(ITEMS[player.armor].name)} (${Math.round(S.armor * 100)}% less damage) <button class="pbtn" id="btn-unarmor">Take off</button>` : 'No armor worn';
  const ub = $('btn-unarmor');
  if (ub) ub.onclick = () => { const left = invAdd(player.armor, 1); if (!left) { player.armor = null; recomputeStats(); invChanged(); renderInv(); } };
  const ids = Object.keys(player.pu).sort((a, b) => PU[b].r - PU[a].r);
  $('pu-count').textContent = ids.reduce((s, k) => s + player.pu[k], 0) + ' collected';
  $('pu-list').innerHTML = ids.length ? ids.map(id => { const p = PU[id]; return `<div class="p" style="--rc:${RARITY[p.r].color}"><img src="${puIcon(id)}"><span><b>${esc(p.name)}</b>${player.pu[id] > 1 ? ' x' + player.pu[id] : ''}<br>${esc(p.desc)}</span></div>`; }).join('') : '<div class="hint">Open crates and clear trials to find power-ups.</div>';
  renderCraft();
}
function clickSlot(i) {
  if (touch.active) { // double-tap on a touch screen = double-click
    const now = performance.now();
    if (lastTapI === i && now - lastTapT < 400) { lastTapI = -1; useSlot(i); return; }
    lastTapI = i; lastTapT = now;
  }
  if (invPick < 0) { if (player.inv[i]) invPick = i; }
  else if (invPick === i) invPick = -1;
  else {
    const a = player.inv[invPick], b = player.inv[i];
    if (a && b && a.id === b.id && b.n < ITEMS[b.id].stack) { const k = Math.min(a.n, ITEMS[b.id].stack - b.n); b.n += k; a.n -= k; if (!a.n) player.inv[invPick] = null; }
    else { player.inv[invPick] = b; player.inv[i] = a; }
    invPick = -1;
    sfx('click', 0.5);
  }
  invChanged(); renderInv();
}
function useSlot(i) {
  invPick = -1;
  const s = player.inv[i];
  if (!s) return;
  const it = ITEMS[s.id];
  if (it.kind === 'armor') { const old = player.armor; player.armor = s.id; player.inv[i] = old ? { id: old, n: 1 } : null; recomputeStats(); sfx('equip'); toast(`Wearing <b>${esc(it.name)}</b>`); }
  else if (it.food) eat(i);
  else if (i >= 8) { const j = player.inv.slice(0, 8).indexOf(null); if (j >= 0) { player.inv[j] = s; player.inv[i] = null; } }
  invChanged(); renderInv();
}
function throwSlot(i) {
  const s = player.inv[i];
  if (!s) return;
  player.inv[i] = null; invPick = -1;
  spawnPickup(s.id, s.n, player.pos.x - Math.sin(player.yaw) * 3.5, player.pos.y + 1, player.pos.z - Math.cos(player.yaw) * 3.5);
  toast(`Threw away ${s.n} <b>${esc(ITEMS[s.id].name)}</b>`);
  invChanged(); renderInv();
}
const canCraft = r => game.creative || Object.keys(r.cost).every(k => invCount(k) >= r.cost[k]);
function craft(r, times = 1) {
  let made = 0;
  for (let i = 0; i < times && canCraft(r); i++) {
    if (!game.creative) for (const k in r.cost) invTake(k, r.cost[k]);
    if (r.out === 'coins') player.coins += r.n;
    else { const left = invAdd(r.out, r.n); if (left) spawnPickup(r.out, left, player.pos.x, player.pos.y + 1, player.pos.z); }
    made++;
  }
  if (!made) { sfx('deny'); return; }
  sfx('craft');
  toast(`Crafted <b>${esc(itemName(r.out))}</b>${made * r.n > 1 ? ' x' + made * r.n : ''}`);
  if (ITEMS[r.out] && ITEMS[r.out].kind === 'station' && !game.tipStation) { game.tipStation = true; toast('Hold a station in your hotbar and left-click to place it'); }
  invChanged(); renderInv();
}
const GROUPS = [[null, 'By hand'], ['workbench', 'Workbench'], ['smelter', 'Smelter'], ['anvil', 'Anvil'], ['cook_pot', 'Cook pot'], ['bow_bench', 'Bow bench'], ['refinery', 'Refinery']];
function renderCraft() {
  const near = game.creative ? new Set(Object.keys(STATIONS)) : nearStations();
  $('craft-near').textContent = near.size ? 'Near: ' + [...near].map(k => STATIONS[k]).join(', ') : 'Stand next to a placed station for more recipes';
  const list = $('craft-list');
  list.innerHTML = '';
  for (const [at, label] of GROUPS) {
    if (at && !near.has(at)) continue;
    const g = document.createElement('div');
    g.className = 'craft-group';
    g.innerHTML = `<h4>${label}</h4>`;
    for (const r of RECIPES.filter(r => r.at === at)) {
      const ok = canCraft(r), row = document.createElement('div');
      row.className = 'rec';
      const it = ITEMS[r.out];
      const sub = it ? (it.kind === 'tool' ? `${it.dmg} damage` + (it.tool !== 'sword' ? ` · tier ${it.tier}` : '') : it.kind === 'armor' ? `${Math.round(it.armor * 100)}% less damage` : it.kind === 'bow' ? `${it.dmg} damage` : it.food ? Object.entries(it.food).map(([k, v]) => `+${v} ${{ hu: 'food', hp: 'health', st: 'stamina' }[k]}`).join(', ') : '') : '';
      row.innerHTML = `<img src="${itemIcon(r.out)}"><div class="nm">${esc(itemName(r.out))}${r.n > 1 ? ' x' + r.n : ''}<small>${sub}</small></div><div class="cost">${Object.entries(r.cost).map(([k, v]) => `<span class="chip ${invCount(k) >= v || game.creative ? 'ok' : 'miss'}">${v} ${esc(ITEMS[k].name)} (${invCount(k)})</span>`).join('')}</div>`;
      const btn = document.createElement('button');
      btn.textContent = 'Craft'; btn.disabled = !ok; btn.title = 'Shift-click to craft up to 10';
      btn.onclick = ev => craft(r, ev.shiftKey ? 10 : 1);
      row.appendChild(btn);
      g.appendChild(row);
    }
    list.appendChild(g);
  }
}

// ---------- panels: trader, plane, crates ----------
let panelKind = null;
function openPanel(kind, title, render) {
  panelKind = kind;
  $('panel-title').textContent = title;
  $('panel').classList.remove('hidden');
  game.panelRender = render;
  render($('panel-body'));
  setState('panel');
}
function refreshPanel() { if (game.state === 'panel' && game.panelRender) game.panelRender($('panel-body')); }
function openTrader() {
  openPanel('trader', 'Survivor trader', body => {
    body.innerHTML = `<div class="psub">"Coins for supplies, friend. Don't ask where I got them." You have ${fmt(player.coins)} coins.</div>`;
    for (const t of TRADES) {
      const row = document.createElement('div');
      row.className = 'prow';
      row.innerHTML = `<img src="${itemIcon(t.id)}"><div class="nm">${esc(ITEMS[t.id].name)} x${t.n}</div><div class="cost"><span class="chip ${player.coins >= t.price ? 'ok' : 'miss'}">${t.price} coins</span></div>`;
      const b = document.createElement('button');
      b.className = 'pbtn'; b.textContent = 'Buy'; b.disabled = player.coins < t.price;
      b.onclick = () => { if (player.coins < t.price) return; player.coins -= t.price; give(t.id, t.n); sfx('coin'); refreshPanel(); };
      row.appendChild(b);
      body.appendChild(row);
    }
  });
}
const needHave = k => (k === 'meal' ? mealCount() : invCount(k));
const needName = k => (k === 'meal' ? 'Cooked meals' : ITEMS[k].name);
function openPlane() {
  openPanel('plane', 'Your plane', body => {
    const done = REPAIRS.filter(r => game.repairs[r.id]).length;
    body.innerHTML = `<div class="psub">${done < 8 ? `Repair all eight parts to fly off the island. ${done}/8 done. Parts held by sentinels drop when you defeat them at their altars.` : 'Every part is repaired. When you take off, the storm that downed you will come back.'}</div>`;
    for (const r of REPAIRS) {
      const isDone = !!game.repairs[r.id], row = document.createElement('div');
      row.className = 'prow' + (isDone ? ' done' : '');
      const ok = !isDone && (game.creative || Object.entries(r.need).every(([k, v]) => needHave(k) >= v));
      row.innerHTML = `<div class="nm">${esc(r.name)}</div><div class="cost">${isDone ? '<span class="chip ok">Repaired</span>' : Object.entries(r.need).map(([k, v]) => `<span class="chip ${needHave(k) >= v ? 'ok' : 'miss'}">${v} ${esc(needName(k))} (${needHave(k)})</span>`).join('')}</div>`;
      if (!isDone) {
        const b = document.createElement('button');
        b.className = 'pbtn'; b.textContent = 'Repair'; b.disabled = !ok;
        b.onclick = () => doRepair(r);
        row.appendChild(b);
      }
      body.appendChild(row);
    }
    if (done === 8) {
      const b = document.createElement('button');
      b.className = 'big pbig'; b.textContent = 'Take off';
      b.onclick = () => { closeOverlays(); startFinal(); };
      body.appendChild(b);
    }
  });
}
function doRepair(r) {
  if (!game.creative) {
    if (!Object.entries(r.need).every(([k, v]) => needHave(k) >= v)) return;
    for (const [k, v] of Object.entries(r.need)) { if (k === 'meal') takeMeals(v); else invTake(k, v); }
  }
  game.repairs[r.id] = true;
  sfx('repair');
  toast(`<b>${esc(r.name)}</b> repaired`);
  if (REPAIRS.every(x => game.repairs[x.id])) { banner('The plane is ready', 'Take off when you are ready for the storm', 4); showRepairedPlane(); }
  refreshPanel();
}
