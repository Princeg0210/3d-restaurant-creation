import * as THREE from 'three';

/**
 * Scroll to step inside.
 *
 * The page opens on the street: the camera stands across the road looking at
 * the entrance board, and scrolling (or swiping up, or pressing the enter
 * button) walks the camera along a keyframed path up the promenade to the
 * canopy, stopping on the pavement at the door. When the path completes the
 * first-person walker takes over at the same spot, so nothing jumps - and the
 * shops across the road stay reachable without walking through the hall.
 */

const KEYFRAMES = [
  { pos: [2.4, 2.45, -20.4], yaw: Math.PI - 0.12, pitch: 0.11 },
  { pos: [1.5, 2.05, -16.2], yaw: Math.PI - 0.06, pitch: 0.07 },
  { pos: [0.6, 1.82, -12.8], yaw: Math.PI, pitch: 0.05 },
  { pos: [0.1, 1.70, -10.4], yaw: Math.PI, pitch: 0.02 },
  { pos: [0.0, 1.68, -11.4], yaw: Math.PI, pitch: 0.0 },
  { pos: [0.0, 1.66, -10.3], yaw: Math.PI, pitch: -0.01 },
];

const smoothstep = (t) => t * t * (3 - 2 * t);

export class Intro {
  constructor({ camera, walker, overlay, onDone, autoStart = true }) {
    this.camera = camera;
    this.walker = walker;
    this.overlay = overlay;
    this.onDone = onDone;
    this.active = autoStart;
    this.progress = 0;
    this.target = 0;
    this.time = 0;

    this.curve = new THREE.CatmullRomCurve3(
      KEYFRAMES.map((k) => new THREE.Vector3(...k.pos)),
      false,
      'catmullrom',
      0.35
    );

    this.onWheel = (e) => {
      if (!this.active) return;
      this.target = THREE.MathUtils.clamp(this.target + e.deltaY * 0.00055, 0, 1);
      if (e.deltaY > 0) e.preventDefault();
    };
    this.onKey = (e) => {
      if (!this.active) return;
      if (['ArrowDown', 'PageDown', 'Space'].includes(e.code)) {
        this.target = Math.min(1, this.target + 0.12);
        e.preventDefault();
      } else if (['ArrowUp', 'PageUp'].includes(e.code)) {
        this.target = Math.max(0, this.target - 0.12);
        e.preventDefault();
      } else if (e.code === 'Enter' || e.code === 'Escape') {
        this.finish();
      }
    };
    this.touchStart = null;
    this.onTouchStart = (e) => {
      if (!this.active) return;
      this.touchStart = e.touches[0] ? e.touches[0].clientY : null;
    };
    this.onTouchMove = (e) => {
      if (!this.active || this.touchStart == null || !e.touches[0]) return;
      const dy = this.touchStart - e.touches[0].clientY;
      this.target = THREE.MathUtils.clamp(this.target + dy * 0.0028, 0, 1);
      this.touchStart = e.touches[0].clientY;
    };

    window.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('touchstart', this.onTouchStart, { passive: true });
    window.addEventListener('touchmove', this.onTouchMove, { passive: true });

    if (this.overlay) {
      const btn = this.overlay.querySelector('[data-enter]');
      if (btn) btn.addEventListener('click', () => this.finish());
    }

    if (!autoStart) this.finish(true);
    else {
      this.walker.enabled = false;
      this.apply();
    }
  }

  /** Place the camera at the current progress along the path. */
  apply() {
    const t = THREE.MathUtils.clamp(this.progress, 0, 1);
    const p = this.curve.getPointAt(t);
    // a little hand-held drift so the still frame is not dead
    p.x += Math.sin(this.time * 0.55) * 0.025;
    p.y += Math.sin(this.time * 0.8 + 1.3) * 0.012;
    this.camera.position.copy(p);

    const segs = KEYFRAMES.length - 1;
    const f = t * segs;
    const i = Math.min(segs - 1, Math.floor(f));
    const k = smoothstep(f - i);
    const a = KEYFRAMES[i];
    const b = KEYFRAMES[i + 1];
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = a.yaw + (b.yaw - a.yaw) * k;
    this.camera.rotation.x = a.pitch + (b.pitch - a.pitch) * k;
  }

  update(dt) {
    if (!this.active) return;
    this.time += dt;
    this.progress += (this.target - this.progress) * Math.min(1, dt * 5.5);
    if (Math.abs(this.target - this.progress) < 0.0015) this.progress = this.target;
    this.apply();
    if (this.overlay) {
      const hint = this.overlay.querySelector('.intro-hint');
      if (hint) hint.style.opacity = this.target > 0.02 ? '0' : '1';
    }
    if (this.progress >= 0.999) this.finish();
  }

  setProgress(p) {
    this.progress = THREE.MathUtils.clamp(p, 0, 1);
    this.target = this.progress;
    this.apply();
  }

  /** Leave the intro: hand the same position to the walker. */
  finish(immediate = false) {
    if (!this.active && !immediate) return;
    this.active = false;
    this.progress = 1;
    this.target = 1;
    window.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('touchstart', this.onTouchStart);
    window.removeEventListener('touchmove', this.onTouchMove);

    const end = KEYFRAMES[KEYFRAMES.length - 1];
    this.walker.enabled = true;
    // never hand over on top of a collider: if the stop point is inside one
    // (a door leaf, a threshold, street furniture) step back out to clear ground
    let endX = end.pos[0];
    let endZ = end.pos[2];
    for (let i = 0; i < 32 && this.walker.collides(endX, endZ); i++) endZ -= 0.25;
    this.walker.teleport(endX, endZ, end.yaw, end.pitch);

    if (this.overlay) {
      this.overlay.classList.add('hidden');
      setTimeout(() => {
        if (this.overlay) this.overlay.style.display = 'none';
      }, 700);
    }
    if (this.onDone) this.onDone();
  }
}
