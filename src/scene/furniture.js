import * as THREE from 'three';
import { menuCardTexture } from '../ui/menu.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TABLES } from '../data/tables.js';
import { marbleTexture, woodTexture } from './textures.js';

/**
 * Tables, chairs and place settings. All procedural.
 * Repeated small parts are merged per table so a 20-table room stays light.
 */

const materials = {};

function mats() {
  if (materials.ready) return materials;
  const woodTex = woodTexture(1, 1);
  materials.walnut = new THREE.MeshStandardMaterial({ map: woodTex, color: '#6a4630', roughness: 0.55 });
  materials.walnutDark = new THREE.MeshStandardMaterial({ map: woodTex, color: '#4c3122', roughness: 0.6 });
  materials.marble = new THREE.MeshStandardMaterial({ map: marbleTexture(1), color: '#efe9df', roughness: 0.32 });
  materials.rattan = new THREE.MeshStandardMaterial({ color: '#c9a469', roughness: 0.85 });
  materials.velvetOlive = new THREE.MeshStandardMaterial({ color: '#5d6640', roughness: 0.98 });
  materials.velvetRust = new THREE.MeshStandardMaterial({ color: '#8a4331', roughness: 0.98 });
  materials.leather = new THREE.MeshStandardMaterial({ color: '#6d4a33', roughness: 0.7 });
  materials.brass = new THREE.MeshStandardMaterial({ color: '#c9a24a', metalness: 0.92, roughness: 0.26 });
  materials.ceramic = new THREE.MeshStandardMaterial({ color: '#f4efe6', roughness: 0.35 });
  materials.steel = new THREE.MeshStandardMaterial({ color: '#c8ccd0', metalness: 0.85, roughness: 0.3 });
  materials.glassware = new THREE.MeshPhysicalMaterial({
    color: '#eaf4f7', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.32,
  });
  materials.lampShade = new THREE.MeshStandardMaterial({
    color: '#f7e6c8', emissive: new THREE.Color('#ffc978'), emissiveIntensity: 0.25, roughness: 0.85,
    side: THREE.DoubleSide,
  });
  materials.ready = true;
  return materials;
}

function box(w, h, d, x, y, z, ry = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return g;
}

/** Cane-back dining chair geometry, merged wood parts + rattan panel. */
function chairGeometry() {
  const parts = [
    box(0.05, 0.46, 0.05, -0.2, 0.23, -0.2),
    box(0.05, 0.46, 0.05, 0.2, 0.23, -0.2),
    box(0.05, 0.46, 0.05, -0.2, 0.23, 0.2),
    box(0.05, 0.46, 0.05, 0.2, 0.23, 0.2),
    box(0.48, 0.05, 0.48, 0, 0.47, 0),
    box(0.05, 0.52, 0.05, -0.2, 0.72, -0.22),
    box(0.05, 0.52, 0.05, 0.2, 0.72, -0.22),
    box(0.45, 0.05, 0.04, 0, 0.95, -0.22),
  ];
  const caneParts = [box(0.4, 0.34, 0.02, 0, 0.72, -0.22)];
  return { wood: mergeGeometries(parts, false), cane: mergeGeometries(caneParts, false) };
}

/** Tub chair for the window tables. */
function tubGeometry() {
  const parts = [
    box(0.05, 0.42, 0.05, -0.26, 0.21, -0.24),
    box(0.05, 0.42, 0.05, 0.26, 0.21, -0.24),
    box(0.05, 0.42, 0.05, -0.26, 0.21, 0.24),
    box(0.05, 0.42, 0.05, 0.26, 0.21, 0.24),
    box(0.6, 0.06, 0.6, 0, 0.45, 0),
    box(0.6, 0.55, 0.08, 0, 0.7, -0.26),
    box(0.08, 0.34, 0.6, -0.28, 0.6, 0),
    box(0.08, 0.34, 0.6, 0.28, 0.6, 0),
  ];
  return mergeGeometries(parts, false);
}

/** Low cane-back armchair for the lounge. */
function armchairGeometry() {
  const parts = [
    box(0.05, 0.36, 0.05, -0.28, 0.18, -0.26),
    box(0.05, 0.36, 0.05, 0.28, 0.18, -0.26),
    box(0.05, 0.36, 0.05, -0.28, 0.18, 0.26),
    box(0.05, 0.36, 0.05, 0.28, 0.18, 0.26),
    box(0.66, 0.08, 0.62, 0, 0.4, 0),
    box(0.05, 0.5, 0.05, -0.28, 0.65, -0.28),
    box(0.05, 0.5, 0.05, 0.28, 0.65, -0.28),
    box(0.62, 0.05, 0.04, 0, 0.85, -0.28),
    box(0.06, 0.26, 0.6, -0.3, 0.52, 0),
    box(0.06, 0.26, 0.6, 0.3, 0.52, 0),
  ];
  return mergeGeometries(parts, false);
}

function seatCushion(w, d, y, material) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.09, d), material);
  m.position.set(0, y, 0);
  m.castShadow = true;
  return m;
}

