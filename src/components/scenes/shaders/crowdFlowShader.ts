export const CROWD_FLOW_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const CROWD_FLOW_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uDensity;
  uniform float uChevronMode;
  uniform float uIsDiversion;
  uniform float uOpacity;
  uniform float uRepeat;

  varying vec2 vUv;

  void main() {
    if (uOpacity <= 0.005) discard;

    // Color grading: Calm Green -> Moderate Amber -> Surge Crimson; or Emerald-Cyan for Diversion
    vec3 emeraldGreen = vec3(0.133, 0.773, 0.369);
    vec3 warmAmber = vec3(0.961, 0.620, 0.043);
    vec3 crimsonRed = vec3(0.937, 0.267, 0.267);
    vec3 diversionCyan = vec3(0.204, 0.827, 0.600);

    vec3 densityCol = mix(
      emeraldGreen,
      warmAmber,
      smoothstep(0.25, 0.62, uDensity)
    );
    densityCol = mix(densityCol, crimsonRed, smoothstep(0.65, 0.88, uDensity));

    vec3 baseCol = mix(densityCol, diversionCyan, uIsDiversion);

    // Laminar brisk speed when calm -> congested bottleneck pulse when saturated
    float flowSpeed = mix(0.85, 0.16, clamp(uDensity, 0.0, 1.0));
    if (uIsDiversion > 0.5) {
      flowSpeed = 1.05;
    }

    float radial = abs(vUv.y - 0.5) * 2.0;
    float pattern = 0.28;

    if (uChevronMode > 0.5) {
      // Procedural pointed chevron wave (>>>) traveling along tube UV.x
      float coord = vUv.x * uRepeat - uTime * flowSpeed - radial * 0.42;
      float saw = fract(coord);
      float chevron = smoothstep(0.45, 0.84, saw) * (1.0 - smoothstep(0.84, 0.98, saw));
      pattern += chevron * 0.88;
    } else {
      float pulse = 0.5 + 0.5 * sin(vUv.x * uRepeat * 3.1415 - uTime * flowSpeed * 6.0);
      pattern += pulse * 0.45;
    }

    // Bottleneck urgent pulse on red saturation
    if (uIsDiversion < 0.5 && uDensity > 0.72) {
      float surgePulse = 0.75 + 0.25 * sin(uTime * 5.2);
      pattern *= surgePulse;
    }

    float edgeFeather = 1.0 - smoothstep(0.55, 1.0, radial);
    vec3 finalCol = min(baseCol * (0.48 + pattern * 0.68), vec3(1.04));
    float alpha = clamp(pattern * edgeFeather * uOpacity, 0.0, 0.96);

    gl_FragColor = vec4(finalCol, alpha);
  }
`;

export const GHAT_RING_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const GHAT_RING_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uDensity;
  uniform float uOpacity;

  varying vec2 vUv;

  void main() {
    if (uOpacity <= 0.005) discard;
    float r = length(vUv - 0.5) * 2.0;
    if (r > 1.0) discard;

    vec3 green = vec3(0.133, 0.773, 0.369);
    vec3 amber = vec3(0.961, 0.620, 0.043);
    vec3 red = vec3(0.937, 0.267, 0.267);

    vec3 col = mix(green, amber, smoothstep(0.25, 0.62, uDensity));
    col = mix(col, red, smoothstep(0.65, 0.88, uDensity));

    float pulseSpeed = mix(1.4, 4.2, clamp(uDensity, 0.0, 1.0));
    float ringWave = exp(-pow((r - (0.58 + 0.14 * sin(uTime * pulseSpeed))) * 11.0, 2.0));
    float outerBand = exp(-pow((r - 0.85) * 14.0, 2.0)) * 0.7;

    float alpha = (ringWave + outerBand) * uOpacity;
    if (alpha <= 0.01) discard;

    gl_FragColor = vec4(min(col * 1.02, vec3(1.04)), alpha);
  }
`;

export function createCrowdFlowUniforms(isDiversion = 0, repeat = 7.0) {
  return {
    uTime: { value: 0 },
    uDensity: { value: 0.3 },
    uChevronMode: { value: 1.0 },
    uIsDiversion: { value: isDiversion },
    uOpacity: { value: 0 },
    uRepeat: { value: repeat },
  };
}
