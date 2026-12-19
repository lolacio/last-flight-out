// ---- utilities: seeded randomness, noise, small math helpers, spatial grid
const TAU = Math.PI * 2;
const V3 = THREE.Vector3;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

// world generation uses the seeded rng; gameplay uses Math.random
let rng = Math.random;
const rand = (a, b) => a + (b - a) * rng();
const randi = (a, b) => Math.floor(rand(a, b + 1));
const grand = (a, b) => a + (b - a) * Math.random();
const grandi = (a, b) => Math.floor(grand(a, b + 1));
const gpick = arr => arr[Math.floor(Math.random() * arr.length)];

// 2D gradient noise with a seeded permutation, plus fractal sum
function makeNoise(seed) {
  const r = mulberry32(seed);
  const perm = [];
  for (let i = 0; i < 256; i++) perm.push(i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
  const p = new Uint8Array(512);
  for (let i = 0; i < 512; i++) p[i] = perm[i & 255];
  const grad = (h, x, y) => {
    switch (h & 7) {
      case 0: return x + y; case 1: return -x + y; case 2: return x - y; case 3: return -x - y;
      case 4: return x; case 5: return -x; case 6: return y; default: return -y;
    }
  };
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
  function n2(x, y) {
    const fx = Math.floor(x), fy = Math.floor(y);
    const X = fx & 255, Y = fy & 255;
    x -= fx; y -= fy;
    const u = fade(x), v = fade(y);
    const a = p[X] + Y, b = p[X + 1] + Y;
    return lerp(lerp(grad(p[a], x, y), grad(p[b], x - 1, y), u), lerp(grad(p[a + 1], x, y - 1), grad(p[b + 1], x - 1, y - 1), u), v) * 0.7;
  }
  n2.fbm = (x, y, oct = 5) => { let s = 0, amp = 1, f = 1, norm = 0; for (let i = 0; i < oct; i++) { s += amp * n2(x * f, y * f); norm += amp; amp *= 0.5; f *= 2; } return s / norm; };
  return n2;
}

// uniform grid of objects that have .x .z (for quick "what is near me" queries)
class Grid {
  constructor(cell) { this.cell = cell; this.map = new Map(); this.maxRad = 0; }
  k(i, j) { return (i + 2000) * 8192 + (j + 2000); }
  add(o) { const k = this.k(Math.floor(o.x / this.cell), Math.floor(o.z / this.cell)); let a = this.map.get(k); if (!a) this.map.set(k, (a = [])); a.push(o); o._gk = k; if ((o.rad || 0) > this.maxRad) this.maxRad = o.rad; }
  remove(o) { const a = this.map.get(o._gk); if (!a) return; const i = a.indexOf(o); if (i >= 0) a.splice(i, 1); }
  query(x, z, r, out = []) {
    const c = this.cell, R = r + this.maxRad, x0 = Math.floor((x - R) / c), x1 = Math.floor((x + R) / c), z0 = Math.floor((z - R) / c), z1 = Math.floor((z + R) / c);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
      const a = this.map.get(this.k(i, j));
      if (a) for (const o of a) { const dx = o.x - x, dz = o.z - z; if (dx * dx + dz * dz <= (r + (o.rad || 0)) * (r + (o.rad || 0))) out.push(o); }
    }
    return out;
  }
  clear() { this.map.clear(); this.maxRad = 0; }
}

const fmt = n => (n >= 100000 ? Math.round(n / 1000) + 'k' : n >= 10000 ? (n / 1000).toFixed(1) + 'k' : String(Math.round(n)));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// player settings kept on this device
const SETTINGS_KEY = 'lastflight.settings.v1';
const settings = { sens: 1 };
try { Object.assign(settings, JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}')); } catch (e) { /* storage blocked */ }
function saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* storage blocked */ } }
