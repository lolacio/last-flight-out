// ---- sound: small synthesised effects and an ocean ambience (WebAudio, no files)
let actx = null, master = null, noiseBuf = null, amb = null;
const sfxLast = {};
function audioInit() {
  if (actx) { if (actx.state === 'suspended') actx.resume(); return; }
  try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  master = actx.createGain(); master.gain.value = 0.45; master.connect(actx.destination);
  noiseBuf = actx.createBuffer(1, actx.sampleRate * 2, actx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // ocean: filtered noise with a slow swell
  const src = actx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  const lp = actx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
  const g = actx.createGain(); g.gain.value = 0.05;
  const lfo = actx.createOscillator(), lfoG = actx.createGain(); lfo.frequency.value = 0.09; lfoG.gain.value = 0.03;
  lfo.connect(lfoG); lfoG.connect(g.gain);
  src.connect(lp); lp.connect(g); g.connect(master);
  src.start(); lfo.start();
  // night drone
  const o1 = actx.createOscillator(), o2 = actx.createOscillator(), dg = actx.createGain();
  o1.type = 'sine'; o2.type = 'sine'; o1.frequency.value = 55; o2.frequency.value = 82.6; dg.gain.value = 0;
  o1.connect(dg); o2.connect(dg); dg.connect(master); o1.start(); o2.start();
  amb = { oceanGain: g, drone: dg, lp };
}
function setAmbience(oceanAmt, nightAmt) {
  if (!amb) return;
  const t = actx.currentTime;
  amb.oceanGain.gain.setTargetAtTime(0.02 + 0.06 * oceanAmt, t, 0.5);
  amb.drone.gain.setTargetAtTime(0.025 * nightAmt, t, 1.5);
}
function tone(f, dur, type = 'sine', vol = 0.2, slide = 0, delay = 0) {
  const t = actx.currentTime + delay, o = actx.createOscillator(), g = actx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, vol, freq, type = 'lowpass', slide = 0, delay = 0, q = 1) {
  const t = actx.currentTime + delay, s = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
  s.buffer = noiseBuf; f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
  if (slide) f.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
}
const SFX = {
  swing: v => noise(0.13, 0.12 * v, 1800, 'bandpass', 2.2, 0, 1.4),
  hit: v => { noise(0.08, 0.3 * v, 900, 'lowpass'); tone(160, 0.1, 'triangle', 0.18 * v, 0.6); },
  chop: v => { noise(0.1, 0.3 * v, 700, 'bandpass', 0.7, 0, 2); tone(140, 0.12, 'triangle', 0.2 * v, 0.7); },
  mine: v => { tone(1250 + Math.random() * 200, 0.12, 'square', 0.06 * v, 0.9); noise(0.06, 0.2 * v, 3000, 'highpass'); },
  pluck: v => noise(0.12, 0.15 * v, 2500, 'bandpass', 0.6, 0, 1),
  fell: v => { noise(0.6, 0.25 * v, 500, 'lowpass', 0.3); tone(90, 0.5, 'sine', 0.2 * v, 0.5, 0.15); },
  pickup: v => { tone(660, 0.07, 'sine', 0.08 * v); tone(990, 0.08, 'sine', 0.07 * v, 1, 0.05); },
  coin: v => { tone(1320, 0.08, 'square', 0.04 * v); tone(1760, 0.12, 'square', 0.04 * v, 1, 0.06); },
  hurt: v => { tone(220, 0.18, 'sawtooth', 0.12 * v, 0.5); noise(0.12, 0.2 * v, 600); },
  jump: v => tone(260, 0.12, 'sine', 0.05 * v, 1.6),
  land: v => noise(0.1, 0.15 * v, 400),
  eat: v => { for (let i = 0; i < 3; i++) noise(0.05, 0.15 * v, 1200, 'bandpass', 1, i * 0.09, 3); },
  craft: v => { tone(520, 0.08, 'triangle', 0.1 * v); tone(780, 0.12, 'triangle', 0.1 * v, 1, 0.08); },
  place: v => { noise(0.15, 0.25 * v, 300); tone(120, 0.15, 'triangle', 0.15 * v, 0.8); },
  deny: v => tone(150, 0.15, 'square', 0.06 * v, 0.8),
  click: v => tone(800, 0.03, 'square', 0.04 * v),
  equip: v => { noise(0.08, 0.15 * v, 2000, 'bandpass'); tone(400, 0.1, 'triangle', 0.08 * v, 1.3); },
  open: v => { noise(0.25, 0.2 * v, 500, 'lowpass', 2); tone(330, 0.12, 'triangle', 0.1 * v, 1.5, 0.1); },
  powerup: v => [523, 659, 784].forEach((f, i) => tone(f, 0.18, 'triangle', 0.09 * v, 1, i * 0.07)),
  rare: v => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.1 * v, 1, i * 0.07)),
  legendary: v => [523, 659, 784, 1047, 1319].forEach((f, i) => { tone(f, 0.4, 'triangle', 0.1 * v, 1, i * 0.08); tone(f * 2, 0.3, 'sine', 0.03 * v, 1, i * 0.08); }),
  growl: v => tone(110 + Math.random() * 40, 0.25, 'sawtooth', 0.05 * v, 0.7),
  howl: v => tone(330, 0.5, 'sine', 0.08 * v, 1.6),
  screech: v => tone(1400, 0.3, 'sawtooth', 0.04 * v, 0.6),
  spit: v => noise(0.2, 0.2 * v, 1500, 'bandpass', 0.5, 0, 2),
  rumble: v => noise(0.8, 0.25 * v, 160, 'lowpass'),
  slam: v => { noise(0.4, 0.4 * v, 250, 'lowpass', 0.4); tone(60, 0.35, 'sine', 0.3 * v, 0.5); },
  roar: v => { tone(90, 0.8, 'sawtooth', 0.12 * v, 0.6); noise(0.8, 0.15 * v, 400, 'lowpass', 0.5); },
  roots: v => { for (let i = 0; i < 5; i++) noise(0.15, 0.2 * v, 600, 'bandpass', 0.6, i * 0.06, 2); },
  leap: v => noise(0.3, 0.15 * v, 800, 'bandpass', 2, 0, 1),
  tongue: v => tone(500, 0.2, 'sine', 0.1 * v, 0.3),
  charge: v => tone(200, 0.5, 'sine', 0.06 * v, 3),
  flame: v => noise(1.4, 0.2 * v, 900, 'bandpass', 0.8, 0, 0.7),
  shard: v => [1800, 2200, 2600].forEach((f, i) => tone(f, 0.15, 'sine', 0.04 * v, 0.7, i * 0.04)),
  thunder: v => { noise(1.0, 0.45 * v, 1200, 'lowpass', 0.15); tone(50, 0.6, 'sine', 0.2 * v, 0.6); },
  boom: v => { noise(0.6, 0.4 * v, 600, 'lowpass', 0.2); tone(70, 0.5, 'sine', 0.25 * v, 0.4); },
  clank: v => { tone(900, 0.12, 'square', 0.06 * v, 0.95); tone(1400, 0.1, 'square', 0.04 * v, 0.95); },
  shatter: v => { for (let i = 0; i < 6; i++) tone(2000 + Math.random() * 1500, 0.15, 'sine', 0.04 * v, 0.7, i * 0.03); },
  die: v => { tone(300, 0.25, 'triangle', 0.08 * v, 0.4); noise(0.15, 0.12 * v, 800); },
  bossDie: v => { tone(110, 1.4, 'sawtooth', 0.15 * v, 0.3); noise(1.4, 0.3 * v, 500, 'lowpass', 0.2); },
  bow: v => { tone(180, 0.12, 'triangle', 0.12 * v, 2.5); noise(0.12, 0.12 * v, 3000, 'highpass'); },
  zap: v => tone(1800, 0.06, 'square', 0.03 * v, 0.5),
  warn: v => [440, 440].forEach((f, i) => tone(f, 0.2, 'square', 0.05 * v, 1, i * 0.3)),
  horn: v => { tone(110, 1.6, 'sawtooth', 0.08 * v, 0.98); tone(165, 1.6, 'sawtooth', 0.05 * v, 0.98); },
  dawn: v => [392, 523, 659, 784].forEach((f, i) => tone(f, 0.6, 'sine', 0.07 * v, 1, i * 0.12)),
  trial: v => { tone(220, 1.0, 'sine', 0.1 * v, 2); tone(330, 1.0, 'sine', 0.06 * v, 2); },
  repair: v => { for (let i = 0; i < 4; i++) tone(700, 0.05, 'square', 0.05 * v, 1, i * 0.08); tone(523, 0.3, 'triangle', 0.1 * v, 1.5, 0.35); },
  wind: v => noise(1.0, 0.2 * v, 600, 'bandpass', 2, 0, 0.6),
  revive: v => [262, 330, 392, 523, 659].forEach((f, i) => tone(f, 0.5, 'sine', 0.1 * v, 1, i * 0.1)),
  flare: v => { noise(0.6, 0.35 * v, 1500, 'bandpass', 0.3); tone(400, 0.6, 'sawtooth', 0.08 * v, 0.3); },
};
// v: volume; at: optional {x, z} for distance falloff
function sfx(name, v = 1, at) {
  if (!actx || !SFX[name]) return;
  const now = actx.currentTime;
  if (sfxLast[name] && now - sfxLast[name] < 0.04) return;
  sfxLast[name] = now;
  if (at && at.x !== undefined) { const d = Math.hypot(at.x - player.pos.x, at.z - player.pos.z); v *= clamp(1 - d / 55, 0, 1); if (v < 0.02) return; }
  SFX[name](v);
}
