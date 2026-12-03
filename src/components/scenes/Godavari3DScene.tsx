"use client";

import React, { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { useAudioSoundscape } from "@/lib/audio/AudioContextProvider";
import { useCapability } from "@/lib/capability/CapabilityProvider";
import type { QualityPresetConfig } from "@/lib/capability/qualityPresets";
import {
  MAX_COMMUNITY_DIYA_POOL,
  MAX_COMMUNITY_WISH_LABELS,
  MAX_OFFERED_DIYA_POOL,
  useDiyaOffering,
  type PersonalDiyaOffering,
} from "@/lib/scene/DiyaOfferingContext";
import type { LiveDiyaEvent } from "@/lib/realtime/diyaModeration";
import { useGhatFocus } from "@/lib/scene/GhatFocusContext";
import { useGuidedDarshan } from "@/lib/scene/GuidedDarshanContext";
import { useHudUi } from "@/lib/scene/HudUiContext";
import {
  EXPLORER_POIS,
  GHAT_ANCHOR_IDS,
  LANDMARK_WORLD_COORDS,
  type GhatAnchorId,
} from "@/lib/scene/landmarkCoords";
import {
  computeSunDirection,
  MOON_DIRECTION_TUPLE,
  sampleAtmosphereAtPhase,
} from "@/lib/scene/lightingPresets";
import {
  HdriEnvironmentManager,
  type HdriPresetKey,
} from "@/lib/scene/hdriEnvironment";
import { useTimeOfDay } from "@/lib/scene/TimeOfDayContext";
import {
  TRIMBAK_WAYPOINT_IDS,
  useTransitRoute,
} from "@/lib/scene/TransitRouteContext";
import { TWIN_BADGE_IDS, useCrowdTwin } from "@/lib/sim/CrowdTwinContext";
import { useScrollController } from "@/motion/ScrollProvider";
import { BackdropLayers25DManager } from "./BackdropLayers25D";
import { CrowdFlowTwinStageManager } from "./CrowdFlowTwinStage";
import type { BackdropLayerId } from "./proceduralBackdropTextures";
import { TransitRouteStageManager } from "./TransitRouteStage";
import { createPbrMaterialBundle } from "./pbrMaterialFactory";
import {
  createArchitecturalLandmarks,
  type OptionalModelKey,
} from "./architecturalLandmarks";
import { createRealRoadCorridor } from "./RealRoadCorridor";
import { createNashikTerrain } from "./nashikTerrain";
import {
  createNashikCityAndRoads,
  type HighlightCorridorKey,
} from "./nashikCityAndRoads";
import { createAncientStructures } from "./ancientStructures";
import { createHeritageBuildings } from "./heritageBuildings";
import { createSacredFoliage } from "./sacredFoliage";
import {
  createGodRayUniforms,
  createRiverMistUniforms,
  GOD_RAY_FRAGMENT_SHADER,
  GOD_RAY_VERTEX_SHADER,
  RIVER_MIST_FRAGMENT_SHADER,
  RIVER_MIST_VERTEX_SHADER,
} from "./shaders/godRaysShader";
import {
  createSkyDomeUniforms,
  SKY_DOME_FRAGMENT_SHADER,
  SKY_DOME_VERTEX_SHADER,
} from "./shaders/skyDomeShader";
import { FilmicFinalShader } from "./shaders/filmicShader";

const WATER_Y = 0.0;
const MAX_RIPPLE_SLOTS = 16;
const SHORELINE_LAMP_X_COORDS = [-32, -16, -2, 8, 22, 36] as const;

function sampleRiverWave(x: number, z: number, t: number): number {
  const w1 =
    Math.sin(x * 0.22 + t * 1.15) * Math.cos(z * 0.16 + t * 0.85) * 0.22;
  const w2 = Math.sin(x * 0.55 - t * 1.65 + z * 0.35) * 0.09;
  const w3 = Math.cos(z * 0.92 + t * 2.1 - x * 0.28) * 0.04;
  return w1 + w2 + w3;
}

function sampleWaveSlope(
  x: number,
  z: number,
  t: number
): { dx: number; dz: number } {
  const eps = 0.15;
  const hL = sampleRiverWave(x - eps, z, t);
  const hR = sampleRiverWave(x + eps, z, t);
  const hD = sampleRiverWave(x, z - eps, t);
  const hU = sampleRiverWave(x, z + eps, t);
  return {
    dx: (hR - hL) / (2 * eps),
    dz: (hU - hD) / (2 * eps),
  };
}

function createCrossedFlameGeometry(): THREE.BufferGeometry {
  const geoA = new THREE.PlaneGeometry(0.28, 0.54, 1, 8);
  geoA.translate(0, 0.27, 0);

  const geoB = new THREE.PlaneGeometry(0.28, 0.54, 1, 8);
  geoB.translate(0, 0.27, 0);
  geoB.rotateY(Math.PI / 2);

  const posA = geoA.getAttribute("position");
  const posB = geoB.getAttribute("position");
  const uvA = geoA.getAttribute("uv");
  const uvB = geoB.getAttribute("uv");
  const idxA = geoA.getIndex();
  const idxB = geoB.getIndex();

  const merged = new THREE.BufferGeometry();
  const positions = new Float32Array((posA.count + posB.count) * 3);
  positions.set(posA.array as Float32Array, 0);
  positions.set(posB.array as Float32Array, posA.count * 3);

  const uvs = new Float32Array((uvA.count + uvB.count) * 2);
  uvs.set(uvA.array as Float32Array, 0);
  uvs.set(uvB.array as Float32Array, uvA.count * 2);

  const indexArrA = idxA ? Array.from(idxA.array) : [];
  const indexArrB = idxB
    ? Array.from(idxB.array).map((v) => v + posA.count)
    : [];

  merged.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  merged.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  merged.setIndex([...indexArrA, ...indexArrB]);

  geoA.dispose();
  geoB.dispose();
  return merged;
}

function createSculptedHeroDiyaGeometry(): THREE.BufferGeometry {
  const points = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.18, 0.0),
    new THREE.Vector2(0.24, 0.045),
    new THREE.Vector2(0.34, 0.13),
    new THREE.Vector2(0.39, 0.19),
    new THREE.Vector2(0.35, 0.21),
    new THREE.Vector2(0.27, 0.12),
    new THREE.Vector2(0.0, 0.07),
  ];
  return new THREE.LatheGeometry(points, 18);
}

