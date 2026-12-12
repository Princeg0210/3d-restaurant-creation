import * as THREE from 'three';
import { buildEnvironment } from './sky.js';

/**
 * Three moods: Day, Sunset, Night.
 * Each preset carries sky colours, sun direction/colour/strength, fill light,
 * exposure, fog and how strongly the table lamps burn.
 */
export const PRESETS = {
  day: {
    label: 'Day',
    skyTop: '#6ea8dd', skyBottom: '#dfeaf5',
    sunColor: '#fff4dd', sunIntensity: 2.6,
    sunDir: [0.45, 0.78, 0.5],
    hemiSky: '#cfe3f5', hemiGround: '#6b6257', hemiIntensity: 0.85,
    exposure: 1.0,
    fog: '#cfe0ea', fogNear: 45, fogFar: 240,
    lamp: 0.15, pools: 0.0, ambient: 0.42,
  },
  sunset: {
    label: 'Sunset',
    skyTop: '#2f3f6b', skyBottom: '#ffb27a',
    sunColor: '#ff9a52', sunIntensity: 2.9,
    sunDir: [0.34, 0.18, 1.0],
    hemiSky: '#f0b98a', hemiGround: '#3f3229', hemiIntensity: 0.55,
    exposure: 1.05,
    fog: '#e0a980', fogNear: 40, fogFar: 220,
    lamp: 1.0, pools: 0.35, ambient: 0.22,
  },
  night: {
    label: 'Night',
    skyTop: '#050a1a', skyBottom: '#182742',
    sunColor: '#9fb8ff', sunIntensity: 0.35,
    sunDir: [0.22, 0.42, 0.88],
    hemiSky: '#22314d', hemiGround: '#120f0d', hemiIntensity: 0.25,
    exposure: 1.18,
    fog: '#0f1729', fogNear: 30, fogFar: 180,
    lamp: 1.9, pools: 1.0, ambient: 0.07,
  },
};

const tmpColor = new THREE.Color();
const tmpVec = new THREE.Vector3();

export class MoodController {
  constructor(scene, renderer, world) {
    this.scene = scene;
    this.renderer = renderer;
    this.world = world;

    this.sun = new THREE.DirectionalLight(0xffffff, 2.2);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const cam = this.sun.shadow.camera;
    cam.left = -24; cam.right = 24; cam.top = 24; cam.bottom = -24;
    cam.near = 1; cam.far = 160;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.035;
    scene.add(this.sun, this.sun.target);

    this.hemi = new THREE.HemisphereLight(0xbfd8ee, 0x4a4038, 0.7);
    scene.add(this.hemi);

    // soft fill from the street side so the facade is never a black wall
    this.ambient = new THREE.AmbientLight(0xffffff, 0.22);
    scene.add(this.ambient);

    this.fill = new THREE.DirectionalLight(0xdfe8f5, 0.55);
    this.fill.position.set(-14, 16, -30);
    scene.add(this.fill);

    // warm pools of light for the night mood
    this.pools = [];
    for (const [x, z] of [[-8, -5], [0, -4], [8, -4], [-6, 2], [4, 3], [0, 10.5]]) {
      const p = new THREE.PointLight(0xffb066, 0, 16, 2);
      p.position.set(x, 3.0, z);
      scene.add(p);
      this.pools.push(p);
    }

    this.state = {
      skyTop: new THREE.Color('#2f3f6b'),
      skyBottom: new THREE.Color('#ffb27a'),
      sunColor: new THREE.Color('#ff9a52'),
      sunIntensity: 2.9,
      sunDir: new THREE.Vector3(0.34, 0.18, 1.0).normalize(),
      hemiSky: new THREE.Color('#f0b98a'),
      hemiGround: new THREE.Color('#3f3229'),
      hemiIntensity: 0.55,
      exposure: 1.05,
      fog: new THREE.Color('#e0a980'),
      fogNear: 40,
      fogFar: 220,
      lamp: 1.0,
      pools: 0.35,
      ambient: 0.22,
    };
    this.from = null;
    this.to = null;
    this.t = 1;
    this.duration = 1.2;
    this.mood = 'sunset';
    this.envTarget = null;
    this.apply();
    this.refreshEnvironment();
  }

  setMood(name, immediate = false) {
    const p = PRESETS[name];
    if (!p) return;
    this.mood = name;
    if (immediate) {
      this.from = null;
      this.t = 1;
      this.snapTo(p);
      this.apply();
      this.refreshEnvironment();
      return;
    }
    this.from = {
      skyTop: this.state.skyTop.clone(),
      skyBottom: this.state.skyBottom.clone(),
      sunColor: this.state.sunColor.clone(),
      sunIntensity: this.state.sunIntensity,
      sunDir: this.state.sunDir.clone(),
      hemiSky: this.state.hemiSky.clone(),
      hemiGround: this.state.hemiGround.clone(),
      hemiIntensity: this.state.hemiIntensity,
      exposure: this.state.exposure,
      fog: this.state.fog.clone(),
      fogNear: this.state.fogNear,
      fogFar: this.state.fogFar,
      lamp: this.state.lamp,
      pools: this.state.pools,
      ambient: this.state.ambient,
    };
    this.to = p;
    this.t = 0;
    this.envRefreshPending = true;
  }

