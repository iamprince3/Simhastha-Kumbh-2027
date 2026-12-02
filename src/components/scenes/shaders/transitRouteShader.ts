import * as THREE from "three";

export const TRANSIT_PULSE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const TRANSIT_PULSE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColor;
  uniform float uHighlight;
  uniform float uOpacity;
  uniform float uSpeed;

  varying vec2 vUv;

  void main() {
    // Tube UV.x runs from origin (0.0) -> Nashik/Trimbakeshwar destination (1.0)
    float streamA = fract(vUv.x * 3.0 - uTime * uSpeed);
    float pulseA = smoothstep(0.55, 0.96, streamA) * (1.0 - smoothstep(0.96, 1.0, streamA));

    float streamB = fract(vUv.x * 6.0 - uTime * (uSpeed * 1.45) + 0.35);
    float pulseB = smoothstep(0.68, 0.97, streamB) * 0.65;

    float baseRibbon = 0.24;
    float brightness = (baseRibbon + pulseA * 0.95 + pulseB * 0.55) * uHighlight;
    float alpha = clamp((0.28 + pulseA * 0.72 + pulseB * 0.35) * uOpacity, 0.0, 1.0);

    vec3 coreWhite = vec3(1.0, 0.94, 0.80);
    vec3 col = mix(uColor, coreWhite, pulseA * 0.52);
    col = min(col * brightness, vec3(1.08));

    gl_FragColor = vec4(col, alpha);
  }
`;

export const HOLO_TERRAIN_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying float vElev;

  void main() {
    vUv = uv;
    vElev = position.y;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const HOLO_TERRAIN_FRAGMENT_SHADER = /* glsl */ `
  uniform float uOpacity;
  uniform vec3 uBaseColor;
  uniform vec3 uGridColor;
  uniform float uRadialFade;

  varying vec2 vUv;
  varying float vElev;

  void main() {
    vec2 centered = (vUv - 0.5) * 2.0;
    float edgeDist = length(centered);
    float radialMask = 1.0 - smoothstep(0.55, 1.02, edgeDist * uRadialFade);
    if (radialMask <= 0.01) discard;

    // Fine holographic cartographic grid lines + coordinate ticks
    vec2 gridUv = vUv * 22.0;
    vec2 f = abs(fract(gridUv - 0.5) - 0.5) / fwidth(gridUv);
    float line = 1.0 - min(min(f.x, f.y), 1.0);

    // Subtle elevation contour highlight
    float contour = 1.0 - smoothstep(0.0, 0.14, abs(fract(vElev * 0.9) - 0.5));

    vec3 col = mix(uBaseColor, uGridColor, clamp(line * 0.28 + contour * 0.18 + vElev * 0.06, 0.0, 0.65));
    gl_FragColor = vec4(col, radialMask * 0.88 * uOpacity);
  }
`;

export function createTransitPulseUniforms(
  colorHex: string,
  speed = 0.42
): {
  [uniform: string]: THREE.IUniform<unknown>;
  uTime: THREE.IUniform<number>;
  uColor: THREE.IUniform<THREE.Color>;
  uHighlight: THREE.IUniform<number>;
  uOpacity: THREE.IUniform<number>;
  uSpeed: THREE.IUniform<number>;
} {
  return {
    uTime: { value: 0 },
    uColor: { value: new THREE.Color(colorHex) },
    uHighlight: { value: 1.0 },
    uOpacity: { value: 1.0 },
    uSpeed: { value: speed },
  };
}
