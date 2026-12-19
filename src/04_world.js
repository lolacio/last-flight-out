// ---- island generation: height map, terrain mesh, water, and everything placed on the island
const WN = 160, WSIZE = 640, WHALF = 320, WCELL = 4, ISLAND_R = 250;
let HGT = null, noiseFn = null;
const world = {};
function resetWorldState() {
  Object.assign(world, {
    seed: 0, nodes: [], nodeGrid: new Grid(16), solid: new Grid(16), place: new Grid(24), platforms: new Grid(16),
    pools: {}, crates: [], cratePools: {}, stones: [], stonePool: null, altars: [], sents: [], traders: [], camps: [], huts: [], caves: [],
    wreck: null, cockpit: null, smoke: [], flames: [], spawn: { x: 0, z: 0 }, markers: [], mapCanvas: null, geoCache: {}, tars: [],
    stations: [], dead: [], water: null, repaired: null,
  });
}
resetWorldState();

function rawHeight(x, z) {
  const n = noiseFn;
  const d = Math.hypot(x, z) / ISLAND_R;
  const warp = n.fbm(x * 0.005 + 31.7, z * 0.005 - 12.3, 3) * 0.45;
  const fall = 1 - smooth(clamp((d + warp - 0.6) / 0.45, 0, 1));
  const base = n.fbm(x * 0.0065, z * 0.0065, 5);
  const hills = Math.max(0, n.fbm(x * 0.012 + 50.5, z * 0.012 + 50.5, 4) + 0.04);
  let h = 3 + base * 9 + hills * 36;
  h = h * fall - (1 - fall) * 12;
  if (h > 0 && h < 2.2) h *= 0.8;
  return h;
}
const Hi = (i, j) => HGT[i * (WN + 1) + j];
function heightAt(x, z) {
  const fx = (x + WHALF) / WCELL, fz = (z + WHALF) / WCELL;
  if (fx < 0 || fz < 0 || fx >= WN || fz >= WN) return -12;
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
  const h00 = Hi(i, j), h10 = Hi(i + 1, j), h01 = Hi(i, j + 1), h11 = Hi(i + 1, j + 1);
  if (u + v <= 1) return h00 + (h10 - h00) * u + (h01 - h00) * v;
  return h11 + (h01 - h11) * (1 - u) + (h10 - h11) * (1 - v);
}
function slopeNy(x, z) { const gx = (heightAt(x + 2, z) - heightAt(x - 2, z)) / 4, gz = (heightAt(x, z + 2) - heightAt(x, z - 2)) / 4; return 1 / Math.sqrt(1 + gx * gx + gz * gz); }
const moist = (x, z) => noiseFn(x * 0.01 + 200.3, z * 0.01 - 100.7);
// ground under a point: terrain, or a platform disc (altar tops) if higher
function groundAt(x, z) {
  let h = heightAt(x, z);
  for (const p of world.platforms.query(x, z, 0)) if (p.top > h) h = p.top;
  return h;
}

const TC = {
  seabed: new THREE.Color('#b9a878'), sand: new THREE.Color('#EBD9A5'), shore: new THREE.Color('#c4c784'), rock: new THREE.Color('#B4664A'),
  cliff: new THREE.Color('#5a5a66'), high: new THREE.Color('#7c7a80'), jungle: new THREE.Color('#3C7A3E'), grass: new THREE.Color('#7DB35A'), deep: new THREE.Color('#9d8f68'),
};
function terrainColor(h, ny, x, z, out) {
  if (h < -3) out.copy(TC.deep);
  else if (h < -0.4) out.copy(TC.seabed);
  else if (h < 1.6) out.copy(TC.sand);
  else if (ny < 0.7) out.copy(h > 15 ? TC.cliff : TC.rock);
  else if (h < 2.3) out.copy(TC.shore);
  else if (h > 20) out.copy(TC.high);
  else out.copy(moist(x, z) > 0.06 ? TC.jungle : TC.grass);
  return out;
}

