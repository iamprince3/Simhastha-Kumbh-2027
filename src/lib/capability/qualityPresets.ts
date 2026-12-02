import type { MotionCapability } from "./index";

export type QualityMode = "auto" | "ultra" | "balanced" | "lite";
export type QualityTier = "ultra" | "balanced" | "lite";
export type WaterWaveComplexity = "high" | "medium" | "static";
export type ScrollModeTier = "full" | "lite";

export interface QualityPresetConfig {
  tier: QualityTier;
  maxDpr: number;
  bloomEnabled: boolean;
  diyaCount: number;
  emberCount: number;
  waterWaveComplexity: WaterWaveComplexity;
  beaconEffects: boolean;
  mouseParallax: boolean;
  scrollMode: ScrollModeTier;
  maxRipples: number;
  godRayCount: number;
  mistLayerCount: number;
  rimLightEnabled: boolean;
  communityDiyaCount: number;
}

export const QUALITY_PRESETS: Record<QualityTier, QualityPresetConfig> = {
  ultra: {
    tier: "ultra",
    maxDpr: 1.75,
    bloomEnabled: true,
    diyaCount: 250,
    emberCount: 800,
    waterWaveComplexity: "high",
    beaconEffects: true,
    mouseParallax: true,
    scrollMode: "full",
    maxRipples: 16,
    godRayCount: 7,
    mistLayerCount: 3,
    rimLightEnabled: true,
    communityDiyaCount: 24,
  },
  balanced: {
    tier: "balanced",
    maxDpr: 1.25,
    bloomEnabled: false,
    diyaCount: 120,
    emberCount: 400,
    waterWaveComplexity: "medium",
    beaconEffects: true,
    mouseParallax: false,
    scrollMode: "full",
    maxRipples: 8,
    godRayCount: 3,
    mistLayerCount: 1,
    rimLightEnabled: false,
    communityDiyaCount: 12,
  },
  lite: {
    tier: "lite",
    maxDpr: 1.0,
    bloomEnabled: false,
    diyaCount: 0,
    emberCount: 0,
    waterWaveComplexity: "static",
    beaconEffects: false,
    mouseParallax: false,
    scrollMode: "lite",
    maxRipples: 0,
    godRayCount: 0,
    mistLayerCount: 0,
    rimLightEnabled: false,
    communityDiyaCount: 0,
  },
};

export const QUALITY_MODES: QualityMode[] = [
  "auto",
  "ultra",
  "balanced",
  "lite",
];

export function isValidQualityMode(value: string | null): value is QualityMode {
  return (
    value === "auto" ||
    value === "ultra" ||
    value === "balanced" ||
    value === "lite"
  );
}

export function detectInitialAutoTier(
  capability: MotionCapability,
  isMobileViewport: boolean
): QualityTier {
  if (capability.prefersReducedMotion || capability.tier === "low") {
    return "lite";
  }
  if (!isMobileViewport && capability.tier === "high") {
    return "ultra";
  }
  return "balanced";
}

export function stepDownQualityTier(current: QualityTier): QualityTier {
  if (current === "ultra") return "balanced";
  if (current === "balanced") return "lite";
  return "lite";
}
