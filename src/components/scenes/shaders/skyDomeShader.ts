import * as THREE from "three";

export const SKY_DOME_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;

  void main() {
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const SKY_DOME_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;
  uniform vec3 uZenithColor;
  uniform vec3 uMidSkyColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uFogColor;
  uniform vec3 uSunDirection;
  uniform vec3 uSunColor;
  uniform vec3 uSunGlowColor;
  uniform float uSunIntensity;
  uniform vec3 uMoonDirection;
  uniform float uNightFactor;
  uniform float uCloudDetail;
  uniform float uCloudWarmth;

  varying vec3 vWorldDir;

  float hash31(vec3 p) {
    p = fract(p * vec3(443.8975, 397.2973, 491.1871));
    p += dot(p, p.yxz + 19.19);
    return fract((p.x + p.y) * p.z);
  }

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float starLayer(vec3 dir, float scale, float threshold, float time) {
    vec3 scaled = dir * scale;
    vec3 cell = floor(scaled);
    vec3 local = fract(scaled) - 0.5;
    float h = hash31(cell);
    if (h < threshold) return 0.0;

    vec3 jitter = vec3(
      hash31(cell + 13.1) - 0.5,
      hash31(cell + 29.7) - 0.5,
      hash31(cell + 53.3) - 0.5
    ) * 0.45;

    float d = length(local - jitter);
    float radius = mix(0.08, 0.22, fract(h * 17.3));
    float star = 1.0 - smoothstep(radius * 0.25, radius, d);
    float twinkle = 0.62 + 0.38 * sin(time * (1.1 + fract(h * 31.7) * 1.9) + h * 47.0);
    return star * twinkle;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float y = clamp(dir.y, -1.0, 1.0);

    // 1. Multi-stop atmospheric sky gradient
    float midFactor = smoothstep(0.0, 0.32, y);
    float zenithFactor = smoothstep(0.22, 0.88, y);
    vec3 skyCol = mix(uHorizonColor, uMidSkyColor, midFactor);
    skyCol = mix(skyCol, uZenithColor, zenithFactor);

    // 2. Dawn & Sunset atmospheric Mie/Rayleigh sun glow + soft disc
    vec3 sunDir = normalize(uSunDirection);
    float sunDot = dot(dir, sunDir);
    float sunElevationVis = smoothstep(-0.22, 0.14, sunDir.y);

    float mieWide = pow(max(sunDot, 0.0), 6.0);
    float horizonBand = exp(-abs(max(y, -0.02) - 0.04) * 12.0) * pow(max(sunDot, 0.0), 2.5);
    float skyRayGlow = (mieWide * 0.55 + horizonBand * 0.45) * uSunIntensity * sunElevationVis;
    skyCol += uSunGlowColor * skyRayGlow;

    float discAtten = smoothstep(0.01, 0.16, sunDir.y) * smoothstep(-0.02, 0.12, y);
    float sunDisc = smoothstep(0.9982, 0.9994, sunDot) * discAtten * uSunIntensity;
    skyCol += uSunColor * sunDisc * 0.95;

    // 3. Subtle wispy horizon clouds (Ultra quality only)
    if (uCloudDetail > 0.5 && y > 0.015) {
      vec2 cloudUv = dir.xz / (y + 0.22) * 1.35 + vec2(uTime * 0.008, uTime * 0.003);
      float n1 = valueNoise(cloudUv);
      float n2 = valueNoise(cloudUv * 2.15 + 7.4);
      float fbm = n1 * 0.65 + n2 * 0.35;
      float cloudShape = smoothstep(0.56, 0.84, fbm);
      float cloudBand = smoothstep(0.015, 0.12, y) * (1.0 - smoothstep(0.24, 0.48, y));
      float sunForward = 0.25 + 0.75 * pow(max(sunDot, 0.0), 3.0);
      vec3 cloudTint = mix(uMidSkyColor * 1.15, uSunGlowColor, uCloudWarmth * sunForward);
      skyCol = mix(skyCol, cloudTint, cloudShape * cloudBand * 0.28 * (1.0 - uNightFactor * 0.65));
    }

    // 4. Procedural Crescent Moon (signed-distance angular disc on tangent plane)
    vec3 moonDir = normalize(uMoonDirection);
    float moonVis = smoothstep(0.65, 0.90, uPhase);
    float moonFront = step(0.0, dot(dir, moonDir));
    vec3 worldUp = vec3(0.0, 1.0, 0.0);
    vec3 moonRight = normalize(cross(worldUp, moonDir));
    vec3 moonUp = cross(moonDir, moonRight);

    vec2 moonLocal = vec2(dot(dir, moonRight), dot(dir, moonUp));
    float fullMoonDisc = (1.0 - smoothstep(0.0252, 0.0268, length(moonLocal))) * moonFront;
    float occluderDisc = (1.0 - smoothstep(0.0235, 0.0255, length(moonLocal - vec2(-0.011, 0.007)))) * moonFront;
    float crescentMask = clamp(fullMoonDisc - occluderDisc, 0.0, 1.0);
    float earthshineMask = clamp(fullMoonDisc - crescentMask, 0.0, 1.0);

    float moonHalo = pow(max(dot(dir, moonDir), 0.0), 48.0) * 0.24 * moonVis;
    skyCol += vec3(0.88, 0.85, 0.78) * moonHalo;
    skyCol = mix(skyCol, vec3(0.10, 0.13, 0.20), earthshineMask * moonVis * 0.65);
    skyCol = mix(skyCol, vec3(1.04, 0.98, 0.86), crescentMask * moonVis);

    // Mask out stars strictly behind the entire lunar disc (including dark earthshine side)
    float moonOccluderMask = 1.0 - fullMoonDisc * moonVis;

    // 5. Two-layer procedural twinkling starfield (zero textures)
    float starHorizMask = smoothstep(0.06, 0.28, y);
    float starMaster = uNightFactor * starHorizMask * moonOccluderMask;
    if (starMaster > 0.01) {
      float faintStars = starLayer(dir, 160.0, 0.968, uTime);
      float heroStars = starLayer(dir + vec3(0.37, 0.19, 0.51), 72.0, 0.978, uTime * 1.15);

      float temp = hash31(floor(dir * 72.0) + 7.7);
      vec3 heroCol = mix(vec3(0.80, 0.89, 1.04), vec3(1.04, 0.94, 0.80), temp);

      skyCol += vec3(0.76, 0.84, 0.98) * faintStars * starMaster * 0.52;
      skyCol += heroCol * heroStars * starMaster * 0.92;
    }

    // 6. Zero-seam horizon blend into FogExp2 color
    float fogHorizonMix = smoothstep(0.08, -0.04, y);
    skyCol = mix(skyCol, uFogColor, fogHorizonMix);

    // Safety cap for UnrealBloomPass so sky/stars never over-bloom
    skyCol = min(skyCol, vec3(1.12));

    gl_FragColor = vec4(skyCol, 1.0);
  }
`;

export interface SkyDomeUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uTime: THREE.IUniform<number>;
  uPhase: THREE.IUniform<number>;
  uZenithColor: THREE.IUniform<THREE.Color>;
  uMidSkyColor: THREE.IUniform<THREE.Color>;
  uHorizonColor: THREE.IUniform<THREE.Color>;
  uFogColor: THREE.IUniform<THREE.Color>;
  uSunDirection: THREE.IUniform<THREE.Vector3>;
  uSunColor: THREE.IUniform<THREE.Color>;
  uSunGlowColor: THREE.IUniform<THREE.Color>;
  uSunIntensity: THREE.IUniform<number>;
  uMoonDirection: THREE.IUniform<THREE.Vector3>;
  uNightFactor: THREE.IUniform<number>;
  uCloudDetail: THREE.IUniform<number>;
  uCloudWarmth: THREE.IUniform<number>;
}

export function createSkyDomeUniforms(
  initialCloudDetail: number
): SkyDomeUniforms {
  return {
    uTime: { value: 0 },
    uPhase: { value: 0.2 },
    uZenithColor: { value: new THREE.Color("#2B6CB0") },
    uMidSkyColor: { value: new THREE.Color("#70B5E8") },
    uHorizonColor: { value: new THREE.Color("#FFE2B0") },
    uFogColor: { value: new THREE.Color("#D6E8F6") },
    uSunDirection: { value: new THREE.Vector3(0.35, 0.36, -0.86).normalize() },
    uSunColor: { value: new THREE.Color("#FFF2D2") },
    uSunGlowColor: { value: new THREE.Color("#FFD08A") },
    uSunIntensity: { value: 1.35 },
    uMoonDirection: { value: new THREE.Vector3(0.22, 0.33, -0.918).normalize() },
    uNightFactor: { value: 0.0 },
    uCloudDetail: { value: initialCloudDetail },
    uCloudWarmth: { value: 0.62 },
  };
}