const RIVER_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec4 uRipples[16];
  uniform int uMaxRipples;

  varying vec3 vWorldPos;
  varying float vWaveHeight;

  float riverWave(vec2 p, float t) {
    float w1 = sin(p.x * 0.22 + t * 1.15) * cos(p.y * 0.16 + t * 0.85) * 0.22;
    float w2 = sin(p.x * 0.55 - t * 1.65 + p.y * 0.35) * 0.09;
    float w3 = cos(p.y * 0.92 + t * 2.1 - p.x * 0.28) * 0.04;
    return w1 + w2 + w3;
  }

  float rippleDisplacement(vec2 p, float t) {
    float sum = 0.0;
    for (int i = 0; i < 16; i++) {
      if (i >= uMaxRipples) break;
      vec4 rip = uRipples[i];
      if (rip.w <= 0.001) continue;
      float age = t - rip.z;
      if (age < 0.0 || age > 4.5) continue;
      float dist = length(p - rip.xy);
      float front = smoothstep(dist - 0.65, dist + 0.1, age * 3.8);
      float env = rip.w * exp(-dist * 0.22) * exp(-age * 0.72) * front;
      sum += sin(dist * 3.1 - age * 7.2) * env;
    }
    return sum * 0.14;
  }

  void main() {
    vec3 pos = position;
    vec4 baseWorld = modelMatrix * vec4(pos, 1.0);
    float h = riverWave(pos.xz, uTime) + rippleDisplacement(baseWorld.xz, uTime);
    pos.y += h;
    vec4 worldPosition = modelMatrix * vec4(pos, 1.0);
    vWorldPos = worldPosition.xyz;
    vWaveHeight = h;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const RIVER_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;
  uniform float uWaveDetail;
  uniform float uFlowSpeed;
  uniform float uShoreZ;
  uniform float uFoamEnabled;
  uniform sampler2D uEnvMap;
  uniform bool uHasEnvMap;
  uniform vec3 uAmbientColor;
  uniform vec3 uCameraPos;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  uniform vec3 uWaterDeepColor;
  uniform vec3 uWaterHorizonColor;
  uniform vec3 uSunColor;
  uniform vec3 uSunDirection;
  uniform float uSunIntensity;
  uniform vec3 uMoonDirection;
  uniform float uNightFactor;
  uniform float uGlowStrength;
  uniform vec4 uRipples[16];
  uniform int uMaxRipples;
  uniform vec3 uLampPositions[6];
  uniform float uLampReflectionsEnabled;

  varying vec3 vWorldPos;
  varying float vWaveHeight;

  const float PI = 3.14159265359;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  vec3 sampleEquirectEnv(vec3 dir) {
    vec3 d = normalize(dir);
    float phi = atan(d.z, d.x);
    float theta = acos(clamp(d.y, -1.0, 1.0));
    vec2 uv = vec2(phi / (2.0 * PI) + 0.5, 1.0 - theta / PI);
    return texture2D(uEnvMap, uv).rgb;
  }

  float rippleHeight(vec2 p, float t) {
    float w1 = sin(p.x * 0.22 + t * 1.15) * cos(p.y * 0.16 + t * 0.85) * 0.22;
    float w2 = sin(p.x * 0.55 - t * 1.65 + p.y * 0.35) * 0.09;
    float micro = (sin(p.x * 2.2 + t * 2.4 + p.y * 1.4) * 0.024
                + cos(p.y * 2.9 - t * 2.8 + p.x * 0.9) * 0.018) * uWaveDetail;
    return w1 + w2 + micro;
  }

  float evalInteractiveRipples(vec2 p, float t, out vec2 grad) {
    float sum = 0.0;
    grad = vec2(0.0);
    for (int i = 0; i < 16; i++) {
      if (i >= uMaxRipples) break;
      vec4 rip = uRipples[i];
      if (rip.w <= 0.001) continue;
      float age = t - rip.z;
      if (age < 0.0 || age > 4.5) continue;
      vec2 d = p - rip.xy;
      float dist = length(d) + 0.0001;
      float env = rip.w * exp(-dist * 0.22) * exp(-age * 0.72);
      if (env <= 0.0008) continue;
      float front = smoothstep(dist - 0.65, dist + 0.1, age * 3.8);
      float phase = dist * 3.1 - age * 7.2;
      sum += sin(phase) * env * front;
      float dhdr = cos(phase) * 3.1 * env * front;
      grad += (d / dist) * dhdr;
    }
    return sum;
  }

  void main() {
    vec2 p = vWorldPos.xz;
    float flow = uTime * uFlowSpeed;
    float eps = 0.18;
    float hL = rippleHeight(p - vec2(eps, 0.0), uTime);
    float hR = rippleHeight(p + vec2(eps, 0.0), uTime);
    float hD = rippleHeight(p - vec2(0.0, eps), uTime);
    float hU = rippleHeight(p + vec2(0.0, eps), uTime);

    float cap1 = (vnoise(p * 0.85 + vec2(-flow * 0.48, flow * 0.08)) - 0.5) * 0.036 * uWaveDetail;
    float cap2 = (vnoise(p * 1.90 + vec2(-flow * 0.72, -flow * 0.14)) - 0.5) * 0.024 * uWaveDetail;
    float currentStreak = smoothstep(0.66, 0.92, vnoise(vec2(p.x * 0.14 - flow * 0.55, p.y * 1.35))) * 0.12 * uFoamEnabled;

    vec2 ripGrad;
    float ripH = evalInteractiveRipples(p, uTime, ripGrad);

    vec3 N = normalize(vec3(
      (hL - hR) - ripGrad.x * 0.34 - cap1,
      2.0 * eps,
      (hD - hU) - ripGrad.y * 0.34 - cap2
    ));
    vec3 V = normalize(uCameraPos - vWorldPos);
    vec3 Lsun = normalize(uSunDirection);

    // 1. Depth profile & Beer-Lambert exponential absorption near stone ghats (uShoreZ)
    float distFromGhat = abs(vWorldPos.z - uShoreZ);
    float bankFactor = smoothstep(58.0, 26.0, abs(vWorldPos.x));
    float waterDepth = clamp(distFromGhat * 0.14 * mix(0.45, 1.0, bankFactor) + 0.12, 0.08, 4.5);

    vec3 shallowBedColor = vec3(0.14, 0.10, 0.06) * (0.45 + 0.55 * uAmbientColor);
    vec3 absorptionCoeff = vec3(0.48, 0.19, 0.13);
    vec3 transmittance = exp(-absorptionCoeff * waterDepth * 2.4);
    vec3 refractedColor = mix(uWaterDeepColor, shallowBedColor, transmittance * 0.72);

    // 2. Subtle backlit subsurface scattering glow during low Dawn / Sunset sun
    float sunHorizonWeight = smoothstep(-0.05, 0.35, Lsun.y) * (1.0 - smoothstep(0.35, 0.85, Lsun.y));
    vec3 backLightDir = normalize(Lsun + N * 0.45);
    float sss = pow(max(dot(V, -backLightDir), 0.0), 3.2) * sunHorizonWeight;
    float crestThinness = smoothstep(-0.04, 0.07, vWaveHeight);
    vec3 subsurfaceGlow = uSunColor * sss * (0.18 + 0.14 * crestThinness);

    // 3. Schlick Fresnel + HDRI reflection (R.y clamped >= 0.015 to avoid black horizon band)
    vec3 R = reflect(-V, N);
    R.y = max(R.y, 0.015);
    vec3 envReflection = uHasEnvMap
      ? mix(uWaterHorizonColor, sampleEquirectEnv(R), 0.65)
      : uWaterHorizonColor;

    float NdotV = max(dot(N, V), 0.001);
    float fresnel = clamp(0.02 + 0.98 * pow(1.0 - NdotV, 5.0), 0.02, 0.92);

    vec3 diyaGold = vec3(0.961, 0.710, 0.267);
    vec3 saffronEmber = vec3(1.0, 0.541, 0.169);

    vec3 color = mix(refractedColor + subsurfaceGlow, envReflection, clamp(fresnel * 0.86, 0.0, 0.88));

    // Synchronized solar specular path
    float sunAbove = smoothstep(-0.14, 0.10, Lsun.y);
    vec3 Hsun = normalize(Lsun + V);
    float ndhSun = max(dot(N, Hsun), 0.0001);
    float mirrorSunGlint = pow(ndhSun, 180.0) * 0.72;
    float crispSunSpec = pow(ndhSun, 52.0);
    float wideSunSpec = pow(ndhSun, 10.0);

    color += uSunColor * (mirrorSunGlint + crispSunSpec * (0.48 + 0.65 * uSunIntensity)) * sunAbove;
    color += uWaterHorizonColor * wideSunSpec * 0.24 * uSunIntensity * sunAbove;
    color += mix(uWaterHorizonColor, vec3(0.98, 0.96, 0.90), 0.55) * currentStreak * (0.35 + 0.65 * sunAbove);

    // Synchronized serene lunar reflection path
    if (uNightFactor > 0.01) {
      vec3 Lmoon = normalize(uMoonDirection);
      vec3 Hmoon = normalize(Lmoon + V);
      float ndhMoon = max(dot(N, Hmoon), 0.0001);
      float moonSpec = pow(ndhMoon, 56.0) * 0.35 + pow(ndhMoon, 12.0) * 0.08;
      color += vec3(0.92, 0.88, 0.78) * moonSpec * uNightFactor;
    }

    // Light-catching crest accent along active user water ripples
    float ripCatch = smoothstep(0.08, 0.58, abs(ripH)) * (0.28 + 0.45 * fresnel);
    vec3 ripTint = mix(uSunColor, diyaGold, 0.55 + uNightFactor * 0.45);
    color += ripTint * ripCatch * 0.68;

    // Amrit Orb reflection pool & shoreline glow
    float orbPool = exp(-dot(p - vec2(0.0, -12.0), p - vec2(0.0, -12.0)) * 0.0055);
    float orbPoolWeight = 0.24 + 0.48 * smoothstep(0.14, 0.40, uPhase) * (1.0 - smoothstep(0.55, 0.78, uPhase));
    color += diyaGold * orbPool * orbPoolWeight * (0.45 + fresnel);

    float shoreDist = (vWorldPos.z + 34.0) * 0.11;
    float shoreBand = exp(-(shoreDist * shoreDist));
    float shoreShimmer = 0.65 + 0.35 * sin(vWorldPos.x * 0.45 + uTime * 2.2 + N.x * 6.0);
    color += mix(diyaGold, saffronEmber, 0.48) * shoreBand * shoreShimmer * uGlowStrength * 0.46;

    // Dynamic Shoreline Water Lamp Reflection Columns (6 ghat lamp anchors on Ultra)
    if (uLampReflectionsEnabled > 0.01 && uGlowStrength > 0.01) {
      float lampAccum = 0.0;
      for (int i = 0; i < 6; i++) {
        vec3 lp = uLampPositions[i];
        float zSpan = p.y - lp.y;
        if (zSpan > -1.5 && zSpan < 52.0) {
          float lateralDist = (p.x - lp.x) + N.x * (1.75 + max(0.0, zSpan) * 0.075);
          float colWidth = 1.05 + max(0.0, zSpan) * 0.052;
          float horizProfile = exp(-(lateralDist * lateralDist) / (colWidth * colWidth));
          float forwardDecay = smoothstep(-1.5, 2.2, zSpan) * exp(-max(0.0, zSpan) * 0.058);
          float columnShimmer = 0.56 + 0.44 * sin(p.y * 1.45 - uTime * 3.1 + float(i) * 1.7 + N.z * 4.5);
          lampAccum += horizProfile * forwardDecay * columnShimmer * lp.z;
        }
      }
      color += mix(diyaGold, saffronEmber, 0.35) * lampAccum * uGlowStrength * 0.58 * uLampReflectionsEnabled;
    }

    // 4. Soft lapping foam restricted cleanly to shallow water near the stone ghats
    if (uFoamEnabled > 0.01) {
      float foamNoise1 = vnoise(p * 1.65 + vec2(flow * 0.25, -flow * 0.35));
      float foamNoise2 = vnoise(p * 3.80 + vec2(-flow * 0.30, flow * 0.20));
      float foamPattern = foamNoise1 * 0.65 + foamNoise2 * 0.35;

      float shoreMask = smoothstep(0.62, 0.08, waterDepth);
      float lapWave = sin(distFromGhat * 3.2 - flow * 1.6) * 0.12;
      float foamAlpha = smoothstep(0.48, 0.76, foamPattern + shoreMask * 0.42 + lapWave) * shoreMask;
      vec3 foamTint = mix(uAmbientColor * 0.85, vec3(0.92, 0.90, 0.86), 0.55);
      color = mix(color, foamTint, foamAlpha * 0.42 * uFoamEnabled);
    }

    color += diyaGold * smoothstep(0.14, 0.34, vWaveHeight) * (0.03 + uGlowStrength * 0.09);

    // Specular safety cap for UnrealBloomPass (bright sunlit crest sparkle)
    color = min(color, vec3(1.22));

    float dist = length(uCameraPos - vWorldPos);
    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
    color = mix(color, uFogColor, clamp(fogFactor, 0.0, 1.0));

    gl_FragColor = vec4(color, 1.0);
  }
`;

const FLAME_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  attribute float aPhase;
  attribute float aRevealOrder;

  varying vec2 vUv;
  varying float vPhase;
  varying float vRevealOrder;

  void main() {
    vUv = uv;
    vPhase = aPhase;
    vRevealOrder = aRevealOrder;

    vec3 pos = position;
    float yPow = pow(max(uv.y, 0.0001), 1.5);
    float sway = sin(uTime * 5.2 + aPhase * 6.2831) * 0.045 * yPow;
    float flutter = cos(uTime * 8.4 + aPhase * 11.0) * 0.025 * uv.y;
    pos.x += sway + flutter;
    pos.z += sin(uTime * 4.1 + aPhase * 4.7) * 0.03 * yPow;

    vec4 worldPos = modelMatrix * instanceMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const FLAME_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uDiyaVisibility;

  varying vec2 vUv;
  varying float vPhase;
  varying float vRevealOrder;

  void main() {
    float instanceActive = smoothstep(vRevealOrder - 0.14, vRevealOrder + 0.06, uDiyaVisibility + 0.08);
    if (instanceActive <= 0.01) discard;

    float x = (vUv.x - 0.5) * 2.0;
    float y = clamp(vUv.y, 0.0001, 1.0);
    float halfWidth = mix(0.68, 0.04, pow(y, 0.75)) * sin(y * 3.14159);
    float dist = abs(x) / max(halfWidth, 0.001);
    float shape = 1.0 - smoothstep(0.55, 1.0, dist);
    float verticalFade = smoothstep(0.0, 0.14, y) * (1.0 - smoothstep(0.75, 1.0, y));

    float flicker = 0.84 + 0.16 * sin(uTime * 9.5 + vPhase * 14.0);
    float visAlpha = mix(0.35, 1.0, clamp(uDiyaVisibility, 0.0, 1.0));
    float alpha = shape * verticalFade * instanceActive * flicker * visAlpha;
    if (alpha <= 0.01) discard;

    vec3 coreColor = vec3(1.0, 0.949, 0.761);
    vec3 midGold = vec3(1.0, 0.702, 0.278);
    vec3 outerSaffron = vec3(1.0, 0.56, 0.19);

    float coreMask = exp(-dist * dist * 2.4) * (1.0 - y * 0.52);
    float outerHalo = exp(-dist * dist * 0.85) * 0.35;
    vec3 col = mix(outerSaffron, midGold, smoothstep(0.12, 0.68, shape));
    col = mix(col, coreColor, clamp(coreMask * 1.15, 0.0, 1.0));
    float visBoost = 0.92 + clamp(uDiyaVisibility, 0.0, 1.0) * 0.48;
    gl_FragColor = vec4(min(col * visBoost, vec3(1.08)), clamp(alpha + outerHalo * visAlpha * 0.42, 0.0, 1.0));
  }
`;

const HERO_FLAME_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 pos = position;
    float yPow = pow(max(uv.y, 0.0001), 1.5);
    pos.x += sin(uTime * 5.6 + uSeed * 6.283) * 0.04 * yPow;
    pos.z += cos(uTime * 4.7 + uSeed * 5.1) * 0.03 * yPow;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const HERO_FLAME_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  uniform float uOpacity;
  uniform float uCommunityTint;
  varying vec2 vUv;

  void main() {
    float x = (vUv.x - 0.5) * 2.0;
    float y = clamp(vUv.y, 0.0001, 1.0);
    float halfWidth = mix(0.72, 0.04, pow(y, 0.72)) * sin(y * 3.14159);
    float dist = abs(x) / max(halfWidth, 0.001);
    float shape = 1.0 - smoothstep(0.5, 1.0, dist);
    float verticalFade = smoothstep(0.0, 0.12, y) * (1.0 - smoothstep(0.75, 1.0, y));
    float flicker = 0.88 + 0.12 * sin(uTime * 8.5 + uSeed * 15.0);
    float alpha = shape * verticalFade * flicker * uOpacity;
    if (alpha <= 0.01) discard;

    vec3 personalCore = vec3(1.0, 0.95, 0.80);
    vec3 personalMid = vec3(0.961, 0.710, 0.267);
    vec3 personalOuter = vec3(1.0, 0.541, 0.169);

    vec3 commCore = vec3(1.0, 0.86, 0.72);
    vec3 commMid = vec3(1.0, 0.722, 0.424);
    vec3 commOuter = vec3(1.0, 0.420, 0.545);

    vec3 coreColor = mix(personalCore, commCore, uCommunityTint);
    vec3 midGold = mix(personalMid, commMid, uCommunityTint);
    vec3 outerSaffron = mix(personalOuter, commOuter, uCommunityTint);

    float coreMask = exp(-dist * dist * 2.5) * (1.0 - y * 0.5);
    vec3 col = mix(outerSaffron, midGold, smoothstep(0.15, 0.7, shape));
    col = mix(col, coreColor, clamp(coreMask * 1.15, 0.0, 1.0));
    gl_FragColor = vec4(min(col * 1.12, vec3(1.12)), alpha);
  }
`;

const RIPPLE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RIPPLE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uProgress;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    float r = length(vUv - 0.5) * 2.0;
    if (r > 1.0) discard;

    float radiusA = mix(0.06, 0.94, uProgress);
    float radiusB = mix(0.02, 0.68, clamp(uProgress * 1.15 - 0.12, 0.0, 1.0));

    float ringA = exp(-pow((r - radiusA) * 18.0, 2.0));
    float ringB = exp(-pow((r - radiusB) * 15.0, 2.0)) * 0.65;
    float fade = pow(max(1.0 - uProgress, 0.0001), 1.35) * smoothstep(0.0, 0.08, uProgress);

    float intensity = (ringA + ringB) * fade * uOpacity;
    if (intensity <= 0.005) discard;

    vec3 gold = vec3(0.961, 0.710, 0.267);
    vec3 ember = vec3(1.0, 0.541, 0.169);
    vec3 col = mix(ember, gold, ringA);
    gl_FragColor = vec4(col * 1.05, intensity * 0.85);
  }
`;

const BEAM_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const BEAM_FRAGMENT_SHADER = /* glsl */ `
  uniform float uIntensity;
  uniform float uTime;
  varying vec2 vUv;

  void main() {
    float verticalFade = pow(max(1.0 - vUv.y, 0.0001), 1.7) * smoothstep(0.0, 0.12, vUv.y);
    float shimmer = 0.86 + 0.14 * sin(uTime * 2.5 + vUv.y * 8.0);
    vec3 gold = vec3(0.961, 0.710, 0.267);
    vec3 ember = vec3(1.0, 0.541, 0.169);
    vec3 col = mix(ember, gold, 1.0 - vUv.y);
    float alpha = verticalFade * shimmer * uIntensity * 0.36;
    gl_FragColor = vec4(col, alpha);
  }
`;

const ORB_VERTEX_SHADER = /* glsl */ `
  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const ORB_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uOrbIntensity;
  uniform vec3 uCameraPos;

  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying vec2 vUv;

  void main() {
    vec3 V = normalize(uCameraPos - vWorldPos);
    float fresnel = pow(max(1.0 - max(dot(normalize(vNormalWorld), V), 0.0), 0.0001), 2.3);
    float swirl = 0.5 + 0.5 * sin(vUv.y * 16.0 - uTime * 1.4 + sin(vUv.x * 12.0 + uTime * 0.9));

    vec3 ivoryCore = vec3(1.0, 0.95, 0.80);
    vec3 diyaGold = vec3(0.961, 0.710, 0.267);
    vec3 saffronRim = vec3(1.0, 0.541, 0.169);

    vec3 col = mix(diyaGold, ivoryCore, (1.0 - fresnel) * (0.55 + 0.35 * swirl));
    col = mix(col, saffronRim * 1.15, fresnel);

    float alpha = clamp((0.68 + fresnel * 0.32) * uOrbIntensity, 0.0, 1.0);
    gl_FragColor = vec4(min(col * (0.85 + 0.35 * uOrbIntensity), vec3(1.1)), alpha);
  }
`;

const EMBER_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uScrollStir;
  uniform float uEmberIntensity;
  uniform float uPixelRatio;
  uniform vec2 uPointerVel;

  attribute float aSeed;
  attribute float aSize;
  attribute float aSpeed;

  varying float vSeed;
  varying float vHeightFrac;

  void main() {
    vSeed = aSeed;
    vec3 pos = position;

    float travel = uTime * aSpeed + abs(uScrollStir) * (0.4 + aSeed * 0.5);
    float yLoop = mod(pos.y + travel, 26.0);
    pos.y = yLoop;
    vHeightFrac = yLoop / 26.0;

    pos.x += sin(uTime * 0.8 + aSeed * 19.0) * 1.15;
    pos.z += cos(uTime * 0.65 + aSeed * 13.0) * 0.9;

    // Gentle pointer-reactive lateral breeze & lift without wrapping jump
    float breezeFactor = 0.55 + aSeed * 0.85;
    pos.x += uPointerVel.x * (0.75 + vHeightFrac * 1.95) * breezeFactor;
    pos.z += uPointerVel.y * (0.45 + vHeightFrac * 1.1) * breezeFactor;
    pos.y += -uPointerVel.y * 0.45 * vHeightFrac * breezeFactor;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    float boost = 0.75 + uEmberIntensity * 0.45;
    gl_PointSize = aSize * boost * uPixelRatio * (48.0 / max(1.0, -mvPos.z));
    gl_Position = projectionMatrix * mvPos;
  }
`;

const EMBER_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uEmberIntensity;

  varying float vSeed;
  varying float vHeightFrac;

  void main() {
    if (uEmberIntensity <= 0.02) discard;
    vec2 cxy = gl_PointCoord - 0.5;
    float r = length(cxy);
    if (r > 0.5) discard;

    float glow = pow(max(1.0 - r * 2.0, 0.0001), 2.2);
    float lifeFade = smoothstep(0.0, 0.12, vHeightFrac) * (1.0 - smoothstep(0.75, 1.0, vHeightFrac));
    float flicker = 0.72 + 0.28 * sin(uTime * 4.5 + vSeed * 21.0);

    vec3 gold = vec3(0.961, 0.710, 0.267);
    vec3 ember = vec3(1.0, 0.541, 0.169);
    vec3 col = mix(ember, gold, smoothstep(0.25, 0.0, r));

    float alpha = glow * lifeFade * flicker * clamp(uEmberIntensity, 0.0, 1.0);
    gl_FragColor = vec4(col * 1.08, alpha);
  }
`;

const TRAIL_VERTEX_SHADER = /* glsl */ `
  uniform float uPixelRatio;
  attribute float aAlpha;
  varying float vAlpha;

  void main() {
    vAlpha = aAlpha;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = 3.2 * uPixelRatio * (38.0 / max(1.0, -mvPos.z));
    gl_Position = projectionMatrix * mvPos;
  }
`;

const TRAIL_FRAGMENT_SHADER = /* glsl */ `
  varying float vAlpha;
  void main() {
    if (vAlpha <= 0.01) discard;
    vec2 cxy = gl_PointCoord - 0.5;
    float r = length(cxy);
    if (r > 0.5) discard;
    float glow = pow(max(1.0 - r * 2.0, 0.0001), 2.0);
    gl_FragColor = vec4(vec3(0.961, 0.710, 0.267), glow * vAlpha);
  }
`;

interface DiyaState {
  x: number;
  z: number;
  speedX: number;
  speedZ: number;
  phase: number;
  scale: number;
}

interface BeaconObjects {
  id: GhatAnchorId;
  group: THREE.Group;
  diamond: THREE.Mesh;
  diamondMat: THREE.MeshStandardMaterial;
  beamUniform: { value: number };
  beamTimeUniform: { value: number };
  ringMeshes: THREE.Mesh[];
  ringMats: THREE.MeshBasicMaterial[];
  pointLight: THREE.PointLight;
  boost: number;
}

interface OfferedDiyaSlot {
  slotIndex: number;
  active: boolean;
  age: number;
  lifespan: number;
  rippleAge: number;
  rippleTriggered: boolean;
  wishText: string;
  spawnPos: THREE.Vector3;
  landPos: THREE.Vector3;
  pos: THREE.Vector3;
  driftVx: number;
  driftVz: number;
  seed: number;
  group: THREE.Group;
  bowlMat: THREE.MeshStandardMaterial;
  flameUniforms: {
    uTime: { value: number };
    uSeed: { value: number };
    uOpacity: { value: number };
    uCommunityTint: { value: number };
  };
  rippleMesh: THREE.Mesh;
  rippleUniforms: {
    uProgress: { value: number };
    uOpacity: { value: number };
  };
  trailHistory: THREE.Vector3[];
}

interface CommunityDiyaSlot {
  slotIndex: number;
  active: boolean;
  age: number;
  lifespan: number;
  rippleAge: number;
  rippleTriggered: boolean;
  wishText: string;
  spawnPos: THREE.Vector3;
  landPos: THREE.Vector3;
  pos: THREE.Vector3;
  driftVx: number;
  driftVz: number;
  seed: number;
  group: THREE.Group;
  bowlMat: THREE.MeshStandardMaterial;
  flameUniforms: {
    uTime: { value: number };
    uSeed: { value: number };
    uOpacity: { value: number };
    uCommunityTint: { value: number };
  };
  rippleMesh: THREE.Mesh;
  rippleUniforms: {
    uProgress: { value: number };
    uOpacity: { value: number };
  };
}

const SPARKS_PER_OFFERED_DIYA = 16;

interface Godavari3DSceneProps {
  availableLayers: readonly BackdropLayerId[];
  availableHdris?: readonly HdriPresetKey[];
  availableModels?: readonly OptionalModelKey[];
}

export function Godavari3DScene({
  availableLayers,
  availableHdris = [],
  availableModels = [],
}: Godavari3DSceneProps) {
  const tWebgl = useTranslations("webglRecovery");
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const { scrollProgressRef, scrollVelocityRef } = useScrollController();
  const { qualityMode, qualityPreset, reportAutoStepDown, setQualityMode } =
    useCapability();
  const {
    modeRef,
    focusedGhatIdRef,
    hoveredGhatIdRef,
    pinButtonRefs,
    orbitOffsetRef,
    tourPinsForcedRef,
    storyOverlapActiveRef,
    selectedExplorerPoiRef,
    cameraPerspectiveRef,
    inspectorCardRectRef,
  } = useGhatFocus();
  const { isGuidedActiveRef, guidedProgressRef } = useGuidedDarshan();
  const {
    getResolvedTargetPhase,
    publishLivePhase,
    modeRef: todModeRef,
  } = useTimeOfDay();
  const {
    subscribeSpawn,
    subscribeCommunitySpawn,
    showCommunityDiyas,
    wishElementRefs,
    communityWishElementRefs,
  } = useDiyaOffering();
  const {
    activeRouteRef,
    selectedCorridorIdRef,
    isFlyingCorridorRef,
    flyProgressRef,
    orbitOffsetRef: transitOrbitOffsetRef,
    waypointRefs,
  } = useTransitRoute();
  const {
    twinEnabledRef,
    vantageModeRef,
    cameraTargetRef,
    targetMetricsRef,
    orbitOffsetRef: twinOrbitOffsetRef,
    twinBadgeRefs,
  } = useCrowdTwin();
  const {
    updateListenerTransform,
    resetListenerToNeutral,
    playWaterDropletCue,
  } = useAudioSoundscape();
  const { publishFps, uiOcclusionRef } = useHudUi();

  const qualityPresetRef = useRef<QualityPresetConfig>(qualityPreset);
  const qualityModeRef = useRef(qualityMode);
  const availableLayersRef = useRef<readonly BackdropLayerId[]>(availableLayers);
  const availableHdrisRef = useRef<readonly HdriPresetKey[]>(availableHdris);
  const availableModelsRef = useRef<readonly OptionalModelKey[]>(availableModels);
  const pendingSpawnsRef = useRef<PersonalDiyaOffering[]>([]);
  const pendingCommunitySpawnsRef = useRef<LiveDiyaEvent[]>([]);
  const showCommunityDiyasRef = useRef<boolean>(showCommunityDiyas);

  useEffect(() => {
    qualityPresetRef.current = qualityPreset;
    qualityModeRef.current = qualityMode;
  }, [qualityPreset, qualityMode]);

  useEffect(() => {
    availableLayersRef.current = availableLayers;
  }, [availableLayers]);

  useEffect(() => {
    availableHdrisRef.current = availableHdris;
  }, [availableHdris]);

  useEffect(() => {
    availableModelsRef.current = availableModels;
  }, [availableModels]);

  useEffect(() => {
    showCommunityDiyasRef.current = showCommunityDiyas;
  }, [showCommunityDiyas]);

  useEffect(() => {
    return subscribeSpawn((offering) => {
      pendingSpawnsRef.current.push(offering);
    });
  }, [subscribeSpawn]);

  useEffect(() => {
    return subscribeCommunitySpawn((evt) => {
      pendingCommunitySpawnsRef.current.push(evt);
    });
  }, [subscribeCommunitySpawn]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const initialPreset = qualityPresetRef.current;
    const wishElsSnapshot = wishElementRefs.current;
    const communityWishElsSnapshot = communityWishElementRefs.current;
    const waypointElsSnapshot = waypointRefs.current;
    const twinBadgeElsSnapshot = twinBadgeRefs.current;
    const pinBtnElsSnapshot = pinButtonRefs.current;
    const isMobileViewport = () => window.innerWidth < 768;
    const resolveTargetDpr = (maxDpr: number) =>
      Math.min(
        window.devicePixelRatio || 1,
        isMobileViewport() ? Math.min(maxDpr, 1.5) : maxDpr
      );
    const initialDpr = resolveTargetDpr(initialPreset.maxDpr);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isMobileViewport(),
        powerPreference: "high-performance",
        alpha: false,
      });
    } catch {
      queueMicrotask(() => setContextLost(true));
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(initialDpr);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = initialPreset.tier !== "lite";
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const hdriManager = new HdriEnvironmentManager(
      renderer,
      availableHdrisRef.current
    );
    const initAtmo = sampleAtmosphereAtPhase(
      getResolvedTargetPhase(scrollProgressRef.current)
    );
    const initHdri = hdriManager.update(initAtmo.phase);
    if (initHdri.envMap) {
      scene.environment = initHdri.envMap;
    }
    const fog = new THREE.FogExp2(initHdri.fogColor.getHex(), initAtmo.fogDensity);
    scene.fog = fog;
    scene.background = new THREE.Color(initHdri.fogColor.getHex());

    const camera = new THREE.PerspectiveCamera(
      isMobileViewport() ? 58 : 48,
      window.innerWidth / window.innerHeight,
      0.25,
      520
    );

    const disposableGeometries: THREE.BufferGeometry[] = [];
    const disposableMaterials: THREE.Material[] = [];

    // 1. Atmospheric Lighting
    const hemiLight = new THREE.HemisphereLight(
      initAtmo.hemiSkyColor,
      initAtmo.hemiGroundColor,
      initAtmo.hemiIntensity
    );
    scene.add(hemiLight);

    const moonSunLight = new THREE.DirectionalLight(
      initAtmo.dirColor,
      initAtmo.dirIntensity
    );
    moonSunLight.position.set(14, 26, -52);
    moonSunLight.castShadow = initialPreset.tier !== "lite";
    moonSunLight.shadow.mapSize.set(
      initialPreset.tier === "ultra" ? 2048 : 1024,
      initialPreset.tier === "ultra" ? 2048 : 1024
    );
    moonSunLight.shadow.camera.near = 4;
    moonSunLight.shadow.camera.far = 260;
    moonSunLight.shadow.camera.left = -85;
    moonSunLight.shadow.camera.right = 85;
    moonSunLight.shadow.camera.top = 85;
    moonSunLight.shadow.camera.bottom = -85;
    moonSunLight.shadow.bias = -0.00045;
    moonSunLight.shadow.normalBias = 0.03;
    scene.add(moonSunLight);
    scene.add(moonSunLight.target);

    // 2. Procedural GLSL Sky Dome (SphereGeometry 420, BackSide, camera locked)
    const skyGeo = new THREE.SphereGeometry(420, 32, 24);
    disposableGeometries.push(skyGeo);
    const skyUniforms = createSkyDomeUniforms(
      initialPreset.tier === "ultra" ? 1.0 : 0.0
    );
    const skyMat = new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      vertexShader: SKY_DOME_VERTEX_SHADER,
      fragmentShader: SKY_DOME_FRAGMENT_SHADER,
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: true,
      fog: false,
    });
    disposableMaterials.push(skyMat);
    const skyMesh = new THREE.Mesh(skyGeo, skyMat);
    skyMesh.renderOrder = -1;
    skyMesh.frustumCulled = false;
    scene.add(skyMesh);

    // 3. 2.5D Photorealistic Curved Panoramic Parallax Layers (under 120 triangles total)
    const backdrop25D = new BackdropLayers25DManager(
      renderer.capabilities.getMaxAnisotropy(),
      initialPreset.rimLightEnabled,
      availableLayersRef.current
    );
    scene.add(backdrop25D.group);

    // 4. Interactive GLSL Godavari River + 16-Slot Liquid Ripple Ring-Buffer
    const rippleRingBuffer: THREE.Vector4[] = Array.from(
      { length: MAX_RIPPLE_SLOTS },
      () => new THREE.Vector4(0, 0, -100, 0)
    );
    let rippleCursor = 0;

    const waterSegsX = isMobileViewport() ? 64 : 140;
    const waterSegsZ = isMobileViewport() ? 56 : 120;
    const waterGeo = new THREE.PlaneGeometry(360, 260, waterSegsX, waterSegsZ);
    waterGeo.rotateX(-Math.PI / 2);
    waterGeo.translate(-40, WATER_Y, -40);
    disposableGeometries.push(waterGeo);

    const lampReflectionVecs: THREE.Vector3[] = SHORELINE_LAMP_X_COORDS.map(
      (lx, idx) =>
        new THREE.Vector3(lx, idx % 2 === 0 ? -39.5 : -42.5, 0.85)
    );

    const riverUniforms = {
      uTime: { value: 0 },
      uPhase: { value: initAtmo.phase },
      uWaveDetail: {
        value: initialPreset.waterWaveComplexity === "high" ? 1.0 : 0.45,
      },
      uFlowSpeed: { value: 0.42 },
      uShoreZ: { value: -42.0 },
      uFoamEnabled: { value: initialPreset.tier === "ultra" ? 1.0 : 0.5 },
      uEnvMap: { value: initHdri.equirectMap },
      uHasEnvMap: { value: initHdri.equirectMap !== null },
      uAmbientColor: { value: initHdri.ambientColor.clone() },
      uCameraPos: { value: new THREE.Vector3() },
      uFogColor: { value: initHdri.fogColor.clone() },
      uFogDensity: { value: fog.density },
      uWaterDeepColor: { value: new THREE.Color(initAtmo.waterDeep) },
      uWaterHorizonColor: { value: new THREE.Color(initAtmo.waterHorizon) },
      uSunColor: { value: new THREE.Color(initAtmo.waterSunColor) },
      uSunDirection: { value: new THREE.Vector3(0.3, 0.16, -0.94) },
      uSunIntensity: { value: initAtmo.sunIntensity },
      uMoonDirection: {
        value: new THREE.Vector3(
          MOON_DIRECTION_TUPLE[0],
          MOON_DIRECTION_TUPLE[1],
          MOON_DIRECTION_TUPLE[2]
        ),
      },
      uNightFactor: { value: initAtmo.nightFactor },
      uGlowStrength: { value: initAtmo.waterGlowStrength },
      uRipples: { value: rippleRingBuffer },
      uMaxRipples: { value: initialPreset.maxRipples },
      uLampPositions: { value: lampReflectionVecs },
      uLampReflectionsEnabled: {
        value: initialPreset.tier === "ultra" ? 1.0 : 0.0,
      },
    };

    const waterMat = new THREE.ShaderMaterial({
      uniforms: riverUniforms,
      vertexShader: RIVER_VERTEX_SHADER,
      fragmentShader: RIVER_FRAGMENT_SHADER,
    });
    disposableMaterials.push(waterMat);
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    scene.add(waterMesh);

    // 5. Volumetric God-Rays (7 shafts) & Low-Lying River Mist (3 planes)
    const rayGeo = new THREE.PlaneGeometry(18, 52);
    disposableGeometries.push(rayGeo);

    const godRaySpecs = [
      // Solar / Crepuscular shafts behind peaks & temples (active on Ultra & Balanced 0..2, Ultra 3..6)
      { x: -16, y: 22, z: -84, baseRotZ: -0.28, seed: 0.7, type: "solar" as const },
      { x: 2, y: 24, z: -92, baseRotZ: -0.18, seed: 1.9, type: "solar" as const },
      { x: 22, y: 21, z: -82, baseRotZ: -0.24, seed: 3.1, type: "solar" as const },
      { x: -32, y: 21, z: -98, baseRotZ: -0.32, seed: 4.3, type: "solar" as const },
      { x: 38, y: 22, z: -96, baseRotZ: -0.21, seed: 5.5, type: "solar" as const },
      // Subtle warm golden-incense temple uplight beams emerging softly at Maha Aarti
      { x: 1.5, y: 15, z: -34, baseRotZ: 0.04, seed: 7.2, type: "uplight" as const },
      { x: -6.0, y: 20, z: -76, baseRotZ: -0.05, seed: 8.6, type: "uplight" as const },
    ];

    const godRayEntries = godRaySpecs.map((spec) => {
      const uniforms = createGodRayUniforms(
        spec.seed,
        spec.type === "uplight" ? 1.0 : 0.0
      );
      const mat = new THREE.ShaderMaterial({
        uniforms,
        vertexShader: GOD_RAY_VERTEX_SHADER,
        fragmentShader: GOD_RAY_FRAGMENT_SHADER,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      });
      disposableMaterials.push(mat);

      const mesh = new THREE.Mesh(rayGeo, mat);
      mesh.position.set(spec.x, spec.y, spec.z);
      mesh.rotation.z = spec.baseRotZ;
      mesh.renderOrder = 2;
      mesh.frustumCulled = false;
      scene.add(mesh);

      return { mesh, uniforms, spec };
    });

    const mistGeo = new THREE.PlaneGeometry(132, 24);
    mistGeo.rotateX(-Math.PI / 2);
    disposableGeometries.push(mistGeo);

    const mistSpecs = [
      { x: 0, y: 0.72, z: -34, seed: 1.2 },
      { x: -8, y: 1.15, z: -46, seed: 2.8 },
      { x: 6, y: 1.55, z: -64, seed: 4.4 },
    ];
    const mistEntries = mistSpecs.map((spec) => {
      const uniforms = createRiverMistUniforms(spec.seed);
      const mat = new THREE.ShaderMaterial({
        uniforms,
        vertexShader: RIVER_MIST_VERTEX_SHADER,
        fragmentShader: RIVER_MIST_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      });
      disposableMaterials.push(mat);

      const mesh = new THREE.Mesh(mistGeo, mat);
      mesh.position.set(spec.x, spec.y, spec.z);
      mesh.renderOrder = 3;
      mesh.frustumCulled = false;
      scene.add(mesh);
      return { mesh, uniforms };
    });

    // 6. Authentic Carved PBR Temples, Sandstone Stepped Ghats & Real 3D Trimbak Road Corridor
    const pbrMats = createPbrMaterialBundle(
      renderer.capabilities.getMaxAnisotropy()
    );
    const architecturalLandmarks = createArchitecturalLandmarks(
      pbrMats,
      availableModelsRef.current
    );
    architecturalLandmarks.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    scene.add(architecturalLandmarks.group);

    const roadCorridor = createRealRoadCorridor(
      pbrMats,
      initialPreset.tier === "ultra"
    );
    scene.add(roadCorridor.group);

    const nashikTerrain = createNashikTerrain(
      initialPreset.tier === "ultra",
      pbrMats
    );
    scene.add(nashikTerrain.group);

    const nashikCity = createNashikCityAndRoads(
      pbrMats,
      initialPreset.tier === "ultra"
    );
    scene.add(nashikCity.group);

    const ancientStructures = createAncientStructures(
      pbrMats,
      initialPreset.tier === "ultra"
    );
    scene.add(ancientStructures.group);

    const heritageBuildings = createHeritageBuildings(pbrMats);
    scene.add(heritageBuildings.group);

    const sacredFoliage = createSacredFoliage(pbrMats);
    scene.add(sacredFoliage.group);

    const ghatsGroup = new THREE.Group();
    scene.add(ghatsGroup);

    const finialGoldMat = new THREE.MeshStandardMaterial({
      color: "#F5B544",
      emissive: "#FF8A2B",
      emissiveIntensity: 0.45,
      roughness: 0.35,
      metalness: 0.65,
    });
    const shoreLampMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#F5B544"),
    });
    disposableMaterials.push(finialGoldMat, shoreLampMat);

    // Shoreline Lamps (subtle in sunlit morning, warm amber columns during Sunset / Maha Aarti)
    const ghatLights: { light: THREE.PointLight; phase: number }[] = [];
    const shoreLampGeo = new THREE.SphereGeometry(0.16, 8, 8);
    disposableGeometries.push(shoreLampGeo);

    SHORELINE_LAMP_X_COORDS.forEach((lx, idx) => {
      const ly = 2.6 + (idx % 2) * 1.4;
      const lz = idx % 2 === 0 ? -40.5 : -43.5;

      const light = new THREE.PointLight("#FF8A2B", 0.3, 28, 1.7);
      light.position.set(lx, ly + 0.6, lz + 1.2);
      scene.add(light);
      ghatLights.push({ light, phase: idx * 1.7 });

      const lampOrb = new THREE.Mesh(shoreLampGeo, shoreLampMat);
      lampOrb.position.set(lx, ly, lz + 1.0);
      ghatsGroup.add(lampOrb);
    });

    // 7. 4 Glowing Golden 3D Beacons
    const diamondGeo = new THREE.OctahedronGeometry(0.62, 0);
    const beamGeo = new THREE.CylinderGeometry(0.16, 0.48, 10.5, 16, 1, true);
    beamGeo.translate(0, 5.25, 0);
    const ringGeo = new THREE.RingGeometry(0.65, 0.84, 32);
    ringGeo.rotateX(-Math.PI / 2);
    disposableGeometries.push(diamondGeo, beamGeo, ringGeo);

    const beacons: BeaconObjects[] = GHAT_ANCHOR_IDS.map((id) => {
      const lm = LANDMARK_WORLD_COORDS[id];
      const group = new THREE.Group();
      group.position.set(lm.beaconPos[0], lm.beaconPos[1], lm.beaconPos[2]);
      scene.add(group);

      const diamondMat = new THREE.MeshStandardMaterial({
        color: "#F5B544",
        emissive: "#F5B544",
        emissiveIntensity: 1.25,
        metalness: 0.55,
        roughness: 0.2,
      });
      disposableMaterials.push(diamondMat);
      const diamond = new THREE.Mesh(diamondGeo, diamondMat);
      diamond.position.y = 1.45;
      group.add(diamond);

      const beamUniform = { value: 0.9 };
      const beamTimeUniform = { value: 0 };
      const beamMat = new THREE.ShaderMaterial({
        uniforms: { uIntensity: beamUniform, uTime: beamTimeUniform },
        vertexShader: BEAM_VERTEX_SHADER,
        fragmentShader: BEAM_FRAGMENT_SHADER,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      disposableMaterials.push(beamMat);
      const beam = new THREE.Mesh(beamGeo, beamMat);
      group.add(beam);

      const ringMeshes: THREE.Mesh[] = [];
      const ringMats: THREE.MeshBasicMaterial[] = [];
      for (let r = 0; r < 2; r++) {
        const rMat = new THREE.MeshBasicMaterial({
          color: "#F5B544",
          transparent: true,
          opacity: 0.7,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        disposableMaterials.push(rMat);
        const rMesh = new THREE.Mesh(ringGeo, rMat);
        rMesh.position.y = 0.08;
        group.add(rMesh);
        ringMeshes.push(rMesh);
        ringMats.push(rMat);
      }

      const pointLight = new THREE.PointLight("#F5B544", 1.1, 22, 1.6);
      pointLight.position.set(0, 2.2, 0.8);
      group.add(pointLight);

      return {
        id,
        group,
        diamond,
        diamondMat,
        beamUniform,
        beamTimeUniform,
        ringMeshes,
        ringMats,
        pointLight,
        boost: 0,
      };
    });

    // 8. Ambient Floating Diyas (max 250)
    const maxDiyaCount = 250;
    const bowlGeo = new THREE.CylinderGeometry(0.24, 0.13, 0.13, 10);
    disposableGeometries.push(bowlGeo);

    const bowlMat = new THREE.MeshStandardMaterial({
      color: "#8A4A2A",
      emissive: "#6A2E14",
      emissiveIntensity: 0.14,
      roughness: 0.72,
      metalness: 0.12,
    });
    disposableMaterials.push(bowlMat);

    const bowlInstanced = new THREE.InstancedMesh(bowlGeo, bowlMat, maxDiyaCount);
    bowlInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    bowlInstanced.frustumCulled = false;
    bowlInstanced.count = initialPreset.diyaCount;
    scene.add(bowlInstanced);

    const flameGeo = createCrossedFlameGeometry();
    disposableGeometries.push(flameGeo);

    const phases = new Float32Array(maxDiyaCount);
    const revealOrders = new Float32Array(maxDiyaCount);
    const diyas: DiyaState[] = [];

    for (let i = 0; i < maxDiyaCount; i++) {
      const s1 = ((i * 73 + 17) % 1000) / 1000;
      const s2 = ((i * 197 + 43) % 1000) / 1000;
      const s3 = ((i * 313 + 89) % 1000) / 1000;

      const nearRamkund = i < 45;
      const x = nearRamkund ? (s1 - 0.5) * 22 + 1.5 : (s1 - 0.5) * 90;
      const z = nearRamkund ? -29.5 + s2 * 11 : -29 + s2 * 64;

      phases[i] = s3;
      revealOrders[i] = nearRamkund ? (i / 45) * 0.35 : i / maxDiyaCount;

      diyas.push({
        x,
        z,
        speedX: 0.42 + (i % 7) * 0.09,
        speedZ: ((i % 5) - 2) * 0.04,
        phase: s3,
        scale: 0.85 + (i % 4) * 0.16,
      });
    }

    flameGeo.setAttribute("aPhase", new THREE.InstancedBufferAttribute(phases, 1));
    flameGeo.setAttribute(
      "aRevealOrder",
      new THREE.InstancedBufferAttribute(revealOrders, 1)
    );

    const flameUniforms = {
      uTime: { value: 0 },
      uDiyaVisibility: { value: initAtmo.diyaVisibility },
    };

    const flameMat = new THREE.ShaderMaterial({
      uniforms: flameUniforms,
      vertexShader: FLAME_VERTEX_SHADER,
      fragmentShader: FLAME_FRAGMENT_SHADER,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    disposableMaterials.push(flameMat);

    const flameInstanced = new THREE.InstancedMesh(flameGeo, flameMat, maxDiyaCount);
    flameInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    flameInstanced.frustumCulled = false;
    flameInstanced.count = initialPreset.diyaCount;
    scene.add(flameInstanced);

    // 8b. Pre-Allocated Object Pool for User-Offered Hero Diyas (12 slots)
    const heroBowlGeo = createSculptedHeroDiyaGeometry();
    const heroFlameGeo = createCrossedFlameGeometry();
    heroFlameGeo.scale(1.42, 1.48, 1.42);
    const rippleQuadGeo = new THREE.PlaneGeometry(4.8, 4.8);
    rippleQuadGeo.rotateX(-Math.PI / 2);
    disposableGeometries.push(heroBowlGeo, heroFlameGeo, rippleQuadGeo);

    const offeredPool: OfferedDiyaSlot[] = [];
    for (let i = 0; i < MAX_OFFERED_DIYA_POOL; i++) {
      const group = new THREE.Group();
      group.visible = false;
      scene.add(group);

      const bMat = new THREE.MeshStandardMaterial({
        color: "#8A4B2B",
        emissive: "#FF8A2B",
        emissiveIntensity: 0.12,
        roughness: 0.58,
        metalness: 0.25,
        transparent: true,
        opacity: 1,
      });
      disposableMaterials.push(bMat);
      const bMesh = new THREE.Mesh(heroBowlGeo, bMat);
      group.add(bMesh);

      const fUniforms = {
        uTime: { value: 0 },
        uSeed: { value: i * 0.37 },
        uOpacity: { value: 1 },
        uCommunityTint: { value: 0 },
      };
      const fMat = new THREE.ShaderMaterial({
        uniforms: fUniforms,
        vertexShader: HERO_FLAME_VERTEX_SHADER,
        fragmentShader: HERO_FLAME_FRAGMENT_SHADER,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      disposableMaterials.push(fMat);
      const fMesh = new THREE.Mesh(heroFlameGeo, fMat);
      fMesh.position.y = 0.08;
      group.add(fMesh);

      const rUniforms = {
        uProgress: { value: 0 },
        uOpacity: { value: 0 },
      };
      const rMat = new THREE.ShaderMaterial({
        uniforms: rUniforms,
        vertexShader: RIPPLE_VERTEX_SHADER,
        fragmentShader: RIPPLE_FRAGMENT_SHADER,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      disposableMaterials.push(rMat);
      const rippleMesh = new THREE.Mesh(rippleQuadGeo, rMat);
      rippleMesh.visible = false;
      scene.add(rippleMesh);

      const trailHistory = Array.from(
        { length: SPARKS_PER_OFFERED_DIYA },
        () => new THREE.Vector3()
      );

      offeredPool.push({
        slotIndex: i,
        active: false,
        age: 0,
        lifespan: 38,
        rippleAge: 0,
        rippleTriggered: false,
        wishText: "",
        spawnPos: new THREE.Vector3(),
        landPos: new THREE.Vector3(),
        pos: new THREE.Vector3(),
        driftVx: 0.38,
        driftVz: -0.14,
        seed: i * 1.13,
        group,
        bowlMat: bMat,
        flameUniforms: fUniforms,
        rippleMesh,
        rippleUniforms: rUniforms,
        trailHistory,
      });
    }

    // 8c. Pre-Allocated Object Pool for Real-Time Multiplayer Community Diyas (24 slots)
    const communityPool: CommunityDiyaSlot[] = [];
    for (let i = 0; i < MAX_COMMUNITY_DIYA_POOL; i++) {
      const group = new THREE.Group();
      group.visible = false;
      scene.add(group);

      const bMat = new THREE.MeshStandardMaterial({
        color: "#7E3E26",
        emissive: "#FF9933",
        emissiveIntensity: 0.14,
        roughness: 0.56,
        metalness: 0.2,
        transparent: true,
        opacity: 1,
      });
      disposableMaterials.push(bMat);
      const bMesh = new THREE.Mesh(heroBowlGeo, bMat);
      group.add(bMesh);

      const fUniforms = {
        uTime: { value: 0 },
        uSeed: { value: 0.5 + i * 0.41 },
        uOpacity: { value: 1 },
        uCommunityTint: { value: 1.0 },
      };
      const fMat = new THREE.ShaderMaterial({
        uniforms: fUniforms,
        vertexShader: HERO_FLAME_VERTEX_SHADER,
        fragmentShader: HERO_FLAME_FRAGMENT_SHADER,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      disposableMaterials.push(fMat);
      const fMesh = new THREE.Mesh(heroFlameGeo, fMat);
      fMesh.position.y = 0.08;
      group.add(fMesh);

      const rUniforms = {
        uProgress: { value: 0 },
        uOpacity: { value: 0 },
      };
      const rMat = new THREE.ShaderMaterial({
        uniforms: rUniforms,
        vertexShader: RIPPLE_VERTEX_SHADER,
        fragmentShader: RIPPLE_FRAGMENT_SHADER,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      disposableMaterials.push(rMat);
      const rippleMesh = new THREE.Mesh(rippleQuadGeo, rMat);
      rippleMesh.visible = false;
      scene.add(rippleMesh);

      communityPool.push({
        slotIndex: i,
        active: false,
        age: 0,
        lifespan: 30,
        rippleAge: 0,
        rippleTriggered: false,
        wishText: "",
        spawnPos: new THREE.Vector3(),
        landPos: new THREE.Vector3(),
        pos: new THREE.Vector3(),
        driftVx: 0.34,
        driftVz: -0.1,
        seed: i * 1.47,
        group,
        bowlMat: bMat,
        flameUniforms: fUniforms,
        rippleMesh,
        rippleUniforms: rUniforms,
      });
    }

    // 8d. 3D Visual Transit Explorer & Crowd Flow Digital Twin Stages
    const transitStage = new TransitRouteStageManager(
      initialPreset.tier === "ultra"
    );
    scene.add(transitStage.group);

    const crowdTwinStage = new CrowdFlowTwinStageManager(
      initialPreset.tier === "ultra"
    );
    scene.add(crowdTwinStage.group);

    const totalTrailPts = MAX_OFFERED_DIYA_POOL * SPARKS_PER_OFFERED_DIYA;
    const trailPositions = new Float32Array(totalTrailPts * 3);
    const trailAlphas = new Float32Array(totalTrailPts);
    const trailGeo = new THREE.BufferGeometry();
    const trailPosAttr = new THREE.BufferAttribute(trailPositions, 3);
    trailPosAttr.setUsage(THREE.DynamicDrawUsage);
    const trailAlphaAttr = new THREE.BufferAttribute(trailAlphas, 1);
    trailAlphaAttr.setUsage(THREE.DynamicDrawUsage);
    trailGeo.setAttribute("position", trailPosAttr);
    trailGeo.setAttribute("aAlpha", trailAlphaAttr);
    disposableGeometries.push(trailGeo);

    const trailMat = new THREE.ShaderMaterial({
      uniforms: { uPixelRatio: { value: initialDpr } },
      vertexShader: TRAIL_VERTEX_SHADER,
      fragmentShader: TRAIL_FRAGMENT_SHADER,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    disposableMaterials.push(trailMat);
    const trailPoints = new THREE.Points(trailGeo, trailMat);
    trailPoints.frustumCulled = false;
    scene.add(trailPoints);

    const heroOfferedLight = new THREE.PointLight("#F5B544", 0, 14, 1.8);
    scene.add(heroOfferedLight);
    let newestOfferedSlotIndex = -1;

    // 9. Celestial Amrit Orb & Sacred Rings
    const orbGroup = new THREE.Group();
    orbGroup.position.set(0, 7.2, -12);
    scene.add(orbGroup);

    const orbGeo = new THREE.SphereGeometry(1.65, 42, 42);
    const orbAuraGeo = new THREE.SphereGeometry(2.4, 32, 32);
    disposableGeometries.push(orbGeo, orbAuraGeo);

    const orbUniforms = {
      uTime: { value: 0 },
      uOrbIntensity: { value: 0.45 },
      uCameraPos: { value: new THREE.Vector3() },
    };

    const orbMat = new THREE.ShaderMaterial({
      uniforms: orbUniforms,
      vertexShader: ORB_VERTEX_SHADER,
      fragmentShader: ORB_FRAGMENT_SHADER,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const orbAuraMat = new THREE.MeshBasicMaterial({
      color: "#FF8A2B",
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    disposableMaterials.push(orbMat, orbAuraMat);

    const orbMesh = new THREE.Mesh(orbGeo, orbMat);
    const orbAuraMesh = new THREE.Mesh(orbAuraGeo, orbAuraMat);
    orbGroup.add(orbMesh, orbAuraMesh);

    const ringSpecs = [
      { r: 2.7, tube: 0.035, rx: 0.52, ry: 0.2 },
      { r: 3.45, tube: 0.026, rx: -0.68, ry: 0.45 },
      { r: 4.25, tube: 0.02, rx: 0.25, ry: -0.82 },
    ];
    const ringMat = new THREE.MeshBasicMaterial({
      color: "#F5B544",
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    disposableMaterials.push(ringMat);

    const ringMeshes: THREE.Mesh[] = [];
    ringSpecs.forEach((spec) => {
      const rGeo = new THREE.TorusGeometry(spec.r, spec.tube, 12, 84);
      disposableGeometries.push(rGeo);
      const rMesh = new THREE.Mesh(rGeo, ringMat);
      rMesh.rotation.set(spec.rx, spec.ry, 0);
      orbGroup.add(rMesh);
      ringMeshes.push(rMesh);
    });

    const stardustCount = 150;
    const stardustPos = new Float32Array(stardustCount * 3);
    for (let i = 0; i < stardustCount; i++) {
      const angle = (i / stardustCount) * Math.PI * 2 * 3;
      const radius = 2.4 + ((i * 19) % 30) / 10;
      const yOff = (((i * 37) % 100) / 100 - 0.5) * 2.4;
      stardustPos[i * 3] = Math.cos(angle) * radius;
      stardustPos[i * 3 + 1] = yOff;
      stardustPos[i * 3 + 2] = Math.sin(angle) * radius;
    }
    const stardustGeo = new THREE.BufferGeometry();
    stardustGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(stardustPos, 3)
    );
    disposableGeometries.push(stardustGeo);

    const stardustMat = new THREE.PointsMaterial({
      color: "#F5B544",
      size: 0.14,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    disposableMaterials.push(stardustMat);
    const stardustPoints = new THREE.Points(stardustGeo, stardustMat);
    orbGroup.add(stardustPoints);

    const orbLight = new THREE.PointLight("#F5B544", 1.2, 42, 1.5);
    orbGroup.add(orbLight);

    // 10. Rising Golden Aarti Embers (max 800)
    const maxEmberCount = 800;
    const emberPositions = new Float32Array(maxEmberCount * 3);
    const emberSeeds = new Float32Array(maxEmberCount);
    const emberSizes = new Float32Array(maxEmberCount);
    const emberSpeeds = new Float32Array(maxEmberCount);

    for (let i = 0; i < maxEmberCount; i++) {
      const s1 = ((i * 97 + 13) % 1000) / 1000;
      const s2 = ((i * 181 + 29) % 1000) / 1000;
      const s3 = ((i * 257 + 71) % 1000) / 1000;

      emberPositions[i * 3] = (s1 - 0.5) * 100;
      emberPositions[i * 3 + 1] = s2 * 26;
      emberPositions[i * 3 + 2] = -60 + s3 * 94;

      emberSeeds[i] = (i % 100) / 100;
      emberSizes[i] = 1.6 + (i % 5) * 0.7;
      emberSpeeds[i] = 0.75 + (i % 6) * 0.24;
    }

    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(emberPositions, 3)
    );
    emberGeo.setAttribute("aSeed", new THREE.BufferAttribute(emberSeeds, 1));
    emberGeo.setAttribute("aSize", new THREE.BufferAttribute(emberSizes, 1));
    emberGeo.setAttribute("aSpeed", new THREE.BufferAttribute(emberSpeeds, 1));
    emberGeo.setDrawRange(0, initialPreset.emberCount);
    disposableGeometries.push(emberGeo);

    const emberUniforms = {
      uTime: { value: 0 },
      uScrollStir: { value: 0 },
      uEmberIntensity: { value: initAtmo.emberIntensity },
      uPixelRatio: { value: initialDpr },
      uPointerVel: { value: new THREE.Vector2(0, 0) },
    };

    const emberMat = new THREE.ShaderMaterial({
      uniforms: emberUniforms,
      vertexShader: EMBER_VERTEX_SHADER,
      fragmentShader: EMBER_FRAGMENT_SHADER,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    disposableMaterials.push(emberMat);

    const emberPoints = new THREE.Points(emberGeo, emberMat);
    emberPoints.frustumCulled = false;
    scene.add(emberPoints);

    // 11. EffectComposer + Selective UnrealBloomPass + Post-Bloom Filmic Pass
    const composer = new EffectComposer(renderer);
    composer.setPixelRatio(initialDpr);
    composer.setSize(window.innerWidth, window.innerHeight);
    const renderPass = new RenderPass(scene, camera);
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      Math.min(0.38, initAtmo.bloomStrength),
      0.42,
      0.85
    );
    const outputPass = new OutputPass();
    const filmicPass = new ShaderPass(FilmicFinalShader);
    filmicPass.enabled =
      initialPreset.tier === "ultra" && initialPreset.bloomEnabled;
    filmicPass.uniforms.uResolution.value.set(
      window.innerWidth * initialDpr,
      window.innerHeight * initialDpr
    );
    composer.addPass(renderPass);
    composer.addPass(bloomPass);
    composer.addPass(outputPass);
    composer.addPass(filmicPass);

    // 12. Full-Valley Scroll Camera CatmullRomCurve3 (Hero Ramkund -> Kalaram -> Tapovan/City -> Pandavleni -> Trimbakeshwar/Brahmagiri -> Maha Aarti Finale)
    const cameraPath = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, 3.3, 29.0),
      new THREE.Vector3(6.2, 5.4, 9.5),
      new THREE.Vector3(-4.5, 10.6, -15.5),
      new THREE.Vector3(24.0, 14.5, -2.5),
      new THREE.Vector3(-24.0, 26.0, 56.0),
      new THREE.Vector3(-82.0, 21.0, -48.0),
      new THREE.Vector3(-112.0, 32.0, -68.0),
      new THREE.Vector3(-12.0, 7.6, 5.5),
      new THREE.Vector3(1.6, 2.2, -4.5),
    ]);

    const lookAtPath = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, 2.4, -36.0),
      new THREE.Vector3(1.5, 3.2, -31.5),
      new THREE.Vector3(-14.0, 5.8, -50.0),
      new THREE.Vector3(10.0, 4.0, -37.0),
      new THREE.Vector3(-56.0, 10.5, -20.0),
      new THREE.Vector3(-118.0, 12.8, -90.0),
      new THREE.Vector3(-144.0, 23.0, -108.0),
      new THREE.Vector3(1.5, 2.2, -32.0),
      new THREE.Vector3(1.5, 1.85, -32.2),
    ]);

    cameraPath.getPointAt(0, camera.position);
    const currentLookAt = new THREE.Vector3();
    lookAtPath.getPointAt(0, currentLookAt);
    camera.lookAt(currentLookAt);

    // Scratch variables (ZERO per-frame / per-event allocations)
    const dummy = new THREE.Object3D();
    const camTargetPos = new THREE.Vector3();
    const camTargetLookAt = new THREE.Vector3();
    const camForward = new THREE.Vector3();
    const camHorizRight = new THREE.Vector3();
    const camUpScratch = new THREE.Vector3();
    const listenerForwardScratch = new THREE.Vector3();
    const projVec = new THREE.Vector3();
    const anchorWorldVec = new THREE.Vector3();
    const wishWorldVec = new THREE.Vector3();
    const sunDirTuple: [number, number, number] = [0.35, 0.36, -0.86];
    const sunDirVecScratch = new THREE.Vector3(0.35, 0.36, -0.86);
    const mistWarmColor = new THREE.Color("#F5B544");
    const rayUplightColor = new THREE.Color("#F5B544");
    const raySolarColor = new THREE.Color();

    // Pre-allocated mathematical plane raycaster for interactive water ripples
    const waterRaycaster = new THREE.Raycaster();
    const waterPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -WATER_Y);
    const pointerNdc = new THREE.Vector2();
    const rayHitPoint = new THREE.Vector3();
    const lastTrailSpawnPos = new THREE.Vector2(999, 999);
    let lastTrailSpawnTime = 0;

    let smoothedProgress = scrollProgressRef.current;
    let currentPhase = getResolvedTargetPhase(smoothedProgress);
    let pinsStoryFade = 1.0;
    let scrollStirAccum = 0;
    let elapsed = 0;
    let listenerSyncAccum = 0;
    let lastNow = performance.now();
    let rafId = 0;
    let disposed = false;
    let isContextLost = false;
    let smoothedChromaticOffset = 0;

    const prevCamPosScratch = camera.position.clone();
    const pointerVelTarget = new THREE.Vector2(0, 0);
    const pointerVelSmoothed = new THREE.Vector2(0, 0);
    let lastPointerX: number | null = null;
    let lastPointerY: number | null = null;

    const injectWaterRipple = (wx: number, wz: number, strength: number) => {
      const cap = Math.max(1, qualityPresetRef.current.maxRipples);
      const slot = rippleRingBuffer[rippleCursor % cap];
      slot.set(wx, wz, elapsed, strength);
      rippleCursor = (rippleCursor + 1) % cap;
    };

    const isInteractiveUiTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof Element)) return false;
      return (
        target.closest('button, input, textarea, select, a, [role="dialog"]') !==
        null
      );
    };

    const raycastRiverSurface = (clientX: number, clientY: number): boolean => {
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      pointerNdc.set((clientX / w) * 2 - 1, -(clientY / h) * 2 + 1);
      waterRaycaster.setFromCamera(pointerNdc, camera);
      const hit = waterRaycaster.ray.intersectPlane(waterPlane, rayHitPoint);
      if (!hit) return false;
      return (
        Math.abs(rayHitPoint.x) <= 62 &&
        rayHitPoint.z >= -68 &&
        rayHitPoint.z <= 42
      );
    };

    const mouseTarget = { x: 0, y: 0 };
    const mouseSmoothed = { x: 0, y: 0 };

    const handlePointerMove = (e: PointerEvent) => {
      if (lastPointerX !== null && lastPointerY !== null) {
        const wSpan = Math.max(window.innerWidth, 320);
        const hSpan = Math.max(window.innerHeight, 320);
        const dvx = THREE.MathUtils.clamp(((e.clientX - lastPointerX) / wSpan) * 28, -2.2, 2.2);
        const dvy = THREE.MathUtils.clamp(((e.clientY - lastPointerY) / hSpan) * 28, -2.2, 2.2);
        pointerVelTarget.set(dvx, dvy);
      }
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;

      if (!isMobileViewport()) {
        mouseTarget.x = (e.clientX / window.innerWidth - 0.5) * 2;
        mouseTarget.y = (e.clientY / window.innerHeight - 0.5) * 2;
      }

      if (qualityPresetRef.current.maxRipples <= 0) return;
      if (isInteractiveUiTarget(e.target)) return;

      const nowMs = performance.now();
      if (nowMs - lastTrailSpawnTime < 75) return;
      if (!raycastRiverSurface(e.clientX, e.clientY)) return;

      const deltaDist = Math.hypot(
        rayHitPoint.x - lastTrailSpawnPos.x,
        rayHitPoint.z - lastTrailSpawnPos.y
      );
      if (deltaDist < 0.8) return;

      lastTrailSpawnTime = nowMs;
      lastTrailSpawnPos.set(rayHitPoint.x, rayHitPoint.z);
      injectWaterRipple(rayHitPoint.x, rayHitPoint.z, 0.48);
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (qualityPresetRef.current.maxRipples <= 0) return;
      if (isInteractiveUiTarget(e.target)) return;
      if (!raycastRiverSurface(e.clientX, e.clientY)) return;

      lastTrailSpawnTime = performance.now();
      lastTrailSpawnPos.set(rayHitPoint.x, rayHitPoint.z);
      injectWaterRipple(rayHitPoint.x, rayHitPoint.z, 0.96);
      playWaterDropletCue();
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerdown", handlePointerDown, { passive: true });

    // FPS monitoring & auto-tuner state (3.0s mount warmup + 1.5s resize/visibility/tier cooldowns)
    let fpsFrames = 0;
    let fpsWindowTime = 0;
    let fpsGuardTimer = 3.0;
    let lowFpsUltraDuration = 0;
    let lowFpsBalancedDuration = 0;
    let wasDocumentHidden = false;
    let appliedTier = initialPreset.tier;

    const resetFpsGuard = (cooldownSec: number) => {
      fpsGuardTimer = Math.max(fpsGuardTimer, cooldownSec);
      fpsFrames = 0;
      fpsWindowTime = 0;
      lowFpsUltraDuration = 0;
      lowFpsBalancedDuration = 0;
    };

    let appliedMaxDpr = initialPreset.maxDpr;
    const handleResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const pr = resolveTargetDpr(appliedMaxDpr);
      camera.aspect = w / h;
      camera.fov = w < 768 ? 58 : 48;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(pr);
      renderer.setSize(w, h);
      emberUniforms.uPixelRatio.value = pr;
      trailMat.uniforms.uPixelRatio.value = pr;
      composer.setPixelRatio(pr);
      composer.setSize(w, h);
      bloomPass.setSize(w, h);
      filmicPass.uniforms.uResolution.value.set(w * pr, h * pr);
      resetFpsGuard(1.5);
    };
    window.addEventListener("resize", handleResize);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      isContextLost = true;
      setContextLost(true);
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const handleContextRestored = () => {
      if (disposed) return;
      isContextLost = false;
      setContextLost(false);
      lastNow = performance.now();
      handleResize();
      resetFpsGuard(2.0);
      rafId = window.requestAnimationFrame(animate);
    };

    renderer.domElement.addEventListener(
      "webglcontextlost",
      handleContextLost,
      false
    );
    renderer.domElement.addEventListener(
      "webglcontextrestored",
      handleContextRestored,
      false
    );

    const spawnOfferedDiyaIntoPool = (
      offering: PersonalDiyaOffering,
      poolCapacity: number
    ) => {
      let chosen = offeredPool[0];
      let foundInactive = false;
      let maxAge = -1;

      for (let i = 0; i < poolCapacity; i++) {
        const s = offeredPool[i];
        if (!s.active) {
          chosen = s;
          foundInactive = true;
          break;
        }
        if (s.age > maxAge) {
          maxAge = s.age;
          chosen = s;
        }
      }
      if (!foundInactive && maxAge < 0) {
        chosen = offeredPool[0];
      }

      camForward.copy(currentLookAt).sub(camera.position).normalize();
      let horizX = camForward.x;
      let horizZ = camForward.z;
      const horizLen = Math.hypot(horizX, horizZ) || 1;
      horizX /= horizLen;
      horizZ /= horizLen;
      camHorizRight.set(-horizZ, 0, horizX);

      const groundDist = THREE.MathUtils.clamp(
        camera.position.y / Math.max(0.24, 0.28 - camForward.y),
        7.4,
        26.5
      );
      const spread = ((chosen.slotIndex % 3) - 1) * 0.85;

      const landX = THREE.MathUtils.clamp(
        camera.position.x + horizX * groundDist + camHorizRight.x * spread,
        -38,
        38
      );
      const landZ = THREE.MathUtils.clamp(
        camera.position.z + horizZ * groundDist + camHorizRight.z * spread,
        -70,
        24
      );
      const waveY = sampleRiverWave(landX, landZ, elapsed);

      chosen.landPos.set(landX, waveY + 0.04, landZ);
      chosen.spawnPos.set(
        landX - horizX * 1.4,
        Math.max(1.4, Math.min(camera.position.y - 0.55, 2.75)),
        landZ - horizZ * 1.4
      );
      chosen.pos.copy(chosen.spawnPos);
      chosen.driftVx = 0.34 + (chosen.slotIndex % 3) * 0.06;
      chosen.driftVz = horizZ * 0.28 - 0.08;
      chosen.active = true;
      chosen.age = 0;
      chosen.lifespan = 38.0;
      chosen.rippleAge = 0;
      chosen.rippleTriggered = false;
      chosen.wishText = offering.wish;
      chosen.group.visible = true;
      chosen.rippleMesh.visible = false;
      chosen.bowlMat.opacity = 1;
      chosen.flameUniforms.uOpacity.value = 1;

      for (let t = 0; t < SPARKS_PER_OFFERED_DIYA; t++) {
        chosen.trailHistory[t].copy(chosen.pos);
      }

      const wishEl = wishElementRefs.current[chosen.slotIndex];
      if (wishEl) {
        wishEl.textContent = chosen.wishText ? `“${chosen.wishText}”` : "";
        wishEl.style.opacity = "0";
      }

      newestOfferedSlotIndex = chosen.slotIndex;
    };

    const spawnCommunityDiyaIntoPool = (
      evt: LiveDiyaEvent,
      communityCapacity: number
    ) => {
      if (communityCapacity <= 0 || !showCommunityDiyasRef.current) return;

      let chosen = communityPool[0];
      let foundInactive = false;
      let maxAge = -1;

      for (let i = 0; i < communityCapacity; i++) {
        const s = communityPool[i];
        if (!s.active) {
          chosen = s;
          foundInactive = true;
          break;
        }
        if (s.age > maxAge) {
          maxAge = s.age;
          chosen = s;
        }
      }
      if (!foundInactive && maxAge < 0) {
        chosen = communityPool[0];
      }

      const seedOffset = ((chosen.slotIndex * 37) % 100) / 100 - 0.5;
      const seedZOffset = ((chosen.slotIndex * 61) % 100) / 100 - 0.5;

      let landX = seedOffset * 26.0;
      let landZ = -24.0 + seedZOffset * 16.0;

      if (evt.ghatZone === "ramkund") {
        landX = 1.5 + seedOffset * 10.0;
        landZ = -28.0 + seedZOffset * 8.0;
      } else if (evt.ghatZone === "panchavati") {
        landX = -17.5 + seedOffset * 9.0;
        landZ = -40.0 + seedZOffset * 9.0;
      } else if (evt.ghatZone === "tapovan") {
        landX = 20.5 + seedOffset * 9.0;
        landZ = -31.0 + seedZOffset * 8.0;
      } else if (evt.ghatZone === "trimbakeshwar") {
        landX = -6.0 + seedOffset * 8.0;
        landZ = -51.0 + seedZOffset * 8.0;
      }

      const waveY = sampleRiverWave(landX, landZ, elapsed);
      chosen.landPos.set(landX, waveY + 0.035, landZ);
      chosen.spawnPos.set(landX - 0.85, waveY + 1.55, landZ - 0.85);
      chosen.pos.copy(chosen.spawnPos);
      chosen.driftVx = 0.28 + (chosen.slotIndex % 4) * 0.05;
      chosen.driftVz = -0.06 + seedZOffset * 0.08;
      chosen.active = true;
      chosen.age = evt.replay ? (chosen.slotIndex % 7) * 1.1 + 1.2 : 0;
      chosen.lifespan = 30.0 + (chosen.slotIndex % 5) * 1.5;
      chosen.rippleAge = 0;
      chosen.rippleTriggered = evt.replay === true;
      chosen.wishText = evt.wish ?? "";
      chosen.group.visible = true;
      chosen.rippleMesh.visible = false;
      chosen.bowlMat.opacity = 1;
      chosen.flameUniforms.uOpacity.value = 1;
    };

    const orbitVecScratch = new THREE.Vector3();
    const applySphericalOrbit = (
      camPos: THREE.Vector3,
      lookAtPos: THREE.Vector3,
      yaw: number,
      pitch: number,
      minPolar = 0.28,
      maxPolar = 1.42
    ) => {
      if (Math.abs(yaw) < 0.0002 && Math.abs(pitch) < 0.0002) return;
      orbitVecScratch.copy(camPos).sub(lookAtPos);
      const radius = Math.max(2.0, orbitVecScratch.length());
      const baseAzimuth = Math.atan2(orbitVecScratch.x, orbitVecScratch.z);
      const basePolar = Math.acos(
        THREE.MathUtils.clamp(orbitVecScratch.y / radius, -0.95, 0.95)
      );
      const nextAzimuth = baseAzimuth + yaw;
      const nextPolar = THREE.MathUtils.clamp(
        basePolar - pitch,
        minPolar,
        maxPolar
      );
      camPos.set(
        lookAtPos.x + radius * Math.sin(nextPolar) * Math.sin(nextAzimuth),
        Math.max(1.35, lookAtPos.y + radius * Math.cos(nextPolar)),
        lookAtPos.z + radius * Math.sin(nextPolar) * Math.cos(nextAzimuth)
      );
    };

    const animate = (now: number) => {
      if (disposed || isContextLost) return;
      rafId = window.requestAnimationFrame(animate);

      if (document.hidden) {
        wasDocumentHidden = true;
        lastNow = now;
        return;
      }

      if (wasDocumentHidden) {
        wasDocumentHidden = false;
        resetFpsGuard(1.5);
        lastNow = now;
        return;
      }

      const rawDt = (now - lastNow) * 0.001;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      lastNow = now;
      elapsed += dt;

      const preset = qualityPresetRef.current;
      const isUltra = preset.tier === "ultra";
      const poolCapacity = isUltra ? MAX_OFFERED_DIYA_POOL : 6;
      const communityCapacity = preset.communityDiyaCount;

      if (appliedTier !== preset.tier) {
        appliedTier = preset.tier;
        resetFpsGuard(1.5);
      }

      if (appliedMaxDpr !== preset.maxDpr) {
        appliedMaxDpr = preset.maxDpr;
        handleResize();
      }
      bowlInstanced.count = preset.diyaCount;
      flameInstanced.count = preset.diyaCount;
      emberGeo.setDrawRange(0, preset.emberCount);
      riverUniforms.uWaveDetail.value =
        preset.waterWaveComplexity === "high" ? 1.0 : 0.45;
      riverUniforms.uMaxRipples.value = preset.maxRipples;
      riverUniforms.uLampReflectionsEnabled.value = isUltra ? 1.0 : 0.0;
      filmicPass.enabled = isUltra && preset.bloomEnabled;
      skyUniforms.uCloudDetail.value = isUltra ? 1.0 : 0.0;

      for (let i = poolCapacity; i < MAX_OFFERED_DIYA_POOL; i++) {
        if (offeredPool[i].active) {
          offeredPool[i].active = false;
          offeredPool[i].group.visible = false;
          offeredPool[i].rippleMesh.visible = false;
          const el = wishElementRefs.current[i];
          if (el) el.style.opacity = "0";
        }
      }

      if (!showCommunityDiyasRef.current || communityCapacity === 0) {
        for (let i = 0; i < MAX_COMMUNITY_DIYA_POOL; i++) {
          if (communityPool[i].active) {
            communityPool[i].active = false;
            communityPool[i].group.visible = false;
            communityPool[i].rippleMesh.visible = false;
          }
        }
        for (let i = 0; i < MAX_COMMUNITY_WISH_LABELS; i++) {
          const el = communityWishElementRefs.current[i];
          if (el) el.style.opacity = "0";
        }
      } else {
        for (let i = communityCapacity; i < MAX_COMMUNITY_DIYA_POOL; i++) {
          if (communityPool[i].active) {
            communityPool[i].active = false;
            communityPool[i].group.visible = false;
            communityPool[i].rippleMesh.visible = false;
          }
        }
      }

      // FPS Measurement + Auto-Tuner (3.0s mount warmup + 1.5s stability cooldowns)
      if (fpsGuardTimer > 0) {
        fpsGuardTimer = Math.max(0, fpsGuardTimer - dt);
      }

      if (rawDt < 0.25) {
        fpsFrames++;
        fpsWindowTime += rawDt;
        if (fpsWindowTime >= 0.45) {
          const windowSpan = fpsWindowTime;
          const fps = fpsFrames / windowSpan;
          fpsFrames = 0;
          fpsWindowTime = 0;
          publishFps(fps);

          if (fpsGuardTimer <= 0 && qualityModeRef.current === "auto") {
            if (preset.tier === "ultra") {
              if (fps < 42) {
                lowFpsUltraDuration += windowSpan;
                if (lowFpsUltraDuration >= 2.5) {
                  lowFpsUltraDuration = 0;
                  resetFpsGuard(1.5);
                  reportAutoStepDown("ultra");
                }
              } else {
                lowFpsUltraDuration = 0;
              }
            } else if (preset.tier === "balanced") {
              if (fps < 28) {
                lowFpsBalancedDuration += windowSpan;
                if (lowFpsBalancedDuration >= 3.5) {
                  lowFpsBalancedDuration = 0;
                  resetFpsGuard(1.5);
                  reportAutoStepDown("balanced");
                }
              } else {
                lowFpsBalancedDuration = 0;
              }
            }
          } else {
            lowFpsUltraDuration = 0;
            lowFpsBalancedDuration = 0;
          }
        }
      }

      const targetProgress = scrollProgressRef.current;
      smoothedProgress +=
        (targetProgress - smoothedProgress) * Math.min(1, dt * 6.5);
      const velocity = scrollVelocityRef.current;
      scrollStirAccum += velocity * dt * 0.18;

      const isGuided = isGuidedActiveRef.current;
      const targetPhase = isGuided
        ? todModeRef.current === "scroll"
          ? THREE.MathUtils.lerp(0.2, 0.42, guidedProgressRef.current)
          : getResolvedTargetPhase(smoothedProgress)
        : getResolvedTargetPhase(smoothedProgress);
      const phaseAlpha = 1 - Math.exp(-(isGuided ? 2.2 : 3.2) * dt);
      currentPhase += (targetPhase - currentPhase) * phaseAlpha;
      publishLivePhase(currentPhase);

      const atmo = sampleAtmosphereAtPhase(currentPhase);
      computeSunDirection(currentPhase, sunDirTuple);

      mouseSmoothed.x +=
        (mouseTarget.x - mouseSmoothed.x) * Math.min(1, dt * 4.5);
      mouseSmoothed.y +=
        (mouseTarget.y - mouseSmoothed.y) * Math.min(1, dt * 4.5);

      const activeMode = modeRef.current;
      const focusedId = focusedGhatIdRef.current;
      const explorerPoi = selectedExplorerPoiRef.current;
      const cameraPerspective = cameraPerspectiveRef.current;
      const activeRoute = activeRouteRef.current;
      const selectedCorridorId = selectedCorridorIdRef.current;
      const isFlyingCorridor = isFlyingCorridorRef.current;
      const twinEnabled = twinEnabledRef.current;
      const twinVantage = vantageModeRef.current;
      const twinCamTarget = cameraTargetRef.current;
      const mobile = isMobileViewport();

      let camSpeed = 4.2;
      if (activeRoute !== "none") {
        transitStage.getStageCameraTarget(
          activeRoute,
          selectedCorridorId,
          mobile,
          isFlyingCorridor,
          flyProgressRef.current,
          camTargetPos,
          camTargetLookAt
        );
        const tOrbit = transitOrbitOffsetRef.current;
        applySphericalOrbit(
          camTargetPos,
          camTargetLookAt,
          tOrbit.yaw,
          tOrbit.pitch,
          0.22,
          1.35
        );
        camSpeed = 3.5;
      } else if (twinEnabled) {
        if (twinCamTarget === "tapovan") {
          camTargetLookAt.set(22.5, 2.8, -34.5);
          camTargetPos.set(
            mobile ? 10.5 : 13.5,
            mobile ? 18.5 : 15.0,
            mobile ? -11.0 : -15.5
          );
        } else if (twinVantage === "aerial") {
          camTargetLookAt.set(2.0, 2.0, -39.0);
          camTargetPos.set(
            mobile ? 4.0 : 3.0,
            mobile ? 36.0 : 28.5,
            mobile ? 2.0 : -4.0
          );
        } else {
          camTargetLookAt.set(1.5, 2.0, -33.0);
          camTargetPos.set(
            mobile ? 6.5 : 5.2,
            mobile ? 6.8 : 5.4,
            mobile ? -10.5 : -14.2
          );
        }
        const twinOrbit = twinOrbitOffsetRef.current;
        applySphericalOrbit(
          camTargetPos,
          camTargetLookAt,
          twinOrbit.yaw,
          twinOrbit.pitch,
          0.22,
          1.42
        );
        camSpeed = 3.4;
      } else if (activeMode === "FOCUS_MODE" && focusedId) {
        const lm = LANDMARK_WORLD_COORDS[focusedId];
        const basePosArr = mobile ? lm.mobileCamPos : lm.desktopCamPos;
        const baseTargetArr = lm.targetPos;

        camTargetLookAt.set(baseTargetArr[0], baseTargetArr[1], baseTargetArr[2]);
        camTargetPos.set(basePosArr[0], basePosArr[1], basePosArr[2]);

        const orbit = orbitOffsetRef.current;
        applySphericalOrbit(
          camTargetPos,
          camTargetLookAt,
          orbit.yaw,
          orbit.pitch,
          0.38,
          1.42
        );
        camSpeed = 3.3;
      } else if (isGuided) {
        roadCorridor.sampleDronePose(
          guidedProgressRef.current,
          mobile,
          elapsed,
          camTargetPos,
          camTargetLookAt
        );
        camSpeed = 2.6;
      } else if (explorerPoi !== null) {
        const poi = EXPLORER_POIS[explorerPoi];
        const basePosArr = mobile ? poi.mobileCamPos : poi.desktopCamPos;
        camTargetLookAt.set(poi.targetPos[0], poi.targetPos[1], poi.targetPos[2]);
        camTargetPos.set(basePosArr[0], basePosArr[1], basePosArr[2]);

        const orbit = orbitOffsetRef.current;
        applySphericalOrbit(
          camTargetPos,
          camTargetLookAt,
          orbit.yaw,
          orbit.pitch,
          0.25,
          1.42
        );
        if (preset.mouseParallax && !mobile) {
          camTargetPos.x += mouseSmoothed.x * 0.65;
          camTargetPos.y -= mouseSmoothed.y * 0.35;
        }
        camSpeed = 3.2;
      } else if (cameraPerspective === "aerial") {
        camTargetLookAt.set(-24.0, 6.0, -34.0);
        camTargetPos.set(
          mobile ? -22.0 : -28.0,
          mobile ? 108.0 : 86.0,
          mobile ? 152.0 : 124.0
        );
        const orbit = orbitOffsetRef.current;
        applySphericalOrbit(
          camTargetPos,
          camTargetLookAt,
          orbit.yaw,
          orbit.pitch,
          0.22,
          1.32
        );
        if (preset.mouseParallax && !mobile) {
          camTargetPos.x += mouseSmoothed.x * 2.4;
          camTargetPos.y -= mouseSmoothed.y * 1.4;
        }
        camSpeed = 2.6;
      } else {
        cameraPath.getPointAt(smoothedProgress, camTargetPos);
        lookAtPath.getPointAt(smoothedProgress, camTargetLookAt);

        if (preset.mouseParallax && !mobile) {
          camTargetPos.x += mouseSmoothed.x * 0.9;
          camTargetPos.y -= mouseSmoothed.y * 0.45;
        }
      }

      const camLerpAlpha = 1 - Math.exp(-camSpeed * dt);
      camera.position.lerp(camTargetPos, camLerpAlpha);
      currentLookAt.lerp(camTargetLookAt, camLerpAlpha);
      camera.lookAt(currentLookAt);

      const camFrameSpeed =
        camera.position.distanceTo(prevCamPosScratch) / Math.max(dt, 0.001);
      prevCamPosScratch.copy(camera.position);
      const targetChromatic =
        isUltra && camFrameSpeed > 3.2
          ? THREE.MathUtils.clamp((camFrameSpeed - 3.2) * 0.00014, 0, 0.0018)
          : 0.0;
      smoothedChromaticOffset +=
        (targetChromatic - smoothedChromaticOffset) * Math.min(1, dt * 8.0);

      // Sync Camera Listener to 3D HRTF Spatial Audio Engine (~30Hz)
      listenerSyncAccum += dt;
      if (listenerSyncAccum >= 0.033) {
        listenerSyncAccum = 0;
        camera.getWorldDirection(listenerForwardScratch);
        camUpScratch.set(0, 1, 0).applyQuaternion(camera.quaternion);
        updateListenerTransform(
          camera.position.x,
          camera.position.y,
          camera.position.z,
          listenerForwardScratch.x,
          listenerForwardScratch.y,
          listenerForwardScratch.z,
          camUpScratch.x,
          camUpScratch.y,
          camUpScratch.z
        );
      }

      while (pendingSpawnsRef.current.length > 0) {
        const nextOffering = pendingSpawnsRef.current.shift();
        if (nextOffering) {
          spawnOfferedDiyaIntoPool(nextOffering, poolCapacity);
        }
      }

      while (pendingCommunitySpawnsRef.current.length > 0) {
        const nextCommunity = pendingCommunitySpawnsRef.current.shift();
        if (nextCommunity) {
          spawnCommunityDiyaIntoPool(nextCommunity, communityCapacity);
        }
      }

      // Update Elevated Transit Explorer & Godavari Crowd Digital Twin Stages
      transitStage.update({
        dt,
        elapsed,
        activeRoute,
        selectedCorridorId,
        isUltra,
        isFlying: isFlyingCorridor,
        flyProgressRef,
      });

      crowdTwinStage.update({
        dt,
        elapsed,
        enabled: twinEnabled,
        targetMetrics: targetMetricsRef.current,
      });

      // Sync HDRI Environment, Exposure, Horizon Fog, Scene Lights, and 2.5D Parallax Layers
      const hdri = hdriManager.update(currentPhase);
      if (hdri.envMap && scene.environment !== hdri.envMap) {
        scene.environment = hdri.envMap;
      }
      renderer.toneMappingExposure = hdri.exposure;

      fog.color.copy(hdri.fogColor);
      fog.density =
        isGuided ||
        activeRoute !== "none" ||
        cameraPerspective === "aerial" ||
        explorerPoi !== null
          ? atmo.fogDensity * 0.42
          : activeMode === "FOCUS_MODE" || twinEnabled
            ? atmo.fogDensity * 0.72
            : hdri.fogDensity;
      if (scene.background instanceof THREE.Color) {
        scene.background.copy(fog.color);
      }

      hemiLight.color.set(atmo.hemiSkyColor);
      hemiLight.groundColor.set(atmo.hemiGroundColor);
      hemiLight.intensity = atmo.hemiIntensity;

      skyMesh.position.copy(camera.position);

      const shadowSnapX = Math.round(currentLookAt.x * 2) * 0.5;
      const shadowSnapZ = Math.round(currentLookAt.z * 2) * 0.5;
      moonSunLight.target.position.set(shadowSnapX, 0, shadowSnapZ);
      moonSunLight.target.updateMatrixWorld();

      moonSunLight.color.set(atmo.dirColor);
      moonSunLight.intensity = atmo.dirIntensity;
      moonSunLight.position.set(
        shadowSnapX + sunDirTuple[0] * 92,
        Math.max(18, sunDirTuple[1] * 92),
        shadowSnapZ + sunDirTuple[2] * 92
      );

      backdrop25D.update({
        dt,
        elapsed,
        phase: currentPhase,
        fogColor: fog.color,
        atmoBlueTint: hdri.atmoBlueTint,
        sunDir: sunDirTuple,
        sunColorHex: atmo.sunGlowColor,
        skyMidHex: atmo.skyMid,
        nightFactor: atmo.nightFactor,
        lampIntensity: atmo.lampIntensity,
        rimEnabled: preset.rimLightEnabled,
      });

      // Keep flat 2.5D curved cards hidden so sculpted 3D Sahyadri terrain, city & ancient shrines shine cleanly
      backdrop25D.layers.forEach((layer) => {
        layer.mesh.visible = false;
      });

      // Animate Carved Architecture Flags, Kushavarta Spring Basin, Sahyadri Valley & Nashik City Highways
      pbrMats.flagTimeUniform.value = elapsed;
      pbrMats.hammeredGold.emissiveIntensity = 0.16 + atmo.lampIntensity * 0.45;
      sunDirVecScratch.set(sunDirTuple[0], sunDirTuple[1], sunDirTuple[2]);
      architecturalLandmarks.update(elapsed, atmo, sunDirVecScratch);
      roadCorridor.update(
        dt,
        elapsed,
        isGuided || activeRoute === "trimbakeshwar"
      );
      const highlightCorridor: HighlightCorridorKey =
        activeRoute !== "none"
          ? activeRoute
          : explorerPoi === "trimbak-road" || isGuided
            ? "trimbakeshwar"
            : explorerPoi === "dwarka-nh160"
              ? "bus"
              : explorerPoi === "nashik-road-nk" ||
                  explorerPoi === "ozar-airport"
                ? "railway"
                : cameraPerspective === "aerial"
                  ? "trimbakeshwar"
                  : "none";
      nashikTerrain.update(elapsed, atmo, sunDirVecScratch);
      nashikCity.update(elapsed, atmo.nightFactor, highlightCorridor);

      // Volumetric God-Rays (Dawn -> Noon -> Sunset -> Maha Aarti temple uplight)
      const activeRays = preset.godRayCount;
      const dawnWeight = 1.0 - THREE.MathUtils.smoothstep(currentPhase, 0.14, 0.34);
      const noonWeight =
        THREE.MathUtils.smoothstep(currentPhase, 0.18, 0.35) *
        (1.0 - THREE.MathUtils.smoothstep(currentPhase, 0.42, 0.62));
      const sunsetWeight =
        THREE.MathUtils.smoothstep(currentPhase, 0.48, 0.68) *
        (1.0 - THREE.MathUtils.smoothstep(currentPhase, 0.72, 0.88));
      const solarRayOpacity =
        dawnWeight * 0.32 + noonWeight * 0.08 + sunsetWeight * 0.42;
      const templeUplightOpacity =
        THREE.MathUtils.smoothstep(currentPhase, 0.76, 0.94) * 0.18;

      raySolarColor.set(atmo.sunGlowColor);
      const sunTilt = -sunDirTuple[0] * 0.75;

      let solarIdx = 0;
      for (const entry of godRayEntries) {
        if (entry.spec.type === "solar") {
          const isAllowed = solarIdx < activeRays && solarRayOpacity > 0.01;
          solarIdx++;
          entry.mesh.visible = isAllowed;
          if (isAllowed) {
            entry.mesh.rotation.z = entry.spec.baseRotZ + sunTilt * 0.4;
            entry.uniforms.uTime.value = elapsed;
            entry.uniforms.uOpacity.value = solarRayOpacity;
            entry.uniforms.uRayColor.value.copy(raySolarColor);
            entry.uniforms.uCameraPos.value.copy(camera.position);
            entry.uniforms.uSimplified.value = isUltra ? 0.0 : 1.0;
          }
        } else {
          const showUplight =
            activeRays >= 3 && templeUplightOpacity > 0.008;
          entry.mesh.visible = showUplight;
          if (showUplight) {
            entry.uniforms.uTime.value = elapsed;
            entry.uniforms.uOpacity.value = templeUplightOpacity;
            entry.uniforms.uRayColor.value.copy(rayUplightColor);
            entry.uniforms.uCameraPos.value.copy(camera.position);
            entry.uniforms.uSimplified.value = isUltra ? 0.0 : 1.0;
          }
        }
      }

      // Low-Lying Drifting River Mist Layers
      const activeMist = preset.mistLayerCount;
      const baseMistOpacity =
        dawnWeight * 0.36 +
        noonWeight * 0.04 +
        sunsetWeight * 0.24 +
        templeUplightOpacity * 0.85;

      mistEntries.forEach((entry, idx) => {
        const show = idx < activeMist && baseMistOpacity > 0.015;
        entry.mesh.visible = show;
        if (show) {
          entry.uniforms.uTime.value = elapsed;
          entry.uniforms.uOpacity.value = baseMistOpacity * (1.0 - idx * 0.16);
          entry.uniforms.uMistColor.value.copy(fog.color);
          entry.uniforms.uWarmTint.value.copy(mistWarmColor);
          entry.uniforms.uWarmMix.value = atmo.lampIntensity * 0.55;
          entry.uniforms.uCameraPos.value.copy(camera.position);
        }
      });

      for (let gIdx = 0; gIdx < ghatLights.length; gIdx++) {
        const gl = ghatLights[gIdx];
        const flicker = 0.85 + 0.15 * Math.sin(elapsed * 6.5 + gl.phase);
        gl.light.intensity = (0.04 + atmo.lampIntensity * 2.95) * flicker;
        if (lampReflectionVecs[gIdx]) {
          lampReflectionVecs[gIdx].z = flicker;
        }
      }
      finialGoldMat.emissiveIntensity = 0.18 + atmo.lampIntensity * 0.95;
      shoreLampMat.visible = atmo.lampIntensity > 0.14;
      bloomPass.strength = Math.min(0.38, atmo.bloomStrength);
      filmicPass.uniforms.uVignetteStrength.value = THREE.MathUtils.lerp(
        0.02,
        0.14,
        atmo.nightFactor
      );

      // Amrit Orb
      const orbAppear = THREE.MathUtils.smoothstep(smoothedProgress, 0.12, 0.32);
      const orbAscend = THREE.MathUtils.smoothstep(smoothedProgress, 0.52, 0.82);
      const orbActive =
        (activeMode === "FOCUS_MODE"
          ? 0.25
          : Math.max(0.18, orbAppear) * (1.0 - orbAscend * 0.92)) *
        atmo.orbIntensityFactor;

      orbGroup.position.y =
        7.2 + Math.sin(elapsed * 0.8) * 0.35 + orbAscend * 18.0;
      orbUniforms.uTime.value = elapsed;
      orbUniforms.uOrbIntensity.value = orbActive;
      orbUniforms.uCameraPos.value.copy(camera.position);
      orbLight.intensity = orbActive * 2.0;
      ringMat.opacity = 0.18 + orbActive * 0.56;
      orbAuraMat.opacity = 0.05 + orbActive * 0.17;
      stardustMat.opacity = 0.18 + orbActive * 0.58;

      if (ringMeshes[0]) ringMeshes[0].rotation.z += dt * 0.22;
      if (ringMeshes[1]) ringMeshes[1].rotation.x -= dt * 0.17;
      if (ringMeshes[2]) ringMeshes[2].rotation.y += dt * 0.14;
      stardustPoints.rotation.y += dt * 0.12;

      // Update Beacons
      const hoveredId = hoveredGhatIdRef.current;
      for (const b of beacons) {
        const isHighlighted =
          hoveredId === b.id ||
          (activeMode === "FOCUS_MODE" && focusedId === b.id);
        b.boost += ((isHighlighted ? 1 : 0) - b.boost) * Math.min(1, dt * 8);

        b.diamond.position.y =
          1.45 + Math.sin(elapsed * 2.1 + b.group.position.x * 0.2) * 0.18;
        b.diamond.rotation.y += dt * (0.9 + b.boost * 1.4);
        b.diamondMat.emissiveIntensity =
          0.85 + atmo.lampIntensity * 0.65 + b.boost * 1.3;
        b.beamUniform.value = 0.45 + atmo.lampIntensity * 0.42 + b.boost * 0.72;
        b.beamTimeUniform.value = elapsed;
        b.pointLight.intensity = 0.6 + atmo.lampIntensity * 0.6 + b.boost * 1.7;

        b.ringMeshes.forEach((rm, rIdx) => {
          const speed = 0.42 + b.boost * 0.38;
          const phase = (elapsed * speed + rIdx * 0.5) % 1;
          rm.scale.setScalar(0.8 + phase * 2.1);
          b.ringMats[rIdx].opacity = (1 - phase) * (0.45 + b.boost * 0.4);
        });
      }

      // Ambient Floating Diyas
      const activeDiyas = preset.diyaCount;
      const diyaVis = atmo.diyaVisibility;
      for (let i = 0; i < activeDiyas; i++) {
        const d = diyas[i];
        d.x += d.speedX * dt;
        d.z += d.speedZ * dt;
        if (d.x > 46) d.x = -46;
        if (d.z > 35) d.z = -29;
        if (d.z < -29) d.z = 35;

        const isVisible = i / activeDiyas <= diyaVis;
        const s = isVisible ? d.scale : 0.0001;

        const waveY = sampleRiverWave(d.x, d.z, elapsed);
        const slope = sampleWaveSlope(d.x, d.z, elapsed);

        dummy.position.set(d.x, waveY + 0.03, d.z);
        dummy.rotation.set(
          slope.dz * 0.45,
          d.phase * Math.PI * 2,
          -slope.dx * 0.45
        );
        dummy.scale.setScalar(s);
        dummy.updateMatrix();

        bowlInstanced.setMatrixAt(i, dummy.matrix);
        flameInstanced.setMatrixAt(i, dummy.matrix);
      }
      if (activeDiyas > 0) {
        bowlInstanced.instanceMatrix.needsUpdate = true;
        flameInstanced.instanceMatrix.needsUpdate = true;
      }

      // Offered Diya Object Pool & Physical River Splash Injection
      const w = window.innerWidth;
      const h = window.innerHeight;
      let sharedLightAssigned = false;

      for (let sIdx = 0; sIdx < MAX_OFFERED_DIYA_POOL; sIdx++) {
        const slot = offeredPool[sIdx];
        const baseTrailIdx = sIdx * SPARKS_PER_OFFERED_DIYA;

        if (!slot.active) {
          for (let t = 0; t < SPARKS_PER_OFFERED_DIYA; t++) {
            trailAlphas[baseTrailIdx + t] = 0;
          }
          continue;
        }

        slot.age += dt;
        if (slot.age >= slot.lifespan) {
          slot.active = false;
          slot.group.visible = false;
          slot.rippleMesh.visible = false;
          const el = wishElementRefs.current[sIdx];
          if (el) el.style.opacity = "0";
          for (let t = 0; t < SPARKS_PER_OFFERED_DIYA; t++) {
            trailAlphas[baseTrailIdx + t] = 0;
          }
          continue;
        }

        const lifeFade =
          slot.age > slot.lifespan - 3.5
            ? Math.max(0, (slot.lifespan - slot.age) / 3.5)
            : 1.0;

        if (slot.age < 0.9) {
          const p = slot.age / 0.9;
          const ease = 1 - Math.pow(1 - p, 3);
          const waveAtLand = sampleRiverWave(
            slot.landPos.x,
            slot.landPos.z,
            elapsed
          );
          const arcLift = Math.sin(p * Math.PI) * 0.42;
          slot.pos.set(
            THREE.MathUtils.lerp(slot.spawnPos.x, slot.landPos.x, ease),
            THREE.MathUtils.lerp(slot.spawnPos.y, waveAtLand + 0.04, p * p) +
              arcLift,
            THREE.MathUtils.lerp(slot.spawnPos.z, slot.landPos.z, ease)
          );
          slot.group.rotation.set(0, p * 0.6, 0);
        } else {
          if (!slot.rippleTriggered) {
            slot.rippleTriggered = true;
            slot.rippleAge = 0;
            slot.rippleMesh.visible = true;
            slot.rippleMesh.position.set(
              slot.pos.x,
              sampleRiverWave(slot.pos.x, slot.pos.z, elapsed) + 0.07,
              slot.pos.z
            );
            // Physical liquid splash ripple into Godavari GLSL water ring-buffer
            injectWaterRipple(slot.pos.x, slot.pos.z, 1.05);
          }

          if (slot.rippleMesh.visible) {
            slot.rippleAge += dt;
            const ripFrac = slot.rippleAge / 2.2;
            if (ripFrac >= 1.0) {
              slot.rippleMesh.visible = false;
              slot.rippleUniforms.uOpacity.value = 0;
            } else {
              slot.rippleUniforms.uProgress.value = ripFrac;
              slot.rippleUniforms.uOpacity.value = 1.0;
              slot.rippleMesh.position.y =
                sampleRiverWave(
                  slot.rippleMesh.position.x,
                  slot.rippleMesh.position.z,
                  elapsed
                ) + 0.07;
            }
          }

          slot.pos.x += slot.driftVx * dt;
          slot.pos.z += slot.driftVz * dt;
          const waveY = sampleRiverWave(slot.pos.x, slot.pos.z, elapsed);
          const slope = sampleWaveSlope(slot.pos.x, slot.pos.z, elapsed);
          slot.pos.y = waveY + 0.04;
          slot.group.rotation.set(slope.dz * 0.48, slot.seed, -slope.dx * 0.48);
        }

        slot.group.position.copy(slot.pos);
        slot.group.scale.setScalar(1.0 * lifeFade);
        slot.bowlMat.opacity = lifeFade;
        slot.flameUniforms.uTime.value = elapsed;
        slot.flameUniforms.uOpacity.value = lifeFade;

        if (isUltra && sIdx === newestOfferedSlotIndex) {
          heroOfferedLight.position.set(
            slot.pos.x,
            slot.pos.y + 0.65,
            slot.pos.z
          );
          heroOfferedLight.intensity = 1.55 * lifeFade;
          sharedLightAssigned = true;
        }

        for (let t = SPARKS_PER_OFFERED_DIYA - 1; t > 0; t--) {
          slot.trailHistory[t].lerp(slot.trailHistory[t - 1], Math.min(1, dt * 16));
        }
        slot.trailHistory[0].set(
          slot.pos.x,
          slot.pos.y + 0.16,
          slot.pos.z
        );

        for (let t = 0; t < SPARKS_PER_OFFERED_DIYA; t++) {
          const idx = baseTrailIdx + t;
          const pt = slot.trailHistory[t];
          trailPositions[idx * 3] = pt.x + Math.sin(elapsed * 2.5 + t) * 0.05;
          trailPositions[idx * 3 + 1] = pt.y + t * 0.022;
          trailPositions[idx * 3 + 2] = pt.z;
          trailAlphas[idx] =
            (1 - t / SPARKS_PER_OFFERED_DIYA) * 0.52 * lifeFade;
        }

        const wishEl = wishElementRefs.current[sIdx];
        if (wishEl) {
          if (!slot.wishText || slot.age < 0.7 || slot.age > 6.5) {
            wishEl.style.opacity = "0";
          } else {
            const wishTime = slot.age - 0.7;
            const wishFrac = wishTime / 5.8;
            const fadeIn = THREE.MathUtils.smoothstep(wishTime, 0, 0.7);
            const fadeOut = 1 - THREE.MathUtils.smoothstep(wishTime, 4.2, 5.8);
            const wishAlpha = fadeIn * fadeOut;

            wishWorldVec.set(
              slot.pos.x,
              slot.pos.y + 0.9 + wishFrac * 1.65,
              slot.pos.z
            );
            projVec.copy(wishWorldVec).project(camera);
            const inFront = projVec.z >= -1 && projVec.z <= 1;
            const sx = (projVec.x * 0.5 + 0.5) * w;
            const sy = (-projVec.y * 0.5 + 0.5) * h;

            if (!inFront || sx < 20 || sx > w - 20 || sy < 50 || sy > h - 60) {
              wishEl.style.opacity = "0";
            } else {
              wishEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
              wishEl.style.opacity = wishAlpha.toFixed(3);
            }
          }
        }
      }

      if (!sharedLightAssigned || !isUltra) {
        heroOfferedLight.intensity = 0;
      }
      trailPosAttr.needsUpdate = true;
      trailAlphaAttr.needsUpdate = true;

      // Update Multiplayer Community Diyas (Saffron-Rose Pool, max 3 subtle wishes)
      const commWishCandidates: {
        pos: THREE.Vector3;
        wish: string;
        age: number;
      }[] = [];

      if (showCommunityDiyasRef.current && communityCapacity > 0) {
        for (let cIdx = 0; cIdx < communityCapacity; cIdx++) {
          const cSlot = communityPool[cIdx];
          if (!cSlot.active) continue;

          cSlot.age += dt;
          if (cSlot.age >= cSlot.lifespan) {
            cSlot.active = false;
            cSlot.group.visible = false;
            cSlot.rippleMesh.visible = false;
            continue;
          }

          const lifeFade =
            cSlot.age > cSlot.lifespan - 3.5
              ? Math.max(0, (cSlot.lifespan - cSlot.age) / 3.5)
              : 1.0;

          if (cSlot.age < 0.85) {
            const p = cSlot.age / 0.85;
            const ease = 1 - Math.pow(1 - p, 3);
            const waveAtLand = sampleRiverWave(
              cSlot.landPos.x,
              cSlot.landPos.z,
              elapsed
            );
            const arcLift = Math.sin(p * Math.PI) * 0.34;
            cSlot.pos.set(
              THREE.MathUtils.lerp(cSlot.spawnPos.x, cSlot.landPos.x, ease),
              THREE.MathUtils.lerp(cSlot.spawnPos.y, waveAtLand + 0.035, p * p) +
                arcLift,
              THREE.MathUtils.lerp(cSlot.spawnPos.z, cSlot.landPos.z, ease)
            );
            cSlot.group.rotation.set(0, p * 0.5, 0);
          } else {
            if (!cSlot.rippleTriggered) {
              cSlot.rippleTriggered = true;
              cSlot.rippleAge = 0;
              cSlot.rippleMesh.visible = true;
              cSlot.rippleMesh.position.set(
                cSlot.pos.x,
                sampleRiverWave(cSlot.pos.x, cSlot.pos.z, elapsed) + 0.06,
                cSlot.pos.z
              );
              injectWaterRipple(cSlot.pos.x, cSlot.pos.z, 0.55);
            }

            if (cSlot.rippleMesh.visible) {
              cSlot.rippleAge += dt;
              const ripFrac = cSlot.rippleAge / 1.9;
              if (ripFrac >= 1.0) {
                cSlot.rippleMesh.visible = false;
                cSlot.rippleUniforms.uOpacity.value = 0;
              } else {
                cSlot.rippleUniforms.uProgress.value = ripFrac;
                cSlot.rippleUniforms.uOpacity.value = 0.72;
                cSlot.rippleMesh.position.y =
                  sampleRiverWave(
                    cSlot.rippleMesh.position.x,
                    cSlot.rippleMesh.position.z,
                    elapsed
                  ) + 0.06;
              }
            }

            cSlot.pos.x += cSlot.driftVx * dt;
            cSlot.pos.z += cSlot.driftVz * dt;
            const waveY = sampleRiverWave(cSlot.pos.x, cSlot.pos.z, elapsed);
            const slope = sampleWaveSlope(cSlot.pos.x, cSlot.pos.z, elapsed);
            cSlot.pos.y = waveY + 0.035;
            cSlot.group.rotation.set(
              slope.dz * 0.45,
              cSlot.seed,
              -slope.dx * 0.45
            );
          }

          cSlot.group.position.copy(cSlot.pos);
          cSlot.group.scale.setScalar(0.82 * lifeFade);
          cSlot.bowlMat.opacity = lifeFade;
          cSlot.flameUniforms.uTime.value = elapsed;
          cSlot.flameUniforms.uOpacity.value = lifeFade;

          if (cSlot.wishText && cSlot.age >= 0.65 && cSlot.age <= 5.65) {
            commWishCandidates.push({
              pos: cSlot.pos,
              wish: cSlot.wishText,
              age: cSlot.age,
            });
          }
        }
      }

      if (commWishCandidates.length > 1) {
        commWishCandidates.sort((a, b) => a.age - b.age);
      }

      for (let wIdx = 0; wIdx < MAX_COMMUNITY_WISH_LABELS; wIdx++) {
        const el = communityWishElementRefs.current[wIdx];
        if (!el) continue;
        const cand =
          activeRoute === "none" && !twinEnabled
            ? commWishCandidates[wIdx]
            : undefined;
        if (!cand) {
          el.style.opacity = "0";
          continue;
        }
        const wishTime = cand.age - 0.65;
        const wishFrac = wishTime / 5.0;
        const fadeIn = THREE.MathUtils.smoothstep(wishTime, 0, 0.55);
        const fadeOut = 1 - THREE.MathUtils.smoothstep(wishTime, 3.6, 5.0);
        const wishAlpha = fadeIn * fadeOut * 0.85;

        wishWorldVec.set(
          cand.pos.x,
          cand.pos.y + 0.82 + wishFrac * 1.4,
          cand.pos.z
        );
        projVec.copy(wishWorldVec).project(camera);
        const inFront = projVec.z >= -1 && projVec.z <= 1;
        const sx = (projVec.x * 0.5 + 0.5) * w;
        const sy = (-projVec.y * 0.5 + 0.5) * h;

        if (!inFront || sx < 24 || sx > w - 24 || sy < 54 || sy > h - 72) {
          el.style.opacity = "0";
        } else {
          el.textContent = `“${cand.wish}”`;
          el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
          el.style.opacity = wishAlpha.toFixed(3);
        }
      }

      // Sky Dome Uniforms & Infinite Camera Lock
      skyMesh.position.copy(camera.position);
      skyUniforms.uTime.value = elapsed;
      skyUniforms.uPhase.value = currentPhase;
      skyUniforms.uZenithColor.value.set(atmo.skyZenith);
      skyUniforms.uMidSkyColor.value.set(atmo.skyMid);
      skyUniforms.uHorizonColor.value.set(atmo.skyHorizon);
      skyUniforms.uFogColor.value.copy(fog.color);
      skyUniforms.uSunDirection.value.set(
        sunDirTuple[0],
        sunDirTuple[1],
        sunDirTuple[2]
      );
      skyUniforms.uSunColor.value.set(atmo.sunColor);
      skyUniforms.uSunGlowColor.value.set(atmo.sunGlowColor);
      skyUniforms.uSunIntensity.value = atmo.sunIntensity;
      skyUniforms.uNightFactor.value = atmo.nightFactor;
      skyUniforms.uCloudWarmth.value = atmo.cloudWarmth;

      // River Uniforms
      const transitDimFactor = activeRoute !== "none" ? 0.52 : 1.0;
      riverUniforms.uTime.value = elapsed;
      riverUniforms.uPhase.value = currentPhase;
      riverUniforms.uFoamEnabled.value = isUltra ? 1.0 : 0.5;
      riverUniforms.uEnvMap.value = hdri.equirectMap;
      riverUniforms.uHasEnvMap.value = hdri.equirectMap !== null;
      riverUniforms.uAmbientColor.value.copy(hdri.ambientColor);
      riverUniforms.uCameraPos.value.copy(camera.position);
      riverUniforms.uFogColor.value.copy(fog.color);
      riverUniforms.uFogDensity.value = fog.density;
      riverUniforms.uWaterDeepColor.value.set(atmo.waterDeep);
      riverUniforms.uWaterHorizonColor.value.set(atmo.waterHorizon);
      riverUniforms.uSunColor.value.set(atmo.waterSunColor);
      riverUniforms.uSunDirection.value.copy(skyUniforms.uSunDirection.value);
      riverUniforms.uSunIntensity.value = atmo.sunIntensity * transitDimFactor;
      riverUniforms.uNightFactor.value = atmo.nightFactor;
      riverUniforms.uGlowStrength.value =
        atmo.waterGlowStrength * transitDimFactor;

      flameUniforms.uTime.value = elapsed;
      flameUniforms.uDiyaVisibility.value = atmo.diyaVisibility;
      sacredFoliage.update(elapsed);
      heritageBuildings.updateAtmosphere(atmo.nightFactor);

      pointerVelSmoothed.lerp(pointerVelTarget, Math.min(1, dt * 8.0));
      pointerVelTarget.multiplyScalar(Math.exp(-5.0 * dt));

      emberUniforms.uTime.value = elapsed;
      emberUniforms.uScrollStir.value = scrollStirAccum;
      emberUniforms.uEmberIntensity.value = atmo.emberIntensity;
      emberUniforms.uPointerVel.value.copy(pointerVelSmoothed);

      if (filmicPass.enabled) {
        filmicPass.uniforms.uTime.value = elapsed;
        filmicPass.uniforms.uChromaticOffset.value = smoothedChromaticOffset;
      }

      if (preset.bloomEnabled) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }

      // Project 3D Landmarks -> 2D Screen Coordinates (Hidden in Focus / Transit / Twin / Guided modes & Attenuated over Sacred Story)
      const pinsScrollReveal = THREE.MathUtils.smoothstep(
        smoothedProgress,
        0.12,
        0.24
      );
      const storyTargetFade =
        storyOverlapActiveRef.current &&
        activeMode === "SCROLL_MODE" &&
        !tourPinsForcedRef.current
          ? 0.0
          : 1.0;
      pinsStoryFade +=
        (storyTargetFade - pinsStoryFade) * (1 - Math.exp(-8.5 * dt));

      const pinsMasterAlpha =
        activeMode === "FOCUS_MODE" ||
        activeRoute !== "none" ||
        twinEnabled ||
        isGuided ||
        uiOcclusionRef.current ||
        explorerPoi !== null ||
        cameraPerspective === "aerial"
          ? 0
          : (tourPinsForcedRef.current ? 1 : pinsScrollReveal) *
            pinsStoryFade;

      const isCompactViewport = w < 640;
      const inspectorRect = inspectorCardRectRef.current;

      for (const id of GHAT_ANCHOR_IDS) {
        const btn = pinButtonRefs.current[id];
        if (!btn) continue;

        if (pinsMasterAlpha <= 0.02) {
          btn.style.opacity = "0";
          btn.style.pointerEvents = "none";
          continue;
        }

        const lm = LANDMARK_WORLD_COORDS[id];
        anchorWorldVec.set(
          lm.beaconPos[0],
          lm.beaconPos[1] + lm.pinOffsetY,
          lm.beaconPos[2]
        );
        projVec.copy(anchorWorldVec).project(camera);

        // Guard against behind-camera NDC coordinates (z > 1 or z < -1)
        const inFront = projVec.z >= -1 && projVec.z <= 1;
        if (!inFront) {
          btn.style.opacity = "0";
          btn.style.pointerEvents = "none";
          continue;
        }

        const rawSx = (projVec.x * 0.5 + 0.5) * w;
        const rawSy = (-projVec.y * 0.5 + 0.5) * h;

        let renderSx = rawSx;
        let renderSy = rawSy;

        if (isCompactViewport) {
          // Mobile safe-zone clamping (< 640px): >= 48px horizontal margin, bounded below Navbar and above HUD Dock
          if (rawSx < -w * 0.35 || rawSx > w * 1.35) {
            btn.style.opacity = "0";
            btn.style.pointerEvents = "none";
            continue;
          }
          renderSx = THREE.MathUtils.clamp(rawSx, 52, Math.max(52, w - 52));
          renderSy = THREE.MathUtils.clamp(rawSy, 132, Math.max(132, h - 88));
        } else {
          const inViewport =
            rawSx >= 24 && rawSx <= w - 24 && rawSy >= 74 && rawSy <= h - 78;
          if (!inViewport) {
            btn.style.opacity = "0";
            btn.style.pointerEvents = "none";
            continue;
          }
        }

        if (
          inspectorRect &&
          renderSx + 52 > inspectorRect.left - 8 &&
          renderSx - 52 < inspectorRect.right + 8 &&
          renderSy > inspectorRect.top - 8 &&
          renderSy - 40 < inspectorRect.bottom + 8
        ) {
          btn.style.opacity = "0";
          btn.style.pointerEvents = "none";
          continue;
        }

        btn.style.transform = `translate3d(${renderSx.toFixed(1)}px, ${renderSy.toFixed(1)}px, 0) translate(-50%, -100%)`;
        btn.style.opacity = String(pinsMasterAlpha.toFixed(3));
        btn.style.pointerEvents = pinsMasterAlpha > 0.25 ? "auto" : "none";
      }

      // Project Trimbakeshwar 3D Waypoints (Only in transit "trimbakeshwar" mode)
      for (const wpId of TRIMBAK_WAYPOINT_IDS) {
        const el = waypointRefs.current[wpId];
        if (!el) continue;

        if (activeRoute !== "trimbakeshwar") {
          el.style.opacity = "0";
          continue;
        }

        transitStage.getWaypointWorldPosition(wpId, anchorWorldVec);
        projVec.copy(anchorWorldVec).project(camera);
        const inFront = projVec.z >= -1 && projVec.z <= 1;
        const sx = (projVec.x * 0.5 + 0.5) * w;
        const sy = (-projVec.y * 0.5 + 0.5) * h;

        if (!inFront || sx < 24 || sx > w - 24 || sy < 70 || sy > h - 100) {
          el.style.opacity = "0";
          continue;
        }

        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -120%)`;
        el.style.opacity = "1";
      }

      // Project Crowd Digital Twin 3D Ghat Load Badges
      for (const badgeId of TWIN_BADGE_IDS) {
        const el = twinBadgeRefs.current[badgeId];
        if (!el) continue;

        if (!twinEnabled) {
          el.style.opacity = "0";
          continue;
        }

        crowdTwinStage.getBadgeWorldPosition(badgeId, anchorWorldVec);
        projVec.copy(anchorWorldVec).project(camera);
        const inFront = projVec.z >= -1 && projVec.z <= 1;
        const sx = (projVec.x * 0.5 + 0.5) * w;
        const sy = (-projVec.y * 0.5 + 0.5) * h;

        if (!inFront || sx < 20 || sx > w - 20 || sy < 68 || sy > h - 96) {
          el.style.opacity = "0";
          continue;
        }

        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
        el.style.opacity = "1";
      }
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("resize", handleResize);
      renderer.domElement.removeEventListener(
        "webglcontextlost",
        handleContextLost
      );
      renderer.domElement.removeEventListener(
        "webglcontextrestored",
        handleContextRestored
      );

      resetListenerToNeutral();
      wishElsSnapshot.forEach((el) => {
        if (el) el.style.opacity = "0";
      });
      communityWishElsSnapshot.forEach((el) => {
        if (el) el.style.opacity = "0";
      });
      Object.values(waypointElsSnapshot).forEach((el) => {
        if (el) el.style.opacity = "0";
      });
      Object.values(twinBadgeElsSnapshot).forEach((el) => {
        if (el) el.style.opacity = "0";
      });
      Object.values(pinBtnElsSnapshot).forEach((el) => {
        if (el) {
          el.style.opacity = "0";
          el.style.pointerEvents = "none";
        }
      });

      scene.environment = null;
      hdriManager.dispose();
      ancientStructures.dispose();
      heritageBuildings.dispose();
      sacredFoliage.dispose();
      nashikCity.dispose();
      nashikTerrain.dispose();
      roadCorridor.dispose();
      architecturalLandmarks.dispose();
      pbrMats.dispose();
      transitStage.dispose();
      crowdTwinStage.dispose();
      backdrop25D.dispose();
      disposableGeometries.forEach((g) => g.dispose());
      disposableMaterials.forEach((m) => m.dispose());
      filmicPass.dispose();
      bloomPass.dispose();
      outputPass.dispose();
      renderPass.dispose();
      composer.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [
    scrollProgressRef,
    scrollVelocityRef,
    reportAutoStepDown,
    modeRef,
    focusedGhatIdRef,
    hoveredGhatIdRef,
    pinButtonRefs,
    orbitOffsetRef,
    tourPinsForcedRef,
    storyOverlapActiveRef,
    selectedExplorerPoiRef,
    cameraPerspectiveRef,
    inspectorCardRectRef,
    uiOcclusionRef,
    isGuidedActiveRef,
    guidedProgressRef,
    todModeRef,
    getResolvedTargetPhase,
    publishLivePhase,
    wishElementRefs,
    communityWishElementRefs,
    activeRouteRef,
    selectedCorridorIdRef,
    isFlyingCorridorRef,
    flyProgressRef,
    transitOrbitOffsetRef,
    waypointRefs,
    twinEnabledRef,
    vantageModeRef,
    cameraTargetRef,
    targetMetricsRef,
    twinOrbitOffsetRef,
    twinBadgeRefs,
    updateListenerTransform,
    resetListenerToNeutral,
    playWaterDropletCue,
    publishFps,
  ]);

  return (
    <>
      <div
        ref={containerRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 h-full w-full"
      />
      {contextLost && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed inset-0 z-0 flex items-center justify-center bg-gradient-to-b from-river-night via-ghat-stone to-ink px-4"
        >
          <div className="liquid-glass-strong pointer-events-auto max-w-md rounded-3xl p-5 text-center">
            <p className="text-xs font-semibold tracking-[0.14em] text-diya-gold uppercase">
              {tWebgl("badge")}
            </p>
            <p className="mt-2 text-sm text-sacred-ivory">{tWebgl("message")}</p>
            <button
              type="button"
              onClick={() => setQualityMode("lite")}
              className="liquid-glass-pill-active mt-4 inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-full px-4 py-1.5 text-xs font-semibold transition-transform active:scale-95"
            >
              {tWebgl("switchLiteBtn")}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
