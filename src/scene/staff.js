import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Counter staff for the outlets. One receptionist per outlet, standing behind
 * the till and facing the customer side. Low-poly like the cars, but built
 * from tapered volumes and jointed limbs rather than stacked boxes, so the
 * silhouette reads as a person at street distance and close up.
 *
 * Figures are decoration only: they are never added to the hit targets or the
 * walking colliders.
 */

const UP = new THREE.Vector3(0, 1, 0);

function box(w, h, d, x, y, z) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return g;
}

function ellipsoid(r, x, y, z, sx = 1, sy = 1, sz = 1, seg = 14) {
  const g = new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75));
  g.scale(sx, sy, sz);
  g.translate(x, y, z);
  return g;
}

/** A tapered cylinder running from point a to point b. */
function limb(a, b, rA, rB, seg = 8) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const g = new THREE.CylinderGeometry(rB, rA, len, seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize()));
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  g.translate(mid.x, mid.y, mid.z);
  return g;
}

/** A tapered elliptical column: waist narrower than chest, oval in plan. */
function trunk(rBottom, rTop, h, y, squashZ) {
  const g = new THREE.CylinderGeometry(rTop, rBottom, h, 12);
  g.scale(1, 1, squashZ);
  g.translate(0, y, 0);
  return g;
}

const V = (x, y, z) => new THREE.Vector3(x, y, z);

const LOOKS = {
  mcdonalds: { shirt: '#c8102e', trousers: '#2b2b30', skin: '#b98a63', hair: '#1d1712', style: 'short', scale: 1.03, phase: 0.0 },
  burgerking: { shirt: '#f28b1e', trousers: '#3a2f26', skin: '#d9ac85', hair: '#3d2a1c', style: 'bun', scale: 1.0, phase: 1.9 },
  dominos: { shirt: '#0b6bb2', trousers: '#23262b', skin: '#a8764f', hair: '#2b2119', style: 'cap', scale: 1.06, phase: 3.4 },
};

/**
 * Build one receptionist. The group's origin is at the feet; update(dt) drives
 * the idle (breathing, weight shift, glancing around).
 */