function buildTerrain() {
  const N = WN, total = N * N * 6;
  const pos = new Float32Array(total * 3), col = new Float32Array(total * 3);
  const c = new THREE.Color(), jr = mulberry32(world.seed ^ 0x51ed27);
  let o = 0;
  const put = (x, y, z) => { pos[o * 3] = x; pos[o * 3 + 1] = y; pos[o * 3 + 2] = z; o++; };
  const paint = () => { const k = 1 + (jr() - 0.5) * 0.07; for (let t = 1; t <= 3; t++) { const idx = (o - t) * 3; col[idx] = c.r * k; col[idx + 1] = c.g * k; col[idx + 2] = c.b * k; } };
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x0 = -WHALF + i * WCELL, z0 = -WHALF + j * WCELL, x1 = x0 + WCELL, z1 = z0 + WCELL;
    const h00 = Hi(i, j), h10 = Hi(i + 1, j), h01 = Hi(i, j + 1), h11 = Hi(i + 1, j + 1);
    let nx = -4 * (h10 - h00), nz = -4 * (h01 - h00);
    put(x0, h00, z0); put(x0, h01, z1); put(x1, h10, z0);
    terrainColor((h00 + h01 + h10) / 3, 16 / Math.hypot(nx, 16, nz), x0 + 1.3, z0 + 1.3, c); paint();
    nx = 4 * (h01 - h10) - 4 * (h11 - h10); nz = -4 * (h11 - h10);
    put(x1, h10, z0); put(x0, h01, z1); put(x1, h11, z1);
    terrainColor((h10 + h01 + h11) / 3, 16 / Math.hypot(nx, 16, nz), x0 + 2.7, z0 + 2.7, c); paint();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, MAT);
  mesh.receiveShadow = true;
  worldRoot.add(mesh);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshLambertMaterial({ color: '#1E7F86', transparent: true, opacity: 0.86 }));
  water.rotation.x = -Math.PI / 2; water.position.y = 0;
  worldRoot.add(water);
  world.water = water;
}

// ---------- placement helpers ----------
const canPlace = (x, z, r) => world.place.query(x, z, r).length === 0;
const reserve = (x, z, r) => world.place.add({ x, z, rad: r });
function findSpot(test, r, tries = 90, maxR = ISLAND_R * 1.05) {
  for (let t = 0; t < tries; t++) {
    const a = rng() * TAU, d = Math.sqrt(rng()) * maxR, x = Math.cos(a) * d, z = Math.sin(a) * d, h = heightAt(x, z);
    if (!test(h, x, z)) continue;
    if (r && !canPlace(x, z, r)) continue;
    return { x, z, h };
  }
  return null;
}
const _wm = new THREE.Matrix4(), _wq = new THREE.Quaternion(), _we = new THREE.Euler(), _wp = new V3(), _ws = new V3();
function composeM(x, y, z, ry, s, rx = 0, rz = 0) { return new THREE.Matrix4().compose(_wp.set(x, y, z), _wq.setFromEuler(_we.set(rx, ry, rz)), _ws.set(s, s, s)); }
function cachedGeo(key, fn) { return world.geoCache[key] || (world.geoCache[key] = fn()); }
function addStatic(geoKey, fn, x, y, z, ry, s = 1) {
  const m = new THREE.Mesh(cachedGeo(geoKey, fn), MAT);
  m.position.set(x, y, z); m.rotation.y = ry; m.scale.setScalar(s);
  m.castShadow = true; m.receiveShadow = true;
  worldRoot.add(m);
  return m;
}
function addSolid(x, z, rad, top) { const o = { x, z, rad, top }; world.solid.add(o); return o; }
// local (lx, lz) on an object rotated by ry, placed at (x, z)
function local(x, z, ry, lx, lz) { const c = Math.cos(ry), s = Math.sin(ry); return { x: x + lx * c + lz * s, z: z - lx * s + lz * c }; }

function addNode(type, x, z, s) {
  const def = NODES[type], y = heightAt(x, z) - 0.05;
  const m = composeM(x, y, z, rng() * TAU, s);
  const idx = world.pools[type].add(m);
  if (idx < 0) return null;
  const n = { id: world.nodes.length, type, def, x, z, y, s, idx, m, rad: def.rad * s, hp: def.cat === 'soft' ? 1 : def.cat === 'tar' ? 24 : 3 * (1 + def.hard), alive: true };
  world.nodes.push(n);
  world.nodeGrid.add(n);
  if (n.rad > 0) { n.solid = addSolid(x, z, n.rad, y + def.h * s); }
  return n;
}
function addCrate(kind, x, z, ry, y) {
  const pool = world.cratePools[kind];
  const yy = y ?? heightAt(x, z);
  const idx = pool.add(composeM(x, yy, z, ry, 1));
  const c = { id: world.crates.length, kind, x, z, y: yy, idx, open: false, rad: 0 };
  world.crates.push(c);
  c.solid = addSolid(x, z, 0.55, yy + 0.85);
  return c;
}
function marker(kind, x, z, ref) { const m = { kind, x, z, ref, seen: false }; world.markers.push(m); return m; }

