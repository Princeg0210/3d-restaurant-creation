import * as THREE from 'three';

/**
 * Colour grade lookup tables, generated in code as a 17x17x17 lattice laid out
 * as a 289x17 atlas (17 blue slices of 17x17). Each mood gets its own table:
 * split toning (cool shadows, warm highlights), an S-curve, a saturation push
 * and a small black lift. Nothing is downloaded, so there is no asset licence
 * to track; the tables are deterministic from the numbers below.
 */
export const LUT_SIZE = 17;

export const LUT_GRADES = {
  day: {
    shadowTint: [0.62, 0.72, 0.88], shadowAmount: 0.10,
    highTint: [1.0, 0.97, 0.90], highAmount: 0.10,
    curve: 0.30, contrast: 1.04, saturation: 1.05, lift: 0.004,
  },
  sunset: {
    shadowTint: [0.42, 0.50, 0.70], shadowAmount: 0.20,
    highTint: [1.0, 0.80, 0.55], highAmount: 0.26,
    curve: 0.38, contrast: 1.08, saturation: 1.14, lift: 0.006,
  },
  night: {
    shadowTint: [0.34, 0.46, 0.72], shadowAmount: 0.26,
    highTint: [1.0, 0.86, 0.64], highAmount: 0.14,
    curve: 0.26, contrast: 1.02, saturation: 0.92, lift: 0.014,
  },
};

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

function gradeChannel(rgb, g) {
  const luma = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  const out = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    let v = rgb[i];
    // S-curve (smoothstep blended in) then a small contrast pivot
    const sc = v * v * (3 - 2 * v);
    v = v * (1 - g.curve) + sc * g.curve;
    v = (v - 0.5) * g.contrast + 0.5;
    // split toning: shadows pulled toward one hue, highlights toward another
    const shadowW = (1 - luma) * (1 - luma);
    const highW = luma * luma;
    v += (g.shadowTint[i] - 0.5) * shadowW * g.shadowAmount;
    v += (g.highTint[i] - 0.5) * highW * g.highAmount;
    // saturation around luma
    v = luma + (v - luma) * g.saturation;
    // black lift so the night grade never crushes to pure black
    v = g.lift + v * (1 - g.lift);
    out[i] = clamp01(v);
  }
  return out;
}

/** Build a DataTexture atlas for one mood. */
export function buildLut(moodName) {
  const g = LUT_GRADES[moodName] || LUT_GRADES.sunset;
  const N = LUT_SIZE;
  const data = new Uint8Array(N * N * N * 4);
  const rgb = [0, 0, 0];
  for (let b = 0; b < N; b++) {
    for (let gr = 0; gr < N; gr++) {
      for (let r = 0; r < N; r++) {
        rgb[0] = r / (N - 1);
        rgb[1] = gr / (N - 1);
        rgb[2] = b / (N - 1);
        const o = gradeChannel(rgb, g);
        const x = b * N + r;
        const y = gr;
        const i = (y * N * N + x) * 4;
        data[i] = Math.round(o[0] * 255);
        data[i + 1] = Math.round(o[1] * 255);
        data[i + 2] = Math.round(o[2] * 255);
        data[i + 3] = 255;
      }
    }
  }
  const tex = new THREE.DataTexture(data, N * N, N, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export const LUT_SAMPLE_GLSL = /* glsl */ `
  uniform sampler2D uLutA;
  uniform sampler2D uLutB;
  uniform float uMix;

  vec3 lutLookup(sampler2D lut, vec3 c) {
    const float N = ${LUT_SIZE}.0;
    c = clamp(c, 0.0, 1.0);
    float sliceSize = 1.0 / N;
    float slicePixel = sliceSize / N;
    float inner = slicePixel * (N - 1.0);
    float z0 = floor(c.b * (N - 1.0));
    float z1 = min(z0 + 1.0, N - 1.0);
    float xOffset = slicePixel * 0.5 + c.r * inner;
    float yRange = (N - 1.0) / N;
    float yOffset = (1.0 - yRange) * 0.5 + c.g * yRange;
    vec3 s0 = texture2D(lut, vec2(xOffset + z0 * sliceSize, yOffset)).rgb;
    vec3 s1 = texture2D(lut, vec2(xOffset + z1 * sliceSize, yOffset)).rgb;
    return mix(s0, s1, fract(c.b * (N - 1.0)));
  }

  vec3 applyLut(vec3 c) {
    return mix(lutLookup(uLutA, c), lutLookup(uLutB, c), uMix);
  }
`;
