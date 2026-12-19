// ---- game data: difficulty, items, recipes, harvest nodes, enemies, bosses, sentinels, power-ups, crates, plane repairs, trader
const DIFFS = {
  easy:   { key: 'easy',   name: 'Easy',   day: 300, night: 120, hp: [0.35, 0.2, 1.4], dmg: [0.9, 0.2, 1.4],  bossEvery: 6, mobBase: 3, priceK: 6, trialBossDay: 10 },
  normal: { key: 'normal', name: 'Normal', day: 240, night: 120, hp: [0.9, 0.26, 1.6], dmg: [1.05, 0.24, 1.55], bossEvery: 4, mobBase: 4, priceK: 5, trialBossDay: 8 },
  gamer:  { key: 'gamer',  name: 'Gamer',  day: 180, night: 120, hp: [1.75, 0.25, 2.3], dmg: [1.3, 0.3, 1.8],  bossEvery: 3, mobBase: 5, priceK: 4, trialBossDay: 6 },
};
let DIFF = DIFFS.normal;
const abp = (v, day) => v[0] + Math.pow(v[1] * day, v[2]);
const hpMult = () => abp(DIFF.hp, game.day);
const dmgMult = () => abp(DIFF.dmg, game.day);

// ---------- items ----------
const ITEMS = {};
function item(id, name, kind, color, extra = {}) {
  const single = kind === 'tool' || kind === 'bow' || kind === 'armor' || kind === 'part' || kind === 'key';
  ITEMS[id] = Object.assign({ id, name, kind, color, stack: single ? 1 : kind === 'station' ? 5 : 999 }, extra);
}
item('palm', 'Palm wood', 'wood', '#a5814f');
item('bamboo', 'Bamboo', 'wood', '#9ccf63');
item('mahogany', 'Mahogany', 'wood', '#8a4a2c');
item('ironwood', 'Ironwood', 'wood', '#6a6460');
item('blackwood', 'Blackwood', 'wood', '#4b2f4f');
item('heartwood', 'Heartwood', 'wood', '#e0b23a');
item('stone', 'Stone', 'stone', '#9a958c');
item('flint', 'Flint', 'stone', '#45423f');
item('sand', 'Sand', 'powder', '#e3cf95');
item('fiber', 'Fiber', 'fiber', '#a9c96a');
item('rope', 'Rope', 'rope', '#c9a86a');
const ORES = [['copper', 'Copper', '#d07a3c'], ['gold', 'Gold', '#f2c94c'], ['iron', 'Iron', '#c9b2a4'], ['cobalt', 'Cobalt', '#3f6fd8'], ['skysteel', 'Skysteel', '#8fe3f0']];
ORES.forEach(([k, n, c]) => { item(k + '_ore', n + ' ore', 'ore', c); item(k + '_bar', n + ' bar', 'bar', c); });
item('glass', 'Glass', 'glass', '#bfe7f2');
item('crude_oil', 'Crude oil', 'oil', '#2a2420');
item('fuel', 'Fuel', 'fuelcan', '#e0533a');
item('hide', 'Hide', 'hide', '#8b5e3c');
item('arrow', 'Arrow', 'arrow', '#d8d2c4');
item('berries', 'Berries', 'food', '#c23b4a', { food: { hu: 10 } });
item('mango', 'Mango', 'food', '#f2a23a', { food: { hu: 15, hp: 5 } });
item('raw_meat', 'Raw boar meat', 'food', '#d9786f', { food: { hu: 10, hp: 5 } });
item('grilled_meat', 'Grilled meat', 'food', '#9a4f2c', { food: { hu: 40, hp: 20, st: 5 }, meal: true });
item('jungle_stew', 'Jungle stew', 'food', '#c7772f', { food: { hu: 60, hp: 30, st: 20 }, meal: true });
item('glowcap', 'Glowcap', 'food', '#7ef0d0', { food: { hp: 12, st: 12 } });

