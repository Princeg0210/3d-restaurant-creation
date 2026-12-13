import * as THREE from 'three';
import { SPAWN } from '../data/layout.js';

/**
 * First-person walking camera.
 * WASD / arrows to move, drag to look, click the floor to walk there, Shift to run.
 * Movement is resolved per axis against axis-aligned colliders, so walls and
 * furniture block the camera instead of letting it slide through.
 */
export class Walker {
  constructor(camera, domElement, colliders) {
    this.camera = camera;
    this.dom = domElement;
    this.colliders = colliders;
    this.radius = 0.34;
    this.eyeHeight = 1.62;
    this.walkSpeed = 3.0;
    this.runSpeed = 5.6;

    this.yaw = SPAWN.yaw;
    this.pitch = -0.04;
    this.position = new THREE.Vector3(SPAWN.x, this.eyeHeight, SPAWN.z);
    this.target = null; // click-to-walk destination
    this.stick = { x: 0, y: 0 }; // on-screen joystick, touch only

    this.keys = new Set();
    this.dragging = false;
    this.dragMoved = 0;
    this.lastX = 0;
    this.lastY = 0;

    this.enabled = true;

    window.addEventListener('keydown', (e) => {
      if (e.target && /input|textarea|select/i.test(e.target.tagName)) return;
      this.keys.add(e.code);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        this.target = null;
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    domElement.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      this.dragging = true;
      this.dragMoved = 0;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      domElement.setPointerCapture(e.pointerId);
    });
    domElement.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.dragMoved += Math.abs(dx) + Math.abs(dy);
      this.yaw -= dx * 0.0035;
      this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.0028, -1.2, 0.9);
    });
    domElement.addEventListener('pointerup', (e) => {
      this.dragging = false;
      try { domElement.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
    });
  }

  walkTo(point) {
    this.target = new THREE.Vector3(point.x, 0, point.z);
  }

  teleport(x, z, yaw = this.yaw, pitch = this.pitch) {
    this.position.set(x, this.eyeHeight, z);
    this.yaw = yaw;
    this.pitch = pitch;
    this.target = null;
    this.syncCamera();
  }

  collides(x, z) {
    const r = this.radius;
    for (const c of this.colliders) {
      if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) return true;
    }
    return false;
  }

  move(dx, dz) {
    const p = this.position;
    const freeX = dx !== 0 && !this.collides(p.x + dx, p.z);
    const freeZ = dz !== 0 && !this.collides(p.x, p.z + dz);
    if (freeX) p.x += dx;
    if (freeZ) p.z += dz;
    // wedged on a corner (a table, a kiosk, a door jamb): slide along it rather
    // than stopping dead, so the player never has to fight the geometry
    if (!freeX && !freeZ && (dx || dz)) {
      const s = Math.min(0.1, Math.hypot(dx, dz) || 0.1);
      for (const [ax, az] of [[s, 0], [-s, 0], [0, s], [0, -s]]) {
        if (!this.collides(p.x + ax, p.z + az)) {
          p.x += ax;
          p.z += az;
          break;
        }
      }
    }
  }

  update(dt) {
    if (!this.enabled) return;
    const run = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const speed = (run ? this.runSpeed : this.walkSpeed) * dt;

    let forward = 0;
    let strafe = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) strafe += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) strafe -= 1;
    // on-screen joystick (touch): push up to walk forward
    if (this.stick.x || this.stick.y) {
      forward -= this.stick.y;
      strafe += this.stick.x;
    }

    if (forward || strafe) {
      const len = Math.hypot(forward, strafe) || 1;
      const f = (forward / len) * speed;
      const s = (strafe / len) * speed;
      const sin = Math.sin(this.yaw);
      const cos = Math.cos(this.yaw);
      this.move(-sin * f + cos * s, -cos * f - sin * s);
    } else if (this.target) {
      const dx = this.target.x - this.position.x;
      const dz = this.target.z - this.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.25) {
        this.target = null;
      } else {
        const step = Math.min(speed, dist);
        this.move((dx / dist) * step, (dz / dist) * step);
        if (Math.hypot(this.target.x - this.position.x, this.target.z - this.position.z) < 0.3) this.target = null;
      }
    }
    this.syncCamera();
  }

  syncCamera() {
    this.camera.position.copy(this.position);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
  }
}
