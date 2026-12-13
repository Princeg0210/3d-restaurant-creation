import * as THREE from 'three';
import './styles.css';
import './menu-kiosk.css';
import './order.css';
import { buildWorld } from './scene/world.js';
import { MoodController } from './scene/lighting.js';
import { animateSea } from './scene/terrace.js';
import { animatePool } from './scene/pool.js';
import { Walker } from './controls/walker.js';
import { Intro } from './controls/intro.js';
import { Picker } from './interaction/picker.js';
import { SeatBar } from './ui/seatBar.js';
import { BookingSheet } from './ui/booking.js';
import { FloorPlan } from './ui/floorPlan.js';
import { createJoystick } from './ui/joystick.js';
import { MenuSheet } from './ui/menu.js';
import { KioskUI } from './ui/kiosk.js';
import { OrderPanel } from './ui/orderPanel.js';
import { Cart } from './data/order.js';
import { OutletOrder } from './ui/outletOrder.js';
import { tableById, TABLES } from './data/tables.js';
import { PostFx, parseFxFlags } from './postfx/composer.js';

const container = document.getElementById('scene');
const loadingEl = document.getElementById('loading');
const hintEl = document.querySelector('.hint');

const fxFlags = parseFxFlags();

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
container.appendChild(renderer.domElement);
// count the whole frame (scene + post passes) instead of only the last pass
renderer.info.autoReset = false;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.05, 900);

const world = buildWorld(scene);
const moods = new MoodController(scene, renderer, world);
const walker = new Walker(camera, renderer.domElement, world.colliders);
walker.syncCamera();

const postfx = new PostFx({ renderer, scene, camera, flags: fxFlags });

const cart = new Cart();
const orderPanel = new OrderPanel({
  cart,
  onClose: () => {
    booking.refreshOrder();
    if (kioskUI.isOpen()) kioskUI.render();
  },
});
const booking = new BookingSheet({
  onClose: () => {},
  cart,
  onOrder: () => orderPanel.open(),
});

const seatBar = new SeatBar({
  onReserve: (table, seat) => booking.open(table, seat),
  onSelect: (table, seat) => selectTable(table, seat),
});

const plan = new FloorPlan({ onSelect: (table) => selectTable(table) });

const menu = new MenuSheet();
const outletOrder = new OutletOrder();
const kioskUI = new KioskUI({
  onPick: (table) => booking.open(table, null),
  onMenu: () => menu.open(),
  onOrder: () => orderPanel.open(),
  cart,
});

const picker = new Picker({
  camera,
  dom: renderer.domElement,
  hits: world.hits,
  walker,
  floor: world.floor,
  sea: world.sea,
  tooltipEl: document.getElementById('tooltip'),
  onSelect: (table, seat) => selectTable(table, seat),
  onKiosk: () => kioskUI.open(),
  onMenu: () => menu.open(),
  onOutlet: (id) => outletOrder.open(id),
  onKioskScreen: (id, uv) => {
    const ui = world.kioskScreens.get(id);
    if (!ui) return;
    if (uv) ui.tap(uv.x, uv.y);
    else if (ui.state === 'home') ui.start();
  },
});

function selectTable(table, seat = null) {
  if (intro && intro.active) return;
  seatBar.show(table, seat);
}

// scroll to step inside: street view -> through the door -> walker takes over
const intro = new Intro({
  camera,
  walker,
  overlay: document.getElementById('intro'),
  autoStart: new URLSearchParams(location.search).get('intro') !== '0',
  onDone: () => {
    if (hintEl) hintEl.classList.add('ready');
  },
});
if (intro.active && hintEl) hintEl.classList.remove('ready');

// touch devices get an on-screen walk pad and touch instructions
const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
let joystick = null;
if (isTouch) {
  document.body.classList.add('touch');
  joystick = createJoystick(walker);
  if (hintEl) {
    hintEl.innerHTML =
      '<span><b>Walk pad</b> bottom left</span>' +
      '<span><b>Drag</b> to look around</span>' +
      '<span><b>Tap a table</b> to book it</span>';
  }
}

// mood switch
const moodButtons = [...document.querySelectorAll('.moods button')];
function setMood(name) {
  moods.setMood(name);
  postfx.setMood(name);
  moodButtons.forEach((b) => b.classList.toggle('on', b.dataset.mood === name));
}
moodButtons.forEach((b) => b.addEventListener('click', () => setMood(b.dataset.mood)));

