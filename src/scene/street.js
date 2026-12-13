import * as THREE from 'three';
import { HALL, BEACH } from '../data/layout.js';
import { outletById } from '../data/outletMenus.js';

/**
 * The street side, read as a place rather than a wall of windows:
 *
 *   z = -8.2  ... restaurant back wall / entrance canopy
 *   z = -13.6 ... promenade paving (palms, lamps, bollards, planters)
 *   z = -14.0 ... kerb, then the road with a zebra crossing at the entrance
 *   z = -21.0 ... far pavement, parked cars
 *   z = -22.8 ... a row of low shopfronts (cafes, bakery, chemist, books)
 *   z = -34 .. -72 ... hotel towers behind, set back and varied in height
 *
 * Everything is procedural: canvas facades and awnings, instanced palms,
 * lamps, bollards, umbrellas. Repeated objects are instanced and the shop row
 * shares materials, so the whole street stays inside a small draw-call budget.
 */

const PROMENADE_Z = HALL.minZ - 4.4; // -12.4
const ROAD_Z = HALL.minZ - 9.4; // -17.4
const FAR_PAVE_Z = HALL.minZ - 13.4; // -21.4
const SHOP_FRONT_Z = HALL.minZ - 15.0; // -23.0

// ---------------------------------------------------------------- textures

function facadeTexture(seed) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  const base = ['#8f8d92', '#9a948b', '#867f86', '#a29a90'][seed % 4];
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 512);

  const cols = 6;
  const rows = 16;
  const cw = 256 / cols;
  const ch = 512 / rows;
  for (let r = 0; r < rows; r++) {
    // every fourth floor gets a balcony band instead of a full window row
    if (r % 4 === 3) {
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(0, r * ch + ch * 0.1, 256, ch * 0.16);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(0, r * ch + ch * 0.72, 256, ch * 0.1);
    }
    for (let k = 0; k < cols; k++) {
      const lit = ((r * 7 + k * 13 + seed * 5) % 7) > 2;
      const warm = (r * 3 + k + seed) % 3 === 0;
      ctx.fillStyle = lit ? (warm ? '#ffd9a2' : '#ffe9c4') : '#3c3f47';
      ctx.fillRect(k * cw + cw * 0.2, r * ch + ch * 0.24, cw * 0.58, ch * 0.42);
      if (lit) {
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(k * cw + cw * 0.2, r * ch + ch * 0.5, cw * 0.58, ch * 0.04);
      }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function awningTexture(colourA, colourB) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d');
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? colourA : colourB;
    ctx.fillRect(i * 16, 0, 16, 64);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function signTexture(text, bg = '#241a12', fg = '#e8cf9c') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = fg;
  ctx.font = '600 58px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 68);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function pavingTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#9c968a';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      const v = 0.9 + ((x * 7 + y * 5) % 5) * 0.03;
      ctx.fillStyle = `rgba(255,255,255,${(v - 0.9) * 0.6})`;
      ctx.fillRect(x * 64 + 1, y * 64 + 1, 62, 62);
    }
  }
  ctx.strokeStyle = 'rgba(60,54,46,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 4; i++) {
    ctx.beginPath(); ctx.moveTo(i * 64, 0); ctx.lineTo(i * 64, 256); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * 64); ctx.lineTo(256, i * 64); ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// ---------------------------------------------------------------- helpers

function instanced(geo, mat, items, { shadow = true } = {}) {
  const mesh = new THREE.InstancedMesh(geo, mat, items.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  items.forEach((it, i) => {
    e.set(it.rx || 0, it.ry || 0, it.rz || 0);
    q.setFromEuler(e);
    s.set(it.sx ?? 1, it.sy ?? 1, it.sz ?? 1);
    p.set(it.x, it.y, it.z);
    m.compose(p, q, s);
    mesh.setMatrixAt(i, m);
    if (it.colour) mesh.setColorAt(i, it.colour);
  });
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return mesh;
}

function palm(group, colliders, x, z, scale = 1, seed = 0) {
  const trunkMat = palmTrunkMat;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.09 * scale, 0.17 * scale, 4.8 * scale, 7), trunkMat);
  trunk.position.set(x, 2.4 * scale, z);
  trunk.rotation.z = 0.04 * Math.sin(seed);
  trunk.castShadow = true;
  group.add(trunk);

  const crown = new THREE.Group();
  crown.position.set(x, 4.8 * scale, z);
  for (let i = 0; i < 7; i++) {
    const frond = new THREE.Mesh(new THREE.ConeGeometry(0.55 * scale, 2.5 * scale, 5, 1, true), palmFrondMat);
    const a = (i / 7) * Math.PI * 2 + seed;
    frond.position.set(Math.cos(a) * 0.75 * scale, 0.1, Math.sin(a) * 0.75 * scale);
    frond.rotation.z = Math.PI / 2 - 0.55;
    frond.rotation.y = -a;
    frond.castShadow = true;
    crown.add(frond);
  }
  const nuts = new THREE.Mesh(new THREE.SphereGeometry(0.16 * scale, 8, 6), palmTrunkMat);
  nuts.position.y = -0.05;
  crown.add(nuts);
  group.add(crown);

  colliders.push({ minX: x - 0.22, maxX: x + 0.22, minZ: z - 0.22, maxZ: z + 0.22 });
}

