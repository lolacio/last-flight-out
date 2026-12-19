// ---- low-poly models: merged vertex-coloured geometry, instancing pools, nodes, structures, creatures, plane
const MAT = new THREE.MeshLambertMaterial({ vertexColors: true });
const MAT_GLOW = new THREE.MeshBasicMaterial({ vertexColors: true });
const ZERO_M = new THREE.Matrix4().makeScale(0, 0, 0);
const G = {
  box: (w, h, d) => new THREE.BoxGeometry(w, h, d),
  cyl: (rt, rb, h, s = 6) => new THREE.CylinderGeometry(rt, rb, h, s),
  cone: (r, h, s = 6) => new THREE.ConeGeometry(r, h, s),
  ico: (r) => new THREE.IcosahedronGeometry(r, 0),
  dod: (r) => new THREE.DodecahedronGeometry(r, 0),
  oct: (r) => new THREE.OctahedronGeometry(r, 0),
  tet: (r) => new THREE.TetrahedronGeometry(r, 0),
  tor: (r, t) => new THREE.TorusGeometry(r, t, 4, 10),
};
const _mq = new THREE.Quaternion(), _me = new THREE.Euler(), _ms = new V3(), _mp = new V3();
function P(geo, color, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) {
  return { geo, color: new THREE.Color(color), m: new THREE.Matrix4().compose(_mp.set(pos[0], pos[1], pos[2]), _mq.setFromEuler(_me.set(rot[0], rot[1], rot[2])), _ms.set(scl[0], scl[1], scl[2])) };
}
let mergeSeed = 1;
function merge(parts, jitter = 0.08) {
  const r = mulberry32(mergeSeed++);
  let total = 0;
  const geos = parts.map(p => { const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone(); g.applyMatrix4(p.m); total += g.attributes.position.count; return g; });
  const pos = new Float32Array(total * 3), col = new Float32Array(total * 3);
  let o = 0;
  geos.forEach((g, gi) => {
    pos.set(g.attributes.position.array, o * 3);
    const c = parts[gi].color, n = g.attributes.position.count;
    for (let i = 0; i < n; i += 3) {
      const k = 1 + (r() - 0.5) * jitter;
      for (let t = 0; t < 3; t++) { const idx = (o + i + t) * 3; col[idx] = c.r * k; col[idx + 1] = c.g * k; col[idx + 2] = c.b * k; }
    }
    o += n; g.dispose(); parts[gi].geo.dispose();
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}
function mk(parts, mat = MAT, shadow = true) { const m = new THREE.Mesh(merge(parts), mat); m.castShadow = shadow; m.receiveShadow = true; return m; }

class Pool {
  constructor(geo, cap, tint = false) {
    const m = new THREE.InstancedMesh(geo, MAT, cap);
    m.count = 0; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
    if (tint) { const c = new THREE.Color(1, 1, 1); for (let i = 0; i < cap; i++) m.setColorAt(i, c); }
    this.m = m; this.cap = cap;
    worldRoot.add(m);
  }
  add(mat4) { if (this.m.count >= this.cap) return -1; const i = this.m.count++; this.m.setMatrixAt(i, mat4); this.m.instanceMatrix.needsUpdate = true; return i; }
  set(i, mat4) { this.m.setMatrixAt(i, mat4); this.m.instanceMatrix.needsUpdate = true; }
  hide(i) { this.set(i, ZERO_M); }
  tint(i, c) { if (!this.m.instanceColor) return; this.m.setColorAt(i, c); this.m.instanceColor.needsUpdate = true; }
  dispose() { worldRoot.remove(this.m); this.m.geometry.dispose(); this.m.dispose(); }
}

// ---------- harvest nodes ----------
const ORE_COL = { copper: '#d07a3c', gold: '#f2c94c', iron: '#b98a76', cobalt: '#3f6fd8', skysteel: '#8fe3f0' };
function oreGeo(c) {
  const p = [P(G.dod(1.05), '#7b776f', [0, 0.55, 0], [0.3, 0.5, 0], [1.25, 0.85, 1.1])];
  [[0.62, 0.95, 0.45], [-0.75, 0.7, 0.3], [0.1, 1.2, -0.6], [-0.2, 0.5, 0.95], [0.95, 0.45, -0.4]].forEach(([x, y, z], i) => p.push(P(G.oct(0.32 + (i % 2) * 0.1), c, [x, y, z], [i, i * 2, 0])));
  return merge(p, 0.12);
}
const NODE_GEO = {
  palm() {
    const p = [];
    for (let i = 0; i < 4; i++) p.push(P(G.cyl(0.24 - i * 0.03, 0.3 - i * 0.03, 1.85, 5), i % 2 ? '#7d5f3d' : '#8a6a45', [i * 0.2, 0.9 + i * 1.75, 0], [0, 0, -0.1 - i * 0.03]));
    const tx = 0.75, ty = 7.15;
    for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU; p.push(P(G.box(3.4, 0.12, 0.85), k % 2 ? '#5aa04a' : '#4d8f3f', [tx + Math.cos(a) * 1.45, ty - 0.45, Math.sin(a) * 1.45], [0, -a, -0.42])); }
    for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU + 0.5; p.push(P(G.ico(0.22), '#6b4a2a', [tx + Math.cos(a) * 0.35, ty - 0.4, Math.sin(a) * 0.35])); }
    return merge(p);
  },
  bamboo() {
    const p = [];
    for (let i = 0; i < 6; i++) {
      const a = i * 1.7, r = i ? 0.55 : 0, h = 6.5 + (i % 3) * 1.1, x = Math.cos(a) * r, z = Math.sin(a) * r;
      p.push(P(G.cyl(0.11, 0.13, h, 5), i % 2 ? '#9ccf63' : '#8cbf55', [x, h / 2, z]));
      for (let j = 1; j < 4; j++) p.push(P(G.cyl(0.15, 0.15, 0.12, 5), '#6f9a3f', [x, (h * j) / 4, z]));
      p.push(P(G.box(1.1, 0.06, 0.32), '#5aa04a', [x + Math.cos(a) * 0.4, h - 0.3, z + Math.sin(a) * 0.4], [0, -a, -0.4]));
    }
    return merge(p);
  },
  mahogany() {
    return merge([
      P(G.cyl(0.32, 0.5, 4.2, 6), '#6b3f2a', [0, 2.1, 0]),
      P(G.dod(2.1), '#2f6b35', [0, 5.4, 0], [0, 0, 0], [1.25, 0.8, 1.2]),
      P(G.dod(1.5), '#38803f', [1.3, 6.1, 0.4]),
      P(G.dod(1.4), '#2f6b35', [-1.1, 5.8, -0.8]),
    ]);
  },
  ironwood() {
    return merge([
      P(G.cyl(0.28, 0.42, 3.2, 6), '#4b4440', [0, 1.6, 0]),
      P(G.cone(2.3, 3.0, 7), '#3a5d4a', [0, 4.0, 0]),
      P(G.cone(1.75, 2.6, 7), '#41685a', [0, 5.7, 0], [0, 0.4, 0]),
      P(G.cone(1.1, 2.1, 7), '#3a5d4a', [0, 7.2, 0], [0, 0.8, 0]),
    ]);
  },
  blackwood() {
    return merge([
      P(G.cyl(0.38, 0.62, 5, 6), '#2a2324', [0, 2.5, 0], [0.05, 0, 0.04]),
      P(G.box(0.25, 2, 0.25), '#2a2324', [0.8, 4.6, 0], [0, 0, -0.7]),
      P(G.ico(2.4), '#4b2f4f', [0, 6.4, 0], [0, 0, 0], [1.3, 0.9, 1.3]),
      P(G.ico(1.45), '#5a3860', [1.6, 7.0, 0.6]),
      P(G.ico(1.2), '#432a47', [-1.2, 7.3, -0.6]),
    ]);
  },
  rock() { return merge([P(G.dod(1.1), '#8d8a84', [0, 0.5, 0], [0.4, 0.2, 0], [1.3, 0.8, 1.1]), P(G.dod(0.55), '#7f7c76', [0.9, 0.3, 0.5])], 0.12); },
  flintrock() { return merge([P(G.dod(0.5), '#45423f', [0, 0.25, 0], [0.3, 0, 0], [1.3, 0.7, 1]), P(G.tet(0.3), '#55524e', [0.35, 0.2, 0.2])], 0.12); },
  sand() { return merge([P(G.cone(1.1, 0.55, 7), '#e3cf95', [0, 0.27, 0]), P(G.cone(0.6, 0.4, 6), '#d9c486', [0.6, 0.2, 0.3])]); },
  copper() { return oreGeo(ORE_COL.copper); },
  gold() { return oreGeo(ORE_COL.gold); },
  iron() { return oreGeo(ORE_COL.iron); },
  cobalt() { return oreGeo(ORE_COL.cobalt); },
  skysteel() { return oreGeo(ORE_COL.skysteel); },
  grass() { const p = []; for (let i = 0; i < 6; i++) { const a = i * 1.1; p.push(P(G.cone(0.07, 0.9, 4), i % 2 ? '#7DB35A' : '#8cc063', [Math.cos(a) * 0.25, 0.42, Math.sin(a) * 0.25], [Math.sin(a) * 0.25, 0, Math.cos(a) * 0.25])); } return merge(p); },
  bush() {
    const p = [P(G.ico(0.9), '#3c7a3e', [0, 0.6, 0], [0, 0, 0], [1.25, 0.8, 1.2])];
    for (let i = 0; i < 7; i++) { const a = i * 0.9; p.push(P(G.box(0.15, 0.15, 0.15), '#d64545', [Math.cos(a) * 0.85, 0.55 + (i % 3) * 0.18, Math.sin(a) * 0.75])); }
    return merge(p);
  },
  glowcap() {
    const p = [];
    [[0, 0], [0.35, 0.2], [-0.25, 0.3]].forEach(([x, z], i) => { const s = 1 - i * 0.2; p.push(P(G.cyl(0.05 * s, 0.07 * s, 0.4 * s, 5), '#e8e0d0', [x, 0.2 * s, z]), P(G.cone(0.28 * s, 0.2 * s, 6), '#7ef0d0', [x, 0.45 * s, z])); });
    return merge(p, 0.02);
  },
  tar() {
    const p = [P(G.cyl(1.8, 1.9, 0.1, 9), '#1d1916', [0, 0.04, 0])];
    for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; p.push(P(G.dod(0.35), '#5a5550', [Math.cos(a) * 2, 0.12, Math.sin(a) * 2], [i, i, 0])); }
    p.push(P(G.ico(0.18), '#3a332c', [0.4, 0.12, -0.3]), P(G.ico(0.14), '#3a332c', [-0.6, 0.1, 0.5]));
    return merge(p, 0.04);
  },
};

