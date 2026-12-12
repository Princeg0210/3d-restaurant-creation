import * as THREE from 'three';
import { rippleTexture, flagstoneTexture } from './textures.js';

/**
 * Plunge pool and waterfall at the east end of the terrace.
 *
 * A sunken basin (dark tile walls, water 18 cm below the deck), a stone coping
 * ring, dark clear water that keeps a dim sky reflection, a rock lip on the
 * inland side with three falling sheets of water, foam where it lands and
 * ripple rings spreading out from the impact. All procedural: the streak and
 * foam textures are drawn on a canvas at startup.
 */

export const POOL = {
  minX: 9.0, maxX: 11.7,
  minZ: 9.4, maxZ: 14.2,
  waterY: -0.18,
  bottomY: -0.92,
  lipZ: 9.4,
  lipHeight: 1.35,
};

function streakTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 256);
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * 128;
    const w = 1 + Math.random() * 3;
    const a = 0.10 + Math.random() * 0.35;
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, `rgba(255,255,255,${a * 0.4})`);
    grad.addColorStop(0.5, `rgba(255,255,255,${a})`);
    grad.addColorStop(1, `rgba(255,255,255,${a * 0.6})`);
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, w, 256);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function foamTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.45, 'rgba(238,248,250,0.5)');
  g.addColorStop(1, 'rgba(220,240,245,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createPool(scene) {
  const group = new THREE.Group();
  group.name = 'pool';
  const colliders = [];
  const cx = (POOL.minX + POOL.maxX) / 2;
  const cz = (POOL.minZ + POOL.maxZ) / 2;
  const w = POOL.maxX - POOL.minX;
  const d = POOL.maxZ - POOL.minZ;
  const depth = -POOL.bottomY;

  // ---- basin: dark tiled walls and floor, so the water reads deep
  const tileMat = new THREE.MeshStandardMaterial({ color: '#1d3b43', roughness: 0.6, metalness: 0.08 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), tileMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(cx, POOL.bottomY, cz);
  group.add(floor);
  const wallSpecs = [
    { w, h: depth, d: 0.06, x: cx, z: POOL.minZ },
    { w, h: depth, d: 0.06, x: cx, z: POOL.maxZ },
    { w: 0.06, h: depth, d, x: POOL.minX, z: cz },
    { w: 0.06, h: depth, d, x: POOL.maxX, z: cz },
  ];
  for (const s of wallSpecs) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, s.d), tileMat);
    wall.position.set(s.x, POOL.bottomY + depth / 2, s.z);
    wall.receiveShadow = true;
    group.add(wall);
  }

  // ---- stone coping around the rim
  const copingMat = new THREE.MeshStandardMaterial({ map: flagstoneTexture(4), color: '#c9c2b4', roughness: 0.8 });
  const cw = 0.26;
  const copingSpecs = [
    { w: w + cw * 2, d: cw, x: cx, z: POOL.minZ - cw / 2 },
    { w: w + cw * 2, d: cw, x: cx, z: POOL.maxZ + cw / 2 },
    { w: cw, d, x: POOL.minX - cw / 2, z: cz },
    { w: cw, d, x: POOL.maxX + cw / 2, z: cz },
  ];
  for (const s of copingSpecs) {
    const stone = new THREE.Mesh(new THREE.BoxGeometry(s.w, 0.1, s.d), copingMat);
    stone.position.set(s.x, 0.03, s.z);
    stone.castShadow = true;
    stone.receiveShadow = true;
    group.add(stone);
  }

  // ---- water: dark, clear, reflective but with the sky reflection held down
  const ripple = rippleTexture(40);
  ripple.repeat.set(3, 5);
  const waterMat = new THREE.MeshStandardMaterial({
    color: '#2f6f7c',
    emissive: new THREE.Color('#123f49'),
    emissiveIntensity: 0.7,
    roughness: 0.12,
    metalness: 0.25,
    envMapIntensity: 1.2,
    bumpMap: ripple,
    bumpScale: 0.09,
    transparent: true,
    opacity: 0.9,
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.06, d - 0.06), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(cx, POOL.waterY, cz);
  water.name = 'poolWater';
  group.add(water);

  // ---- bright waterline where the surface meets the tile
  const lineMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#bcd6da'), transparent: true, opacity: 0.22, depthWrite: false,
  });
  const lines = [
    { w, d: 0.05, x: cx, z: POOL.minZ + 0.04 },
    { w, d: 0.05, x: cx, z: POOL.maxZ - 0.04 },
    { w: 0.05, d, x: POOL.minX + 0.04, z: cz },
    { w: 0.05, d, x: POOL.maxX - 0.04, z: cz },
  ];
  for (const l of lines) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(l.w, l.d), lineMat);
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(l.x, POOL.waterY + 0.004, l.z);
    group.add(strip);
  }

  // ---- rock lip the water falls from
  const rockMat = new THREE.MeshStandardMaterial({ color: '#6b665c', roughness: 0.98 });
  const rockDark = new THREE.MeshStandardMaterial({ color: '#514c45', roughness: 0.98 });
  const rocks = [
    { w: 0.8, h: 0.95, d: 0.75, x: POOL.minX + 0.4, y: 0.45, z: POOL.lipZ - 0.45 },
    { w: 0.95, h: 0.7, d: 0.7, x: POOL.minX + 1.4, y: 0.33, z: POOL.lipZ - 0.46 },
    { w: 0.75, h: 1.05, d: 0.72, x: POOL.minX + 2.3, y: 0.5, z: POOL.lipZ - 0.42 },
    { w: 0.55, h: 0.4, d: 0.5, x: POOL.minX + 0.9, y: 0.19, z: POOL.lipZ - 0.12 },
    { w: 0.5, h: 0.34, d: 0.45, x: POOL.minX + 1.85, y: 0.16, z: POOL.lipZ - 0.1 },
  ];
  rocks.forEach((r, i) => {
    const rock = new THREE.Mesh(new THREE.BoxGeometry(r.w, r.h, r.d), i % 2 ? rockDark : rockMat);
    rock.position.set(r.x, r.y, r.z);
    rock.rotation.set((i % 2 ? 0.06 : -0.05), (i - 1) * 0.22, ((i % 3) - 1) * 0.07);
    rock.castShadow = true;
    rock.receiveShadow = true;
    group.add(rock);
  });

  // ---- falling sheets: ribbon planes with a scrolling streak texture
  const streak = streakTexture();
  const sheets = [];
  const sheetX = [POOL.minX + 0.5, POOL.minX + 1.42, POOL.minX + 2.3];
  sheetX.forEach((x, i) => {
    const tex = streak.clone();
    tex.needsUpdate = true;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 1.4 + i * 0.2);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
      color: new THREE.Color('#cfe6ee'),
      side: THREE.DoubleSide,
    });
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.78, POOL.lipHeight + 0.1), mat);
    sheet.position.set(x, POOL.lipHeight / 2 + 0.05, POOL.lipZ - 0.02 - i * 0.01);
    sheet.rotation.x = -0.06;
    group.add(sheet);
    sheets.push({ mesh: sheet, tex, speed: 0.9 + i * 0.25 });
  });

  // ---- foam where the sheets land
  const foam = foamTexture();
  const foams = [];
  sheetX.forEach((x, i) => {
    const mat = new THREE.MeshBasicMaterial({
      map: foam, transparent: true, opacity: 0.6, depthWrite: false,
      color: new THREE.Color('#eaf7fa'),
    });
    const patch = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.55), mat);
    patch.rotation.x = -Math.PI / 2;
    patch.position.set(x, POOL.waterY + 0.012, POOL.lipZ + 0.32);
    group.add(patch);
    foams.push({ mesh: patch, phase: i * 1.7 });
  });

  // ---- ripple rings spreading from the impact
  const rings = [];
  sheetX.forEach((x, i) => {
    for (let k = 0; k < 2; k++) {
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color('#cfeaf1'), transparent: true, opacity: 0.0,
        depthWrite: false, side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.13, 0.145, 32), mat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(x, POOL.waterY + 0.008, POOL.lipZ + 0.36);
      group.add(ring);
      rings.push({ mesh: ring, phase: i * 0.9 + k * 1.1 });
    }
  });

  // ---- the player cannot walk into the water
  colliders.push({
    minX: POOL.minX - 0.15, maxX: POOL.maxX + 0.15,
    minZ: POOL.minZ - 0.15, maxZ: POOL.maxZ + 0.15,
  });
  // the rock lip is solid too
  colliders.push({
    minX: POOL.minX, maxX: POOL.maxX,
    minZ: POOL.lipZ - 1.0, maxZ: POOL.lipZ - 0.05,
  });

  scene.add(group);
  return { group, colliders, water, sheets, foams, rings, ripple };
}

/** Animate the falling water, foam and ripple rings. */
export function animatePool(refs, t) {
  if (!refs) return;
  if (refs.ripple) refs.ripple.offset.set(t * 0.01, t * 0.02);
  for (const s of refs.sheets) {
    s.tex.offset.y = -((t * s.speed) % 1);
    s.mesh.material.opacity = 0.36 + Math.sin(t * 3.1 + s.speed) * 0.06;
  }
  for (const f of refs.foams) {
    const k = 0.92 + Math.sin(t * 2.6 + f.phase) * 0.08;
    f.mesh.scale.set(k, k, 1);
    f.mesh.material.opacity = 0.5 + Math.sin(t * 2.2 + f.phase) * 0.1;
  }
  for (const r of refs.rings) {
    const p = ((t * 0.55 + r.phase) % 1);
    const scale = 0.4 + p * 3.2;
    r.mesh.scale.set(scale, scale, 1);
    r.mesh.material.opacity = Math.max(0, 0.22 * (1 - p));
  }
}
