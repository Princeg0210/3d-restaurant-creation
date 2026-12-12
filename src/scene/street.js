import * as THREE from 'three';
import { HALL, BEACH } from '../data/layout.js';

/**
 * The street side: hotel towers with lit windows, cafés with striped awnings,
 * palms along the promenade, loungers on the sand.
 * Everything is procedural and either instanced or merged to keep draw calls low.
 */

function facadeTexture(seed = 1) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2b2b30';
  ctx.fillRect(0, 0, 256, 512);
  const cols = 6, rows = 14;
  const cw = 256 / cols, ch = 512 / rows;
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < cols; k++) {
      const lit = ((r * 7 + k * 13 + seed * 5) % 5) > 1;
      ctx.fillStyle = lit ? (seed % 2 ? '#ffcf8e' : '#ffe0ad') : '#3a3a42';
      ctx.fillRect(k * cw + cw * 0.18, r * ch + ch * 0.22, cw * 0.64, ch * 0.5);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function awningTexture(colourA, colourB) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const ctx = c.getContext('2d');
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? colourA : colourB;
    ctx.fillRect(i * 16, 0, 16, 64);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createStreet(scene) {
  const group = new THREE.Group();
  group.name = 'street';
  const colliders = [];
  const litMaterials = [];

  // ---- hotel towers behind the road
  const towers = [
    { x: -52, z: -52, w: 14, h: 38, seed: 1 },
    { x: -33, z: -56, w: 12, h: 30, seed: 2 },
    { x: -14, z: -54, w: 13, h: 44, seed: 3 },
    { x: 6, z: -58, w: 12, h: 34, seed: 4 },
    { x: 26, z: -54, w: 14, h: 40, seed: 5 },
    { x: 46, z: -57, w: 12, h: 28, seed: 2 },
    { x: 66, z: -55, w: 13, h: 36, seed: 1 },
  ];
  for (const t of towers) {
    const tex = facadeTexture(t.seed);
    tex.repeat.set(Math.max(1, Math.round(t.w / 6)), Math.max(1, Math.round(t.h / 12)));
    const mat = new THREE.MeshStandardMaterial({
      map: tex, color: '#9a9aa2', roughness: 0.85, metalness: 0.05,
      emissive: new THREE.Color('#ffcf8e'), emissiveMap: tex, emissiveIntensity: 0.35,
    });
    litMaterials.push(mat);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, t.w * 0.7), mat);
    mesh.position.set(t.x, t.h / 2, t.z);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    group.add(mesh);
    colliders.push({
      minX: t.x - t.w / 2, maxX: t.x + t.w / 2,
      minZ: t.z - t.w * 0.35, maxZ: t.z + t.w * 0.35,
    });
  }

  // ---- cafés with striped awnings and glowing shopfronts, along the promenade
  const cafeSpots = [
    { x: -17, z: -13.6, a: '#d9c6a3', b: '#8d5a3b' },
    { x: 17, z: -13.6, a: '#cfd8cf', b: '#3f6b52' },
  ];
  for (const cafe of cafeSpots) {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(9, 3.6, 5),
      new THREE.MeshStandardMaterial({ color: '#c8bda8', roughness: 0.9 })
    );
    body.position.set(cafe.x, 1.8, cafe.z - 2.4);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);
    colliders.push({ minX: cafe.x - 4.5, maxX: cafe.x + 4.5, minZ: cafe.z - 4.9, maxZ: cafe.z + 0.1 });

    const shopMat = new THREE.MeshStandardMaterial({
      color: '#ffe6b8', emissive: new THREE.Color('#ffc37a'), emissiveIntensity: 0.9, roughness: 0.5,
    });
    litMaterials.push(shopMat);
    const shop = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 2.1), shopMat);
    shop.position.set(cafe.x, 1.35, cafe.z + 0.11);
    group.add(shop);

    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(9.4, 0.1, 1.9),
      new THREE.MeshStandardMaterial({ map: awningTexture(cafe.a, cafe.b), roughness: 0.9 })
    );
    awning.position.set(cafe.x, 2.85, cafe.z + 1.0);
    awning.rotation.x = -0.12;
    awning.castShadow = true;
    group.add(awning);

    // two bistro tables with chairs under the awning
    for (const dx of [-2.4, 2.4]) {
      const top = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.42, 0.05, 16),
        new THREE.MeshStandardMaterial({ color: '#e6ded0', roughness: 0.5 })
      );
      top.position.set(cafe.x + dx, 0.74, cafe.z + 1.1);
      top.castShadow = true;
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.05, 0.72, 8),
        new THREE.MeshStandardMaterial({ color: '#4a4a4c', metalness: 0.5, roughness: 0.4 })
      );
      leg.position.set(cafe.x + dx, 0.36, cafe.z + 1.1);
      group.add(top, leg);
      for (const side of [-1, 1]) {
        const chair = new THREE.Mesh(
          new THREE.BoxGeometry(0.42, 0.05, 0.42),
          new THREE.MeshStandardMaterial({ color: '#8d5a3b', roughness: 0.8 })
        );
        chair.position.set(cafe.x + dx + side * 0.62, 0.45, cafe.z + 1.1);
        chair.castShadow = true;
        const back = new THREE.Mesh(
          new THREE.BoxGeometry(0.05, 0.42, 0.42),
          new THREE.MeshStandardMaterial({ color: '#8d5a3b', roughness: 0.8 })
        );
        back.position.set(cafe.x + dx + side * 0.82, 0.68, cafe.z + 1.1);
        group.add(chair, back);
      }
    }
  }

  // ---- palms along the promenade (instanced trunk + fronds)
  const palmSpots = [-13.5, -9.5, 9.5, 13.5].map((x) => ({ x, z: HALL.minZ - 6.2 }));
  const trunkGeo = new THREE.CylinderGeometry(0.1, 0.16, 4.6, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#7d6a52', roughness: 0.95 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, palmSpots.length);
  const frondGeo = new THREE.ConeGeometry(1.5, 0.5, 7, 1, true);
  const frondMat = new THREE.MeshStandardMaterial({ color: '#4e6b3f', roughness: 0.9, side: THREE.DoubleSide });
  const fronds = new THREE.InstancedMesh(frondGeo, frondMat, palmSpots.length * 2);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  palmSpots.forEach((p, i) => {
    m.makeTranslation(p.x, 2.3, p.z);
    trunks.setMatrixAt(i, m);
    q.setFromEuler(new THREE.Euler(0, i, 0));
    m.compose(new THREE.Vector3(p.x, 4.5, p.z), q, new THREE.Vector3(1, 1, 1));
    fronds.setMatrixAt(i * 2, m);
    q.setFromEuler(new THREE.Euler(0.25, i * 1.7, 0.2));
    m.compose(new THREE.Vector3(p.x, 4.85, p.z), q, new THREE.Vector3(0.7, 1.6, 0.7));
    fronds.setMatrixAt(i * 2 + 1, m);
    colliders.push({ minX: p.x - 0.22, maxX: p.x + 0.22, minZ: p.z - 0.22, maxZ: p.z + 0.22 });
  });
  trunks.castShadow = true;
  fronds.castShadow = true;
  group.add(trunks, fronds);

  // ---- loungers on the sand
  const loungerMat = new THREE.MeshStandardMaterial({ color: '#e9e2d4', roughness: 0.85 });
  const loungerGeo = new THREE.BoxGeometry(0.7, 0.12, 1.9);
  const backGeo = new THREE.BoxGeometry(0.7, 0.1, 0.8);
  const loungers = new THREE.InstancedMesh(loungerGeo, loungerMat, 10);
  const backs = new THREE.InstancedMesh(backGeo, loungerMat, 10);
  for (let i = 0; i < 10; i++) {
    const x = -28 + (i % 5) * 13 + (i > 4 ? 4 : 0);
    const z = BEACH.minZ + 0.6 + (i > 4 ? 1.6 : 0);
    m.makeTranslation(x, 0.32, z);
    loungers.setMatrixAt(i, m);
    q.setFromEuler(new THREE.Euler(-0.5, 0, 0));
    m.compose(new THREE.Vector3(x, 0.52, z + 0.85), q, new THREE.Vector3(1, 1, 1));
    backs.setMatrixAt(i, m);
  }
  group.add(loungers, backs);

  scene.add(group);
  return { group, colliders, litMaterials };
}