const TIERS = [
  { n: 1, name: 'Scrap', mat: 'stone', wood: 'palm', color: '#a8a296', dmg: 10, armor: 0.05 },
  { n: 2, name: 'Copper', mat: 'copper_bar', wood: 'bamboo', color: '#d07a3c', dmg: 16, armor: 0.10 },
  { n: 3, name: 'Iron', mat: 'iron_bar', wood: 'mahogany', color: '#c3c8ce', dmg: 26, armor: 0.16 },
  { n: 4, name: 'Cobalt', mat: 'cobalt_bar', wood: 'ironwood', color: '#3f6fd8', dmg: 42, armor: 0.24 },
  { n: 5, name: 'Skysteel', mat: 'skysteel_bar', wood: 'blackwood', color: '#8fe3f0', dmg: 68, armor: 0.34 },
];
TIERS.forEach(t => {
  item('pick' + t.n, t.name + ' pickaxe', 'tool', t.color, { tool: 'pick', tier: t.n, dmg: Math.round(t.dmg * 0.6) });
  item('axe' + t.n, t.name + ' axe', 'tool', t.color, { tool: 'axe', tier: t.n, dmg: Math.round(t.dmg * 0.65) });
  item('sword' + t.n, t.name + ' sword', 'tool', t.color, { tool: 'sword', tier: t.n, dmg: t.dmg });
  item('armor' + t.n, t.name + ' armor', 'armor', t.color, { tier: t.n, armor: t.armor });
});
item('sword6', 'Heartwood blade', 'tool', '#e0b23a', { tool: 'sword', tier: 5, dmg: 85 });
item('bow1', 'Bamboo bow', 'bow', '#9ccf63', { dmg: 12 });
item('bow2', 'Iron bow', 'bow', '#c3c8ce', { dmg: 24 });
item('bow3', 'Skysteel bow', 'bow', '#8fe3f0', { dmg: 48 });
const STATIONS = { workbench: 'Workbench', smelter: 'Smelter', anvil: 'Anvil', cook_pot: 'Cook pot', bow_bench: 'Bow bench', refinery: 'Refinery' };
Object.entries(STATIONS).forEach(([k, n]) => item(k, n, 'station', '#b08a5a'));
const SENTINELS = {
  ember: { name: 'Ember Sentinel', part: 'engine_core', color: '#f28c28' },
  frost: { name: 'Frost Sentinel', part: 'fuel_pump', color: '#7fd4ff' },
  venom: { name: 'Venom Sentinel', part: 'propeller', color: '#8fd14f' },
  storm: { name: 'Storm Sentinel', part: 'radio', color: '#ffe066' },
  stone: { name: 'Stone Sentinel', part: 'landing_gear', color: '#c08a6a' },
};
item('engine_core', 'Engine core', 'part', '#f28c28');
item('fuel_pump', 'Fuel pump', 'part', '#7fd4ff');
item('propeller', 'Propeller', 'part', '#8fd14f');
item('radio', 'Radio and navigation', 'part', '#ffe066');
item('landing_gear', 'Landing gear', 'part', '#c08a6a');

// ---------- recipes ----------
const RECIPES = [];
const rec = (out, cost, at = null, n = 1) => RECIPES.push({ out, cost, at, n });
rec('workbench', { palm: 10 });
rec('rope', { fiber: 3 });
rec('smelter', { stone: 15 }, 'workbench');
rec('anvil', { copper_bar: 5, stone: 10 }, 'workbench');
rec('cook_pot', { palm: 10, stone: 10 }, 'workbench');
rec('bow_bench', { bamboo: 25, flint: 10 }, 'workbench');
rec('refinery', { iron_bar: 10, stone: 20 }, 'workbench');
TIERS.forEach(t => {
  const at = t.n === 1 ? 'workbench' : 'anvil';
  rec('pick' + t.n, { [t.mat]: 3, [t.wood]: 2 }, at);
  rec('axe' + t.n, { [t.mat]: 3, [t.wood]: 2 }, at);
  rec('sword' + t.n, { [t.mat]: 4, [t.wood]: 1 }, at);
  rec('armor' + t.n, t.n === 1 ? { fiber: 12, palm: 4 } : { [t.mat]: 12 }, at);
});
rec('sword6', { sword5: 1, heartwood: 4 }, 'anvil');
ORES.forEach(([k]) => rec(k + '_bar', { [k + '_ore']: 1 }, 'smelter'));
rec('glass', { sand: 2 }, 'smelter');
rec('coins', { gold_bar: 1 }, 'anvil', 10);
rec('grilled_meat', { raw_meat: 1 }, 'cook_pot');
rec('jungle_stew', { raw_meat: 1, mango: 1 }, 'cook_pot');
rec('bow1', { bamboo: 10, rope: 4 }, 'bow_bench');
rec('bow2', { iron_bar: 6, mahogany: 6, rope: 4 }, 'bow_bench');
rec('bow3', { skysteel_bar: 6, blackwood: 6, rope: 4 }, 'bow_bench');
rec('arrow', { flint: 2, bamboo: 2 }, 'bow_bench', 10);
rec('fuel', { crude_oil: 2 }, 'refinery');