// ---------- generate the whole island from a seed ----------
function generateWorld(seed) {
  resetWorldState();
  world.seed = seed;
  rng = mulberry32(seed);
  noiseFn = makeNoise(seed);
  mergeSeed = (seed % 1000) + 1;
  HGT = new Float32Array((WN + 1) * (WN + 1));
  for (let i = 0; i <= WN; i++) for (let j = 0; j <= WN; j++) HGT[i * (WN + 1) + j] = rawHeight(-WHALF + i * WCELL, -WHALF + j * WCELL);
  buildTerrain();

  // instancing pools
  const NODE_COUNTS = { palm: 170, bamboo: 140, mahogany: 100, ironwood: 70, blackwood: 40, rock: 130, flintrock: 45, sand: 35, copper: 45, gold: 26, iron: 36, cobalt: 26, skysteel: 16, grass: 240, bush: 60, glowcap: 40, tar: 8 };
  for (const k in NODE_COUNTS) world.pools[k] = new Pool(NODE_GEO[k](), NODE_COUNTS[k] + 12);
  for (const k of ['wood', 'supply', 'military', 'gold', 'cockpit']) world.cratePools[k] = new Pool(crateGeo(k), 120);
  world.stonePool = new Pool(STRUCT_GEO.stone(), 60, true);

  const flat = (lo, hi, ny = 0.82) => (h, x, z) => h > lo && h < hi && slopeNy(x, z) > ny;

  // spawn point near the middle
  let sp = findSpot((h, x, z) => h > 3 && h < 14 && slopeNy(x, z) > 0.88, 0, 200, 70) || { x: 0, z: 0 };
  world.spawn = { x: sp.x, z: sp.z };
  reserve(sp.x, sp.z, 16);

  // plane wreck on a beach, well away from the spawn
  let wr = null;
  for (let t = 0; t < 600 && !wr; t++) {
    const s = findSpot((h, x, z) => h > 0.25 && h < 1.3 && Math.hypot(x - sp.x, z - sp.z) > 130, 16, 1);
    if (s) wr = s;
  }
  if (!wr) wr = findSpot((h) => h > 0.2 && h < 3, 10, 400) || { x: sp.x + 40, z: sp.z, h: heightAt(sp.x + 40, sp.z) };
  {
    const gx = heightAt(wr.x + 3, wr.z) - heightAt(wr.x - 3, wr.z), gz = heightAt(wr.x, wr.z + 3) - heightAt(wr.x, wr.z - 3);
    const ry = Math.atan2(gx, gz) + Math.PI / 2;
    const { g } = buildPlane(true);
    g.position.set(wr.x, heightAt(wr.x, wr.z) - 0.45, wr.z); g.rotation.set(0.04, ry, 0.08);
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    worldRoot.add(g);
    world.wreck = { x: wr.x, z: wr.z, ry, g, rad: 0 };
    for (let lz = -9; lz <= 11; lz += 2.2) { const p = local(wr.x, wr.z, ry, 0, lz); addSolid(p.x, p.z, 1.45, 99); }
    [[-4, -1.5], [-8, -1.5], [5, -1.2], [8.5, -1.2]].forEach(([lx, lz]) => { const p = local(wr.x, wr.z, ry, lx, lz); addSolid(p.x, p.z, 1.2, wr.h + 1.4); });
    const cp = local(wr.x, wr.z, ry, 2.9, -5);
    world.cockpit = addCrate('cockpit', cp.x, cp.z, ry);
    marker('wreck', wr.x, wr.z, world.wreck);
    // smoke column
    const sm = new THREE.MeshLambertMaterial({ color: '#6a6a70', transparent: true, opacity: 0.55, depthWrite: false });
    for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1.6, 0), sm); m.position.set(wr.x, 2 + i * 4, wr.z); worldRoot.add(m); world.smoke.push({ m, t: i / 14 }); }
    reserve(wr.x, wr.z, 18);
  }

  // sentinel altars: five, far apart
  Object.keys(SENTINELS).forEach((k, i) => {
    let s = null;
    for (let minD = 120; !s && minD > 30; minD -= 15) s = findSpot((h, x, z) => h > 2 && slopeNy(x, z) > 0.82 && world.sents.every(a => Math.hypot(a.x - x, a.z - z) > minD) && Math.hypot(x - sp.x, z - sp.z) > 60, 10, 200);
    if (!s) s = findSpot((h) => h > 1, 8, 400) || { x: 30 * i, z: 30, h: 2 };
    const def = SENTINELS[k];
    addStatic('sent_' + k, () => STRUCT_GEO.sentAltar(def.color), s.x, s.h - 0.15, s.z, rng() * TAU);
    world.platforms.add({ x: s.x, z: s.z, rad: 3.2, top: s.h + 0.45 });
    const a = { kind: k, x: s.x, z: s.z, y: s.h + 0.45, done: false, active: null, rad: 0 };
    world.sents.push(a);
    a.mk = marker('sent', s.x, s.z, a);
    reserve(s.x, s.z, 10);
  });
  // boss altars
  Object.keys(BOSSES).forEach(k => {
    let s = null;
    for (let minD = 110; !s && minD > 30; minD -= 15) s = findSpot((h, x, z) => h > 2 && slopeNy(x, z) > 0.82 && world.altars.every(a => Math.hypot(a.x - x, a.z - z) > minD) && Math.hypot(x - sp.x, z - sp.z) > 50, 10, 200);
    if (!s) s = findSpot((h) => h > 1, 8, 400) || { x: -30, z: 30, h: 2 };
    const ry = rng() * TAU;
    addStatic('altar_' + k, () => STRUCT_GEO.bossAltar(BOSSES[k].color), s.x, s.h - 0.15, s.z, ry);
    world.platforms.add({ x: s.x, z: s.z, rad: 3.3, top: s.h + 0.45 });
    for (let i = 0; i < 3; i++) { const p = local(s.x, s.z, ry, Math.cos((i / 3) * TAU) * 2.5, Math.sin((i / 3) * TAU) * 2.5); addSolid(p.x, p.z, 0.45, s.h + 3.2); }
    addSolid(s.x, s.z, 0.6, s.h + 3.6);
    const a = { kind: k, x: s.x, z: s.z, y: s.h + 0.45, active: null, rad: 0 };
    world.altars.push(a);
    marker('altar', s.x, s.z, a);
    reserve(s.x, s.z, 10);
  });
  // survivor camps with traders
  for (let c = 0; c < 2; c++) {
    const s = findSpot((h, x, z) => h > 2 && h < 12 && slopeNy(x, z) > 0.9 && world.camps.every(o => Math.hypot(o.x - x, o.z - z) > 110) && Math.hypot(x - sp.x, z - sp.z) > 35, 14, 300);
    if (!s) continue;
    const ry = rng() * TAU;
    addStatic('campfire', STRUCT_GEO.campfire, s.x, heightAt(s.x, s.z), s.z, 0);
    const fl = addStatic('flame', STRUCT_GEO.flame, s.x, heightAt(s.x, s.z), s.z, 0);
    fl.material = MAT_GLOW; fl.castShadow = false;
    world.flames.push(fl);
    addSolid(s.x, s.z, 0.8, heightAt(s.x, s.z) + 0.4);
    ['#d97a4a', '#4a8ad9', '#8fd14f'].forEach((col, i) => { const p = local(s.x, s.z, ry + (i / 3) * TAU, 0, 6); addStatic('tent' + i, () => STRUCT_GEO.tent(col), p.x, heightAt(p.x, p.z), p.z, ry + (i / 3) * TAU + Math.PI); addSolid(p.x, p.z, 1.6, heightAt(p.x, p.z) + 2.4); });
    const camp = { x: s.x, z: s.z, rad: 0 };
    world.camps.push(camp);
    for (let i = 0; i < 2; i++) {
      const p = local(s.x, s.z, ry + Math.PI / 3 + i * Math.PI, 0, 3.2);
      const tr = addStatic('trader', STRUCT_GEO.trader, p.x, heightAt(p.x, p.z), p.z, Math.atan2(s.x - p.x, s.z - p.z));
      world.traders.push({ x: p.x, z: p.z, y: heightAt(p.x, p.z), m: tr, rad: 0 });
      addSolid(p.x, p.z, 0.45, heightAt(p.x, p.z) + 2.3);
    }
    marker('camp', s.x, s.z, camp);
    reserve(s.x, s.z, 14);
  }
  // huts (with crates and a few creatures guarding them)
  for (let k = 0; k < 12; k++) {
    const s = findSpot(flat(1.8, 15, 0.9), 8, 120);
    if (!s) continue;
    const ry = rng() * TAU, y = heightAt(s.x, s.z);
    addStatic('hut', STRUCT_GEO.hut, s.x, y - 0.1, s.z, ry);
    const wall = (ax, az, bx, bz) => { const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 0.7); for (let i = 0; i <= n; i++) { const p = local(s.x, s.z, ry, ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n); addSolid(p.x, p.z, 0.36, y + 2.6); } };
    wall(-2.4, -1.95, 2.4, -1.95); wall(-2.4, -1.95, -2.4, 1.95); wall(2.4, -1.95, 2.4, 1.95); wall(-2.4, 1.95, -0.95, 1.95); wall(0.95, 1.95, 2.4, 1.95);
    const hut = { id: world.huts.length, x: s.x, z: s.z, ry, rad: 0, cleared: false };
    world.huts.push(hut);
    const n = randi(1, 2);
    for (let i = 0; i < n; i++) { const p = local(s.x, s.z, ry, -1.2 + i * 2.2, -0.9); addCrate(rng() < 0.5 ? 'wood' : 'supply', p.x, p.z, ry, y + 0.2); }
    hut.mobs = randi(2, 3);
    marker('hut', s.x, s.z, hut);
    reserve(s.x, s.z, 8);
  }
  // caves on hillsides
  for (let k = 0; k < 7; k++) {
    const s = findSpot((h, x, z) => h > 5 && slopeNy(x, z) > 0.6 && slopeNy(x, z) < 0.92, 8, 160);
    if (!s) continue;
    const gx = heightAt(s.x + 3, s.z) - heightAt(s.x - 3, s.z), gz = heightAt(s.x, s.z + 3) - heightAt(s.x, s.z - 3);
    const ry = Math.atan2(-gx, -gz);
    const y = heightAt(s.x, s.z);
    addStatic('cave', STRUCT_GEO.cave, s.x, y - 0.2, s.z, ry);
    [[-2.6, 0, 1.7], [2.6, 0, 1.7], [-2.2, -2.4, 1.8], [2.2, -2.4, 1.8], [0, -3.4, 2], [-2.8, 2, 1.1], [2.8, 2, 1.1]].forEach(([lx, lz, r]) => { const p = local(s.x, s.z, ry, lx, lz); addSolid(p.x, p.z, r, y + 4.5); });
    world.platforms.add({ x: s.x, z: s.z, rad: 0, top: -99 });
    const cave = { x: s.x, z: s.z, rad: 0 };
    world.caves.push(cave);
    const n = randi(1, 2);
    for (let i = 0; i < n; i++) { const p = local(s.x, s.z, ry, -0.9 + i * 1.8, -1.3); addCrate(rng() < 0.6 ? 'military' : 'wood', p.x, p.z, ry, y + 0.0); }
    const gp = local(s.x, s.z, ry, 0, -2.2); addNode('glowcap', gp.x, gp.z, 1.1);
    marker('cave', s.x, s.z, cave);
    reserve(s.x, s.z, 8);
  }
  // trial stones
  for (let k = 0; k < 50; k++) {
    const s = findSpot((h, x, z) => h > 1 && slopeNy(x, z) > 0.8 && world.stones.every(o => Math.hypot(o.x - x, o.z - z) > 26), 5, 120);
    if (!s) continue;
    const ry = rng() * TAU;
    const idx = world.stonePool.add(composeM(s.x, s.h - 0.1, s.z, ry, 1));
    const st = { id: world.stones.length, x: s.x, z: s.z, y: s.h, idx, used: false, red: rng() < 0.25, rad: 0 };
    world.stones.push(st);
    addSolid(s.x, s.z, 0.85, s.h + 3.4);
    st.mk = marker('stone', s.x, s.z, st);
    reserve(s.x, s.z, 4);
  }
  // tar pits
  for (let k = 0; k < 7; k++) { const s = findSpot(flat(8, 40, 0.86), 4, 200) || findSpot(flat(4, 40, 0.8), 4, 200); if (s) { const n = addNode('tar', s.x, s.z, 1); if (n) world.tars.push(n); reserve(s.x, s.z, 3); } }

  // resources
  const place = (type, count, test, gap, relax) => {
    for (let k = 0; k < count; k++) {
      let s = findSpot(test, gap, 40);
      if (!s && relax) s = findSpot(relax, gap, 40);
      if (!s) continue;
      addNode(type, s.x, s.z, rand(0.85, 1.2));
      reserve(s.x, s.z, gap);
    }
  };
  const ok = (lo, hi, ny = 0.78) => (h, x, z) => h > lo && h < hi && slopeNy(x, z) > ny;
  place('palm', 170, ok(0.4, 9), 1.6);
  place('bamboo', 140, (h, x, z) => h > 2 && h < 15 && moist(x, z) > 0.02 && slopeNy(x, z) > 0.78, 1.6, ok(2, 15));
  place('mahogany', 100, (h, x, z) => h > 2.5 && h < 17 && moist(x, z) > -0.08 && slopeNy(x, z) > 0.8, 2.2, ok(2.5, 18));
  place('ironwood', 70, ok(8, 30), 2.2, ok(5, 30));
  place('blackwood', 40, ok(14, 60, 0.75), 2.6, ok(9, 60, 0.75));
  place('rock', 130, (h) => h > 0.8, 2.2);
  place('flintrock', 45, (h) => h > 0.2 && h < 2.8, 1.2, (h) => h > 0.2 && h < 6);
  place('sand', 35, (h) => h > 0.15 && h < 1.5, 1.4);
  place('copper', 45, (h) => h > 1.5, 2.4);
  place('gold', 26, (h) => h > 3, 2.4);
  place('iron', 36, (h) => h > 5, 2.4, (h) => h > 2);
  place('cobalt', 26, (h) => h > 10, 2.4, (h) => h > 5);
  place('skysteel', 16, (h) => h > 15, 2.4, (h) => h > 8);
  place('grass', 240, ok(1.8, 15), 0.8);
  place('bush', 60, ok(2, 13), 1.5);
  place('glowcap', 30, (h, x, z) => h > 3 && moist(x, z) > 0.1, 1, (h) => h > 3);

  // loose crates
  const crates = [['supply', 42, ok(0.5, 30, 0.75)], ['military', 14, ok(6, 40, 0.75)], ['wood', 14, ok(0.5, 20, 0.75)], ['gold', 4, ok(12, 60, 0.7)]];
  for (const [kind, count, test] of crates) for (let k = 0; k < count; k++) {
    const s = findSpot(test, 2, 60) || findSpot(ok(1, 60, 0.7), 2, 60);
    if (!s) continue;
    addCrate(kind, s.x, s.z, rng() * TAU);
    reserve(s.x, s.z, 2);
  }
  buildMapCanvas();
  rng = Math.random;
}