/** Place settings for `count` seats around a table of radius r at height topY. */
function placeSettings(count, r, topY) {
  const M = mats();
  const plateParts = [];
  const steelParts = [];
  const glassParts = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.PI / 4;
    const px = Math.cos(a) * (r - 0.22);
    const pz = Math.sin(a) * (r - 0.22);
    const plate = new THREE.CylinderGeometry(0.13, 0.13, 0.014, 20);
    plate.translate(px, topY + 0.008, pz);
    plateParts.push(plate);
    const fork = box(0.014, 0.008, 0.17, px - 0.19, topY + 0.006, pz, a);
    const knife = box(0.014, 0.008, 0.19, px + 0.19, topY + 0.006, pz, a);
    steelParts.push(fork, knife);
    const glass = new THREE.CylinderGeometry(0.032, 0.026, 0.11, 12);
    glass.translate(px + Math.cos(a) * 0.1, topY + 0.06, pz + Math.sin(a) * 0.1);
    glassParts.push(glass);
  }
  const g = new THREE.Group();
  const plates = new THREE.Mesh(mergeGeometries(plateParts, false), M.ceramic);
  const steel = new THREE.Mesh(mergeGeometries(steelParts, false), M.steel);
  const glasses = new THREE.Mesh(mergeGeometries(glassParts, false), M.glassware);
  plates.castShadow = true;
  g.add(plates, steel, glasses);
  return g;
}

/** Small flower-shade lamp that sits on every table. */
function tableLamp(x, y, z) {
  const M = mats();
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.03, 12), M.brass);
  base.position.set(0, 0.015, 0);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.24, 8), M.brass);
  stem.position.set(0, 0.15, 0);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.16, 16, 1, true), M.lampShade);
  shade.position.set(0, 0.32, 0);
  g.add(base, stem, shade);
  g.position.set(x, y, z);
  return g;
}

function roundTableTop(radius) {
  const M = mats();
  const top = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.06, 36), M.marble);
  top.castShadow = true;
  top.receiveShadow = true;
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.68, 16), M.walnutDark);
  pedestal.position.y = -0.36;
  pedestal.castShadow = true;
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.05, 24), M.walnutDark);
  foot.position.y = -0.72;
  foot.receiveShadow = true;
  const g = new THREE.Group();
  g.add(top, pedestal, foot);
  return { group: g, top };
}


/**
 * A seated guest, built in chair-local space: the chair's +z faces the table,
 * so legs extend toward +z. Body parts are merged per person to keep draw calls low.
 */
const CLOTHES = ['#3f4a63', '#6b3f3a', '#46584a', '#5b4a6b', '#7a6448', '#37474f'];
const SKINS = ['#c99b73', '#b98a63', '#d9ac85', '#a8764f'];
const HAIRS = ['#2b2119', '#3d2a1c', '#1d1712'];

function personGeometry() {
  const parts = [
    box(0.34, 0.5, 0.26, 0, 0.84, 0.0),           // torso
    box(0.4, 0.1, 0.22, 0, 1.06, 0.0),            // shoulders
    box(0.3, 0.13, 0.34, 0, 0.57, 0.14),          // thighs
    box(0.24, 0.36, 0.12, 0, 0.3, 0.3),           // shins
    box(0.2, 0.07, 0.2, 0, 0.035, 0.36),          // feet
    box(0.09, 0.3, 0.09, -0.2, 0.9, 0.05),        // upper arms
    box(0.09, 0.3, 0.09, 0.2, 0.9, 0.05),
    box(0.08, 0.26, 0.08, -0.21, 0.66, 0.16),     // forearms
    box(0.08, 0.26, 0.08, 0.21, 0.66, 0.16),
  ];
  return mergeGeometries(parts, false);
}

function makeGuest(seed) {
  const M = mats();
  const g = new THREE.Group();
  const clothes = new THREE.MeshStandardMaterial({
    color: CLOTHES[seed % CLOTHES.length], roughness: 0.9,
  });
  const skin = new THREE.MeshStandardMaterial({ color: SKINS[seed % SKINS.length], roughness: 0.75 });
  const hair = new THREE.MeshStandardMaterial({ color: HAIRS[seed % HAIRS.length], roughness: 0.9 });

  const body = new THREE.Mesh(personGeometry(), clothes);
  body.castShadow = true;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 10), skin);
  head.position.set(0, 1.24, 0.01);
  head.castShadow = true;
  const hairMesh = new THREE.Mesh(new THREE.SphereGeometry(0.118, 14, 10), hair);
  hairMesh.position.set(0, 1.275, -0.025);
  hairMesh.scale.set(1, 0.72, 1);
  hairMesh.castShadow = true;
  g.add(body, head, hairMesh);
  // small variation so a row of guests does not look cloned
  g.rotation.y = (seed % 5 - 2) * 0.07;
  g.rotation.x = ((seed % 3) - 1) * 0.02;
  return g;
}

