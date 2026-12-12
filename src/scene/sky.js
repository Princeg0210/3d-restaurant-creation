import * as THREE from 'three';

/**
 * Gradient sky dome. Colours are driven by the mood controller, which
 * cross-fades the two uniforms. The dome also feeds a PMREM environment
 * so glass and water have something to reflect.
 */
const VERT = /* glsl */ `
  varying vec3 vWorldPosition;
  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const FRAG = /* glsl */ `
  uniform vec3 topColor;
  uniform vec3 bottomColor;
  uniform float offset;
  uniform float exponent;
  varying vec3 vWorldPosition;
  void main() {
    float h = normalize(vWorldPosition + vec3(0.0, offset, 0.0)).y;
    float t = pow(max(h, 0.0), exponent);
    gl_FragColor = vec4(mix(bottomColor, topColor, t), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createSky() {
  const geometry = new THREE.SphereGeometry(400, 32, 16);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      topColor: { value: new THREE.Color('#6ea8dd') },
      bottomColor: { value: new THREE.Color('#dfeaf5') },
      offset: { value: 40 },
      exponent: { value: 0.8 },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'sky';
  mesh.frustumCulled = false;
  return mesh;
}

/** Build an environment map from a flat two-colour sky, for reflections. */
export function buildEnvironment(renderer, topColor, bottomColor) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const dome = createSky();
  dome.material.uniforms.topColor.value.copy(topColor);
  dome.material.uniforms.bottomColor.value.copy(bottomColor);
  // ground half so reflections are not pure sky below the horizon
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(800, 800),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#6a6055') })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -2;
  envScene.add(dome, ground);
  const target = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  dome.geometry.dispose();
  dome.material.dispose();
  ground.geometry.dispose();
  ground.material.dispose();
  return target.texture;
}
