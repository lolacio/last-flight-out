// ---- renderer, scene graph, camera, lights, sky, stars, clouds, first-person view model scene
const canvasEl = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(innerWidth, innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.autoClear = false;

const scene = new THREE.Scene();
const worldRoot = new THREE.Group();   // island: terrain, nodes, structures (rotates under the plane in the final fight)
const fxRoot = new THREE.Group();      // creatures, projectiles, telegraphs, particles (never rotated)
scene.add(worldRoot, fxRoot);
const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.08, 1400);
camera.rotation.order = 'YXZ';
scene.add(camera);

const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x6a5a3a, 1.1);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
{
  const sc = sun.shadow.camera;
  sc.left = -48; sc.right = 48; sc.top = 48; sc.bottom = -48; sc.near = 1; sc.far = 300;
}
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.05;
scene.add(sun, sun.target);
scene.background = new THREE.Color('#8fd3ec');
scene.fog = new THREE.Fog(0x8fd3ec, 90, 470);

// sun and moon discs, stars
const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(26, 24), new THREE.MeshBasicMaterial({ color: 0xfff3c4, fog: false }));
const moonDisc = new THREE.Mesh(new THREE.CircleGeometry(17, 24), new THREE.MeshBasicMaterial({ color: 0xe8ecff, fog: false }));
scene.add(sunDisc, moonDisc);
const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
const stars = (() => {
  const r = mulberry32(99), n = 900, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const th = r() * TAU, y = 0.05 + r() * 0.95, s = Math.sqrt(1 - y * y);
    a[i * 3] = Math.cos(th) * s * 1000; a[i * 3 + 1] = y * 1000; a[i * 3 + 2] = Math.sin(th) * s * 1000;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  const p = new THREE.Points(g, starMat);
  p.frustumCulled = false;
  scene.add(p);
  return p;
})();

// clouds drift across the sky (scene level so they also stream past the plane in the final fight)
const clouds = new THREE.Group();
scene.add(clouds);
const cloudList = [];
(function buildClouds() {
  const r = mulberry32(7);
  for (let k = 0; k < 4; k++) {
    const parts = [];
    for (let i = 0; i < 7; i++) parts.push(P(G.ico(5 + r() * 5), i % 3 ? '#ffffff' : '#eef3f7', [(r() - 0.5) * 22, (r() - 0.5) * 4, (r() - 0.5) * 12], [r(), r(), 0], [1.3, 0.75, 1]));
    cloudList.push(merge(parts, 0.04));
  }
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x333344 });
  for (let i = 0; i < 26; i++) {
    const m = new THREE.Mesh(cloudList[i % 4], mat);
    m.position.set((r() - 0.5) * 900, 110 + r() * 40, (r() - 0.5) * 900);
    m.scale.setScalar(0.8 + r() * 0.9);
    m.rotation.y = r() * TAU;
    m.userData.v = 1.5 + r() * 1.5;
    clouds.add(m);
  }
})();
function updateClouds(dt, fast) {
  for (const m of clouds.children) {
    m.position.x += m.userData.v * dt * (fast ? 0 : 1);
    m.position.z += fast ? 38 * dt * m.userData.v : 0;
    if (m.position.x > 450) m.position.x -= 900;
    if (m.position.z > 450) m.position.z -= 900;
  }
}

// view model: drawn in its own pass so held items never clip into the world
const viewScene = new THREE.Scene();
const viewCam = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.01, 10);
const viewHemi = new THREE.HemisphereLight(0xffffff, 0x445566, 1.3);
const viewDir = new THREE.DirectionalLight(0xffffff, 1.6);
viewDir.position.set(1, 2, 1.5);
viewScene.add(viewHemi, viewDir);
const viewRoot = new THREE.Group();
viewScene.add(viewRoot);

