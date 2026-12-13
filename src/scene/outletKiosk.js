import * as THREE from 'three';

/**
 * Self-order kiosk inside an outlet, modelled on the real machines: a portrait
 * touchscreen in a thick white body, tipped back a few degrees, on a slim dark
 * stand over a base plinth, with a card-reader panel low on the body and an
 * ORDER HERE banner on its own pole beside it. The screen carries the outlet's
 * own menu and is the hit target that opens that outlet's ordering flow.
 */

const BODY_W = 0.46;
const BODY_H = 0.80;
const BODY_D = 0.13;
const SCREEN_W = 0.38;
const SCREEN_H = 0.50;
const EYE_Y = 1.30; // centre of the body; the screen sits in its upper half

function screenTexture(outlet) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 672;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#fbfaf7';
  ctx.fillRect(0, 0, 512, 728);

  // brand header
  ctx.fillStyle = outlet.accent;
  ctx.fillRect(0, 0, 512, 96);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 40px Inter, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(outlet.name.slice(0, 18), 28, 50);

  // "order here" line
  ctx.fillStyle = '#1d1a16';
  ctx.font = '700 34px Inter, system-ui, sans-serif';
  ctx.fillText('Order here', 28, 148);
  ctx.fillStyle = '#6f6659';
  ctx.font = '500 20px Inter, system-ui, sans-serif';
  ctx.fillText('Tap an item to add it', 28, 186);

  // a few of this outlet's items with prices
  const items = outlet.menu.slice(0, 4);
  items.forEach((item, i) => {
    const y = 226 + i * 88;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(24, y, 464, 76);
    ctx.strokeStyle = '#e6e0d4';
    ctx.lineWidth = 2;
    ctx.strokeRect(24, y, 464, 76);
    ctx.fillStyle = item.veg ? '#1c8a3c' : '#b3202a';
    ctx.fillRect(44, y + 18, 14, 14);
    ctx.fillRect(47, y + 21, 8, 8);
    ctx.fillStyle = '#1d1a16';
    ctx.font = '600 24px Inter, system-ui, sans-serif';
    ctx.fillText(item.title.slice(0, 22), 72, y + 30);
    ctx.fillStyle = '#6f6659';
    ctx.font = '500 17px Inter, system-ui, sans-serif';
    ctx.fillText(item.note.slice(0, 34), 72, y + 56);
    ctx.fillStyle = '#1d1a16';
    ctx.font = '700 24px Inter, system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('₹' + item.price, 468, y + 40);
    ctx.textAlign = 'left';
  });

  // start button
  ctx.fillStyle = outlet.accent2 || outlet.accent;
  const by = 596;
  ctx.beginPath();
  ctx.roundRect(24, by, 464, 68, 34);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 30px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Start order', 256, by + 36);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function bannerTexture(outlet) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 560;
  const ctx = c.getContext('2d');
  ctx.fillStyle = outlet.accent2 || '#ffc72c';
  ctx.fillRect(0, 0, 256, 560);
  ctx.fillStyle = outlet.accent;
  ctx.fillRect(0, 0, 256, 90);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 40px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(outlet.name.split(' ')[0].slice(0, 10), 128, 46);

  // vertical ORDER HERE lettering, like the real banners
  const letters = 'ORDER HERE'.split('');
  ctx.fillStyle = '#1d1a16';
  ctx.font = '700 44px Inter, system-ui, sans-serif';
  letters.forEach((ch, i) => {
    if (ch === ' ') return;
    ctx.fillText(ch, 128, 140 + i * 46);
  });
  ctx.font = '600 22px Inter, system-ui, sans-serif';
  ctx.fillText('SELF ORDER', 128, 528);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createOutletKiosk(outlet, { x, z, yaw = 0 }) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw;

  const hits = [];
  const colliders = [];
  const dark = new THREE.MeshStandardMaterial({ color: '#2c2c30', roughness: 0.5, metalness: 0.35 });
  const white = new THREE.MeshStandardMaterial({ color: '#f5f4f1', roughness: 0.55 });

  // base plinth + stand
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.42), dark);
  plinth.position.y = 0.04;
  plinth.castShadow = true;
  g.add(plinth);
  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.17, 1.02, 0.15), dark);
  pole.position.y = 0.58;
  pole.castShadow = true;
  g.add(pole);

  // head: white body, tipped back a few degrees
  const head = new THREE.Group();
  head.position.set(0, EYE_Y, 0);
  head.rotation.x = -0.09;
  g.add(head);

  const body = new THREE.Mesh(new THREE.BoxGeometry(BODY_W, BODY_H, BODY_D), white);
  body.castShadow = true;
  body.userData.outletKiosk = outlet.id;
  head.add(body);
  hits.push(body);

  // thick bezel lip around the screen, and a dark top edge
  const lip = new THREE.Mesh(
    new THREE.BoxGeometry(BODY_W + 0.01, BODY_H + 0.01, BODY_D * 0.6),
    new THREE.MeshStandardMaterial({ color: '#e8e6e1', roughness: 0.5 })
  );
  lip.position.z = -0.01;
  head.add(lip);

  const topEdge = new THREE.Mesh(new THREE.BoxGeometry(BODY_W, 0.035, BODY_D + 0.03), dark);
  topEdge.position.set(0, BODY_H / 2 + 0.017, 0.005);
  head.add(topEdge);

  // the screen itself
  const screenTex = screenTexture(outlet);
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(SCREEN_W, SCREEN_H),
    new THREE.MeshStandardMaterial({
      map: screenTex,
      emissive: new THREE.Color('#ffffff'),
      emissiveMap: screenTex,
      emissiveIntensity: 0.75,
      roughness: 0.35,
    })
  );
  screen.position.set(0, 0.11, BODY_D / 2 + 0.004);
  screen.userData.outletKiosk = outlet.id;
  head.add(screen);
  hits.push(screen);

  // card reader panel low on the body: dark pad, slot, contactless mark, status led
  const reader = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.12, 0.02),
    new THREE.MeshStandardMaterial({ color: '#1b1b1e', roughness: 0.45, metalness: 0.3 })
  );
  reader.position.set(0.07, -BODY_H / 2 + 0.20, BODY_D / 2 + 0.008);
  head.add(reader);
  const slot = new THREE.Mesh(
    new THREE.BoxGeometry(0.13, 0.008, 0.005),
    new THREE.MeshStandardMaterial({ color: '#0a0a0b', roughness: 0.9 })
  );
  slot.position.set(0.07, -BODY_H / 2 + 0.225, BODY_D / 2 + 0.02);
  head.add(slot);
  const led = new THREE.Mesh(
    new THREE.PlaneGeometry(0.028, 0.028),
    new THREE.MeshStandardMaterial({ color: '#5fd0e0', emissive: new THREE.Color('#5fd0e0'), emissiveIntensity: 1.4 })
  );
  led.position.set(-0.055, -BODY_H / 2 + 0.185, BODY_D / 2 + 0.021);
  head.add(led);
  // receipt slot under the reader
  const receipt = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.012, 0.006),
    new THREE.MeshStandardMaterial({ color: '#8d8b86', roughness: 0.6, metalness: 0.4 })
  );
  receipt.position.set(-0.08, -BODY_H / 2 + 0.105, BODY_D / 2 + 0.008);
  head.add(receipt);

  // ORDER HERE banner on its own pole, beside the kiosk
  const bannerPole = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 1.86, 8), dark);
  bannerPole.position.set(-0.62, 0.93, -0.06);
  bannerPole.castShadow = true;
  g.add(bannerPole);
  const bannerFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.05, 12), dark);
  bannerFoot.position.set(-0.62, 0.025, -0.06);
  g.add(bannerFoot);
  const bannerTex = bannerTexture(outlet);
  const bannerArm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.12), dark);
  bannerArm.position.set(-0.62, 1.92, -0.02);
  g.add(bannerArm);
  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(0.44, 0.96),
    new THREE.MeshStandardMaterial({
      map: bannerTex,
      emissive: new THREE.Color('#ffffff'),
      emissiveMap: bannerTex,
      emissiveIntensity: 0.22,
      side: THREE.DoubleSide,
      roughness: 0.7,
    })
  );
  banner.position.set(-0.62, 1.42, 0.02);
  g.add(banner);

  colliders.push({
    minX: x - 0.32, maxX: x + 0.32,
    minZ: z - 0.26, maxZ: z + 0.26,
  });

  return { group: g, hits, colliders };
}
