import * as THREE from 'three';

/**
 * Self-order kiosk on the promenade: a standing touchscreen by the entrance.
 * Tapping the screen opens the same reservation flow the tables use.
 */

export const KIOSK = { x: 6.2, z: -11.6, facing: Math.PI };

function screenTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 760;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#14100c';
  ctx.fillRect(0, 0, 512, 760);
  ctx.fillStyle = '#241a12';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#d8b878';
  ctx.font = '500 20px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THE TERRACE', 256, 46);
  ctx.fillStyle = '#f3ead9';
  ctx.font = '600 40px Georgia, serif';
  ctx.fillText('Book a table', 256, 96);

  const cards = [
    ['Dining Hall', 'walk-in'],
    ['Terrace', 'sea side'],
    ['Sunset Deck', 'railing'],
  ];
  cards.forEach(([name, note], i) => {
    const y = 180 + i * 150;
    ctx.fillStyle = 'rgba(216,184,120,0.12)';
    ctx.strokeStyle = 'rgba(216,184,120,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(46, y, 420, 116, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f3ead9';
    ctx.font = '600 30px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(name, 74, y + 52);
    ctx.fillStyle = '#c3b49b';
    ctx.font = '400 20px Inter, system-ui, sans-serif';
    ctx.fillText(note, 74, y + 84);
    ctx.fillStyle = '#d8b878';
    ctx.font = '600 22px Inter, system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('TAP', 440, y + 62);
  });

  ctx.fillStyle = '#d8b878';
  ctx.beginPath();
  ctx.roundRect(96, 646, 320, 74, 37);
  ctx.fill();
  ctx.fillStyle = '#241a10';
  ctx.font = '600 24px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('START', 256, 692);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createKiosk(scene) {
  const group = new THREE.Group();
  group.name = 'kiosk';
  const colliders = [];
  const hits = [];
  const litMaterials = [];

  const bodyMat = new THREE.MeshStandardMaterial({ color: '#2b2b30', roughness: 0.45, metalness: 0.6 });
  const bezelMat = new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.5, metalness: 0.4 });

  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.08, 0.62), bodyMat);
  foot.position.set(0, 0.04, 0);
  foot.castShadow = true;
  foot.receiveShadow = true;
  group.add(foot);

  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.02, 0.3), bodyMat);
  stem.position.set(0, 0.55, 0);
  stem.castShadow = true;
  group.add(stem);

  const panel = new THREE.Group();
  panel.position.set(0, 1.32, 0.02);
  panel.rotation.x = -0.16;
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.96, 0.07), bezelMat);
  bezel.castShadow = true;
  panel.add(bezel);

  const screenMat = new THREE.MeshStandardMaterial({
    map: screenTexture(),
    emissive: new THREE.Color('#ffffff'),
    emissiveIntensity: 1.25,
    roughness: 0.28,
    metalness: 0.05,
  });
  screenMat.emissiveMap = screenMat.map;
  litMaterials.push(screenMat);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.86), screenMat);
  screen.position.set(0, 0, 0.04);
  screen.name = 'kioskScreen';
  screen.userData.kiosk = true;
  panel.add(screen);
  hits.push(screen);

  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.12), bodyMat);
  cap.position.set(0, 0.5, 0.02);
  panel.add(cap);
  group.add(panel);

  const strip = new THREE.Mesh(
    new THREE.PlaneGeometry(0.5, 0.03),
    new THREE.MeshStandardMaterial({ color: '#ffd79a', emissive: new THREE.Color('#ffd79a'), emissiveIntensity: 1.2 })
  );
  strip.position.set(0, 0.78, 0.06);
  group.add(strip);

  group.position.set(KIOSK.x, 0, KIOSK.z);
  group.rotation.y = KIOSK.facing;
  colliders.push({
    minX: KIOSK.x - 0.42, maxX: KIOSK.x + 0.42,
    minZ: KIOSK.z - 0.36, maxZ: KIOSK.z + 0.36,
  });

  scene.add(group);
  return { group, colliders, hits, litMaterials, screenMat };
}
