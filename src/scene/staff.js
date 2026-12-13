import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Counter staff for the outlets. One receptionist per outlet, standing behind
 * the till and facing the customer side. Low-poly like the cars: a real
 * silhouette with head, hair, shirt, arms and legs, not a mannequin of boxes,
 * and a small idle so nobody looks frozen. Figures are decorative only: they
 * are never added to the hit targets or the walking colliders.
 */

function box(w, h, d, x, y, z) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return g;
}

/** Legs, hips and shoes: one merged, dark mesh so the trousers read as a pair of legs. */
function lowerBodyGeometry() {
  return mergeGeometries([
    box(0.155, 0.78, 0.19, -0.10, 0.39, 0.0),  // left leg
    box(0.155, 0.78, 0.19, 0.10, 0.39, 0.0),   // right leg
    box(0.34, 0.16, 0.215, 0, 0.85, 0.0),      // hips
    box(0.17, 0.07, 0.26, -0.10, 0.035, 0.04), // shoes
    box(0.17, 0.07, 0.26, 0.10, 0.035, 0.04),
  ], false);
}

/** Shirt with shoulders, collar and sleeves: merged, in the brand colour. */
function torsoGeometry() {
  return mergeGeometries([
    box(0.355, 0.50, 0.225, 0, 1.19, 0.0),     // chest
    box(0.415, 0.10, 0.225, 0, 1.415, 0.0),    // shoulders
    box(0.15, 0.055, 0.17, 0, 1.462, 0.0),     // collar
    box(0.10, 0.30, 0.115, -0.252, 1.27, 0.0), // upper arms, clear of the chest
    box(0.10, 0.30, 0.115, 0.252, 1.27, 0.0),
    box(0.09, 0.28, 0.105, -0.252, 0.985, 0.055), // forearms, slightly forward
    box(0.09, 0.28, 0.105, 0.252, 0.985, 0.055),
  ], false);
}

function handsGeometry() {
  return mergeGeometries([
    box(0.085, 0.10, 0.095, -0.252, 0.80, 0.075),
    box(0.085, 0.10, 0.095, 0.252, 0.80, 0.075),
  ], false);
}

const LOOKS = {
  mcdonalds: { shirt: '#c8102e', trousers: '#2b2b30', skin: '#b98a63', hair: '#1d1712', style: 'short', scale: 1.03, phase: 0.0 },
  burgerking: { shirt: '#f28b1e', trousers: '#3a2f26', skin: '#d9ac85', hair: '#3d2a1c', style: 'bun', scale: 1.0, phase: 1.9 },
  dominos: { shirt: '#0b6bb2', trousers: '#23262b', skin: '#a8764f', hair: '#2b2119', style: 'cap', scale: 1.06, phase: 3.4 },
};

/**
 * Build one receptionist. Returns a group whose position is the feet, plus an
 * update(dt) that drives the idle.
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

  const lower = new THREE.Mesh(lowerBodyGeometry(), trouserMat);
  const torso = new THREE.Mesh(torsoGeometry(), shirtMat);
  const hands = new THREE.Mesh(handsGeometry(), skinMat);
  lower.castShadow = true;
  torso.castShadow = true;
  hands.castShadow = true;
  g.add(lower, torso, hands);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.07, 10), skinMat);
  neck.position.set(0, 1.485, 0);
  g.add(neck);

  // head, pivoted at the neck so it can glance around on its own
  const head = new THREE.Group();
  head.position.set(0, 1.50, 0);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.105, 16, 12), skinMat);
  skull.position.y = 0.055;
  skull.scale.set(1, 1.08, 0.96);
  skull.castShadow = true;
  head.add(skull);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.109, 16, 12), hairMat);
  hair.position.set(0, 0.072, -0.012);
  hair.scale.set(1.01, 0.8, 1.0);
  hair.castShadow = true;
  head.add(hair);

  if (look.style === 'bun') {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), hairMat);
    bun.position.set(0, 0.075, -0.115);
    head.add(bun);
  }
  if (look.style === 'cap') {
    hair.visible = false;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.112, 0.075, 16), shirtMat);
    cap.position.set(0, 0.128, -0.004);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.018, 0.10), shirtMat);
    brim.position.set(0, 0.098, 0.095);
    head.add(cap, brim);
  }
  if (look.style === 'short') {
    // sideburns: a sliver of hair down past the ears
    for (const side of [-1, 1]) {
      const sideBurn = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.07, 0.05), hairMat);
      sideBurn.position.set(side * 0.098, 0.03, -0.005);
      head.add(sideBurn);
    }
  }
  g.add(head);

  // name badge on the chest
  const badge = new THREE.Mesh(
    new THREE.BoxGeometry(0.075, 0.045, 0.012),
    new THREE.MeshStandardMaterial({ color: '#f4efe6', roughness: 0.5 })
  );
  badge.position.set(-0.10, 1.30, 0.122);
  g.add(badge);

  const baseY = 0;
  const baseYaw = yaw;
  let t = look.phase;
  return {
    group: g,
    update(dt) {
      t += dt;
      // breathing, a slow shift of weight, and the odd glance around
      g.position.y = baseY + Math.sin(t * 1.7) * 0.006;
      g.rotation.y = baseYaw + Math.sin(t * 0.42) * 0.05;
      head.rotation.y = Math.sin(t * 0.31 + 0.6) * 0.13;
      head.rotation.x = Math.sin(t * 0.9) * 0.02;
    },
  };
}