// size the 3D view to the canvas as laid out, which on iPad covers the home-bar strip that innerHeight leaves out
function onResize() {
  const w = canvasEl.clientWidth || innerWidth, h = canvasEl.clientHeight || innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = viewCam.aspect = w / h;
  camera.updateProjectionMatrix();
  viewCam.updateProjectionMatrix();
}
addEventListener('resize', onResize);
addEventListener('orientationchange', () => setTimeout(onResize, 300));
if (window.visualViewport) visualViewport.addEventListener('resize', onResize);
setTimeout(onResize, 0); setTimeout(onResize, 800);

const SKY = { day: new THREE.Color('#8fd3ec'), dusk: new THREE.Color('#f2a070'), night: new THREE.Color('#23264A'), storm: new THREE.Color('#4a4f68') };
const WATER = { day: new THREE.Color('#1E7F86'), night: new THREE.Color('#123a52') };
const _sky = new THREE.Color(), _dir = new V3();
let skyLight = 1;
function placeDisc(m, dir, focus) { m.position.copy(focus).addScaledVector(dir, 900); m.lookAt(focus); }
function updateSky(t, focus) {
  const D = DIFF.day, N = DIFF.night, isDay = t < D;
  let light, dusk, ang;
  if (isDay) { const f = t / D; ang = (0.07 + f * 0.86) * Math.PI; const e = Math.sin(ang); light = clamp(e * 4, 0, 1); dusk = clamp(1 - e * 3.2, 0, 1); }
  else { const f = (t - D) / N; ang = f * Math.PI; light = 0; dusk = clamp(1 - Math.min(f, 1 - f) * 10, 0, 1); }
  _sky.copy(SKY.night).lerp(SKY.day, light).lerp(SKY.dusk, dusk * (isDay ? 0.6 : 0.3));
  scene.background.copy(_sky);
  scene.fog.color.copy(_sky);
  scene.fog.near = lerp(55, 90, light); scene.fog.far = lerp(320, 470, light);
  _dir.set(Math.cos(ang), Math.sin(ang) * 0.92 + 0.1, 0.38).normalize();
  sun.position.copy(focus).addScaledVector(_dir, 140);
  sun.target.position.copy(focus);
  if (isDay) { sun.intensity = lerp(0.35, 2.3, light); sun.color.setRGB(1, lerp(0.75, 0.95, light), lerp(0.55, 0.84, light)); }
  else { sun.intensity = 0.55; sun.color.set(0x9fb4ff); }
  hemi.intensity = lerp(0.62, 1.1, light);
  hemi.color.setRGB(lerp(0.45, 0.81, light), lerp(0.5, 0.91, light), lerp(0.85, 1, light));
  starMat.opacity = isDay ? 0 : clamp(Math.min(t - D, D + N - t) / 10, 0, 1);
  stars.position.copy(focus);
  sunDisc.visible = isDay; moonDisc.visible = !isDay;
  placeDisc(isDay ? sunDisc : moonDisc, _dir, focus);
  if (world.water) world.water.material.color.copy(WATER.night).lerp(WATER.day, Math.max(light, 0.15));
  viewHemi.intensity = lerp(0.55, 1.3, light); viewDir.intensity = lerp(0.4, 1.6, light);
  skyLight = light;
}
function stormSky(focus, flash) {
  scene.background.copy(SKY.storm).lerp(SKY.night, 0.25);
  if (flash > 0) scene.background.lerp(new THREE.Color(1, 1, 1), flash * 0.5);
  scene.fog.color.copy(scene.background);
  scene.fog.near = 60; scene.fog.far = 700;
  _dir.set(0.4, 0.8, 0.45).normalize();
  sun.position.copy(focus).addScaledVector(_dir, 140);
  sun.target.position.copy(focus);
  sun.intensity = 1.3 + flash * 2; sun.color.set(0xd8dcff);
  hemi.intensity = 0.9 + flash; hemi.color.set(0xb8c0e0);
  starMat.opacity = 0; sunDisc.visible = false; moonDisc.visible = false;
  viewHemi.intensity = 1.1; viewDir.intensity = 1.2;
  skyLight = 0.7;
}
function render() {
  renderer.clear();
  renderer.render(scene, camera);
  renderer.clearDepth();
  renderer.render(viewScene, viewCam);
}