export function createFurniture(scene) {
  const M = mats();
  const group = new THREE.Group();
  group.name = 'furniture';
  const hits = [];
  const colliders = [];
  const lamps = [];

  const chairGeo = chairGeometry();
  const tubGeo = tubGeometry();
  const armGeo = armchairGeometry();
  const cardTex = menuCardTexture(THREE);
  const cardMat = new THREE.MeshStandardMaterial({ map: cardTex, roughness: 0.75, side: THREE.DoubleSide });
  const cardGeo = new THREE.PlaneGeometry(0.13, 0.17);

  for (const table of TABLES) {
    const tg = new THREE.Group();
    tg.position.set(table.x, 0, table.z);
    const isLounge = table.zone === 'lounge';
    const radius = table.seats >= 6 ? 0.95 : table.seats >= 4 ? 0.8 : 0.62;
    const topY = isLounge ? 0.52 : 0.75;

    const { group: topGroup, top } = roundTableTop(radius);
    topGroup.position.y = topY;
    top.userData.tableId = table.id;
    tg.add(topGroup);
    hits.push(top);

    tg.add(placeSettings(table.seats, radius, topY));
    tg.add(tableLamp(0, topY + 0.03, 0));

    // a small menu stand on the table, angled so a guest can read it
    const card = new THREE.Mesh(cardGeo, cardMat);
    card.position.set(radius * 0.42, topY + 0.085, radius * 0.30);
    card.rotation.set(-1.28, Math.atan2(radius * 0.42, radius * 0.30) + Math.PI, 0);
    card.castShadow = true;
    card.userData.tableId = table.id;
    card.userData.menu = true;
    tg.add(card);
    hits.push(card);

    // chairs around the table
    for (let i = 0; i < table.seats; i++) {
      const a = (i / table.seats) * Math.PI * 2 + Math.PI / 4;
      const dist = radius + 0.52;
      const cx = Math.cos(a) * dist;
      const cz = Math.sin(a) * dist;
      let chair;
      if (table.zone === 'window') {
        chair = new THREE.Group();
        const wood = new THREE.Mesh(tubGeo, M.walnutDark);
        wood.castShadow = true;
        chair.add(wood, seatCushion(0.54, 0.54, 0.5, M.velvetRust));
      } else if (isLounge) {
        chair = new THREE.Group();
        const wood = new THREE.Mesh(armGeo, M.rattan);
        wood.castShadow = true;
        chair.add(wood, seatCushion(0.6, 0.56, 0.45, M.velvetOlive));
      } else {
        chair = new THREE.Group();
        const wood = new THREE.Mesh(chairGeo.wood, M.walnut);
        const cane = new THREE.Mesh(chairGeo.cane, M.rattan);
        wood.castShadow = true;
        chair.add(wood, cane, seatCushion(0.44, 0.44, 0.5, M.velvetRust));
      }
      chair.position.set(cx, 0, cz);
      chair.rotation.y = Math.atan2(-cx, -cz);
      chair.traverse((o) => { if (o.isMesh) { o.userData.tableId = table.id; o.userData.seat = i + 1; } });
      tg.add(chair);
      hits.push(...chair.children.filter((c) => c.isMesh));
    }

    // an occupied table shows guests sitting at it instead of a "reserved" label
    if (!table.available) {
      const seatedCount = Math.max(1, table.seats - 1);
      const seatAngles = [];
      for (let i = 0; i < table.seats; i++) {
        seatAngles.push((i / table.seats) * Math.PI * 2 + Math.PI / 4);
      }
      const chosen = [];
      for (let step = 0; chosen.length < seatedCount && step < table.seats * 2; step++) {
        const idx = (step * 2) % table.seats;
        if (!chosen.includes(idx)) chosen.push(idx);
        if (chosen.length < seatedCount && !chosen.includes((idx + 1) % table.seats)) chosen.push((idx + 1) % table.seats);
      }
      chosen.slice(0, seatedCount).forEach((idx, k) => {
        const a = seatAngles[idx];
        const dist = radius + 0.52;
        const gx = Math.cos(a) * dist;
        const gz = Math.sin(a) * dist;
        const guest = makeGuest(k + table.id.charCodeAt(0));
        guest.position.set(gx, 0, gz);
        guest.rotation.y = Math.atan2(-gx, -gz);
        guest.traverse((o) => { if (o.isMesh) { o.userData.tableId = table.id; hits.push(o); } });
        tg.add(guest);
      });
    }

    group.add(tg);
    const blockR = radius + 0.62;
    colliders.push({
      minX: table.x - blockR, maxX: table.x + blockR,
      minZ: table.z - blockR, maxZ: table.z + blockR,
    });
  }

  // brass bar stools along the counter
  for (let i = 0; i < 4; i++) {
    const x = -10.6 + i * 1.5;
    const z = -5.7;
    const stool = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 20), M.leather);
    seat.position.y = 0.72;
    seat.castShadow = true;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.72, 10), M.brass);
    leg.position.y = 0.36;
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.03, 16), M.brass);
    foot.position.y = 0.015;
    stool.add(seat, leg, foot);
    stool.position.set(x, 0, z);
    group.add(stool);
    colliders.push({ minX: x - 0.25, maxX: x + 0.25, minZ: z - 0.25, maxZ: z + 0.25 });
  }

  scene.add(group);
  return { group, hits, colliders, lamps, lampShadeMaterial: M.lampShade };
}