// ---------- harvest nodes ----------
// cat: tree (axe), rock (pickaxe), soft (anything), tar (any tool). hard = tool tier needed.
const NODES = {
  palm:      { name: 'Palm tree', cat: 'tree', hard: 0, rad: 0.45, h: 8, drops: [['palm', 3, 5], ['mango', 0, 1]] },
  bamboo:    { name: 'Bamboo', cat: 'tree', hard: 1, rad: 0.6, h: 8, drops: [['bamboo', 4, 6]] },
  mahogany:  { name: 'Mahogany tree', cat: 'tree', hard: 2, rad: 0.6, h: 8, drops: [['mahogany', 3, 5]] },
  ironwood:  { name: 'Ironwood tree', cat: 'tree', hard: 3, rad: 0.55, h: 8, drops: [['ironwood', 3, 5]] },
  blackwood: { name: 'Blackwood tree', cat: 'tree', hard: 4, rad: 0.75, h: 9, drops: [['blackwood', 3, 5]] },
  rock:      { name: 'Rock', cat: 'rock', hard: 0, rad: 1.1, h: 1.3, drops: [['stone', 3, 5], ['flint', 0, 1]] },
  flintrock: { name: 'Flint rock', cat: 'rock', hard: 0, rad: 0.5, h: 0.6, drops: [['flint', 2, 3], ['stone', 0, 1]] },
  sand:      { name: 'Sand pile', cat: 'soft', hard: 0, rad: 0, h: 0.6, hitR: 1.0, drops: [['sand', 3, 5]] },
  copper:    { name: 'Copper deposit', cat: 'rock', hard: 1, rad: 1.1, h: 1.4, drops: [['copper_ore', 2, 4], ['stone', 1, 2]] },
  gold:      { name: 'Gold deposit', cat: 'rock', hard: 1, rad: 1.1, h: 1.4, drops: [['gold_ore', 1, 3], ['stone', 1, 2]] },
  iron:      { name: 'Iron deposit', cat: 'rock', hard: 2, rad: 1.1, h: 1.4, drops: [['iron_ore', 2, 4], ['stone', 1, 2]] },
  cobalt:    { name: 'Cobalt deposit', cat: 'rock', hard: 3, rad: 1.1, h: 1.4, drops: [['cobalt_ore', 2, 4], ['stone', 1, 2]] },
  skysteel:  { name: 'Skysteel deposit', cat: 'rock', hard: 4, rad: 1.1, h: 1.4, drops: [['skysteel_ore', 2, 3], ['stone', 1, 2]] },
  grass:     { name: 'Tall grass', cat: 'soft', hard: 0, rad: 0, h: 0.8, hitR: 0.6, drops: [['fiber', 1, 3]] },
  bush:      { name: 'Berry bush', cat: 'soft', hard: 0, rad: 0.5, h: 1.2, hitR: 0.95, drops: [['berries', 2, 4]] },
  glowcap:   { name: 'Glowcaps', cat: 'soft', hard: 0, rad: 0, h: 0.5, hitR: 0.6, drops: [['glowcap', 1, 2]] },
  tar:       { name: 'Tar pit', cat: 'tar', hard: 0, rad: 0, h: 0.3, hitR: 1.9, drops: [['crude_oil', 1, 1]] },
};
const TIER_TOOL_NAME = ['', 'Scrap', 'Copper', 'Iron', 'Cobalt', 'Skysteel'];