// ---------- map picture ----------
function buildMapCanvas() {
  const S = 256, cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(S, S), c = new THREE.Color();
  for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) {
    const x = -WHALF + ((px + 0.5) / S) * WSIZE, z = -WHALF + ((py + 0.5) / S) * WSIZE, h = heightAt(x, z);
    if (h < 0) { const d = clamp(-h / 10, 0, 1); c.setRGB(lerp(0.31, 0.10, d), lerp(0.70, 0.40, d), lerp(0.66, 0.46, d)); }
    else { terrainColor(h, slopeNy(x, z), x, z, c); c.convertLinearToSRGB(); const shade = 1 + clamp((heightAt(x - 2, z - 2) - h) * -0.08, -0.15, 0.15); c.multiplyScalar(shade); }
    const i = (py * S + px) * 4;
    img.data[i] = clamp(c.r * 255, 0, 255); img.data[i + 1] = clamp(c.g * 255, 0, 255); img.data[i + 2] = clamp(c.b * 255, 0, 255); img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  world.mapCanvas = cv;
}

function clearWorld() {
  for (const k in world.pools) world.pools[k].dispose();
  for (const k in world.cratePools) world.cratePools[k].dispose();
  if (world.stonePool) world.stonePool.dispose();
  for (const k in world.geoCache) world.geoCache[k].dispose();
  while (worldRoot.children.length) {
    const o = worldRoot.children[0];
    worldRoot.remove(o);
    o.traverse(m => { if (m.isMesh && !m.isInstancedMesh && m.geometry && !Object.values(world.geoCache).includes(m.geometry)) m.geometry.dispose(); });
  }
  resetWorldState();
}