// ---------- structures ----------
const CRATE_LOOK = { wood: ['#9a6b3f', '#6b4a2a'], supply: ['#c9b27a', '#5a6b3a'], military: ['#4f5d3a', '#a7b0b5'], gold: ['#e0b23a', '#5a3d1a'], cockpit: ['#d9d4c7', '#F28C28'] };
function crateGeo(kind) {
  const [a, b] = CRATE_LOOK[kind];
  const w = kind === 'military' ? 1.3 : 1.05, h = kind === 'military' ? 0.65 : 0.85;
  return merge([
    P(G.box(w, h, 0.85), a, [0, h / 2, 0]),
    P(G.box(w + 0.04, 0.12, 0.89), b, [0, h * 0.25, 0]),
    P(G.box(w + 0.04, 0.12, 0.89), b, [0, h * 0.8, 0]),
    P(G.box(0.12, h + 0.02, 0.89), b, [w * 0.35, h / 2, 0]),
    P(G.box(0.12, h + 0.02, 0.89), b, [-w * 0.35, h / 2, 0]),
  ], 0.05);
}
const STRUCT_GEO = {
  stone() {
    return merge([
      P(G.box(2.2, 0.4, 1.6), '#6f6a62', [0, 0.2, 0]),
      P(G.box(1.2, 2.8, 0.55), '#8a8f99', [0, 1.8, 0]),
      P(G.box(1.45, 0.25, 0.7), '#7a7f88', [0, 3.3, 0]),
      P(G.box(0.14, 1.7, 0.06), '#7ff0ff', [0, 1.85, 0.29]),
      P(G.box(0.8, 0.14, 0.06), '#7ff0ff', [0, 2.35, 0.29]),
      P(G.box(0.14, 1.7, 0.06), '#7ff0ff', [0, 1.85, -0.29]),
    ], 0.04);
  },
  bossAltar(c) {
    const p = [P(G.cyl(3.2, 3.6, 0.6, 8), '#7a746a', [0, 0.3, 0]), P(G.box(0.9, 2.2, 0.9), c, [0, 1.7, 0]), P(G.ico(0.75), c, [0, 3.2, 0]), P(G.box(1.1, 0.25, 1.1), '#5a554e', [0, 2.75, 0])];
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; p.push(P(G.cyl(0.3, 0.38, 2.6, 6), '#8a847a', [Math.cos(a) * 2.5, 1.6, Math.sin(a) * 2.5]), P(G.box(0.8, 0.2, 0.8), '#6a655e', [Math.cos(a) * 2.5, 3.0, Math.sin(a) * 2.5])); }
    return merge(p, 0.06);
  },
  sentAltar(c) {
    const p = [P(G.cyl(3.0, 3.4, 0.6, 8), '#5f646e', [0, 0.3, 0]), P(G.cyl(1.0, 1.2, 0.8, 6), '#4f545e', [0, 0.9, 0]), P(G.oct(0.7), c, [0, 2.2, 0], [0, 0, 0], [1, 1.8, 1])];
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; p.push(P(G.box(0.5, 1.2 + (i % 2) * 0.6, 0.5), '#6a6f78', [Math.cos(a) * 2.6, 0.9, Math.sin(a) * 2.6], [0, a, 0])); }
    return merge(p, 0.05);
  },
  hut() {
    const p = [P(G.box(5, 0.3, 4), '#7d5f3d', [0, 0.15, 0])];
    p.push(P(G.box(5, 2.4, 0.2), '#b08a5a', [0, 1.5, -1.9]), P(G.box(0.2, 2.4, 4), '#a07a4a', [-2.4, 1.5, 0]), P(G.box(0.2, 2.4, 4), '#a07a4a', [2.4, 1.5, 0]));
    p.push(P(G.box(1.6, 2.4, 0.2), '#b08a5a', [-1.7, 1.5, 1.9]), P(G.box(1.6, 2.4, 0.2), '#b08a5a', [1.7, 1.5, 1.9]));
    p.push(P(G.cone(4.1, 2.4, 4), '#d8b96a', [0, 3.9, 0], [0, Math.PI / 4, 0], [1.05, 1, 0.85]));
    return merge(p, 0.06);
  },
  tent(c) { return merge([P(G.cone(1.8, 2.4, 6), c, [0, 1.2, 0]), P(G.box(0.6, 1, 0.05), '#2a2324', [0, 0.5, 1.45], [-0.6, 0, 0])], 0.05); },
  campfire() {
    const p = [];
    for (let i = 0; i < 4; i++) p.push(P(G.box(1.2, 0.18, 0.18), '#6b4a2a', [0, 0.12, 0], [0, (i / 4) * Math.PI, 0]));
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; p.push(P(G.dod(0.2), '#6a655e', [Math.cos(a) * 0.75, 0.1, Math.sin(a) * 0.75])); }
    return merge(p);
  },
  flame() { return merge([P(G.oct(0.35), '#F28C28', [0, 0.55, 0], [0, 0, 0], [1, 1.6, 1]), P(G.oct(0.2), '#ffe066', [0, 0.5, 0], [0, 0.5, 0], [1, 1.5, 1])], 0); },
  trader() {
    return merge([
      P(G.box(0.6, 0.8, 0.35), '#4FB3A9', [0, 1.25, 0]), P(G.box(0.62, 0.15, 0.37), '#3a2f2a', [0, 0.9, 0]),
      P(G.box(0.22, 0.8, 0.25), '#3a3f73', [-0.16, 0.45, 0]), P(G.box(0.22, 0.8, 0.25), '#3a3f73', [0.16, 0.45, 0]),
      P(G.box(0.42, 0.42, 0.42), '#e0b08a', [0, 1.9, 0]), P(G.box(0.5, 0.14, 0.5), '#d8b96a', [0, 2.15, 0]), P(G.cone(0.38, 0.3, 6), '#d8b96a', [0, 2.35, 0]),
      P(G.box(0.18, 0.7, 0.2), '#4FB3A9', [-0.42, 1.25, 0.05], [0, 0, 0.2]), P(G.box(0.18, 0.7, 0.2), '#4FB3A9', [0.42, 1.25, 0.05], [0, 0, -0.2]),
    ], 0.04);
  },
  cave() {
    const p = [P(G.box(5, 0.2, 5), '#2b2622', [0, 0.1, -0.5])];
    [[-2.6, 1.4, 0, 2.0], [2.6, 1.4, 0, 2.0], [-2.2, 1.6, -2.4, 2.2], [2.2, 1.6, -2.4, 2.2], [0, 1.8, -3.2, 2.4], [-1.4, 3.4, -1.2, 2.2], [1.4, 3.4, -1.2, 2.2], [0, 3.8, 0.6, 1.8], [-2.8, 0.8, 2, 1.3], [2.8, 0.8, 2, 1.3]]
      .forEach(([x, y, z, s], i) => p.push(P(G.dod(s), i % 2 ? '#6e6a66' : '#625e5a', [x, y, z], [i, i * 0.7, 0])));
    return merge(p, 0.1);
  },
  workbench() { return merge([P(G.box(1.8, 0.15, 0.9), '#a5814f', [0, 0.95, 0]), P(G.box(0.15, 0.9, 0.15), '#7d5f3d', [-0.75, 0.45, -0.3]), P(G.box(0.15, 0.9, 0.15), '#7d5f3d', [0.75, 0.45, -0.3]), P(G.box(0.15, 0.9, 0.15), '#7d5f3d', [-0.75, 0.45, 0.3]), P(G.box(0.15, 0.9, 0.15), '#7d5f3d', [0.75, 0.45, 0.3]), P(G.box(0.5, 0.2, 0.3), '#8d8a84', [0.4, 1.12, 0])]); },
  smelter() { return merge([P(G.cyl(0.8, 1.0, 1.6, 7), '#8d8a84', [0, 0.8, 0]), P(G.cyl(0.4, 0.55, 0.9, 6), '#7f7c76', [0, 2.0, 0]), P(G.box(0.6, 0.5, 0.1), '#F28C28', [0, 0.6, 0.85])]); },
  anvil() { return merge([P(G.box(0.5, 0.5, 0.5), '#6a655e', [0, 0.25, 0]), P(G.box(0.35, 0.3, 0.3), '#4a4a55', [0, 0.65, 0]), P(G.box(1.1, 0.3, 0.45), '#4a4a55', [0, 0.95, 0]), P(G.cone(0.22, 0.45, 4), '#4a4a55', [0.72, 0.95, 0], [0, 0, -Math.PI / 2])]); },
  cook_pot() { return merge([P(G.cyl(0.55, 0.45, 0.6, 8), '#3a3a40', [0, 0.65, 0]), P(G.box(0.1, 1.2, 0.1), '#6b4a2a', [-0.7, 0.6, 0]), P(G.box(0.1, 1.2, 0.1), '#6b4a2a', [0.7, 0.6, 0]), P(G.box(1.5, 0.08, 0.08), '#6b4a2a', [0, 1.2, 0]), P(G.oct(0.25), '#F28C28', [0, 0.2, 0])]); },
  bow_bench() { return merge([P(G.box(1.6, 0.12, 0.8), '#9ccf63', [0, 0.9, 0]), P(G.box(0.12, 0.85, 0.7), '#7d5f3d', [-0.7, 0.43, 0]), P(G.box(0.12, 0.85, 0.7), '#7d5f3d', [0.7, 0.43, 0]), P(G.tor(0.45, 0.04), '#8a6a45', [0, 1.3, 0], [0, 0, Math.PI / 2], [1, 1, 0.5])]); },
  refinery() { return merge([P(G.cyl(0.6, 0.6, 1.8, 8), '#5a5f66', [-0.4, 0.9, 0]), P(G.cyl(0.4, 0.4, 1.2, 8), '#e0533a', [0.7, 0.6, 0]), P(G.cyl(0.1, 0.1, 1.4, 5), '#a7b0b5', [0.2, 1.5, 0], [0, 0, 1.2])]); },
};

