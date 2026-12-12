import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildLut, LUT_SAMPLE_GLSL } from './lut.js';

/**
 * Post-processing chain, in render order:
 *   1. scene -> HDR buffer
 *   2. bloom (threshold 1.6, so only lamps, signs and the sun bloom)
 *   3. screen-space sun shafts, radial blur toward the sun; step count drops
 *      when the sun leaves the view
 *   4. OutputPass: ACES tone map + sRGB
 *   5. grade: 17^3 LUT per mood, film tone (S-curve is baked into the LUT,
 *      vignette and grain here) and an unsharp mask
 *
 * URL flags switch effects off for comparison: ?grade=0 ?film=0 ?sharp=0
 * ?bloom=0 ?shafts=0 ?fx=0 (fx=0 skips the whole chain).
 */

const ShaftsShader = {
  uniforms: {
    tDiffuse: { value: null },
    uSun: { value: new THREE.Vector2(0.5, 0.5) },
    uSteps: { value: 32 },
    uDensity: { value: 0.85 },
    uDecay: { value: 0.94 },
    uWeight: { value: 0.55 },
    uThreshold: { value: 1.9 },
    uTint: { value: new THREE.Color('#ffd9a8') },
    uEnabled: { value: 1 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uSun;
    uniform float uSteps;
    uniform float uDensity;
    uniform float uDecay;
    uniform float uWeight;
    uniform float uThreshold;
    uniform vec3 uTint;
    uniform float uEnabled;
    varying vec2 vUv;

    void main() {
      vec3 base = texture2D(tDiffuse, vUv).rgb;
      if (uEnabled < 0.5) { gl_FragColor = vec4(base, 1.0); return; }

      vec2 delta = (uSun - vUv) / max(uSteps, 1.0) * uDensity;
      vec2 coord = vUv;
      float illum = 0.0;
      float decay = 1.0;
      for (int i = 0; i < 48; i++) {
        if (float(i) >= uSteps) break;
        coord += delta;
        vec3 s = texture2D(tDiffuse, clamp(coord, 0.0, 1.0)).rgb;
        float lum = dot(s, vec3(0.2126, 0.7152, 0.0722));
        illum += max(0.0, lum - uThreshold) * decay;
        decay *= uDecay;
      }
      illum = min(illum / max(uSteps, 1.0), 0.30);

      float dist = length(uSun - vUv);
      float falloff = smoothstep(0.78, 0.0, dist);
      gl_FragColor = vec4(base + uTint * illum * uWeight * falloff, 1.0);
    }
  `,
};

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uLutA: { value: null },
    uLutB: { value: null },
    uMix: { value: 1 },
    uGrade: { value: 1 },
    uFilm: { value: 1 },
    uSharp: { value: 1 },
    uTime: { value: 0 },
    uResolution: { value: new THREE.Vector2(1, 1) },
    uVignette: { value: 0.42 },
    uGrain: { value: 0.032 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uGrade;
    uniform float uFilm;
    uniform float uSharp;
    uniform float uTime;
    uniform vec2 uResolution;
    uniform float uVignette;
    uniform float uGrain;
    varying vec2 vUv;
    ${LUT_SAMPLE_GLSL}

    void main() {
      vec2 texel = 1.0 / uResolution;
      vec3 col = texture2D(tDiffuse, vUv).rgb;

      // unsharp mask: cheap sharpen that keeps the film grain soft
      if (uSharp > 0.001) {
        vec3 blur = (
          texture2D(tDiffuse, vUv + vec2(texel.x, 0.0)).rgb +
          texture2D(tDiffuse, vUv - vec2(texel.x, 0.0)).rgb +
          texture2D(tDiffuse, vUv + vec2(0.0, texel.y)).rgb +
          texture2D(tDiffuse, vUv - vec2(0.0, texel.y)).rgb
        ) * 0.25;
        col += (col - blur) * uSharp * 0.85;
      }

      // mood colour grade through the 17^3 lookup table
      if (uGrade > 0.001) {
        col = mix(col, applyLut(col), uGrade);
      }

      if (uFilm > 0.001) {
        // soft vignette
        vec2 d = (vUv - 0.5) * vec2(1.18, 1.0);
        float vig = smoothstep(1.02, 0.22, length(d));
        col *= mix(1.0, vig, uVignette * uFilm);
        // light grain, re-seeded each frame
        float grain = fract(sin(dot(vUv * uResolution + uTime * 60.0, vec2(12.9898, 78.233))) * 43758.5453);
        col += (grain - 0.5) * uGrain * uFilm;
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

const BLOOM_BY_MOOD = {
  day: { strength: 0.20, radius: 0.5 },
  sunset: { strength: 0.30, radius: 0.55 },
  night: { strength: 0.75, radius: 0.65 },
};

const SHAFT_BY_MOOD = {
  day: { weight: 0.07, tint: '#fff3d8' },
  sunset: { weight: 0.34, tint: '#ffc78e' },
  night: { weight: 0.10, tint: '#9fb8ff' },
};

export function parseFxFlags(search = window.location.search) {
  const q = new URLSearchParams(search);
  const on = (key) => q.get(key) !== '0';
  return {
    enabled: on('fx'),
    bloom: on('bloom'),
    shafts: on('shafts'),
    grade: on('grade'),
    film: on('film'),
    sharp: on('sharp'),
  };
}

export class PostFx {
  constructor({ renderer, scene, camera, flags = parseFxFlags() }) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.flags = flags;
    this.mood = 'sunset';
    this.mix = 1;
    this.time = 0;

    const size = renderer.getSize(new THREE.Vector2());
    this.composer = new EffectComposer(renderer);
    this.composer.setSize(size.x, size.y);

    this.renderPass = new RenderPass(scene, camera);
    this.composer.addPass(this.renderPass);

    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.3, 0.55, 1.85);
    this.bloom.enabled = flags.bloom;
    this.composer.addPass(this.bloom);

    this.shafts = new ShaderPass(ShaftsShader);
    this.shafts.material.uniforms.uEnabled.value = flags.shafts ? 1 : 0;
    this.composer.addPass(this.shafts);

    this.composer.addPass(new OutputPass());

    this.grade = new ShaderPass(GradeShader);
    const u = this.grade.material.uniforms;
    this.luts = {
      day: buildLut('day'),
      sunset: buildLut('sunset'),
      night: buildLut('night'),
    };
    u.uLutA.value = this.luts.sunset;
    u.uLutB.value = this.luts.sunset;
    u.uGrade.value = flags.grade ? 1 : 0;
    u.uFilm.value = flags.film ? 1 : 0;
    u.uSharp.value = flags.sharp ? 1 : 0;
    u.uResolution.value.set(size.x, size.y);
    this.composer.addPass(this.grade);

    this.setMood('sunset', true);
  }

  setMood(name, immediate = false) {
    if (!this.luts[name]) return;
    if (name === this.mood && !immediate) return;
    const u = this.grade.material.uniforms;
    if (immediate) {
      u.uLutA.value = this.luts[name];
      u.uLutB.value = this.luts[name];
      u.uMix.value = 1;
    } else {
      // keep the table we are coming from as the "from" side of the crossfade
      u.uLutB.value = u.uLutA.value;
      u.uLutA.value = this.luts[name];
      u.uMix.value = 0;
    }
    this.mood = name;
    const b = BLOOM_BY_MOOD[name] || BLOOM_BY_MOOD.sunset;
    this.bloomStrengthTarget = b.strength;
    this.bloomRadiusTarget = b.radius;
    if (immediate) {
      this.bloom.strength = b.strength;
      this.bloom.radius = b.radius;
    }
    const s = SHAFT_BY_MOOD[name] || SHAFT_BY_MOOD.sunset;
    this.shaftWeightTarget = s.weight;
    this.shafts.material.uniforms.uTint.value.set(s.tint);
    if (immediate) this.shafts.material.uniforms.uWeight.value = s.weight;
  }

  setFlags(patch) {
    Object.assign(this.flags, patch);
    this.bloom.enabled = this.flags.bloom;
    this.shafts.material.uniforms.uEnabled.value = this.flags.shafts ? 1 : 0;
    const u = this.grade.material.uniforms;
    u.uGrade.value = this.flags.grade ? 1 : 0;
    u.uFilm.value = this.flags.film ? 1 : 0;
    u.uSharp.value = this.flags.sharp ? 1 : 0;
    return { ...this.flags };
  }

  setSize(w, h) {
    this.composer.setSize(w, h);
    this.grade.material.uniforms.uResolution.value.set(w, h);
  }

  /** Sun screen position + how many blur steps the shafts pass should take. */
  updateSun(sunDirection) {
    const u = this.shafts.material.uniforms;
    const p = this.camera.position.clone().addScaledVector(sunDirection, 400);
    const ndc = p.project(this.camera);
    const inFront = ndc.z < 1;
    const inView = inFront && Math.abs(ndc.x) < 1.15 && Math.abs(ndc.y) < 1.15;
    u.uSun.value.set(ndc.x * 0.5 + 0.5, ndc.y * 0.5 + 0.5);
    // fewer steps when the sun is off screen: the shafts are only a soft wash there
    u.uSteps.value = inView ? 40 : 10;
    u.uWeight.value = (this.shafts.material.uniforms.uWeight.value || 0.5);
    this.sunVisible = inView;
    return inView;
  }

  render(dt, sunDirection) {
    if (!this.flags.enabled) {
      this.renderer.render(this.scene, this.camera);
      return;
    }
    this.time += dt;
    const u = this.grade.material.uniforms;
    u.uTime.value = this.time;
    if (u.uMix.value < 1) u.uMix.value = Math.min(1, u.uMix.value + dt * 1.8);
    if (this.bloomStrengthTarget != null) {
      this.bloom.strength += (this.bloomStrengthTarget - this.bloom.strength) * Math.min(1, dt * 3);
      this.bloom.radius += (this.bloomRadiusTarget - this.bloom.radius) * Math.min(1, dt * 3);
    }
    if (this.shaftWeightTarget != null) {
      const w = this.shafts.material.uniforms.uWeight;
      w.value += (this.shaftWeightTarget - w.value) * Math.min(1, dt * 3);
    }
    if (sunDirection) this.updateSun(sunDirection);
    this.composer.render(dt);
  }
}
