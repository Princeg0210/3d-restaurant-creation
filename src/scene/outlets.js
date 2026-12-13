import * as THREE from 'three';
import { OUTLETS } from '../data/outletMenus.js';
import { createOutletKiosk } from './outletKiosk.js';

/**
 * Walkable interiors for the three outlets on the road. Recognisable rather
 * than photoreal: the right layout and branding cues in procedural geometry.
 *
 * Each interior gets a floor, walls, a counter with two tills, a lit menu
 * board with that chain's items and prices, three tables with chairs, ceiling
 * panels and a brand accent. The counter is a hit target, so tapping it opens
 * that outlet's ordering flow.
 */

const FRONT_Z = -23.0; // shopfront line (matches street.js)
const DEPTH = 4.6;
const CEIL = 3.3;
const DOOR_W = 1.8;

/** Shrink a line of text until it fits, then trim with an ellipsis if it still will not. */
function fitText(ctx, text, maxW, maxSize, minSize, weight = '600') {
  let size = maxSize;
  const font = (px) => `${weight} ${px}px Inter, system-ui, sans-serif`;
  ctx.font = font(size);
  while (size > minSize && ctx.measureText(text).width > maxW) {
    size -= 1;
    ctx.font = font(size);
  }
  let out = text;
  if (ctx.measureText(out).width > maxW) {
    while (out.length > 1 && ctx.measureText(out + '…').width > maxW) out = out.slice(0, -1);
    out = out + '…';
  }
  return { text: out, size };
}

function boardTexture(outlet) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 420;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#14100c';
  ctx.fillRect(0, 0, 1024, 420);
  ctx.fillStyle = outlet.accent;
  ctx.fillRect(0, 0, 1024, 74);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const brand = fitText(ctx, outlet.name, 420, 44, 28, '700');
  ctx.font = `700 ${brand.size}px Inter, system-ui, sans-serif`;
  ctx.fillText(brand.text, 34, 39);
  ctx.font = '500 19px Inter, system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('ORDER HERE · ALL PRICES IN ₹', 990, 40);
  ctx.textAlign = 'left';

  const items = outlet.menu.slice(0, 10);
  const rows = Math.ceil(items.length / 2);
  const M = 34; // outer margin
  const GUT = 44; // gutter between the two columns
  const colW = (1024 - M * 2 - GUT) / 2;
  const top = 104;
  const rowH = (420 - top - 16) / rows;

  items.forEach((item, i) => {
    const col = Math.floor(i / rows);
    const row = i % rows;
    const x = M + col * (colW + GUT);
    const y = top + row * rowH;

    // veg / non-veg mark
    ctx.fillStyle = item.veg ? '#3f9d52' : '#d94a32';
    ctx.fillRect(x, y + 9, 12, 12);

    // price on the right of the column, measured so the title can shrink to fit
    const priceText = '₹' + item.price;
    ctx.font = '700 21px Inter, system-ui, sans-serif';
    const priceW = ctx.measureText(priceText).width;
    const titleMax = colW - 22 - priceW - 20;

    const title = fitText(ctx, item.title, titleMax, 22, 14, '600');
    ctx.fillStyle = '#f6efe1';
    ctx.font = `600 ${title.size}px Inter, system-ui, sans-serif`;
    ctx.fillText(title.text, x + 22, y + 18);

    const note = fitText(ctx, item.note, colW - 22, 16, 11, '400');
    ctx.fillStyle = '#b9ae9c';
    ctx.font = `400 ${note.size}px Inter, system-ui, sans-serif`;
    ctx.fillText(note.text, x + 22, y + 40);

    ctx.fillStyle = outlet.accent2;
    ctx.font = '700 21px Inter, system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(priceText, x + colW, y + 20);
    ctx.textAlign = 'left';
  });

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function tills(group, outlet, x, y, z) {
  for (const dx of [-0.75, 0.75]) {
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.16, 0.42),
      new THREE.MeshStandardMaterial({ color: '#2b2b30', roughness: 0.5, metalness: 0.4 })
    );
    base.position.set(x + dx, y + 0.08, z);
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.34, 0.24),
      new THREE.MeshStandardMaterial({
        color: '#0d2b33',
        emissive: new THREE.Color('#5fd0e0'),
        emissiveIntensity: 0.9,
        roughness: 0.3,
      })
    );
    // a body behind the screen and a stem down to the base, so the lit display
    // reads as a till rather than a panel floating above the counter
    const bezel = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 0.3, 0.05),
      new THREE.MeshStandardMaterial({ color: '#232326', roughness: 0.55, metalness: 0.3 })
    );
    bezel.position.set(x + dx, y + 0.36, z + 0.03);
    bezel.rotation.x = -0.35;
    const stem = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.3, 0.08),
      new THREE.MeshStandardMaterial({ color: '#2b2b30', roughness: 0.5, metalness: 0.4 })
    );
    stem.position.set(x + dx, y + 0.2, z + 0.02);
    screen.position.set(x + dx, y + 0.36, z + 0.06);
    screen.rotation.x = -0.35;
    group.add(base, bezel, stem, screen);
  }
}