let palmTrunkMat;
let palmFrondMat;

// ---------------------------------------------------------------- build


/**
 * Brand signs for the outlets along the road.
 *
 * The artwork is the brands' own logo files, supplied by Prince and bundled in
 * public/logos: the McDonald's arches, the Burger King 2020 lockup and the
 * Domino's wordmark. They are trademarks of their owners, used here for a
 * non-commercial demo. Each logo is drawn on its own signage colour and fitted
 * to the fascia panel it hangs on, so nothing runs off the board.
 */
const LOGO_BASE = `${import.meta.env.BASE_URL}logos/`;

const BRAND_ART = {
  mcdonalds: { src: `${LOGO_BASE}mcdonalds.png`, bg: '#d52b1e', aspect: 1200 / 909, fill: 0.92 },
  burgerking: { src: `${LOGO_BASE}burgerking.png`, bg: '#ffffff', aspect: 1162 / 1269, fill: 0.94 },
  dominos: { src: `${LOGO_BASE}dominos.png`, bg: '#ffffff', aspect: 1400 / 293, fill: 0.94 },
};

function brandSign(kind) {
  const art = BRAND_ART[kind] || { bg: '#2b2723', aspect: 4 };
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = Math.round(1024 / art.aspect);
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;

  const paint = (img) => {
    ctx.fillStyle = art.bg;
    ctx.fillRect(0, 0, c.width, c.height);
    if (!img) return;
    const f = art.fill || 0.92;
    const scale = Math.min((c.width * f) / img.width, (c.height * f) / img.height);
    const w = img.width * scale;
    const h = img.height * scale;
    ctx.drawImage(img, (c.width - w) / 2, (c.height - h) / 2, w, h);
    tex.needsUpdate = true;
  };
  paint(null);
  if (art.src) {
    const img = new Image();
    img.onload = () => paint(img);
    img.src = art.src;
  }
  return tex;
}