// ---------- creatures (each part a mesh so it can be animated) ----------
const EYE = c => [P(G.box(0.1, 0.12, 0.05), c, [-0.15, 0, 0]), P(G.box(0.1, 0.12, 0.05), c, [0.15, 0, 0])];
function limb(parts, x, y, z) { const m = mk(parts); m.position.set(x, y, z); return m; }
const MODELS = {
  sproutling() {
    const g = new THREE.Group();
    const body = mk([P(G.ico(0.42), '#9fd36b', [0, 0, 0], [0, 0, 0], [1, 1.15, 1]), P(G.box(0.08, 0.5, 0.3), '#4d8f3f', [0, 0.55, 0], [0, 0, 0.4]), P(G.box(0.08, 0.5, 0.3), '#5aa04a', [0, 0.55, 0], [0, 0, -0.4]), P(G.box(0.3, 0.5, 0.08), '#4d8f3f', [0, 0.58, 0], [0.4, 0, 0]), ...EYE('#1b1d2a').map(e => (e.m.premultiply(new THREE.Matrix4().makeTranslation(0, 0.1, 0.4)), e))]);
    body.position.y = 0.62; g.add(body);
    const l1 = limb([P(G.cyl(0.06, 0.08, 0.4, 5), '#6b8f3f', [0, -0.2, 0])], -0.16, 0.4, 0), l2 = limb([P(G.cyl(0.06, 0.08, 0.4, 5), '#6b8f3f', [0, -0.2, 0])], 0.16, 0.4, 0);
    g.add(l1, l2);
    return { g, body, legs: [l1, l2] };
  },
  shellback() {
    const g = new THREE.Group();
    const body = mk([P(G.dod(0.6), '#d0603f', [0, 0, 0], [0, 0, 0], [1.4, 0.6, 1.1]), P(G.box(1.35, 0.85, 0.3), '#e9c38a', [0, 0.05, 0.62], [-0.15, 0, 0]), P(G.box(1.1, 0.12, 0.32), '#c9a36a', [0, 0.3, 0.64], [-0.15, 0, 0]), P(G.box(0.06, 0.3, 0.06), '#2a2324', [-0.25, 0.45, 0.45]), P(G.box(0.06, 0.3, 0.06), '#2a2324', [0.25, 0.45, 0.45])]);
    body.position.y = 0.6; g.add(body);
    const c1 = limb([P(G.box(0.35, 0.25, 0.5), '#c0503a', [0, 0, 0.25])], -0.8, 0.55, 0.45), c2 = limb([P(G.box(0.35, 0.25, 0.5), '#c0503a', [0, 0, 0.25])], 0.8, 0.55, 0.45);
    g.add(c1, c2);
    const legs = [];
    for (let i = 0; i < 6; i++) { const s = i < 3 ? -1 : 1; const l = limb([P(G.box(0.6, 0.08, 0.08), '#b84a35', [0.3 * s, -0.15, 0], [0, 0, -0.5 * s])], 0.55 * s, 0.5, -0.35 + (i % 3) * 0.35); legs.push(l); g.add(l); }
    return { g, body, legs, arms: [c1, c2] };
  },
  howler() {
    const g = new THREE.Group();
    const body = mk([P(G.box(0.62, 0.95, 0.42), '#6a5a8a', [0, 0, 0]), P(G.box(0.48, 0.42, 0.48), '#5a4a7a', [0, 0.72, 0.05]), P(G.box(0.3, 0.16, 0.2), '#8a7aa8', [0, 0.62, 0.3]), P(G.box(0.1, 0.07, 0.05), '#ffd84a', [-0.12, 0.78, 0.3]), P(G.box(0.1, 0.07, 0.05), '#ffd84a', [0.12, 0.78, 0.3])]);
    body.position.y = 1.55; g.add(body);
    const a1 = limb([P(G.box(0.17, 1.35, 0.17), '#5a4a7a', [0, -0.6, 0])], -0.45, 1.95, 0), a2 = limb([P(G.box(0.17, 1.35, 0.17), '#5a4a7a', [0, -0.6, 0])], 0.45, 1.95, 0);
    const l1 = limb([P(G.box(0.2, 1.0, 0.2), '#4a3a6a', [0, -0.5, 0])], -0.17, 1.1, 0), l2 = limb([P(G.box(0.2, 1.0, 0.2), '#4a3a6a', [0, -0.5, 0])], 0.17, 1.1, 0);
    g.add(a1, a2, l1, l2);
    return { g, body, legs: [l1, l2], arms: [a1, a2] };
  },
  mossbrute() {
    const g = new THREE.Group();
    const body = mk([P(G.dod(1.3), '#4f7a3a', [0, 0, 0], [0, 0, 0], [1.3, 1.1, 1.2]), P(G.dod(0.55), '#8d8a84', [0.4, 1.1, -0.3]), P(G.dod(0.45), '#7f7c76', [-0.6, 0.9, -0.5]), P(G.dod(0.4), '#8d8a84', [0.1, 0.7, -1.2]), P(G.box(0.16, 0.12, 0.05), '#ffe36b', [-0.35, 0.35, 1.3]), P(G.box(0.16, 0.12, 0.05), '#ffe36b', [0.35, 0.35, 1.3])]);
    body.position.y = 1.45; g.add(body);
    const a1 = limb([P(G.dod(0.6), '#5c8a43', [0, -0.5, 0])], -1.6, 1.6, 0.3), a2 = limb([P(G.dod(0.6), '#5c8a43', [0, -0.5, 0])], 1.6, 1.6, 0.3);
    g.add(a1, a2);
    return { g, body, arms: [a1, a2] };
  },
  spitter() {
    const g = new THREE.Group();
    const base = mk([P(G.cyl(0.15, 0.25, 1.2, 5), '#4f8a3a', [0, 0.6, 0]), P(G.box(1.2, 0.06, 0.35), '#5aa04a', [0.4, 0.15, 0], [0, 0, 0.3]), P(G.box(1.2, 0.06, 0.35), '#4d8f3f', [-0.4, 0.15, 0.1], [0, 0.6, -0.3]), P(G.box(0.35, 0.06, 1.1), '#5aa04a', [0, 0.15, -0.4], [-0.3, 0, 0])]);
    g.add(base);
    const body = mk([P(G.cyl(0.45, 0.28, 1.0, 7), '#b33a6b', [0, 0, 0]), P(G.cyl(0.47, 0.47, 0.1, 7), '#d9578a', [0, 0.5, 0]), P(G.box(0.7, 0.06, 0.6), '#4f8a3a', [0, 0.75, -0.25], [-0.7, 0, 0]), P(G.cyl(0.3, 0.3, 0.05, 7), '#7fd14f', [0, 0.46, 0])]);
    body.position.y = 1.65; body.rotation.x = 0.35; g.add(body);
    return { g, body };
  },
  burrower() {
    const g = new THREE.Group();
    const body = mk([P(G.cyl(0.45, 0.55, 1.6, 7), '#9a7a5a', [0, 0, 0], [Math.PI / 2, 0, 0]), P(G.cone(0.45, 0.6, 7), '#7a5a3a', [0, 0, 1.1], [Math.PI / 2, 0, 0]), P(G.box(0.08, 0.1, 0.05), '#ffe36b', [-0.2, 0.2, 1.0]), P(G.box(0.08, 0.1, 0.05), '#ffe36b', [0.2, 0.2, 1.0]), P(G.cone(0.08, 0.3, 4), '#f3ead2', [-0.15, -0.2, 1.3], [Math.PI / 2, 0, 0]), P(G.cone(0.08, 0.3, 4), '#f3ead2', [0.15, -0.2, 1.3], [Math.PI / 2, 0, 0]), P(G.box(0.9, 0.1, 0.3), '#7a5a3a', [0, -0.35, 0.4])]);
    body.position.y = 0.6; g.add(body);
    const mound = mk([P(G.cone(1.0, 0.5, 7), '#6b5338', [0, 0.25, 0]), P(G.dod(0.2), '#8d8a84', [0.5, 0.1, 0.2]), P(G.dod(0.15), '#5a4530', [-0.4, 0.1, -0.3])], MAT, false);
    g.add(mound);
    return { g, body, mound };
  },
  razorwing() {
    const g = new THREE.Group();
    const body = mk([P(G.oct(0.4), '#e8e6df', [0, 0, 0], [0, 0, 0], [0.7, 0.6, 1.6]), P(G.cone(0.1, 0.4, 4), '#f2a23a', [0, 0, 0.75], [Math.PI / 2, 0, 0]), P(G.box(0.05, 0.05, 0.05), '#1b1d2a', [-0.12, 0.1, 0.45]), P(G.box(0.05, 0.05, 0.05), '#1b1d2a', [0.12, 0.1, 0.45]), P(G.box(0.4, 0.05, 0.4), '#9a9890', [0, 0, -0.75])]);
    g.add(body);
    const w1 = limb([P(G.box(1.5, 0.05, 0.55), '#c8c6bf', [-0.75, 0, 0]), P(G.box(0.5, 0.05, 0.35), '#4a4a55', [-1.35, 0, -0.05])], -0.2, 0, 0);
    const w2 = limb([P(G.box(1.5, 0.05, 0.55), '#c8c6bf', [0.75, 0, 0]), P(G.box(0.5, 0.05, 0.35), '#4a4a55', [1.35, 0, -0.05])], 0.2, 0, 0);
    g.add(w1, w2);
    return { g, body, wings: [w1, w2] };
  },
  boar() {
    const g = new THREE.Group();
    const body = mk([P(G.box(0.8, 0.7, 1.3), '#6b4a35', [0, 0, 0]), P(G.box(0.55, 0.5, 0.55), '#5a3d2b', [0, 0.05, 0.85]), P(G.box(0.3, 0.22, 0.12), '#c9907a', [0, -0.05, 1.15]), P(G.cone(0.05, 0.25, 4), '#f3ead2', [-0.18, -0.1, 1.15], [0.6, 0, 0]), P(G.cone(0.05, 0.25, 4), '#f3ead2', [0.18, -0.1, 1.15], [0.6, 0, 0]), P(G.box(0.1, 0.25, 0.6), '#3a2a1f', [0, 0.45, 0])]);
    body.position.y = 0.75; g.add(body);
    const legs = [];
    [[-0.28, 0.45], [0.28, 0.45], [-0.28, -0.45], [0.28, -0.45]].forEach(([x, z]) => { const l = limb([P(G.box(0.16, 0.45, 0.16), '#4a3226', [0, -0.22, 0])], x, 0.45, z); legs.push(l); g.add(l); });
    return { g, body, legs };
  },
  rootking() {
    const g = new THREE.Group();
    const body = mk([P(G.cyl(1.1, 1.5, 5, 7), '#5b3d2a', [0, 0, 0]), P(G.dod(2.8), '#2f6b35', [0, 3.6, 0], [0, 0, 0], [1.3, 0.85, 1.3]), P(G.dod(1.6), '#38803f', [1.8, 4.2, 0.3]), P(G.dod(1.5), '#2f6b35', [-1.7, 4.0, -0.6]), P(G.box(0.4, 0.3, 0.1), '#ffe36b', [-0.45, 1.2, 1.35]), P(G.box(0.4, 0.3, 0.1), '#ffe36b', [0.45, 1.2, 1.35]), P(G.box(1.0, 0.2, 0.1), '#2a1a12', [0, 0.4, 1.4])]);
    body.position.y = 4.2; g.add(body);
    const a1 = limb([P(G.cyl(0.35, 0.5, 3.8, 6), '#6b4a35', [0, -1.8, 0]), P(G.dod(0.9), '#38803f', [0, -3.8, 0])], -1.9, 5.8, 0), a2 = limb([P(G.cyl(0.35, 0.5, 3.8, 6), '#6b4a35', [0, -1.8, 0]), P(G.dod(0.9), '#38803f', [0, -3.8, 0])], 1.9, 5.8, 0);
    const legs = [];
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; const l = limb([P(G.cyl(0.25, 0.45, 2.4, 5), '#4a3226', [0, -1.1, 0])], Math.cos(a) * 0.9, 2.0, Math.sin(a) * 0.9); l.rotation.set(Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4); legs.push(l); g.add(l); }
    g.add(a1, a2);
    return { g, body, arms: [a1, a2], legs };
  },
  tidequeen() {
    const g = new THREE.Group();
    const body = mk([P(G.dod(1.8), '#d0603f', [0, 0, 0], [0, 0, 0], [1.5, 0.65, 1.2]), P(G.box(1.8, 0.4, 1.4), '#7ff0ff', [0, 1.05, -0.5]), P(G.box(0.12, 0.8, 0.12), '#2a2324', [-0.6, 1.2, 1.3]), P(G.box(0.12, 0.8, 0.12), '#2a2324', [0.6, 1.2, 1.3]), P(G.box(0.25, 0.25, 0.25), '#1b1d2a', [-0.6, 1.65, 1.3]), P(G.box(0.25, 0.25, 0.25), '#1b1d2a', [0.6, 1.65, 1.3]), P(G.box(2.4, 0.5, 0.4), '#e9c38a', [0, -0.1, 1.85])]);
    body.position.y = 1.9; g.add(body);
    const c1 = limb([P(G.box(0.9, 0.7, 1.8), '#c0503a', [0, 0, 0.9]), P(G.box(0.4, 0.3, 0.9), '#e9c38a', [0.2, 0.3, 1.7])], -2.5, 1.8, 1.2), c2 = limb([P(G.box(0.9, 0.7, 1.8), '#c0503a', [0, 0, 0.9]), P(G.box(0.4, 0.3, 0.9), '#e9c38a', [-0.2, 0.3, 1.7])], 2.5, 1.8, 1.2);
    const legs = [];
    for (let i = 0; i < 6; i++) { const s = i < 3 ? -1 : 1; const l = limb([P(G.box(2.0, 0.25, 0.25), '#b84a35', [1.0 * s, -0.5, 0], [0, 0, -0.55 * s])], 1.6 * s, 1.8, -1.2 + (i % 3) * 1.1); legs.push(l); g.add(l); }
    g.add(c1, c2);
    return { g, body, arms: [c1, c2], legs };
  },
  cindertoad() {
    const g = new THREE.Group();
    const parts = [P(G.ico(1.8), '#7a2f1f', [0, 0, 0], [0, 0, 0], [1.45, 0.95, 1.35]), P(G.ico(0.55), '#9a3a22', [-0.9, 1.2, 1.1]), P(G.ico(0.55), '#9a3a22', [0.9, 1.2, 1.1]), P(G.box(0.3, 0.3, 0.1), '#ffe066', [-0.9, 1.3, 1.6]), P(G.box(0.3, 0.3, 0.1), '#ffe066', [0.9, 1.3, 1.6]), P(G.box(2.2, 0.15, 0.3), '#2a1a12', [0, 0.1, 2.3])];
    for (let i = 0; i < 10; i++) { const a = i * 2.4; parts.push(P(G.box(0.5, 0.12, 0.12), '#F28C28', [Math.cos(a) * 1.9, 0.6 + (i % 3) * 0.3, Math.sin(a) * 1.5], [0, a, 0.3])); }
    const body = mk(parts);
    body.position.y = 1.9; g.add(body);
    const legs = [];
    [[-1.9, 1.2], [1.9, 1.2], [-2.2, -1.2], [2.2, -1.2]].forEach(([x, z]) => { const l = limb([P(G.box(0.7, 1.3, 0.7), '#6a271a', [0, -0.55, 0])], x, 1.2, z); legs.push(l); g.add(l); });
    return { g, body, legs };
  },
  sentinel(c) {
    const g = new THREE.Group();
    const body = mk([P(G.dod(1.15), '#6a6f78', [0, 0, 0], [0, 0, 0], [1, 1.25, 1]), P(G.box(1.5, 0.3, 0.3), '#5a5f68', [0, 0.3, 0.9]), P(G.box(0.4, 0.2, 0.1), c, [-0.35, 0.3, 1.06]), P(G.box(0.4, 0.2, 0.1), c, [0.35, 0.3, 1.06]), P(G.box(1.0, 0.3, 1.0), '#5a5f68', [0, 1.4, 0])]);
    body.position.y = 2.2; g.add(body);
    const crystal = mk([P(G.oct(0.6), c, [0, 0, 0], [0, 0, 0], [1, 1.7, 1])], MAT_GLOW, false);
    crystal.position.y = 4.2; g.add(crystal);
    const ring = new THREE.Group(); ring.position.y = 2.2; g.add(ring);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; const s = mk([P(G.dod(0.38), '#7a7f88')]); s.position.set(Math.cos(a) * 2.1, 0, Math.sin(a) * 2.1); ring.add(s); }
    return { g, body, crystal, ring };
  },
};