export function createOutlets(scene) {
  const group = new THREE.Group();
  group.name = 'outlets';
  const colliders = [];
  const hits = [];
  const kioskScreens = new Map();
  const litMaterials = [];

  for (const outlet of OUTLETS) {
    const spot = outlet.spot; // set by street.js when the shop is built
    if (!spot) continue;
    const { x, w } = spot;
    const zFront = FRONT_Z - 0.2;
    const zBack = FRONT_Z - DEPTH;
    const halfW = w / 2 - 0.25;

    const g = new THREE.Group();
    g.name = 'outlet-' + outlet.id;

    // floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(w - 0.4, DEPTH),
      new THREE.MeshStandardMaterial({ color: outlet.floor, roughness: 0.7 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(x, 0.02, (zFront + zBack) / 2);
    floor.receiveShadow = true;
    g.add(floor);

    // ceiling with two lit panels
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(w - 0.4, DEPTH),
      new THREE.MeshStandardMaterial({ color: '#f4f1ea', roughness: 0.9, side: THREE.DoubleSide })
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(x, CEIL, (zFront + zBack) / 2);
    g.add(ceiling);
    for (const dx of [-1.4, 1.4]) {
      const panel = new THREE.Mesh(
        new THREE.PlaneGeometry(1.6, 1.0),
        new THREE.MeshStandardMaterial({
          color: '#ffffff',
          emissive: new THREE.Color('#fff4dc'),
          emissiveIntensity: 1.1,
        })
      );
      panel.rotation.x = Math.PI / 2;
      panel.position.set(x + dx, CEIL - 0.03, (zFront + zBack) / 2 + 0.3);
      litMaterials.push(panel.material);
      g.add(panel);
    }
    // warm interior light so the room reads at sunset and night
    for (const dx of [-1.2, 1.2]) {
      const lamp = new THREE.PointLight('#fff1d6', 16, 12, 2);
      lamp.position.set(x + dx, CEIL - 0.35, (zFront + zBack) / 2 + 0.6);
      g.add(lamp);
    }

    // walls
    const wallMat = new THREE.MeshStandardMaterial({ color: outlet.wall, roughness: 0.85 });
    // the room's own walls sit clear of the building shell: the street shell
    // is 0.3 m thick with its inner face at +/-halfW, so these are inset from
    // it and kept short of its back mass, leaving no shared or near-shared
    // plane for the two surfaces to fight over
    const back = new THREE.Mesh(new THREE.BoxGeometry(w - 1.0, CEIL, 0.12), wallMat);
    back.position.set(x, CEIL / 2, zBack + 0.1);
    g.add(back);
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.12, CEIL, DEPTH - 0.16), wallMat);
      wall.position.set(x + side * (halfW - 0.14), CEIL / 2, (zFront + zBack) / 2);
      g.add(wall);
    }
    // brand accent band on the back wall
    const band = new THREE.Mesh(
      new THREE.PlaneGeometry(w - 0.5, 0.16),
      new THREE.MeshStandardMaterial({ color: outlet.accent, roughness: 0.6 })
    );
    band.position.set(x, 2.02, zBack + 0.18);
    g.add(band);

    // menu board above the counter
    const boardTex = boardTexture(outlet);
    const boardMat = new THREE.MeshStandardMaterial({
      map: boardTex,
      emissive: new THREE.Color('#ffffff'),
      emissiveMap: boardTex,
      emissiveIntensity: 0.5,
      roughness: 0.6,
    });
    litMaterials.push(boardMat);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(w - 1.2, 4.4), 1.8), boardMat);
    board.position.set(x, 2.9, zBack + 0.2);
    g.add(board);

    // counter with tills and a tappable top
    const counterMat = new THREE.MeshStandardMaterial({ color: outlet.counter, roughness: 0.55, metalness: 0.25 });
    const counter = new THREE.Mesh(new THREE.BoxGeometry(Math.min(w - 1.6, 3.6), 1.02, 0.7), counterMat);
    counter.position.set(x, 0.51, zBack + 0.75);
    counter.castShadow = true;
    counter.receiveShadow = true;
    counter.userData.outlet = outlet.id; // the whole counter is tappable
    g.add(counter);
    hits.push(counter);
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(Math.min(w - 1.5, 3.75), 0.08, 0.82),
      new THREE.MeshStandardMaterial({ color: '#2f2b26', roughness: 0.4 })
    );
    slab.position.set(x, 1.06, zBack + 0.75);
    slab.userData.outlet = outlet.id;
    g.add(slab);
    hits.push(slab);
    tills(g, outlet, x, 1.1, zBack + 0.62);

    // self-order kiosk beside the counter, facing the door
    const kiosk = createOutletKiosk(outlet, { x: x - halfW + 0.95, z: zBack + 1.85, yaw: 0.22 });
    g.add(kiosk.group);
    hits.push(...kiosk.hits);
    colliders.push(...kiosk.colliders);
    kioskScreens.set(outlet.id, kiosk.screen);

    // seating: three square tables with two chairs each
    const tableMat = new THREE.MeshStandardMaterial({ color: '#efe9dd', roughness: 0.6 });
    const seatMat = new THREE.MeshStandardMaterial({ color: outlet.accent, roughness: 0.7 });
    // tables sit clear of the kiosk aisle, so the way from the door to the
    // self-order screen is never pinched shut
    const seatPositions = [
      [-1.0, 0], [0.55, 0], [2.1, 0],
    ];
    for (const [dx, dz] of seatPositions) {
      const tx = x + dx * 0.9;
      const tz = zBack + 2.5 + dz;
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.06, 0.8), tableMat);
      top.position.set(tx, 0.74, tz);
      top.castShadow = true;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.72, 8), counterMat);
      leg.position.set(tx, 0.37, tz);
      g.add(top, leg);
      for (const side of [-1, 1]) {
        const chair = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.42), seatMat);
        chair.position.set(tx + side * 0.62, 0.45, tz);
        chair.castShadow = true;
        const backRest = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.4, 0.42), seatMat);
        backRest.position.set(tx + side * 0.82, 0.66, tz);
        const legC = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.45, 6), counterMat);
        legC.position.set(tx + side * 0.62, 0.22, tz);
        g.add(chair, backRest, legC);
      }
      colliders.push({
        minX: tx - 0.45, maxX: tx + 0.45,
        minZ: tz - 0.45, maxZ: tz + 0.45,
      });
    }

    // interior walls block the player
    colliders.push({ minX: x - halfW - 0.1, maxX: x + halfW + 0.1, minZ: zBack - 0.15, maxZ: zBack + 0.05 });
    colliders.push({ minX: x - halfW - 0.12, maxX: x - halfW, minZ: zBack, maxZ: zFront });
    colliders.push({ minX: x + halfW, maxX: x + halfW + 0.12, minZ: zBack, maxZ: zFront });
    // the counter itself
    colliders.push({
      minX: x - Math.min(w - 1.6, 3.6) / 2, maxX: x + Math.min(w - 1.6, 3.6) / 2,
      minZ: zBack + 0.4, maxZ: zBack + 1.15,
    });

    group.add(g);
  }

  scene.add(group);
  return { group, colliders, hits, litMaterials, frontZ: FRONT_Z, doorW: DOOR_W, kioskScreens };
}
