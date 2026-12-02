import * as THREE from "three";

export interface FilmicFinalUniforms {
  tDiffuse: { value: THREE.Texture | null };
  uTime: { value: number };
  uResolution: { value: THREE.Vector2 };
  uVignetteStrength: { value: number };
  uGrainStrength: { value: number };
  uChromaticOffset: { value: number };
}

/**
 * Post-bloom final filmic pass:
 * - Soft radial vignette (<= 0.22)
 * - Ultra-subtle temporal luminance grain (<= 0.018)
 * - Camera-velocity-coupled subtle radial chromatic aberration (<= 0.0018)
 *
 * Disabled cleanly on Balanced tier (filmicPass.enabled = false) without touching the composer chain.
 */
export const FilmicFinalShader = {
  name: "FilmicFinalShader",
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uVignetteStrength: { value: 0.2 },
    uGrainStrength: { value: 0.016 },
    uChromaticOffset: { value: 0.0 },
  } satisfies FilmicFinalUniforms,
  vertexShader: /* glsl */ `
    varying vec2 vUv;

    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec2 uResolution;
    uniform float uVignetteStrength;
    uniform float uGrainStrength;
    uniform float uChromaticOffset;

    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float radius = length(centered);

      vec3 color;
      if (uChromaticOffset > 0.00004) {
        vec2 offset = centered * clamp(uChromaticOffset, 0.0, 0.0018);
        float r = texture2D(tDiffuse, clamp(vUv + offset, 0.001, 0.999)).r;
        float g = texture2D(tDiffuse, vUv).g;
        float b = texture2D(tDiffuse, clamp(vUv - offset, 0.001, 0.999)).b;
        color = vec3(r, g, b);
      } else {
        color = texture2D(tDiffuse, vUv).rgb;
      }

      // Soft warm-edge radial vignette (preserves dark night sky without crushing blacks)
      float vigMask = smoothstep(0.32, 0.92, radius);
      float vignette = 1.0 - vigMask * clamp(uVignetteStrength, 0.0, 0.22);
      color *= vignette;

      // Subtle temporal film grain to break dark sky & water gradient banding
      float frameJitter = fract(uTime * 23.97) * 197.0;
      float noise = hash12(gl_FragCoord.xy + vec2(frameJitter, frameJitter * 0.63)) - 0.5;
      color += vec3(noise * clamp(uGrainStrength, 0.0, 0.018));

      gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
    }
  `,
};