// ---------- held items (first-person view model) ----------
function buildHeld(id) {
  const it = id && ITEMS[id];
  const g = new THREE.Group();
  if (!it) { g.add(mk([P(G.box(0.085, 0.085, 0.2), '#e0b08a', [0, 0, -0.12]), P(G.box(0.1, 0.1, 0.22), '#4FB3A9', [0, -0.005, 0.08])], MAT, false)); g.position.set(0.02, -0.04, 0.05); return g; }
  const c = it.color;
  if (it.kind === 'tool') {
    const handle = P(G.box(0.07, 0.07, 0.75), '#8a6a45', [0, 0, -0.05]);
    if (it.tool === 'pick') g.add(mk([handle, P(G.box(0.7, 0.1, 0.12), c, [0, 0, -0.42], [0, 0, 0]), P(G.cone(0.06, 0.18, 4), c, [0.42, 0, -0.42], [0, 0, -Math.PI / 2]), P(G.cone(0.06, 0.18, 4), c, [-0.42, 0, -0.42], [0, 0, Math.PI / 2])], MAT, false));
    else if (it.tool === 'axe') g.add(mk([handle, P(G.box(0.06, 0.32, 0.26), c, [0, 0.12, -0.36])], MAT, false));
    else g.add(mk([P(G.box(0.08, 0.08, 0.26), '#6b4a2a', [0, 0, 0.1]), P(G.box(0.3, 0.06, 0.06), '#4a4a55', [0, 0, -0.05]), P(G.box(0.1, 0.03, 0.85), c, [0, 0, -0.5]), P(G.cone(0.05, 0.14, 4), c, [0, 0, -0.98], [-Math.PI / 2, 0, 0])], MAT, false));
    g.rotation.x = 0.35; g.scale.setScalar(0.62);
  } else if (it.kind === 'bow') {
    g.add(mk([P(G.tor(0.45, 0.035), c, [0, 0, 0], [0, Math.PI / 2, 0], [1, 1, 0.55]), P(G.box(0.01, 0.9, 0.01), '#f3ead2', [0, 0, 0.12])], MAT, false));
    g.rotation.z = 0.25; g.scale.setScalar(0.7);
  } else if (it.kind === 'food') {
    g.add(mk([P(G.ico(0.16), c, [0, 0, -0.1])], MAT, false));
  } else if (it.kind === 'station') {
    g.add(mk([P(G.box(0.36, 0.26, 0.3), c, [0, 0, -0.1]), P(G.box(0.38, 0.05, 0.32), '#7d5f3d', [0, 0.1, -0.1])], MAT, false));
  } else {
    g.add(mk([P(G.dod(0.14), c, [0, 0, -0.1])], MAT, false));
  }
  return g;
}