export function createReceptionist(brand, { x, z, yaw = 0 }) {
  const look = LOOKS[brand] || LOOKS.mcdonalds;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  g.scale.setScalar(look.scale);

  const shirtMat = new THREE.MeshStandardMaterial({ color: look.shirt, roughness: 0.85 });
  const trouserMat = new THREE.MeshStandardMaterial({ color: look.trousers, roughness: 0.9 });
  const skinMat = new THREE.MeshStandardMaterial({ color: look.skin, roughness: 0.75 });
  const hairMat = new THREE.MeshStandardMaterial({ color: look.hair, roughness: 0.92 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1b1713', roughness: 0.6 });

  // --- lower body: legs, hips, shoes -------------------------------------
  const trouserParts = [
    limb(V(-0.095, 0.055, 0.0), V(-0.088, 0.88, 0.0), 0.058, 0.078),
    limb(V(0.095, 0.055, 0.0), V(0.088, 0.88, 0.0), 0.058, 0.078),
    trunk(0.148, 0.152, 0.17, 0.905, 0.74),           // hips
  ];
  const lower = new THREE.Mesh(mergeGeometries(trouserParts, false), trouserMat);
  lower.castShadow = true;

  const shoes = new THREE.Mesh(mergeGeometries([
    box(0.155, 0.06, 0.245, -0.095, 0.03, 0.045),
    box(0.155, 0.06, 0.245, 0.095, 0.03, 0.045),
  ], false), darkMat);
  shoes.castShadow = true;

  // --- shirt: tapered trunk, sloped shoulders, collar, upper arms --------
  const shoulderL = V(-0.168, 1.425, 0.0);
  const shoulderR = V(0.168, 1.425, 0.0);
  const elbowL = V(-0.205, 1.145, 0.035);
  const elbowR = V(0.205, 1.145, 0.035);

  const shirtParts = [
    trunk(0.148, 0.176, 0.36, 1.155, 0.70),           // waist to chest
    trunk(0.176, 0.138, 0.15, 1.425, 0.68),           // chest to sloped shoulders
    ellipsoid(0.058, -0.166, 1.428, 0, 1, 0.95, 0.85),// deltoid caps
    ellipsoid(0.058, 0.166, 1.428, 0, 1, 0.95, 0.85),
    limb(shoulderL, elbowL, 0.052, 0.045),            // short sleeves
    limb(shoulderR, elbowR, 0.052, 0.045),
    new THREE.CylinderGeometry(0.078, 0.088, 0.05, 12).translate(0, 1.492, 0), // collar
  ];
  const shirt = new THREE.Mesh(mergeGeometries(shirtParts, false), shirtMat);
  shirt.castShadow = true;

  // --- skin: neck, forearms, hands ---------------------------------------
  const wristL = V(-0.212, 0.925, 0.115);
  const wristR = V(0.212, 0.925, 0.115);
  const skinParts = [
    new THREE.CylinderGeometry(0.048, 0.054, 0.14, 10).translate(0, 1.545, 0), // neck into the collar
    limb(elbowL, wristL, 0.043, 0.035),                // forearms, bent forward
    limb(elbowR, wristR, 0.043, 0.035),
    ellipsoid(0.052, wristL.x, 0.885, 0.135, 1, 1.25, 0.8), // hands
    ellipsoid(0.052, wristR.x, 0.885, 0.135, 1, 1.25, 0.8),
  ];
  const skin = new THREE.Mesh(mergeGeometries(skinParts, false), skinMat);
  skin.castShadow = true;

  // --- head: skull, shaped hair, minimal face ----------------------------
  const head = new THREE.Group();
  head.position.set(0, 1.60, 0);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.098, 16, 12), skinMat);
  skull.position.y = 0.055;
  skull.scale.set(1, 1.06, 0.97);
  skull.castShadow = true;
  head.add(skull);

  // hair: a swept cap that follows the skull, plus a little volume at the back
  const hairParts = [
    new THREE.SphereGeometry(0.102, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.42)
      .scale(1.0, 1.05, 0.99).translate(0, 0.072, -0.010),
    ellipsoid(0.072, 0, 0.052, -0.055, 1.15, 1.0, 0.9), // back of the head
  ];
  if (look.style === 'bun') hairParts.push(ellipsoid(0.048, 0, 0.055, -0.115));
  const hairMesh = new THREE.Mesh(mergeGeometries(hairParts, false), hairMat);
  hairMesh.castShadow = true;
  head.add(hairMesh);

  if (look.style === 'short') {
    for (const side of [-1, 1]) {
      const sideBurn = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.055, 0.045), hairMat);
      sideBurn.position.set(side * 0.094, 0.028, -0.008);
      head.add(sideBurn);
    }
  }
  if (look.style === 'cap') {
    hairMesh.visible = false;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.104, 0.104, 0.07, 16), shirtMat);
    cap.position.set(0, 0.115, -0.004);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.016, 0.095), shirtMat);
    brim.position.set(0, 0.086, 0.092);
    head.add(cap, brim);
  }

  // face: eyes, brows, a hint of a mouth
  const faceParts = [
    ellipsoid(0.0155, -0.036, 0.058, 0.086, 1, 1, 0.7, 10),
    ellipsoid(0.0155, 0.036, 0.058, 0.086, 1, 1, 0.7, 10),
  ];
  const face = new THREE.Mesh(mergeGeometries(faceParts, false), darkMat);
  head.add(face);
  const brow = new THREE.Mesh(mergeGeometries([
    box(0.042, 0.009, 0.012, -0.036, 0.086, 0.085),
    box(0.042, 0.009, 0.012, 0.036, 0.086, 0.085),
  ], false), hairMat);
  head.add(brow);
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.008, 0.01), darkMat);
  mouth.position.set(0, 0.008, 0.092);
  head.add(mouth);

  g.add(lower, shoes, shirt, skin, head);

  // name badge on the chest
  const badge = new THREE.Mesh(
    new THREE.BoxGeometry(0.07, 0.042, 0.01),
    new THREE.MeshStandardMaterial({ color: '#f4efe6', roughness: 0.5 })
  );
  badge.position.set(-0.082, 1.285, 0.122);
  g.add(badge);

  const baseYaw = yaw;
  let t = look.phase;
  return {
    group: g,
    update(dt) {
      t += dt;
      // breathing, a slow shift of weight, and the odd glance around
      g.position.y = Math.sin(t * 1.7) * 0.006;
      g.rotation.y = baseYaw + Math.sin(t * 0.42) * 0.05;
      head.rotation.y = Math.sin(t * 0.31 + 0.6) * 0.13;
      head.rotation.x = Math.sin(t * 0.9) * 0.02;
    },
  };
}
