import * as THREE from 'three';
import { OUTLETS } from '../data/outletMenus.js';
import { HALL } from '../data/layout.js';

/**
 * Swinging doors. Each leaf hangs on a hinge-side pivot and swings in when the
 * player comes near, then swings shut behind them. The motion is a damped
 * spring, so it starts briskly, overshoots a touch and settles, and it stops
 * against the frame instead of swinging through it.
 *
 * Doors are decoration only: the walkable gap in the wall is what lets the
 * player through, so a slow frame can never trap them in a doorway.
 */

const SHOP_FRONT_Z = -23.0; // matches street.js
const SPRING = 34; // how hard the leaf is pulled toward its target
const DAMPING = 11; // how quickly that motion bleeds off
const TRIGGER = 2.9; // metres from the door centre at which it starts to open

export class SwingDoor {
  constructor({
    x, z, width = 1.8, height = 2.06, hinge = -1, sign = 1, flip = false,
    openAngle = 1.85, tint = '#cfe3ea', frame = '#2f2a24',
  }) {
    this.cx = x;
    this.cz = z;
    this.width = width;
    this.sign = sign; // which way round the leaf swings
    this.openAngle = openAngle;
    this.trigger = TRIGGER;
    this.angle = 0;
    this.vel = 0;
    this.target = 0;

    const frameMat = new THREE.MeshStandardMaterial({ color: frame, roughness: 0.55, metalness: 0.35 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: tint,
      roughness: 0.08,
      metalness: 0.0,
      transparent: true,
      opacity: 0.26,
      side: THREE.DoubleSide,
    });

    // hinge-side pivot: the leaf is built running along +x from the hinge
    this.pivot = new THREE.Group();
    this.pivot.position.set(x + (hinge * width) / 2, 0, z);

    const leaf = new THREE.Group();
    if (flip) leaf.scale.x = -1; // right-hand leaf, built mirrored so it hangs inward
    this.pivot.add(leaf);

    const stile = 0.055;
    const rails = [
      { w: width, h: stile, y: height - stile / 2 }, // top rail
      { w: width, h: stile, y: stile / 2 }, // bottom rail
    ];
    for (const r of rails) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(r.w, r.h, 0.045), frameMat);
      bar.position.set(width / 2, r.y, 0);
      bar.castShadow = true;
      leaf.add(bar);
    }
    for (const side of [0, 1]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(stile, height, 0.045), frameMat);
      bar.position.set(side === 0 ? stile / 2 : width - stile / 2, height / 2, 0);
      bar.castShadow = true;
      leaf.add(bar);
    }
    // a mid rail, so it reads as a shop door rather than a window
    const mid = new THREE.Mesh(new THREE.BoxGeometry(width - stile * 2, 0.04, 0.04), frameMat);
    mid.position.set(width / 2, 0.92, 0);
    leaf.add(mid);

    const glass = new THREE.Mesh(new THREE.PlaneGeometry(width - stile * 2, height - stile * 2), glassMat);
    glass.position.set(width / 2, height / 2, 0);
    leaf.add(glass);

    // handle on the free edge, both faces
    for (const face of [-1, 1]) {
      const handle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, 0.34, 8),
        new THREE.MeshStandardMaterial({ color: '#b9b2a4', roughness: 0.35, metalness: 0.75 })
      );
      handle.position.set(width - 0.12, 1.05, face * 0.055);
      leaf.add(handle);
      const boss = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.03, 0.03, 8),
        new THREE.MeshStandardMaterial({ color: '#b9b2a4', roughness: 0.4, metalness: 0.7 })
      );
      boss.rotation.x = Math.PI / 2;
      boss.position.set(width - 0.12, 1.05, face * 0.03);
      leaf.add(boss);
    }

    this.pivot.rotation.y = 0;
  }

  /** Player position drives the target angle; the leaf follows on a spring. */
  update(dt, pos) {
    const dx = pos.x - this.cx;
    const dz = pos.z - this.cz;
    this.target = dx * dx + dz * dz < this.trigger * this.trigger ? this.openAngle : 0;

    const step = Math.min(dt, 1 / 30); // a long frame must not fling the leaf
    this.vel += ((this.target - this.angle) * SPRING - this.vel * DAMPING) * step;
    this.angle += this.vel * step;

    // stop against the frame, and never swing back through the closed position
    if (this.angle > this.openAngle) {
      this.angle = this.openAngle;
      if (this.vel > 0) this.vel *= -0.2;
    }
    if (this.angle < -0.015) {
      this.angle = -0.015;
      if (this.vel < 0) this.vel = 0;
    }
    this.pivot.rotation.y = this.angle * this.sign;
  }
}

export function createDoors(scene) {
  const group = new THREE.Group();
  const doors = [];

  // one glass door in each outlet doorway, hinged on the left, swinging inward
  for (const outlet of OUTLETS) {
    const spot = outlet.spot;
    if (!spot) continue;
    const door = new SwingDoor({
      x: spot.x,
      z: SHOP_FRONT_Z + 0.02,
      width: 1.66,
      height: 2.04,
      hinge: -1,
      sign: 1, // free edge swings toward the shop interior (-z)
      openAngle: 1.62, // parks just short of square, so it hugs the inside wall
      tint: '#d8e6ea',
      frame: '#2f2a24',
    });
    group.add(door.pivot);
    doors.push(door);
  }

  // the restaurant's own entrance: a pair of leaves in the 3 m opening,
  // hinged at the outer edges and swinging into the hall (+z)
  const half = 1.5; // the opening is 3 m wide
  for (const side of [-1, 1]) {
    const door = new SwingDoor({
      x: (side * half) / 2, // centre of that leaf
      z: HALL.minZ + 0.02,
      width: half,
      height: 2.4,
      hinge: side, // hinge on the outer edge of each leaf
      flip: side > 0,
      sign: side > 0 ? 1 : -1, // both swing into the hall
      tint: '#cfe3ea',
      frame: '#26221d',
    });
    group.add(door.pivot);
    doors.push(door);
  }

  scene.add(group);
  return {
    group,
    doors,
    update: (dt, pos) => {
      for (const d of doors) d.update(dt, pos);
    },
  };
}
