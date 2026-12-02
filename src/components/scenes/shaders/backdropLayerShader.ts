import * as THREE from "three";

export const BACKDROP_LAYER_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const BACKDROP_LAYER_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uTexture;
  uniform sampler2D uFallbackTexture;
  uniform float uTextureMix;
  uniform float uTime;
  uniform float uPhase;
  uniform float uLayerAlpha;
  uniform float uDepthHaze;
  uniform float uBottomFeather;
  uniform float uRimEnabled;
  uniform vec2 uSunOffset2D;
  uniform vec3 uAmbientTint;
  uniform vec3 uSunColor;
  uniform float uRimStrength;
  uniform vec3 uUplightColor;
  uniform float uUplightStrength;
  uniform vec3 uFogColor;
  uniform vec3 uAtmoBlueTint;
  uniform float uNightFactor;

  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vec4 texPrimary = texture2D(uTexture, vUv);
    vec4 texFallback = texture2D(uFallbackTexture, vUv);
    vec4 tex = mix(texFallback, texPrimary, clamp(uTextureMix, 0.0, 1.0));

    // Crisp alpha cut with smooth anti-aliased edge
    if (tex.a < 0.04) discard;
    float smoothAlpha = smoothstep(0.04, 0.18, tex.a);

    // Relight daytime architectural albedo into Time-of-Day atmosphere
    float luma = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
    vec3 relit = tex.rgb * uAmbientTint;

    // Preserve upper stonework / cliff relief subtly at higher elevations
    relit = mix(relit, relit * 1.18 + uSunColor * (luma * 0.12), smoothstep(0.18, 0.85, vUv.y));

    // Procedural silhouette backlit sun / moon rim light (Ultra quality only)
    if (uRimEnabled > 0.5 && uRimStrength > 0.01) {
      vec2 stepUv = uSunOffset2D * 0.0045;
      float nA1 = mix(
        texture2D(uFallbackTexture, clamp(vUv + stepUv, 0.0, 1.0)).a,
        texture2D(uTexture, clamp(vUv + stepUv, 0.0, 1.0)).a,
        clamp(uTextureMix, 0.0, 1.0)
      );
      float nA2 = mix(
        texture2D(uFallbackTexture, clamp(vUv + stepUv * 2.1, 0.0, 1.0)).a,
        texture2D(uTexture, clamp(vUv + stepUv * 2.1, 0.0, 1.0)).a,
        clamp(uTextureMix, 0.0, 1.0)
      );
      float edge = clamp(max(tex.a - nA1, tex.a - nA2), 0.0, 1.0);
      vec3 nightMoonEdge = vec3(0.42, 0.58, 0.86);
      vec3 rimCol = mix(uSunColor, nightMoonEdge, uNightFactor * 0.72);
      relit += rimCol * edge * uRimStrength * 0.95;
    }

    // Warm diya bounce-light and flickering ghat uplight on lower third
    if (uUplightStrength > 0.01) {
      float lowerThird = 1.0 - smoothstep(0.0, 0.42, vUv.y);
      float flicker = 0.78 + 0.22 * sin(uTime * 3.1 + vUv.x * 14.0 + vWorldPos.x * 0.08);
      relit += uUplightColor * lowerThird * flicker * uUplightStrength * (0.45 + 0.55 * luma);
    }

    // Aerial perspective: distant layers shift cooler/bluer during daylight & dissolve into HDRI horizon fog
    float dayElev = clamp(1.0 - uNightFactor, 0.0, 1.0) * clamp(uSunOffset2D.y * 1.15, 0.0, 1.0);
    vec3 aerialBlue = mix(uFogColor, uAtmoBlueTint, 0.52 * dayElev);
    float totalHaze = clamp(uDepthHaze + uDepthHaze * 0.28 * dayElev, 0.0, 0.88);
    vec3 finalCol = mix(relit, aerialBlue, totalHaze);
    finalCol = mix(finalCol, uFogColor, clamp(uDepthHaze * 0.45, 0.0, 0.65));

    // Soft bottom-edge water seam feather + lateral outer horizon vignette
    float bottomMask = smoothstep(0.0, max(0.02, uBottomFeather), vUv.y);
    float sideMask = smoothstep(0.0, 0.04, vUv.x) * (1.0 - smoothstep(0.96, 1.0, vUv.x));

    // Bloom-safe luminance cap
    finalCol = min(finalCol, vec3(1.08));

    gl_FragColor = vec4(finalCol, smoothAlpha * bottomMask * sideMask * uLayerAlpha);
  }
`;

export interface BackdropLayerUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uTexture: THREE.IUniform<THREE.Texture>;
  uFallbackTexture: THREE.IUniform<THREE.Texture>;
  uTextureMix: THREE.IUniform<number>;
  uTime: THREE.IUniform<number>;
  uPhase: THREE.IUniform<number>;
  uLayerAlpha: THREE.IUniform<number>;
  uDepthHaze: THREE.IUniform<number>;
  uBottomFeather: THREE.IUniform<number>;
  uRimEnabled: THREE.IUniform<number>;
  uSunOffset2D: THREE.IUniform<THREE.Vector2>;
  uAmbientTint: THREE.IUniform<THREE.Color>;
  uSunColor: THREE.IUniform<THREE.Color>;
  uRimStrength: THREE.IUniform<number>;
  uUplightColor: THREE.IUniform<THREE.Color>;
  uUplightStrength: THREE.IUniform<number>;
  uFogColor: THREE.IUniform<THREE.Color>;
  uAtmoBlueTint: THREE.IUniform<THREE.Color>;
  uNightFactor: THREE.IUniform<number>;
}

export function createBackdropLayerUniforms(
  fallbackTexture: THREE.Texture,
  depthHaze: number,
  bottomFeather: number,
  rimEnabled: number
): BackdropLayerUniforms {
  return {
    uTexture: { value: fallbackTexture },
    uFallbackTexture: { value: fallbackTexture },
    uTextureMix: { value: 0.0 },
    uTime: { value: 0.0 },
    uPhase: { value: 0.08 },
    uLayerAlpha: { value: 1.0 },
    uDepthHaze: { value: depthHaze },
    uBottomFeather: { value: bottomFeather },
    uRimEnabled: { value: rimEnabled },
    uSunOffset2D: { value: new THREE.Vector2(0.4, 0.7) },
    uAmbientTint: { value: new THREE.Color("#6B7FA6") },
    uSunColor: { value: new THREE.Color("#E8AE82") },
    uRimStrength: { value: 0.6 },
    uUplightColor: { value: new THREE.Color("#F5B544") },
    uUplightStrength: { value: 0.3 },
    uFogColor: { value: new THREE.Color("#24334C") },
    uAtmoBlueTint: { value: new THREE.Color("#6C8AB8") },
    uNightFactor: { value: 0.0 },
  };
}
