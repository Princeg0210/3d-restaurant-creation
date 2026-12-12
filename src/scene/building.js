import * as THREE from 'three';
import { HALL, BAR, WALL_THICKNESS } from '../data/layout.js';
import { flagstoneTexture, plasterTexture, woodTexture, marbleTexture } from './textures.js';

/** Sign board texture: the restaurant name in serif lettering. */
function signTexture(text) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2f2018';
  ctx.fillRect(0, 0, c.width, c.height);
  const g = ctx.createLinearGradient(0, 0, 0, c.height);
  g.addColorStop(0, '#3b281d'); g.addColorStop(0.5, '#4a3226'); g.addColorStop(1, '#33231a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = 'rgba(198,164,104,0.85)';
  ctx.lineWidth = 6;
  ctx.strokeRect(22, 22, c.width - 44, c.height - 44);
  ctx.fillStyle = '#f2e2c0';
  ctx.font = '600 118px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, c.width / 2, c.height / 2 - 6);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function niche(x, z, rotationY, width, height, depth, material) {
  const shape = new THREE.Shape();
  const w = width / 2;
  shape.moveTo(-w, 0);
  shape.lineTo(w, 0);
  shape.lineTo(w, height - w);
  shape.absarc(0, height - w, w, 0, Math.PI, false);
  shape.lineTo(-w, 0);
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 16 });
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(x, 0.05, z);
  mesh.rotation.y = rotationY;
  mesh.receiveShadow = true;
  return mesh;
}