// ---------- creatures ----------
const ENEMIES = {
  sproutling: { name: 'Sproutling', day: 0, hp: 35, dmg: 6, speed: 3.4, range: 1.7, cd: 1.0, ai: 'melee', rad: 0.5, h: 1.2, coins: [1, 2] },
  shellback:  { name: 'Shellback', day: 0, hp: 55, dmg: 8, speed: 2.8, range: 1.9, cd: 1.2, ai: 'melee', rad: 0.7, h: 1.0, shell: 0.7, coins: [1, 3] },
  howler:     { name: 'Howler', day: 1, hp: 50, dmg: 9, speed: 6.0, range: 1.9, cd: 1.4, ai: 'howler', rad: 0.5, h: 2.4, coins: [1, 3] },
  mossbrute:  { name: 'Mossbrute', day: 2, hp: 170, dmg: 18, speed: 1.9, range: 3.0, cd: 2.6, ai: 'brute', rad: 1.3, h: 2.6, coins: [3, 6] },
  spitter:    { name: 'Spitter', day: 3, hp: 70, dmg: 10, speed: 1.8, range: 18, cd: 2.4, ai: 'spitter', rad: 0.6, h: 2.2, coins: [2, 4] },
  burrower:   { name: 'Burrower', day: 5, hp: 90, dmg: 14, speed: 4.4, range: 2.1, cd: 1.2, ai: 'burrower', rad: 0.7, h: 1.3, coins: [2, 5] },
  razorwing:  { name: 'Razorwing', day: 7, hp: 45, dmg: 10, speed: 8, range: 1.9, cd: 3.0, ai: 'wing', rad: 0.6, h: 0.8, flying: true, coins: [1, 3] },
  boar:       { name: 'Boar', day: 99, hp: 60, dmg: 12, speed: 4.6, range: 1.9, cd: 1.3, ai: 'boar', rad: 0.7, h: 1.1, passive: true, coins: [0, 0] },
};
const BOSSES = {
  rootking:   { name: 'Rootking', hp: 750, dmg: 20, speed: 2.4, ai: 'rootking', rad: 2.2, h: 9, boss: true, color: '#4f7a3a' },
  tidequeen:  { name: 'Tidequeen', hp: 650, dmg: 18, speed: 3.6, ai: 'tidequeen', rad: 2.8, h: 4, boss: true, color: '#d0603f' },
  cindertoad: { name: 'Cinder Toad', hp: 700, dmg: 22, speed: 0, ai: 'toad', rad: 2.6, h: 4.2, boss: true, color: '#9a3a22' },
};
const SENT_DEF = { hp: 650, dmg: 14, speed: 2.6, ai: 'sentinel', rad: 1.6, h: 3.4, boss: true };

