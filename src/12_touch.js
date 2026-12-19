// ---- touch controls for iPad and phones: thumbstick to walk, drag to look, on-screen buttons
const touch = { active: false, f: 0, s: 0, run: false };
let lastTapI = -1, lastTapT = 0;

function enableTouch() {
  if (touch.active) return;
  touch.active = true;
  game.noLock = true;
  document.body.classList.add('touch');
  $('clicktoplay').classList.add('hidden');
}

(function setupTouch() {
  const R = 60;            // how far the knob can travel from the centre of the circle
  const LOOK = 0.0055;     // radians of turn per pixel dragged
  const el = document.createElement('div');
  el.id = 'tc';
  el.innerHTML = `
    <div id="tc-stick"><div id="tc-knob"></div></div>
    <div id="tc-top">
      <button class="tc-b sm" data-a="inv">Bag</button>
      <button class="tc-b sm" data-a="map">Map</button>
      <button class="tc-b sm" data-a="pause">Pause</button>
    </div>
    <button class="tc-b" id="tc-run" data-a="run">Run</button>
    <button class="tc-b" id="tc-use" data-a="use">Use</button>
    <button class="tc-b big" id="tc-atk" data-a="atk">Hit</button>
    <button class="tc-b big" id="tc-jump" data-a="jump">Jump</button>`;
  document.body.appendChild(el);
  const base = $('tc-stick'), knob = $('tc-knob'), runBtn = $('tc-run');

  let stickId = null, cx = 0, cy = 0;
  const looks = new Map();   // pointerId -> last x/y, for fingers that turn the camera
  const held = new Map();    // pointerId -> button action being held

  function homeStick() {
    stickId = null; touch.f = 0; touch.s = 0;
    base.style.left = ''; base.style.top = ''; base.style.bottom = '';
    base.classList.remove('live'); knob.style.transform = '';
  }
  function release(id) {
    const a = held.get(id);
    if (a === 'jump') keys.Space = false;
    if (a === 'atk') game.lmb = false;
    held.delete(id); looks.delete(id);
    if (id === stickId) homeStick();
  }
  function resetAll() { for (const id of [...held.keys(), ...looks.keys()]) release(id); homeStick(); }

  function press(a, ev) {
    if (a === 'jump') { keys.Space = true; player.jumpBuf = 0.15; }
    else if (a === 'atk') {
      game.lmb = true;
      const it = ITEMS[heldId()];
      if (it && it.kind === 'station') placeStation(player.sel);
      looks.set(ev.pointerId, { x: ev.clientX, y: ev.clientY }); // drag off the Hit button to aim while attacking
    }
    else if (a === 'run') { touch.run = !touch.run; runBtn.classList.toggle('on', touch.run); }
    else if (a === 'use') doInteract();
    else if (a === 'inv') { if (!player.dead) openInventory(); }
    else if (a === 'map') { if (!game.final) openMap(); }
    else if (a === 'pause') setState('pause');
  }

  function moveStick(x, y) {
    let dx = x - cx, dy = y - cy;
    const d = Math.hypot(dx, dy);
    if (d > R) { dx = dx / d * R; dy = dy / d * R; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    let f = -dy / R, s = dx / R;
    if (Math.hypot(f, s) < 0.15) { f = 0; s = 0; }
    touch.f = f; touch.s = s;
  }

  el.addEventListener('pointerdown', ev => {
    if (ev.pointerType === 'touch') enableTouch();
    if (game.state !== 'play') return;
    ev.preventDefault();
    audioInit();
    try { el.setPointerCapture(ev.pointerId); } catch (e) { /* older browsers */ }
    const b = ev.target.closest('.tc-b');
    if (b) { held.set(ev.pointerId, b.dataset.a); press(b.dataset.a, ev); return; }
    if (ev.clientX < innerWidth * 0.45 && stickId === null) {
      // the circle jumps to wherever your thumb lands on the left side, like a mobile thumbstick
      stickId = ev.pointerId;
      cx = ev.clientX; cy = ev.clientY;
      base.style.left = (cx - 70) + 'px'; base.style.top = (cy - 70) + 'px'; base.style.bottom = 'auto';
      base.classList.add('live');
      moveStick(cx, cy);
    } else looks.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
  });
  el.addEventListener('pointermove', ev => {
    if (ev.pointerId === stickId) { moveStick(ev.clientX, ev.clientY); return; }
    const l = looks.get(ev.pointerId);
    if (!l || game.state !== 'play') return;
    const k = LOOK * settings.sens;
    player.yaw -= (ev.clientX - l.x) * k;
    player.pitch = clamp(player.pitch - (ev.clientY - l.y) * k, -1.5, 1.5);
    l.x = ev.clientX; l.y = ev.clientY;
  });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, ev => release(ev.pointerId));
  // stop the page from scrolling, zooming or sending fake mouse clicks while playing
  el.addEventListener('touchstart', ev => ev.preventDefault(), { passive: false });
  el.addEventListener('touchmove', ev => ev.preventDefault(), { passive: false });
  document.addEventListener('gesturestart', ev => ev.preventDefault());
  document.addEventListener('dblclick', ev => { if (touch.active) ev.preventDefault(); });

  // tap a hotbar slot to hold it, tap the prompt to interact
  $('hotbar').addEventListener('pointerdown', ev => {
    const s = ev.target.closest('.slot');
    if (!s || game.state !== 'play') return;
    player.sel = [...s.parentNode.children].indexOf(s);
    invChanged();
  });
  $('prompt').addEventListener('pointerdown', () => { if (game.state === 'play') doInteract(); });
  addEventListener('pointerdown', ev => { if (ev.pointerType === 'touch') enableTouch(); }, true);

  // show the controls only while playing
  setInterval(() => {
    const on = touch.active && game.state === 'play' && !player.dead;
    if (on !== el.classList.contains('on')) { el.classList.toggle('on', on); if (!on) resetAll(); }
    runBtn.classList.toggle('tired', touch.run && player.exhausted);
  }, 120);

  if (matchMedia('(pointer: coarse)').matches || /iPad|iPhone|Android/.test(navigator.userAgent)) enableTouch();
})();
