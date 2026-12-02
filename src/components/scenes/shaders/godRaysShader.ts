import * as THREE from "three";

export const GOD_RAY_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vNormalWorld;

  void main() {
    vUv = uv;
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

export const GOD_RAY_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform vec3 uRayColor;
  uniform vec3 uCameraPos;
  uniform float uSeed;
  uniform float uSimplified;
  uniform float uInvertVertical;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vNormalWorld;

  float hash11(float p) {
    p = fract(p * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
  }

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  void main() {
    if (uOpacity <= 0.005) discard;

    // Soft lateral width taper (widens softly downward or upward depending on beam orientation)
    float along = mix(1.0 - vUv.y, vUv.y, uInvertVertical);
    float widthLimit = mix(0.22, 0.5, along);
    float lateral = abs(vUv.x - 0.5) / max(0.08, widthLimit);
    float lateralFade = pow(max(1.0 - clamp(lateral, 0.0, 1.0), 0.0), 1.85);

    // Smooth top and bottom edge feathering so quad boundaries are invisible
    float vertFade = smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(0.68, 1.0, vUv.y));

    // Grazing-angle fade prevents hard plane silhouettes during orbits
    vec3 viewDir = normalize(uCameraPos - vWorldPos);
    float facingFade = pow(abs(dot(normalize(vNormalWorld), viewDir)), 1.6);

    float shimmer = 0.8 + 0.2 * sin(vUv.x * 16.0 + uTime * 0.45 + uSeed * 9.0);
    if (uSimplified < 0.5) {
      float dustCell = hash21(floor(vec2(vUv.x * 26.0, vUv.y * 42.0 - uTime * 0.35 + uSeed * 11.0)));
      float mote = smoothstep(0.88, 0.99, dustCell) * (0.55 + 0.45 * sin(uTime * 3.0 + dustCell * 24.0));
      float streak = 0.72 + 0.28 * sin(vUv.x * 34.0 - uTime * 0.7 + hash11(uSeed) * 14.0);
      shimmer = shimmer * streak + mote * 0.32;
    }

    float alpha = lateralFade * vertFade * facingFade * shimmer * uOpacity;
    if (alpha <= 0.004) discard;

    vec3 safeColor = min(uRayColor, vec3(1.05));
    gl_FragColor = vec4(safeColor, alpha);
  }
`;

export const RIVER_MIST_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const RIVER_MIST_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform vec3 uMistColor;
  uniform vec3 uWarmTint;
  uniform float uWarmMix;
  uniform vec3 uCameraPos;
  uniform float uSeed;

  varying vec2 vUv;
  varying vec3 vWorldPos;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.12);
    return fract(p.x * p.y);
  }

  float vNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    v += 0.62 * vNoise(p);
    v += 0.38 * vNoise(p * 2.13 + 5.7);
    return v;
  }

  void main() {
    if (uOpacity <= 0.004) discard;

    vec2 uvFlow = vUv * vec2(4.2, 1.8) + vec2(uTime * 0.024 + uSeed * 3.1, -uTime * 0.011);
    float mist = fbm(uvFlow);
    float wisps = smoothstep(0.28, 0.85, mist);

    // Radial edge fade so rectangular plane never shows hard borders
    vec2 centered = (vUv - 0.5) * 2.0;
    float edgeMask = (1.0 - smoothstep(0.45, 1.0, abs(centered.x)))
                   * (1.0 - smoothstep(0.35, 1.0, abs(centered.y)));

    float camDist = length(uCameraPos - vWorldPos);
    float distAtten = smoothstep(5.0, 18.0, camDist) * (1.0 - smoothstep(95.0, 155.0, camDist));

    float alpha = wisps * edgeMask * distAtten * uOpacity;
    if (alpha <= 0.004) discard;

    vec3 col = mix(uMistColor, uWarmTint, uWarmMix * (0.4 + 0.6 * wisps));
    col = min(col, vec3(1.05));
    gl_FragColor = vec4(col, alpha);
  }
`;

export function createGodRayUniforms(seed: number, invertVertical = 0) {
  return {
    uTime: { value: 0 },
    uOpacity: { value: 0.25 },
    uRayColor: { value: new THREE.Color("#E8AE82") },
    uCameraPos: { value: new THREE.Vector3() },
    uSeed: { value: seed },
    uSimplified: { value: 0.0 },
    uInvertVertical: { value: invertVertical },
  };
}

export function createRiverMistUniforms(seed: number) {
  return {
    uTime: { value: 0 },
    uOpacity: { value: 0.3 },
    uMistColor: { value: new THREE.Color("#24334C") },
    uWarmTint: { value: new THREE.Color("#F5B544") },
    uWarmMix: { value: 0.1 },
    uCameraPos: { value: new THREE.Vector3() },
    uSeed: { value: seed },
  };
}