  snapTo(p) {
    const s = this.state;
    s.skyTop.set(p.skyTop);
    s.skyBottom.set(p.skyBottom);
    s.sunColor.set(p.sunColor);
    s.sunIntensity = p.sunIntensity;
    s.sunDir.set(...p.sunDir).normalize();
    s.hemiSky.set(p.hemiSky);
    s.hemiGround.set(p.hemiGround);
    s.hemiIntensity = p.hemiIntensity;
    s.exposure = p.exposure;
    s.fog.set(p.fog);
    s.fogNear = p.fogNear;
    s.fogFar = p.fogFar;
    s.lamp = p.lamp;
    s.pools = p.pools;
    s.ambient = p.ambient;
  }

  lerpState(k) {
    const { from, to, state } = this;
    const mix = (a, b) => a + (b - a) * k;
    state.skyTop.copy(from.skyTop).lerp(tmpColor.set(to.skyTop), k);
    state.skyBottom.copy(from.skyBottom).lerp(tmpColor.set(to.skyBottom), k);
    state.sunColor.copy(from.sunColor).lerp(tmpColor.set(to.sunColor), k);
    state.sunIntensity = mix(from.sunIntensity, to.sunIntensity);
    state.sunDir.copy(from.sunDir).lerp(tmpVec.set(to.sunDir[0], to.sunDir[1], to.sunDir[2]), k).normalize();
    state.hemiSky.copy(from.hemiSky).lerp(tmpColor.set(to.hemiSky), k);
    state.hemiGround.copy(from.hemiGround).lerp(tmpColor.set(to.hemiGround), k);
    state.hemiIntensity = mix(from.hemiIntensity, to.hemiIntensity);
    state.exposure = mix(from.exposure, to.exposure);
    state.fog.copy(from.fog).lerp(tmpColor.set(to.fog), k);
    state.fogNear = mix(from.fogNear, to.fogNear);
    state.fogFar = mix(from.fogFar, to.fogFar);
    state.lamp = mix(from.lamp, to.lamp);
    state.pools = mix(from.pools, to.pools);
    // guard the snapshot: a missing key must never poison the state with NaN
    const safe = (v, fallback) => (Number.isFinite(v) ? v : fallback);
    state.ambient = mix(safe(from.ambient, to.ambient), to.ambient);
  }

  apply() {
    const s = this.state;
    const sky = this.world.sky;
    if (sky) {
      sky.material.uniforms.topColor.value.copy(s.skyTop);
      sky.material.uniforms.bottomColor.value.copy(s.skyBottom);
    }
    this.sun.color.copy(s.sunColor);
    this.sun.intensity = s.sunIntensity;
    this.hemi.color.copy(s.hemiSky);
    this.hemi.groundColor.copy(s.hemiGround);
    this.hemi.intensity = s.hemiIntensity;
    this.fill.intensity = 0.25 + s.hemiIntensity * 0.5;
    this.ambient.intensity = s.ambient;
    this.renderer.toneMappingExposure = s.exposure;
    if (this.scene.fog) {
      this.scene.fog.color.copy(s.fog);
      this.scene.fog.near = s.fogNear;
      this.scene.fog.far = s.fogFar;
    }
    for (const m of this.world.lampMaterials) m.emissiveIntensity = s.lamp;
    if (this.world.tableLampMaterial) this.world.tableLampMaterial.emissiveIntensity = 0.2 + s.lamp * 1.1;
    for (const p of this.pools) p.intensity = s.pools * 18;
  }

  refreshEnvironment() {
    const tex = buildEnvironment(this.renderer, this.state.skyTop, this.state.skyBottom);
    const old = this.envTarget;
    this.scene.environment = tex;
    this.envTarget = tex;
    if (old) old.dispose();
  }

  /** Sun follows the player, snapped to shadow texels so edges stay sharp. */
  update(dt, playerPos) {
    if (this.t < 1) {
      this.t = Math.min(1, this.t + dt / this.duration);
      if (this.from) this.lerpState(this.t * this.t * (3 - 2 * this.t));
      this.apply();
      if (this.t >= 1 && this.envRefreshPending) {
        this.envRefreshPending = false;
        this.refreshEnvironment();
      }
    }
    if (!playerPos) return;
    const dir = this.state.sunDir;
    const texel = (this.sun.shadow.camera.right - this.sun.shadow.camera.left) / this.sun.shadow.mapSize.x;
    const tx = Math.round(playerPos.x / texel) * texel;
    const tz = Math.round(playerPos.z / texel) * texel;
    this.sun.target.position.set(tx, 0, tz);
    this.sun.position.set(tx + dir.x * 45, dir.y * 45 + 1, tz + dir.z * 45);
    this.sun.target.updateMatrixWorld();
  }
}
