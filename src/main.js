import * as THREE from 'three';
import './styles.css';
import { buildWorld } from './scene/world.js';
import { MoodController } from './scene/lighting.js';
import { animateSea } from './scene/terrace.js';
import { Walker } from './controls/walker.js';
import { Picker } from './interaction/picker.js';
import { SeatBar } from './ui/seatBar.js';
import { BookingSheet } from './ui/booking.js';
import { FloorPlan } from './ui/floorPlan.js';
import { tableById } from './data/tables.js';

const container = document.getElementById('scene');
const loadingEl = document.getElementById('loading');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.05, 900);

const world = buildWorld(scene);
const moods = new MoodController(scene, renderer, world);
const walker = new Walker(camera, renderer.domElement, world.colliders);
walker.syncCamera();

const booking = new BookingSheet({ onClose: () => {} });

const seatBar = new SeatBar({
  onReserve: (table) => booking.open(table),
  onSelect: (table) => selectTable(table),
});

const plan = new FloorPlan({ onSelect: (table) => selectTable(table) });

const picker = new Picker({
  camera,
  dom: renderer.domElement,
  hits: world.hits,
  walker,
  floor: world.floor,
  sea: world.sea,
  tooltipEl: document.getElementById('tooltip'),
  onSelect: (table) => selectTable(table),
});

function selectTable(table) {
  seatBar.show(table);
}

// touch devices get touch instructions instead of WASD
const hintEl = document.querySelector('.hint');
if (hintEl && (('ontouchstart' in window) || navigator.maxTouchPoints > 0)) {
  hintEl.innerHTML =
    '<span><b>Drag</b> to look</span>' +
    '<span><b>Tap the floor</b> to walk there</span>' +
    '<span><b>Tap a table</b> to book it</span>';
}

// mood switch
const moodButtons = [...document.querySelectorAll('.moods button')];
function setMood(name) {
  moods.setMood(name);
  moodButtons.forEach((b) => b.classList.toggle('on', b.dataset.mood === name));
}
moodButtons.forEach((b) => b.addEventListener('click', () => setMood(b.dataset.mood)));

document.getElementById('planBtn').addEventListener('click', () => plan.open());

// resize
function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', onResize);

// loop
const clock = new THREE.Clock();
let frames = 0;
let firstFrameDone = false;
function loop() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  walker.update(dt);
  moods.update(dt, walker.position);
  picker.update(dt);
  animateSea(world, t);
  renderer.render(scene, camera);
  frames++;
  if (!firstFrameDone) {
    firstFrameDone = true;
    loadingEl.classList.add('hidden');
    setTimeout(() => { loadingEl.style.display = 'none'; }, 600);
  }
}
renderer.setAnimationLoop(loop);

/**
 * Debug / test hooks (used by the headless screenshot script).
 */
window.app = {
  setPreset: (name) => setMood(name),
  setPresetNow: (name) => { moods.setMood(name, true); moodButtons.forEach((b) => b.classList.toggle('on', b.dataset.mood === name)); },
  freeze: () => { renderer.setAnimationLoop(null); renderer.render(scene, camera); },
  resume: () => renderer.setAnimationLoop(loop),
  renderOnce: () => renderer.render(scene, camera),
  mood: () => moods.mood,
  view: (x, z, yaw, pitch = -0.04) => walker.teleport(x, z, yaw, pitch),
  seat: (id) => { const t = tableById(id); if (t) { selectTable(t); return t.id; } return null; },
  plan: () => plan.open(),
  book: (id) => { const t = tableById(id); if (t) booking.open(t); },
  walker,
  moods,
  world,
  renderer,
  scene,
  camera,
  frames: () => frames,
};