export function createBuilding(scene) {
  const group = new THREE.Group();
  group.name = 'building';
  const colliders = [];
  const lampMaterials = [];

  const floorTex = flagstoneTexture(14);
  const wallTex = plasterTexture(3, 1.5);
  const woodTex = woodTexture(2, 1);
  const marbleTex = marbleTexture(1);

  // ---- floor
  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.82, metalness: 0.02 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(HALL.maxX - HALL.minX, HALL.maxZ - HALL.minZ), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  floor.name = 'floor';
  group.add(floor);

  // ---- walls
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.94, metalness: 0 });
  const wallH = HALL.height;
  const addWall = (w, d, x, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), wallMat);
    m.position.set(x, wallH / 2, z);
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
    colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
    return m;
  };

  const t = WALL_THICKNESS;
  const gap = 1.5; // entrance half-width
  // back wall (street side) with entrance gap
  addWall(gap - HALL.minX, t, (HALL.minX + -gap) / 2, HALL.minZ - t / 2);
  addWall(HALL.maxX - gap, t, (gap + HALL.maxX) / 2, HALL.minZ - t / 2);
  // side walls
  addWall(t, HALL.maxZ - HALL.minZ + 2 * t, HALL.minX - t / 2, 0);
  addWall(t, HALL.maxZ - HALL.minZ + 2 * t, HALL.maxX + t / 2, 0);

  // ---- sea-side glass wall with a central opening to the terrace
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#cfe3ea', roughness: 0.06, metalness: 0, transmission: 0.0,
    transparent: true, opacity: 0.16, side: THREE.DoubleSide,
  });
  const frameMat = new THREE.MeshStandardMaterial({ map: woodTex, color: '#7a5638', roughness: 0.6 });
  const glassH = 3.5;
  const panels = [[HALL.minX, -4], [-4, -gap], [gap, 4], [4, HALL.maxX]];
  for (const [x0, x1] of panels) {
    const w = x1 - x0;
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.12, glassH), glassMat);
    glass.position.set((x0 + x1) / 2, glassH / 2 + 0.1, HALL.maxZ);
    group.add(glass);
    colliders.push({ minX: x0, maxX: x1, minZ: HALL.maxZ - 0.12, maxZ: HALL.maxZ + 0.12 });
  }
  // mullions
  for (const x of [HALL.minX, -8, -4, -gap, gap, 4, 8, HALL.maxX]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, glassH + 0.2, 0.2), frameMat);
    post.position.set(x, (glassH + 0.2) / 2, HALL.maxZ);
    post.castShadow = true;
    group.add(post);
  }
  // header + sill
  const header = new THREE.Mesh(new THREE.BoxGeometry(HALL.maxX - HALL.minX, wallH - glassH - 0.1, 0.24), frameMat);
  header.position.set(0, glassH + 0.1 + (wallH - glassH - 0.1) / 2, HALL.maxZ);
  group.add(header);

  // ---- carved walnut jali screens in front of two glass panels
  const jaliMat = new THREE.MeshStandardMaterial({ map: woodTex, color: '#8a6240', roughness: 0.62 });
  for (const cx of [-10.6, 10.6]) {
    for (let i = 0; i < 7; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.4, 0.07), jaliMat);
      slat.position.set(cx - 0.9 + i * 0.3, 1.3, HALL.maxZ - 0.45);
      slat.castShadow = true;
      group.add(slat);
    }
  }

  // ---- ceiling: walnut beams + reed slats
  const beamMat = new THREE.MeshStandardMaterial({ map: woodTex, color: '#5d3f2c', roughness: 0.7 });
  const beamGeo = new THREE.BoxGeometry(HALL.maxX - HALL.minX, 0.32, 0.26);
  for (let z = HALL.minZ; z <= HALL.maxZ; z += 2) {
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(0, HALL.height - 0.16, z);
    beam.castShadow = true;
    group.add(beam);
  }
  const slatMat = new THREE.MeshStandardMaterial({ color: '#d3bd93', roughness: 0.9 });
  const slatCount = 70;
  const slats = new THREE.InstancedMesh(new THREE.BoxGeometry(HALL.maxX - HALL.minX, 0.05, 0.07), slatMat, slatCount);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < slatCount; i++) {
    const z = HALL.minZ + 0.12 + (i / slatCount) * (HALL.maxZ - HALL.minZ - 0.24);
    m4.makeTranslation(0, HALL.height - 0.02, z);
    slats.setMatrixAt(i, m4);
  }
  slats.castShadow = false;
  group.add(slats);

  // ceiling slab so the sky does not show through the slats
  const slab = new THREE.Mesh(
    new THREE.PlaneGeometry(HALL.maxX - HALL.minX, HALL.maxZ - HALL.minZ),
    new THREE.MeshStandardMaterial({ color: '#7a6248', roughness: 1 })
  );
  slab.rotation.x = Math.PI / 2;
  slab.position.set(0, HALL.height + 0.05, 0);
  group.add(slab);

  // ---- arched niches along the back wall
  const nicheMat = new THREE.MeshStandardMaterial({ color: '#cdbfa8', roughness: 0.9 });
  for (const x of [-9.5, -6.5, 6.5, 9.5]) {
    group.add(niche(x, HALL.minZ + 0.02, 0, 1.6, 2.2, 0.14, nicheMat));
  }

  // ---- entrance canopy + name board (street side)
  const canopyMat = new THREE.MeshStandardMaterial({ map: woodTex, color: '#5a3d2b', roughness: 0.65 });
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(6, 0.22, 2.6), canopyMat);
  canopy.position.set(0, 2.78, HALL.minZ - 1.4);
  canopy.castShadow = true;
  group.add(canopy);
  const stripMat = new THREE.MeshStandardMaterial({ color: '#fff0cf', emissive: new THREE.Color('#ffcf8a'), emissiveIntensity: 1.2 });
  lampMaterials.push(stripMat);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.06, 0.1), stripMat);
  strip.position.set(0, 2.65, HALL.minZ - 0.25);
  group.add(strip);
  const soffit = new THREE.Mesh(
    new THREE.PlaneGeometry(5.9, 2.5),
    new THREE.MeshStandardMaterial({ color: '#cbb28c', roughness: 0.9 })
  );
  soffit.rotation.x = Math.PI / 2;
  soffit.position.set(0, 2.66, HALL.minZ - 1.4);
  group.add(soffit);
  for (const x of [-2.7, 2.7]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.78, 0.16), canopyMat);
    post.position.set(x, 1.39, HALL.minZ - 2.5);
    post.castShadow = true;
    group.add(post);
    colliders.push({ minX: x - 0.14, maxX: x + 0.14, minZ: HALL.minZ - 2.64, maxZ: HALL.minZ - 2.36 });
  }

  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(5.0, 1.1),
    new THREE.MeshStandardMaterial({ map: signTexture('The Terrace'), roughness: 0.55 })
  );
  board.position.set(0, 3.68, HALL.minZ - t - 0.02);
  board.rotation.y = Math.PI;
  group.add(board);

  // ---- bar counter, back bar and stools
  const barTex = woodTexture(3, 1);
  const barMat = new THREE.MeshStandardMaterial({ map: barTex, color: '#6b4832', roughness: 0.55 });
  const barTopMat = new THREE.MeshStandardMaterial({ map: marbleTex, color: '#e9e2d6', roughness: 0.3 });
  const barW = BAR.maxX - BAR.minX, barD = BAR.maxZ - BAR.minZ;
  const barBody = new THREE.Mesh(new THREE.BoxGeometry(barW, 1.08, barD), barMat);
  barBody.position.set((BAR.minX + BAR.maxX) / 2, 0.54, (BAR.minZ + BAR.maxZ) / 2);
  barBody.castShadow = true; barBody.receiveShadow = true;
  group.add(barBody);
  const barTop = new THREE.Mesh(new THREE.BoxGeometry(barW + 0.2, 0.08, barD + 0.24), barTopMat);
  barTop.position.set((BAR.minX + BAR.maxX) / 2, 1.12, (BAR.minZ + BAR.maxZ) / 2);
  barTop.castShadow = true;
  group.add(barTop);
  colliders.push({ minX: BAR.minX, maxX: BAR.maxX, minZ: BAR.minZ, maxZ: BAR.maxZ });
  // brass foot rail
  const brassMat = new THREE.MeshStandardMaterial({ color: '#c9a24a', metalness: 0.9, roughness: 0.28 });
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, barW, 10), brassMat);
  rail.rotation.z = Math.PI / 2;
  rail.position.set((BAR.minX + BAR.maxX) / 2, 0.28, BAR.maxZ + 0.22);
  group.add(rail);

  // back bar with lit arched niches holding bottles
  const backBar = new THREE.Mesh(new THREE.BoxGeometry(barW, 2.4, 0.35), barMat);
  backBar.position.set((BAR.minX + BAR.maxX) / 2, 1.2, BAR.minZ - 0.35);
  backBar.castShadow = true;
  group.add(backBar);
  const nicheGlowMat = new THREE.MeshStandardMaterial({
    color: '#f6d9a5', emissive: new THREE.Color('#ffb861'), emissiveIntensity: 1.6, roughness: 0.9,
  });
  lampMaterials.push(nicheGlowMat);
  for (let i = 0; i < 4; i++) {
    const x = BAR.minX + 0.9 + i * 1.5;
    group.add(niche(x, BAR.minZ - 0.17, 0, 1.0, 1.7, 0.06, nicheGlowMat));
    for (let b = 0; b < 5; b++) {
      const h = 0.22 + Math.random() * 0.14;
      const bottle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.045, h, 8),
        new THREE.MeshStandardMaterial({
          color: ['#5d3b1e', '#7a6a3a', '#2f4a3a', '#6b2b2b'][b % 4],
          roughness: 0.25, metalness: 0.1,
        })
      );
      bottle.position.set(x - 0.36 + b * 0.18, 1.28 + h / 2, BAR.minZ - 0.42);
      group.add(bottle);
    }
  }

  // banquette along the west wall (rust velvet)
  const velvetMat = new THREE.MeshStandardMaterial({ color: '#7d3b2e', roughness: 0.95 });
  const banquette = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.95, 7.0), velvetMat);
  banquette.position.set(HALL.minX + 0.45, 0.48, 2.2);
  banquette.castShadow = true; banquette.receiveShadow = true;
  group.add(banquette);
  colliders.push({ minX: HALL.minX, maxX: HALL.minX + 0.9, minZ: -1.3, maxZ: 5.7 });
  const banquetteBack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.35, 7.0), velvetMat);
  banquetteBack.position.set(HALL.minX + 0.12, 1.05, 2.2);
  group.add(banquetteBack);

  // potted olive trees either side of the entrance, and along the glass
  const potMat = new THREE.MeshStandardMaterial({ color: '#a8663f', roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#5f7a4a', roughness: 0.85 });
  const plantSpots = [[-2.6, -7.0], [2.6, -7.0], [-11.2, 6.4], [11.2, 6.4], [11.2, -7.0]];
  for (const [px, pz] of plantSpots) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.32, 0.7, 16), potMat);
    pot.position.set(px, 0.35, pz);
    pot.castShadow = true; pot.receiveShadow = true;
    group.add(pot);
    for (let i = 0; i < 4; i++) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.42 + Math.random() * 0.18, 10, 8), leafMat);
      leaf.position.set(px + (Math.random() - 0.5) * 0.5, 1.05 + Math.random() * 0.65, pz + (Math.random() - 0.5) * 0.5);
      leaf.scale.y = 0.8;
      leaf.castShadow = true;
      group.add(leaf);
    }
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.9, 8),
      new THREE.MeshStandardMaterial({ color: '#5a4632', roughness: 1 }));
    trunk.position.set(px, 1.0, pz);
    group.add(trunk);
    colliders.push({ minX: px - 0.45, maxX: px + 0.45, minZ: pz - 0.45, maxZ: pz + 0.45 });
  }

  // ---- facade detail: stone plinth and two warm-lit windows
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(HALL.maxX - HALL.minX + 0.6, 0.55, 0.08),
    new THREE.MeshStandardMaterial({ color: '#8a8074', roughness: 0.9 })
  );
  plinth.position.set(0, 0.275, HALL.minZ - t - 0.02);
  group.add(plinth);

  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: '#f6e3c2', emissive: new THREE.Color('#ffd9a0'), emissiveIntensity: 0.5, roughness: 0.4,
  });
  lampMaterials.push(windowGlowMat);
  for (const wx of [-6.4, 6.4]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.3, 0.14), canopyMat);
    frame.position.set(wx, 2.05, HALL.minZ - t - 0.07);
    frame.castShadow = true;
    group.add(frame);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(2.14, 1.94), windowGlowMat);
    pane.position.set(wx, 2.05, HALL.minZ - t - 0.15);
    pane.rotation.y = Math.PI;
    group.add(pane);
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.94, 0.05), canopyMat);
    mullion.position.set(wx, 2.05, HALL.minZ - t - 0.16);
    group.add(mullion);
  }

  // ---- promenade and street lamps outside the entrance
  const promenade = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 5.4),
    new THREE.MeshStandardMaterial({ color: '#8a8478', roughness: 0.92 })
  );
  promenade.rotation.x = -Math.PI / 2;
  promenade.position.set(0, 0.01, HALL.minZ - 2.9);
  promenade.receiveShadow = true;
  group.add(promenade);

  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 7),
    new THREE.MeshStandardMaterial({ color: '#5c5c60', roughness: 0.95 })
  );
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.005, HALL.minZ - 9.5);
  road.receiveShadow = true;
  group.add(road);
  const kerb = new THREE.Mesh(
    new THREE.BoxGeometry(120, 0.14, 0.3),
    new THREE.MeshStandardMaterial({ color: '#b4ada2', roughness: 0.9 })
  );
  kerb.position.set(0, 0.07, HALL.minZ - 5.9);
  group.add(kerb);

  const lampPostMat = new THREE.MeshStandardMaterial({ color: '#3b3630', roughness: 0.7, metalness: 0.3 });
  const lampGlobeMat = new THREE.MeshStandardMaterial({
    color: '#fff3d6', emissive: new THREE.Color('#ffd79a'), emissiveIntensity: 0.6, roughness: 0.6,
  });
  lampMaterials.push(lampGlobeMat);
  for (const lx of [-14.5, 14.5]) {
    const lz = HALL.minZ - 4.6;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 4.2, 10), lampPostMat);
    pole.position.set(lx, 2.1, lz);
    pole.castShadow = true;
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), lampGlobeMat);
    globe.position.set(lx, 4.3, lz);
    group.add(pole, globe);
    colliders.push({ minX: lx - 0.15, maxX: lx + 0.15, minZ: lz - 0.15, maxZ: lz + 0.15 });
  }

  scene.add(group);
  return { group, colliders, lampMaterials };
}