// ---------- the plane (wreck on the beach and the repaired plane) ----------
function buildPlane(broken) {
  const body = '#d9d4c7', trim = '#F28C28', wing = '#c9c3b5', eng = '#5a5f66', glass = '#1f3a5a';
  const p = [
    P(G.cyl(1.3, 1.3, 14, 9), body, [0, 1.3, 0], [Math.PI / 2, 0, 0]),
    P(G.cone(1.3, 2.2, 9), body, [0, 1.3, -8.1], [-Math.PI / 2, 0, 0]),
    P(G.cyl(1.3, 0.35, 4.5, 9), body, [0, 1.6, 9.2], [Math.PI / 2, 0, 0]),
    P(G.box(0.06, 0.3, 14), trim, [1.3, 1.3, 0]), P(G.box(0.06, 0.3, 14), trim, [-1.3, 1.3, 0]),
    P(G.box(1.5, 0.5, 1.2), glass, [0, 2.15, -6.4], [0.35, 0, 0]),
    P(G.box(0.2, 3.0, 2.2), wing, [0, 3.4, 10.4], [0.25, 0, 0]),
    P(G.box(7, 0.2, 1.6), wing, [0, 1.9, 10.4]),
  ];
  if (broken) {
    p.push(P(G.box(10.5, 0.3, 3), wing, [-5.7, 1.0, -1.5], [0, 0, 0.12]), P(G.box(7, 0.3, 3), wing, [6.0, 0.5, -1.2], [0.1, 0.3, -0.35]));
    p.push(P(G.cyl(0.55, 0.55, 3, 7), eng, [-4.5, 0.7, -2.6], [Math.PI / 2, 0, 0]));
    p.push(P(G.box(1.2, 0.8, 0.9), '#3a3f73', [2.2, 0.4, 3], [0, 0.5, 0]), P(G.box(0.9, 0.6, 0.8), '#c9b27a', [-2.6, 0.3, 4], [0, 0.2, 0]));
  } else {
    p.push(P(G.box(22, 0.3, 3), wing, [0, 1.2, -1.5]));
    p.push(P(G.cyl(0.55, 0.55, 3, 7), eng, [-4.5, 0.9, -2.6], [Math.PI / 2, 0, 0]), P(G.cyl(0.55, 0.55, 3, 7), eng, [4.5, 0.9, -2.6], [Math.PI / 2, 0, 0]));
    p.push(P(G.box(1.6, 0.5, 1.2), '#8a8f99', [0, 2.75, -6.9]));
  }
  const g = new THREE.Group();
  g.add(mk(p));
  const props = [];
  if (!broken) {
    [-4.5, 4.5].forEach(x => { const pr = mk([P(G.box(0.25, 3.2, 0.08), '#2a2c3e'), P(G.box(3.2, 0.25, 0.08), '#2a2c3e'), P(G.cone(0.3, 0.5, 6), trim, [0, 0, -0.2], [-Math.PI / 2, 0, 0])], MAT, false); pr.position.set(x, 0.9, -4.2); g.add(pr); props.push(pr); });
  }
  return { g, props };
}