// ---------- power-ups ----------
const RARITY = [{ name: 'Common', color: '#e8e3d6' }, { name: 'Rare', color: '#5fa8ff' }, { name: 'Legendary', color: '#f2c94c' }];
const POWERUPS = [
  { id: 'whetstone', name: 'Whetstone', r: 0, desc: '+8% melee damage', ab: 'Wh', c: '#b8b0a0' },
  { id: 'boots', name: 'Hiking Boots', r: 0, desc: '+6% move speed', ab: 'Hb', c: '#8a5a3a' },
  { id: 'canteen', name: 'Canteen', r: 0, desc: '+15 max health', ab: 'Ca', c: '#4FB3A9' },
  { id: 'trailmix', name: 'Trail Mix', r: 0, desc: 'Hunger drains 12% slower', ab: 'Tm', c: '#c7772f' },
  { id: 'feather', name: 'Lucky Feather', r: 0, desc: '+5% critical hit chance (crits do double)', ab: 'Lf', c: '#e9e4d2' },
  { id: 'toolbelt', name: 'Tool Belt', r: 0, desc: '+20% chop and mine speed', ab: 'Tb', c: '#a5814f' },
  { id: 'compass', name: 'Pocket Compass', r: 0, desc: 'Crates within 40 m show on the minimap (+20 m)', ab: 'Pc', c: '#d4a24a' },
  { id: 'gloves', name: 'Thick Gloves', r: 0, desc: 'Take 4% less damage', ab: 'Tg', c: '#7a5a4a' },
  { id: 'sling', name: 'Sling Pouch', r: 0, desc: '+10% ranged damage', ab: 'Sp', c: '#9a7a5a' },
  { id: 'insoles', name: 'Spring Insoles', r: 0, desc: '+12% jump height', ab: 'Si', c: '#8fd14f' },
  { id: 'firefly', name: 'Firefly Jar', r: 0, desc: 'A firefly zaps a nearby enemy for 5 every 2 s (+1 firefly)', ab: 'Fj', c: '#ffe066' },
  { id: 'thermos', name: 'Thermos', r: 0, desc: '+8% attack speed', ab: 'Th', c: '#d0603f' },
  { id: 'sharktooth', name: 'Shark Tooth', r: 1, desc: 'Heal 2 health per hit', ab: 'St', c: '#e8e6df' },
  { id: 'flare', name: 'Flare Cartridge', r: 1, desc: '10% chance on hit to burn for 4/s over 3 s', ab: 'Fc', c: '#e0533a' },
  { id: 'cargonet', name: 'Cargo Net', r: 1, desc: 'Hits slow enemies 15% for 2 s', ab: 'Cn', c: '#c9a86a' },
  { id: 'scarf', name: "Pilot's Scarf", r: 1, desc: 'The first 3 s of each sprint cost no stamina (+1 s)', ab: 'Ps', c: '#F28C28' },
  { id: 'coral', name: 'Coral Plating', r: 1, desc: 'Reflect 20% of melee damage taken', ab: 'Cp', c: '#ff7f7f' },
  { id: 'mapscrap', name: 'Treasure Map Scrap', r: 1, desc: '+20% coins from everything', ab: 'Tm', c: '#ebd9a5' },
  { id: 'echo', name: 'Echo Shell', r: 1, desc: 'Every 5th hit sends a shockwave for 30% damage', ab: 'Es', c: '#bfe7f2' },
  { id: 'secondwind', name: 'Second Wind', r: 1, desc: 'Once per night, survive a killing hit at 1 health (+1 charge)', ab: 'Sw', c: '#8fe3f0' },
  { id: 'blackbox', name: 'Black Box', r: 2, desc: 'Revive at full health when you die; each stack is one revive', ab: 'Bb', c: '#2a2c3e' },
  { id: 'volcano', name: 'Volcano Heart', r: 2, desc: 'Enemies you kill explode for 40% of their max health', ab: 'Vh', c: '#f28c28' },
  { id: 'twin', name: 'Twin Engines', r: 2, desc: '+25% move and attack speed while above 80% health', ab: 'Te', c: '#5a5f66' },
  { id: 'propblades', name: 'Spinning Propeller', r: 2, desc: '2 blades orbit you for 15 per hit (+1 blade)', ab: 'Sp', c: '#c9c3b5' },
  { id: 'drone', name: 'Autopilot Drone', r: 2, desc: 'A drone follows you and shoots for 8/s (+1 drone)', ab: 'Ad', c: '#4FB3A9' },
];
const PU = Object.fromEntries(POWERUPS.map(p => [p.id, p]));

// ---------- crates, plane, trader ----------
const CRATES = {
  wood:     { name: 'Wooden crate', price: 0, odds: [90, 9, 1] },
  supply:   { name: 'Supply crate', price: 25, odds: [80, 18.5, 1.5] },
  military: { name: 'Military case', price: 80, odds: [0, 85, 15] },
  gold:     { name: 'Gold cargo case', price: 200, odds: [0, 0, 100] },
  cockpit:  { name: 'Cockpit crate', price: 0, odds: [0, 0, 0] },
};
const REPAIRS = [
  { id: 'engine', name: 'Engine', need: { engine_core: 1, fuel_pump: 1, iron_bar: 12, gold_bar: 8, cobalt_bar: 5, skysteel_bar: 5 } },
  { id: 'propeller', name: 'Propeller', need: { propeller: 1, cobalt_bar: 4 } },
  { id: 'cockpit', name: 'Cockpit', need: { radio: 1, copper_bar: 10, glass: 6 } },
  { id: 'gear', name: 'Landing gear', need: { landing_gear: 1, iron_bar: 8, hide: 6 } },
  { id: 'wings', name: 'Wings', need: { ironwood: 20, cobalt_bar: 6, rope: 10 } },
  { id: 'fuselage', name: 'Fuselage', need: { palm: 80, bamboo: 40, rope: 10 } },
  { id: 'fueltank', name: 'Fuel tank', need: { fuel: 30 } },
  { id: 'cargo', name: 'Cargo hold', need: { meal: 10 } },
];
const TRADES = [
  { id: 'rope', n: 5, price: 12 }, { id: 'fiber', n: 10, price: 5 }, { id: 'glass', n: 2, price: 15 }, { id: 'hide', n: 2, price: 12 },
  { id: 'arrow', n: 10, price: 10 }, { id: 'grilled_meat', n: 1, price: 8 }, { id: 'fuel', n: 2, price: 30 }, { id: 'mango', n: 2, price: 6 },
];