export function createStreet(scene) {
  const group = new THREE.Group();
  group.name = 'street';
  const colliders = [];
  const litMaterials = [];

  palmTrunkMat = new THREE.MeshStandardMaterial({ color: '#7d6a52', roughness: 0.95 });
  palmFrondMat = new THREE.MeshStandardMaterial({ color: '#4f6d3f', roughness: 0.9, side: THREE.DoubleSide });

  // ---- promenade paving (in front of the entrance, both directions)
  const pave = pavingTexture();
  pave.repeat.set(8, 2);
  const promenade = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 5.2),
    new THREE.MeshStandardMaterial({ map: pave, color: '#b3aca0', roughness: 0.9 })
  );
  promenade.rotation.x = -Math.PI / 2;
  promenade.position.set(0, 0.02, PROMENADE_Z);
  promenade.receiveShadow = true;
  group.add(promenade);

  // ---- road: asphalt, kerb, lane dashes, zebra crossing on the entrance axis
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(140, 7.2),
    new THREE.MeshStandardMaterial({ color: '#4f4f55', roughness: 0.96 })
  );
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.01, ROAD_Z);
  road.receiveShadow = true;
  group.add(road);

  const kerbMat = new THREE.MeshStandardMaterial({ color: '#c2bbaf', roughness: 0.88 });
  for (const kz of [ROAD_Z + 3.6, ROAD_Z - 3.6]) {
    const kerb = new THREE.Mesh(new THREE.BoxGeometry(140, 0.15, 0.32), kerbMat);
    kerb.position.set(0, 0.07, kz);
    kerb.receiveShadow = true;
    group.add(kerb);
  }

  const paintMat = new THREE.MeshStandardMaterial({ color: '#efe9dc', roughness: 0.7 });
  const dashes = [];
  for (let x = -64; x <= 64; x += 6) {
    if (Math.abs(x) < 4.5) continue; // gap where the crossing sits
    dashes.push({ x, y: 0.03, z: ROAD_Z, sx: 2.4, sy: 0.01, sz: 0.14 });
  }
  const dashMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 0.01, 1), paintMat);
  group.add(instanced(dashMesh.geometry, paintMat, dashes, { shadow: false }));

  const zebra = [];
  for (let i = 0; i < 7; i++) {
    zebra.push({ x: 0, y: 0.03, z: ROAD_Z - 3.0 + i * 1.0, sx: 3.4, sy: 0.01, sz: 0.5 });
  }
  group.add(instanced(new THREE.BoxGeometry(1, 0.01, 1), paintMat, zebra, { shadow: false }));

  // ---- far pavement
  const farPave = new THREE.Mesh(
    new THREE.PlaneGeometry(140, 4.0),
    new THREE.MeshStandardMaterial({ map: pave, color: '#a8a196', roughness: 0.92 })
  );
  farPave.rotation.x = -Math.PI / 2;
  farPave.position.set(0, 0.02, FAR_PAVE_Z);
  farPave.receiveShadow = true;
  group.add(farPave);

  // ---- shop row: low buildings with glowing fronts, awnings and signs
  const shops = [
    { x: -30, w: 8, h: 4.4, wall: '#cfc3ad', a: '#d9c6a3', b: '#8d5a3b', name: 'Cafe Marisol' },
    { x: -21, w: 7, h: 3.9, wall: '#b9c3bd', a: '#cfd8cf', b: '#3f6b52', name: 'Bakery' },
    { x: -13, w: 7, h: 4.1, wall: '#d3bda9', a: '#e2cdb4', b: '#8b4a3a', name: 'Chemist' },
    { x: -5.5, w: 7.5, h: 4.8, wall: '#e8e2d6', a: '#c8102e', b: '#f5ebdc', name: "McDonald's", brand: 'mcdonalds' },
    { x: 3.5, w: 7.5, h: 4.8, wall: '#efe7d8', a: '#f28b1e', b: '#d62300', name: 'Burger King', brand: 'burgerking' },
    { x: 13, w: 7.5, h: 4.8, wall: '#e3e7ea', a: '#0b6bb2', b: '#e31837', name: "Domino's", brand: 'dominos' },
    { x: 22, w: 8, h: 4.2, wall: '#d0c6b2', a: '#e2cdb4', b: '#8b4a3a', name: 'Night Bar' },
    { x: 31, w: 7, h: 3.8, wall: '#c4bcae', a: '#d9c6a3', b: '#8d5a3b', name: 'Tailor' },
  ];

  const glowMat = new THREE.MeshStandardMaterial({
    color: '#e8cfa0',
    emissive: new THREE.Color('#ffb877'),
    emissiveIntensity: 0.34,
    roughness: 0.55,
  });
  litMaterials.push(glowMat);

  for (const s of shops) {
    const bodyMat = new THREE.MeshStandardMaterial({ color: s.wall, roughness: 0.9 });
    if (s.brand) {
      // the doorway is cut into the building, not just left out of the
      // colliders: piers either side, a lintel over the opening, side walls,
      // mass behind the room and a roof slab
      const t = 0.3;
      const doorHalf = 0.95;
      const frontZ = SHOP_FRONT_Z - t / 2;
      const pierW = s.w / 2 - doorHalf;
      for (const side of [-1, 1]) {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(pierW, s.h, t), bodyMat);
        pier.position.set(s.x + side * (doorHalf + pierW / 2), s.h / 2, frontZ);
        pier.castShadow = true;
        pier.receiveShadow = true;
        group.add(pier);
      }
      const lintelH = s.h - 2.1;
      const overDoor = new THREE.Mesh(new THREE.BoxGeometry(doorHalf * 2, lintelH, t), bodyMat);
      overDoor.position.set(s.x, 2.1 + lintelH / 2, frontZ);
      group.add(overDoor);
      for (const side of [-1, 1]) {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(t, s.h, 7), bodyMat);
        wall.position.set(s.x + side * (s.w / 2 - t / 2), s.h / 2, SHOP_FRONT_Z - 3.5);
        wall.castShadow = true;
        group.add(wall);
      }
      const backMass = new THREE.Mesh(new THREE.BoxGeometry(s.w - 0.4, s.h, 2.4), bodyMat);
      backMass.position.set(s.x, s.h / 2, SHOP_FRONT_Z - 5.8);
      backMass.castShadow = true;
      group.add(backMass);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(s.w, 0.3, 7), bodyMat);
      roof.position.set(s.x, s.h - 0.15, SHOP_FRONT_Z - 3.5);
      roof.castShadow = true;
      group.add(roof);
    } else {
      const body = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, 7), bodyMat);
      body.position.set(s.x, s.h / 2, SHOP_FRONT_Z - 3.5);
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);
    }
    if (s.brand) {
      const outlet = outletById(s.brand);
      if (outlet) outlet.spot = { x: s.x, w: s.w };
      // only the facade either side of the doorway blocks here: the branded
      // shop interior stays walkable, with its own wall, counter, kiosk and
      // table colliders coming from outlets.js
      colliders.push({ minX: s.x - s.w / 2, maxX: s.x - 0.95, minZ: SHOP_FRONT_Z - 0.35, maxZ: SHOP_FRONT_Z + 0.15 });
      colliders.push({ minX: s.x + 0.95, maxX: s.x + s.w / 2, minZ: SHOP_FRONT_Z - 0.35, maxZ: SHOP_FRONT_Z + 0.15 });
    } else {
      colliders.push({
        minX: s.x - s.w / 2, maxX: s.x + s.w / 2,
        minZ: SHOP_FRONT_Z - 7, maxZ: SHOP_FRONT_Z,
      });
    }

    // shopfront: lit glass behind a dark frame and a few mullions
    if (s.brand) {
      const paneW = (s.w - 1.4 - 1.8) / 2;
      const glassMat = new THREE.MeshStandardMaterial({
        color: '#e6f2f4',
        roughness: 0.05,
        metalness: 0.1,
        transparent: true,
        opacity: 0.04,
        emissive: new THREE.Color('#ffe9c4'),
        emissiveIntensity: 0.02,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      litMaterials.push(glassMat);
      for (const side of [-1, 1]) {
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(paneW, 2.1), glassMat);
        pane.position.set(s.x + side * (0.9 + paneW / 2), 1.35, SHOP_FRONT_Z + 0.06);
        group.add(pane);
      }
      const frameMat2 = new THREE.MeshStandardMaterial({ color: '#2f2a24', roughness: 0.7 });
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.28, 0.14), frameMat2);
      lintel.position.set(s.x, 2.44, SHOP_FRONT_Z + 0.1);
      group.add(lintel);
      for (const side of [-1, 1]) {
        const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.1, 0.14), frameMat2);
        jamb.position.set(s.x + side * 0.95, 1.35, SHOP_FRONT_Z + 0.1);
        group.add(jamb);
      }
    } else {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(s.w - 1.4, 2.1), glowMat);
      win.position.set(s.x, 1.35, SHOP_FRONT_Z + 0.06);
      group.add(win);
    }
    const frameMat = new THREE.MeshStandardMaterial({ color: '#2f2a24', roughness: 0.75 });
    const head = new THREE.Mesh(new THREE.BoxGeometry(s.w - 1.2, 0.18, 0.12), frameMat);
    head.position.set(s.x, 2.45, SHOP_FRONT_Z + 0.12);
    group.add(head);
    if (s.brand) {
      // sill only under the fixed panes: the doorway stays clear floor to lintel
      const sillW = (s.w - 1.2 - 1.9) / 2;
      for (const side of [-1, 1]) {
        const sill = new THREE.Mesh(new THREE.BoxGeometry(sillW, 0.16, 0.14), frameMat);
        sill.position.set(s.x + side * (0.95 + sillW / 2), 0.28, SHOP_FRONT_Z + 0.12);
        group.add(sill);
      }
    } else {
      const sill = new THREE.Mesh(new THREE.BoxGeometry(s.w - 1.2, 0.16, 0.14), frameMat);
      sill.position.set(s.x, 0.28, SHOP_FRONT_Z + 0.12);
      group.add(sill);
    }
    for (let i = -1; i <= 1; i++) {
      if (i === 0 && s.brand) continue; // no mullion across the doorway
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.1, 0.1), frameMat);
      mullion.position.set(s.x + i * ((s.w - 1.4) / 3), 1.35, SHOP_FRONT_Z + 0.12);
      group.add(mullion);
    }

    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(s.w - 0.4, 0.08, 1.7),
      new THREE.MeshStandardMaterial({ map: awningTexture(s.a, s.b), roughness: 0.9 })
    );
    awning.position.set(s.x, 2.85, SHOP_FRONT_Z + 0.85);
    awning.rotation.x = -0.14;
    awning.castShadow = true;
    group.add(awning);

    const signMap = s.brand ? brandSign(s.brand) : signTexture(s.name);
    const signMat = new THREE.MeshStandardMaterial({
      map: signMap,
      roughness: 0.55,
      emissive: new THREE.Color('#ffffff'),
      emissiveMap: signMap,
      emissiveIntensity: s.brand ? 0.55 : 0.25,
    });
    if (s.brand) litMaterials.push(signMat);
    // the board takes the shape of the logo it carries, sized to the wall and
    // kept under the roofline, so a wordmark is never squashed or cropped
    const brandArt = s.brand ? BRAND_ART[s.brand] : null;
    const fasciaH = brandArt ? 1.15 : 1.0;
    const fasciaW = brandArt
      ? Math.min(s.w - 1.6, fasciaH * brandArt.aspect)
      : Math.min(s.w - 1.2, 4.6);
    const fasciaY = s.h - (brandArt ? fasciaH / 2 + 0.22 : 0.72);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(fasciaW - 0.06, fasciaH - 0.06),
      signMat
    );
    // the sign panel must sit in front of the lit sign box (its face is at
    // SHOP_FRONT_Z + 0.21), otherwise the box hides the logo completely
    sign.position.set(s.x, fasciaY, SHOP_FRONT_Z + (s.brand ? 0.26 : 0.07));
    group.add(sign);
    if (s.brand) {
      // lit sign box behind the panel, plus a counter visible through the glass
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(fasciaW, fasciaH, 0.16),
        new THREE.MeshStandardMaterial({ color: { mcdonalds: '#c8102e', burgerking: '#f5ebdc', dominos: '#0b6bb2' }[s.brand] || '#2b2723', roughness: 0.7 })
      );
      box.position.set(s.x, fasciaY, SHOP_FRONT_Z + 0.13);
      box.castShadow = true;
      group.add(box);
      const counter = new THREE.Mesh(
        new THREE.BoxGeometry(s.w - 2.4, 1.05, 0.7),
        new THREE.MeshStandardMaterial({ color: '#3a3129', roughness: 0.8 })
      );
      counter.position.set(s.x, 0.52, SHOP_FRONT_Z - 1.6);
      group.add(counter);
    }

    // bistro table + two chairs on the pavement outside a couple of them
    if (s.name === 'Cafe Marisol' || s.name === 'Ice Cream') {
      for (const dx of [-1.6, 1.6]) {
        const top = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.05, 14), cafeTopMat);
        top.position.set(s.x + dx, 0.74, SHOP_FRONT_Z + 2.4);
        top.castShadow = true;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.72, 8), cafeLegMat);
        leg.position.set(s.x + dx, 0.36, SHOP_FRONT_Z + 2.4);
        group.add(top, leg);
        for (const side of [-1, 1]) {
          const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.42), cafeSeatMat);
          seat.position.set(s.x + dx + side * 0.62, 0.45, SHOP_FRONT_Z + 2.4);
          seat.castShadow = true;
          group.add(seat);
        }
      }
    }
  }

  // ---- party walls: fill the gaps between neighbouring buildings so the row
  // reads as a continuous street wall and nothing behind it shows through
  const partyMat = new THREE.MeshStandardMaterial({ color: '#8f887b', roughness: 0.95 });
  const sortedShops = [...shops].sort((a, b) => a.x - b.x);
  for (let i = 0; i < sortedShops.length - 1; i++) {
    const a = sortedShops[i];
    const b = sortedShops[i + 1];
    const gapL = a.x + a.w / 2;
    const gapR = b.x - b.w / 2;
    if (gapR - gapL < 0.05) continue;
    const gh = Math.min(a.h, b.h) - 0.1;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(gapR - gapL + 0.12, gh, 0.4), partyMat);
    wall.position.set((gapL + gapR) / 2, gh / 2, SHOP_FRONT_Z - 0.5);
    wall.receiveShadow = true;
    group.add(wall);
    colliders.push({ minX: gapL, maxX: gapR, minZ: SHOP_FRONT_Z - 7, maxZ: SHOP_FRONT_Z - 0.2 });
  }

  // ---- hotel towers: two staggered rows well behind the shop row, with gaps
  // so the skyline still shows sky between the buildings
  const towers = [
    // near row, low and wide
    { x: -58, z: -52, w: 13, h: 19, seed: 1 },
    { x: -34, z: -58, w: 12, h: 24, seed: 3 },
    { x: -12, z: -54, w: 14, h: 17, seed: 5 },
    { x: 12, z: -60, w: 12, h: 22, seed: 2 },
    { x: 34, z: -53, w: 13, h: 20, seed: 4 },
    { x: 57, z: -58, w: 12, h: 16, seed: 1 },
    // far row, taller and hazier through the fog
    { x: -74, z: -96, w: 16, h: 34, seed: 3 },
    { x: -46, z: -104, w: 15, h: 28, seed: 1 },
    { x: -18, z: -92, w: 16, h: 38, seed: 4 },
    { x: 8, z: -100, w: 15, h: 31, seed: 2 },
    { x: 36, z: -94, w: 16, h: 36, seed: 5 },
    { x: 64, z: -104, w: 15, h: 27, seed: 3 },
  ];
  const roofMat = new THREE.MeshStandardMaterial({ color: '#6f6a66', roughness: 0.9 });
  for (const t of towers) {
    const tex = facadeTexture(t.seed);
    tex.repeat.set(Math.max(1, Math.round(t.w / 7)), Math.max(1, Math.round(t.h / 13)));
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      color: '#9a9aa2',
      roughness: 0.85,
      metalness: 0.05,
      emissive: new THREE.Color('#ffcf8e'),
      emissiveMap: tex,
      emissiveIntensity: 0.16,
    });
    litMaterials.push(mat);
    const depth = t.w * 0.7;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, depth), mat);
    mesh.position.set(t.x, t.h / 2, t.z);
    mesh.receiveShadow = true;
    group.add(mesh);

    // rooftop plant room + antenna breaks up the skyline
    const roof = new THREE.Mesh(new THREE.BoxGeometry(t.w * 0.5, 1.4, depth * 0.5), roofMat);
    roof.position.set(t.x, t.h + 0.7, t.z);
    group.add(roof);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.0, 6), roofMat);
    mast.position.set(t.x + t.w * 0.18, t.h + 3.0, t.z);
    group.add(mast);

    colliders.push({
      minX: t.x - t.w / 2, maxX: t.x + t.w / 2,
      minZ: t.z - depth / 2, maxZ: t.z + depth / 2,
    });
  }

  // ---- palms: along the promenade and the far pavement
  const palmSpots = [
    [-11.5, PROMENADE_Z + 1.2, 1.0, 0.4],
    [-6.5, PROMENADE_Z + 1.5, 0.85, 1.7],
    [6.5, PROMENADE_Z + 1.5, 0.9, 2.9],
    [11.5, PROMENADE_Z + 1.2, 1.05, 4.1],
    [-16, PROMENADE_Z + 1.0, 0.95, 5.2],
    [16, PROMENADE_Z + 1.0, 0.9, 0.9],
    [-24.8, FAR_PAVE_Z, 0.8, 2.2],
    [-17.1, FAR_PAVE_Z, 0.75, 3.6],
    [8.2, FAR_PAVE_Z, 0.8, 5.0],
    [17.4, FAR_PAVE_Z, 0.78, 1.2],
  ];
  for (const [x, z, s, seed] of palmSpots) palm(group, colliders, x, z, s, seed);

  // ---- street lamps down the promenade
  const lampPoleMat = new THREE.MeshStandardMaterial({ color: '#37332d', roughness: 0.7, metalness: 0.35 });
  const lampGlobeMat = new THREE.MeshStandardMaterial({
    color: '#fff3d6', emissive: new THREE.Color('#ffd79a'), emissiveIntensity: 0.75, roughness: 0.5,
  });
  litMaterials.push(lampGlobeMat);
  const lampX = [-13.5, -4.2, 4.2, 13.5];
  const poles = [];
  const globes = [];
  for (const x of lampX) {
    poles.push({ x, y: 2.2, z: PROMENADE_Z - 1.1 });
    globes.push({ x, y: 4.45, z: PROMENADE_Z - 1.1 });
    colliders.push({ minX: x - 0.16, maxX: x + 0.16, minZ: PROMENADE_Z - 1.26, maxZ: PROMENADE_Z - 0.94 });
  }
  group.add(instanced(new THREE.CylinderGeometry(0.06, 0.09, 4.4, 8), lampPoleMat, poles));
  group.add(instanced(new THREE.SphereGeometry(0.21, 14, 10), lampGlobeMat, globes, { shadow: false }));

  // ---- bollards along the kerb
  const bollards = [];
  for (let x = -13; x <= 13; x += 2.6) {
    if (Math.abs(x) < 2.4) continue; // keep the crossing mouth clear
    bollards.push({ x, y: 0.42, z: PROMENADE_Z - 2.2 });
  }
  group.add(instanced(new THREE.CylinderGeometry(0.07, 0.08, 0.84, 8), lampPoleMat, bollards));

  // ---- planters flanking the entrance
  const planterMat = new THREE.MeshStandardMaterial({ color: '#6b5a45', roughness: 0.9 });
  const bushMat = new THREE.MeshStandardMaterial({ color: '#4c6a42', roughness: 0.95 });
  for (const x of [-3.4, 3.4]) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.6, 1.1), planterMat);
    box.position.set(x, 0.3, HALL.minZ - 2.6);
    box.castShadow = true;
    const bush = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 9), bushMat);
    bush.position.set(x, 0.92, HALL.minZ - 2.6);
    bush.scale.set(1, 0.85, 1);
    bush.castShadow = true;
    group.add(box, bush);
    colliders.push({ minX: x - 0.55, maxX: x + 0.55, minZ: HALL.minZ - 3.15, maxZ: HALL.minZ - 2.05 });
  }

  // ---- parked cars along the kerb: low-poly bodies with a tapered bonnet and
  // tail, a sloped cabin narrower than the body, dark wheel arches, glazing and
  // four wheels on the tarmac. Three shapes, mixed colours.
  const taperBox = (w, h, d, topX, topZ, shiftX = 0) => {
    const g = new THREE.BoxGeometry(w, h, d, 1, 1, 1);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) > 0) {
        pos.setX(i, pos.getX(i) * topX + shiftX);
        pos.setZ(i, pos.getZ(i) * topZ);
      }
    }
    g.computeVertexNormals();
    return g;
  };

  const CARS = [
    { x: -19.5, type: 'saloon', colour: '#8d3b34' },
    { x: -13.5, type: 'hatch', colour: '#d8d3c6' },
    { x: -7.0, type: 'suv', colour: '#2f4a63' },
    { x: 2.0, type: 'saloon', colour: '#3c5a44' },
    { x: 9.5, type: 'hatch', colour: '#b9b2a4' },
    { x: 21.0, type: 'suv', colour: '#5a4a63' },
  ];
  const SHAPE = {
    hatch: { len: 3.7, bodyH: 0.52, bodyY: 0.66, cabLen: 1.95, cabH: 0.6, cabY: 1.2, cabOff: -0.05, track: 0.78 },
    saloon: { len: 4.35, bodyH: 0.54, bodyY: 0.68, cabLen: 2.15, cabH: 0.58, cabY: 1.23, cabOff: -0.28, track: 0.8 },
    suv: { len: 4.4, bodyH: 0.64, bodyY: 0.76, cabLen: 2.6, cabH: 0.68, cabY: 1.42, cabOff: -0.2, track: 0.82 },
  };

  const carBodyMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4, metalness: 0.35 });
  const carGlassMat = new THREE.MeshStandardMaterial({ color: '#26333c', roughness: 0.14, metalness: 0.5 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#2a2a2c', roughness: 0.7 });
  const tyreMat = new THREE.MeshStandardMaterial({ color: '#211f1d', roughness: 0.95 });
  const hubMat = new THREE.MeshStandardMaterial({ color: '#b9bcc0', roughness: 0.35, metalness: 0.7 });
  const headMat = new THREE.MeshStandardMaterial({ color: '#fff6dc', roughness: 0.3, emissive: new THREE.Color('#fff3d0'), emissiveIntensity: 0.3 });
  const tailMat = new THREE.MeshStandardMaterial({ color: '#8f1f18', roughness: 0.4, emissive: new THREE.Color('#5c0f0b'), emissiveIntensity: 0.35 });

  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12).rotateX(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.24, 10).rotateX(Math.PI / 2);

  for (const [type, sh] of Object.entries(SHAPE)) {
    const z = FAR_PAVE_Z + 2.0;
    const bodies = [];
    const cabins = [];
    const glass = [];
    const arches = [];
    const wheels = [];
    const hubs = [];
    const heads = [];
    const tails = [];
    for (const c of CARS.filter((k) => k.type === type)) {
      const col = new THREE.Color(c.colour);
      bodies.push({ x: c.x, y: sh.bodyY, z, sx: 1, sy: 1, sz: 1, colour: col });
      cabins.push({ x: c.x + sh.cabOff, y: sh.cabY, z, sx: 1, sy: 1, sz: 1, colour: col.clone().multiplyScalar(0.95) });
      glass.push({ x: c.x + sh.cabOff - 0.02, y: sh.cabY + 0.03, z, sx: 1, sy: 1, sz: 1, colour: new THREE.Color('#26333c') });
      for (const dx of [-sh.len / 2 + 0.78, sh.len / 2 - 0.9]) {
        for (const dz of [-sh.track, sh.track]) {
          wheels.push({ x: c.x + dx, y: 0.32, z: z + dz });
          hubs.push({ x: c.x + dx, y: 0.32, z: z + dz + (dz > 0 ? 0.02 : -0.02) });
          arches.push({ x: c.x + dx, y: 0.5, z: z + dz * 1.09, sx: 0.98, sy: 0.3, sz: 0.06 });
        }
      }
      for (const dz of [-0.58, 0.58]) {
        heads.push({ x: c.x + sh.len / 2 - 0.02, y: sh.bodyY + 0.06, z: z + dz, sx: 0.08, sy: 0.16, sz: 0.32 });
        tails.push({ x: c.x - sh.len / 2 + 0.02, y: sh.bodyY + 0.06, z: z + dz, sx: 0.08, sy: 0.14, sz: 0.28 });
      }
    }
    group.add(instanced(taperBox(sh.len, sh.bodyH, 1.8, 0.94, 0.93, -0.04), carBodyMat, bodies));
    group.add(instanced(taperBox(sh.cabLen, sh.cabH, 1.56, 0.58, 0.88, -0.12), carBodyMat, cabins));
    group.add(instanced(taperBox(sh.cabLen - 0.2, sh.cabH - 0.14, 1.6, 0.62, 0.9, -0.1), carGlassMat, glass, { shadow: false }));
    group.add(instanced(new THREE.BoxGeometry(1, 1, 1), trimMat, arches, { shadow: false }));
    group.add(instanced(wheelGeo, tyreMat, wheels));
    group.add(instanced(hubGeo, hubMat, hubs, { shadow: false }));
    group.add(instanced(new THREE.BoxGeometry(1, 1, 1), headMat, heads, { shadow: false }));
    group.add(instanced(new THREE.BoxGeometry(1, 1, 1), tailMat, tails, { shadow: false }));
  }

  // ---- beach umbrellas on the sand side
  const poleMat = new THREE.MeshStandardMaterial({ color: '#d8d2c4', roughness: 0.8 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, side: THREE.DoubleSide });
  const umbPoles = [];
  const umbTops = [];
  const umbColours = ['#d9684f', '#e6d9bf', '#4d7f8a', '#d9684f', '#e6d9bf', '#4d7f8a', '#d9684f'];
  for (let i = 0; i < 7; i++) {
    const x = -24 + i * 8;
    const z = BEACH.minZ + 1.4;
    umbPoles.push({ x, y: 1.05, z });
    umbTops.push({ x, y: 2.2, z, colour: new THREE.Color(umbColours[i]) });
  }
  group.add(instanced(new THREE.CylinderGeometry(0.04, 0.05, 2.1, 6), poleMat, umbPoles, { shadow: false }));
  group.add(instanced(new THREE.ConeGeometry(1.5, 0.55, 10, 1, true), canopyMat, umbTops));

  // ---- loungers on the sand, under the umbrellas
  const loungerMat = new THREE.MeshStandardMaterial({ color: '#e9e2d4', roughness: 0.85 });
  const loungerItems = [];
  const backItems = [];
  for (let i = 0; i < 10; i++) {
    const x = -26 + (i % 5) * 8 + (i > 4 ? 1.6 : 0);
    const z = BEACH.minZ + 0.5 + (i > 4 ? 1.4 : 0);
    loungerItems.push({ x, y: 0.32, z });
    backItems.push({ x, y: 0.52, z: z + 0.85, rx: -0.5 });
  }
  group.add(instanced(new THREE.BoxGeometry(0.7, 0.12, 1.9), loungerMat, loungerItems));
  group.add(instanced(new THREE.BoxGeometry(0.7, 0.1, 0.8), loungerMat, backItems));

  scene.add(group);
  return { group, colliders, litMaterials };
}

const cafeTopMat = new THREE.MeshStandardMaterial({ color: '#e6ded0', roughness: 0.5 });
const cafeLegMat = new THREE.MeshStandardMaterial({ color: '#4a4a4c', metalness: 0.5, roughness: 0.4 });
const cafeSeatMat = new THREE.MeshStandardMaterial({ color: '#8d5a3b', roughness: 0.8 });
