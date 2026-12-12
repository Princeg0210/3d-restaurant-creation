import * as THREE from 'three';
import { HALL, TERRACE, BEACH, SEA } from '../data/layout.js';
import { flagstoneTexture, sandTexture, rippleTexture, woodTexture } from './textures.js';
import { POOL } from './pool.js';

/** Terrace deck, railing, beach strip and the sea. */
export function createTerrace(scene) {
  const group = new THREE.Group();
  group.name = 'terrace';
  const colliders = [];

  // terrace deck, built in four pieces so the plunge pool has a real opening
  const deckMat = new THREE.MeshStandardMaterial({ map: flagstoneTexture(10), roughness: 0.85 });
  const deckPieces = [
    { x0: TERRACE.minX, x1: POOL.minX, z0: TERRACE.minZ, z1: TERRACE.maxZ },
    { x0: POOL.maxX, x1: TERRACE.maxX, z0: TERRACE.minZ, z1: TERRACE.maxZ },
    { x0: POOL.minX, x1: POOL.maxX, z0: TERRACE.minZ, z1: POOL.minZ },
    { x0: POOL.minX, x1: POOL.maxX, z0: POOL.maxZ, z1: TERRACE.maxZ },
  ];
  let deck = null;
  for (const p of deckPieces) {
    const w = p.x1 - p.x0;
    const d = p.z1 - p.z0;
    if (w <= 0 || d <= 0) continue;
    const piece = new THREE.Mesh(new THREE.PlaneGeometry(w, d), deckMat);
    piece.rotation.x = -Math.PI / 2;
    piece.position.set((p.x0 + p.x1) / 2, -0.02, (p.z0 + p.z1) / 2);
    piece.receiveShadow = true;
    if (!deck) deck = piece;
    group.add(piece);
  }
  deck.name = 'deck';

  // beach strip
  const sand = new THREE.Mesh(
    new THREE.PlaneGeometry(120, BEACH.maxZ - BEACH.minZ),
    new THREE.MeshStandardMaterial({ map: sandTexture(14, 2), roughness: 0.95 })
  );
  sand.rotation.x = -Math.PI / 2;
  sand.position.set(0, -0.55, (BEACH.minZ + BEACH.maxZ) / 2);
  sand.receiveShadow = true;
  group.add(sand);

  // sea
  const ripple = rippleTexture(60);
  const seaMat = new THREE.MeshStandardMaterial({
    color: '#1f4f63', roughness: 0.12, metalness: 0.35,
    bumpMap: ripple, bumpScale: 0.35,
  });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(600, SEA.maxZ - SEA.minZ, 1, 1), seaMat);
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(0, -0.35, (SEA.minZ + SEA.maxZ) / 2);
  sea.name = 'sea';
  group.add(sea);

  // foam line where the beach meets the water
  const foam = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 0.9),
    new THREE.MeshStandardMaterial({ color: '#e8f3f6', roughness: 0.6, transparent: true, opacity: 0.55 })
  );
  foam.rotation.x = -Math.PI / 2;
  foam.position.set(0, -0.33, SEA.minZ + 0.5);
  group.add(foam);

  // railing along the terrace edge
  const railMat = new THREE.MeshStandardMaterial({ map: woodTexture(2, 1), color: '#5b3d2a', roughness: 0.6 });
  const postGeo = new THREE.BoxGeometry(0.09, 1.0, 0.09);
  const postMat = new THREE.MeshStandardMaterial({ color: '#4a3122', roughness: 0.7 });
  const railY = 0.5;
  const edges = [
    { x0: TERRACE.minX, x1: TERRACE.maxX, z: TERRACE.maxZ },
  ];
  for (const e of edges) {
    const count = Math.floor((e.x1 - e.x0) / 1.5) + 1;
    for (let i = 0; i < count; i++) {
      const x = e.x0 + (i / (count - 1)) * (e.x1 - e.x0);
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(x, railY, e.z);
      post.castShadow = true;
      group.add(post);
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(e.x1 - e.x0, 0.08, 0.12), railMat);
    rail.position.set((e.x0 + e.x1) / 2, 1.0, e.z);
    rail.castShadow = true;
    group.add(rail);
    colliders.push({ minX: e.x0, maxX: e.x1, minZ: e.z - 0.12, maxZ: e.z + 0.12 });
  }
  for (const x of [TERRACE.minX, TERRACE.maxX]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, TERRACE.maxZ - TERRACE.minZ), railMat);
    rail.position.set(x, 1.0, (TERRACE.minZ + TERRACE.maxZ) / 2);
    group.add(rail);
    colliders.push({ minX: x - 0.12, maxX: x + 0.12, minZ: TERRACE.minZ, maxZ: TERRACE.maxZ });
  }

  // beach umbrellas for scale beyond the terrace
  const umbMat = new THREE.MeshStandardMaterial({ color: '#e8ddc6', roughness: 0.9, side: THREE.DoubleSide });
  const poleMat = new THREE.MeshStandardMaterial({ color: '#8a7a63', roughness: 0.9 });
  for (let i = 0; i < 5; i++) {
    const x = -26 + i * 13;
    const z = BEACH.minZ + 1.4;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 8), poleMat);
    pole.position.set(x, 0.65, z);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.5, 12, 1, true), umbMat);
    shade.position.set(x, 1.95, z);
    group.add(pole, shade);
  }

  scene.add(group);
  return { group, colliders, sea };
}

/** Gentle sea animation: scroll the ripple map and drift the foam line. */
export function animateSea(refs, t) {
  const sea = refs.sea;
  if (!sea) return;
  if (sea.material.bumpMap) {
    sea.material.bumpMap.offset.set(t * 0.008, t * 0.015);
  }
  sea.position.y = -0.35 + Math.sin(t * 0.6) * 0.02;
}
