import * as THREE from 'three';
import { KioskScreen } from '../ui/kioskScreen.js';
import { loadBrandLogo, drawLogoContained } from '../data/brandLogos.js';

/**
 * Self-order kiosk inside an outlet, modelled on the real machines: a portrait
 * touchscreen in a thick white body, tipped back a few degrees, on a slim dark
 * stand over a base plinth, with a card-reader panel low on the body and an
 * ORDER HERE banner on its own pole beside it. The screen carries the outlet's
 * own menu and is the hit target that opens that outlet's ordering flow.
 */

const BODY_W = 0.56;
const BODY_H = 0.94;
const BODY_D = 0.14;
const SCREEN_W = 0.46;
const SCREEN_H = 0.62;
const EYE_Y = 1.14; // body centre: screen top lands near 1.5 m, human scale

function bannerTexture(outlet) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 560;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const fit = (text, y, maxW, size, weight = 800, colour = '#1d1a16') => {
    let px = size;
    for (; px > 12; px -= 2) {
      ctx.font = `${weight} ${px}px Inter, system-ui, sans-serif`;
      if (ctx.measureText(text).width <= maxW) break;
    }
    ctx.fillStyle = colour;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, y);
  };

  const paint = (logo) => {
    ctx.fillStyle = outlet.accent2 || '#ffc72c';
    ctx.fillRect(0, 0, 256, 560);
    ctx.fillStyle = outlet.accent;
    ctx.fillRect(0, 0, 256, 104);
    if (logo) {
      drawLogoContained(ctx, logo, 12, 8, 232, 88);
    } else {
      fit(outlet.name.split(' ')[0].slice(0, 10), 52, 220, 40, 800, '#ffffff');
    }
    fit('ORDER', 220, 216, 74);
    fit('HERE', 308, 216, 74);
    fit('SELF ORDER', 412, 208, 34, 700);
    fit('TAP TO START', 458, 208, 26, 600, '#3a332a');
    tex.needsUpdate = true;
  };

  paint(null);
  loadBrandLogo(outlet.id, paint);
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
  head.rotation.x = -0.17; // tipped back so the whole screen, buttons included, is in view up close
  g.add(head);

  const body = new THREE.Mesh(new THREE.BoxGeometry(BODY_W, BODY_H, BODY_D), white);
  body.castShadow = true;
  body.userData.kioskScreen = outlet.id;
  head.add(body);
  hits.push(body);

  // thick bezel lip around the screen, and a dark top edge
  const lip = new THREE.Mesh(
    new THREE.BoxGeometry(BODY_W + 0.01, BODY_H + 0.01, BODY_D * 0.6),
    new THREE.MeshStandardMaterial({ color: '#e8e6e1', roughness: 0.5 })
  );
  lip.position.z = -0.035;
  head.add(lip);

  const topEdge = new THREE.Mesh(new THREE.BoxGeometry(BODY_W, 0.035, BODY_D + 0.03), dark);
  topEdge.position.set(0, BODY_H / 2 + 0.017, 0.005);
  head.add(topEdge);

  // the screen itself
  const ui = new KioskScreen(outlet);
  const screenTex = new THREE.CanvasTexture(ui.canvas);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  screenTex.anisotropy = 8;
  ui.texture = screenTex;
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(SCREEN_W, SCREEN_H),
    // a lit screen shows its own colours: basic material, no tone mapping and
    // no bloom blow-out, so the menu stays readable at arm's length
    new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false })
  );
  screen.position.set(0, 0.1, BODY_D / 2 + 0.004);
  screen.userData.kioskScreen = outlet.id;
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

  // the collider reaches a step further out than the body, so a visitor stops
  // about a metre back and sees the whole screen, bottom button included
  colliders.push({
    minX: x - 0.32, maxX: x + 0.32,
    minZ: z - 0.26, maxZ: z + 0.95,
  });

  return { group: g, hits, colliders, screen: ui };
}