document.getElementById('planBtn').addEventListener('click', () => plan.open());
document.getElementById('menuBtn').addEventListener('click', () => menu.open());

// resize
function onResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  postfx.setSize(w, h);
}
window.addEventListener('resize', onResize);

// loop
const clock = new THREE.Clock();
const sunDir = new THREE.Vector3();
let frames = 0;
let firstFrameDone = false;
function loop() {
  renderer.info.reset();
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  if (intro.active) intro.update(dt);
  walker.update(dt);
  world.doors.update(dt, walker.position);
  world.staff.forEach((s) => s.update(dt));
  moods.update(dt, walker.position);
  picker.update(dt);
  animateSea(world, t);
  animatePool(world.pool, t);
  sunDir.copy(moods.sun.position).normalize();
  postfx.render(dt, sunDir);
  frames++;
  if (!firstFrameDone) {
    firstFrameDone = true;
    loadingEl.classList.add('hidden');
    setTimeout(() => { loadingEl.style.display = 'none'; }, 600);
  }
}
renderer.setAnimationLoop(loop);

/**
 * Debug / test hooks (used by the headless screenshot scripts).
 */
window.app = {
  setPreset: (name) => setMood(name),
  setPresetNow: (name) => { moods.setMood(name, true); postfx.setMood(name, true); moodButtons.forEach((b) => b.classList.toggle('on', b.dataset.mood === name)); },
  skip: () => { intro.finish(); },
  intro,
  introProgress: (p) => { intro.setProgress(p); renderer.render(scene, camera); },
  fx: postfx,
  flags: postfx.flags,
  setFlags: (patch) => postfx.setFlags(patch),
  freeze: () => { renderer.setAnimationLoop(null); postfx.render(0.016, sunDir); },
  // advance one frame by hand (headless browsers pause requestAnimationFrame)
  tick: (dt = 1 / 60) => {
    if (intro.active) intro.update(dt);
    walker.update(dt);
    world.doors.update(dt, walker.position);
    world.staff.forEach((s) => s.update(dt));
    moods.update(dt, walker.position);
    picker.update(dt);
    animatePool(world.pool, dt);
    sunDir.copy(moods.sun.position).normalize();
    postfx.render(dt, sunDir);
    frames++;
  },
  resume: () => renderer.setAnimationLoop(loop),
  renderOnce: () => postfx.render(0.016, sunDir),
  mood: () => moods.mood,
  view: (x, z, yaw, pitch = -0.04) => {
    if (intro.active) intro.finish();
    walker.teleport(x, z, yaw, pitch);
  },
  seatInfo: (id) => tableById(id),
  tables: () => TABLES,
  seat: (id, seat = null) => { const t = tableById(id); if (t) { selectTable(t, seat); return t.id; } return null; },
  plan: () => plan.open(),
  menu: () => menu.open(),
  order: () => orderPanel.open(),
  outlet: (id) => outletOrder.open(id),
  cart: () => cart.toJSON(),
  kiosk: () => kioskUI.open(),
  book: (id) => { const t = tableById(id); if (t) booking.open(t); },
  walker,
  joystick: () => joystick,
  moods,
  world,
  renderer,
  scene,
  kioskScreen: (id) => world.kioskScreens.get(id),
  // test hook: cast a ray through the scene and report what it meets
  raycast: (ox, oy, oz, dx, dy, dz) => {
    const rc = new THREE.Raycaster(
      new THREE.Vector3(ox, oy, oz),
      new THREE.Vector3(dx, dy, dz).normalize(),
      0,
      40
    );
    return rc.intersectObjects(scene.children, true)
      .filter((h) => h.object.name !== 'sky' && Number.isFinite(h.distance))
      .slice(0, 4).map((h) => ({
      d: +h.distance.toFixed(2),
      z: +h.point.z.toFixed(2),
      name: h.object.name || h.object.type,
      geo: h.object.geometry?.type,
      dims: h.object.geometry?.parameters ? JSON.stringify(h.object.geometry.parameters) : '',
      world: [+h.object.getWorldPosition(new THREE.Vector3()).x.toFixed(2), +h.object.getWorldPosition(new THREE.Vector3()).y.toFixed(2), +h.object.getWorldPosition(new THREE.Vector3()).z.toFixed(2)],
      transparent: !!h.object.material?.transparent,
      opacity: h.object.material?.opacity ?? 1,
    }));
  },
  camera,
  frames: () => frames,
  stats: () => ({
    calls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
    programs: renderer.info.programs ? renderer.info.programs.length : 0,
  }),
};