function buildSquall() {
  const g = new THREE.Group();
  const p = [];
  for (let i = 0; i < 22; i++) { const a = i * 2.39, r = 3 + (i % 5) * 1.3, y = Math.sin(i * 1.7) * 2.5; p.push(P(G.ico(2.2 + (i % 4) * 0.8), i % 3 ? '#5a5f7a' : '#474b63', [Math.cos(a) * r, y, Math.sin(a) * r * 0.8 - 1.5])); }
  const cloud = mk(p, MAT, false);
  g.add(cloud);
  const eye = new THREE.Group(); eye.position.set(0, -1, 9.2); eye.scale.setScalar(1.5); g.add(eye);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(2.4, 14, 10), new THREE.MeshBasicMaterial({ color: '#f3f0e6' }));
  const pupil = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffe066' }));
  pupil.position.z = 1.75; pupil.scale.z = 0.5;
  const lidTop = mk([P(G.ico(2.65), '#3a3e55', [0, 0, 0], [0, 0, 0], [1.05, 0.55, 1.05])], MAT, false), lidBot = lidTop.clone();
  lidTop.position.y = 0.9; lidBot.position.y = -0.9;
  eye.add(ball, pupil, lidTop, lidBot);
  return { g, cloud, eye, pupil, lidTop, lidBot };
}

function buildTendril() {
  const g = new THREE.Group();
  const p = [];
  for (let i = 0; i < 7; i++) p.push(P(G.ico(0.7 - i * 0.06), i % 2 ? '#474b63' : '#5a5f7a', [0, i * 1.1, 0]));
  p.push(P(G.oct(0.35), '#ffe066', [0, 7.4, 0]));
  g.add(mk(p, MAT, false));
  return { g };
}
