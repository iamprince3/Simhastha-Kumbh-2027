export type TimeOfDayMode =
  | "scroll"
  | "dawn"
  | "noon"
  | "sunset"
  | "mahaAarti"
  | "custom";

export type TimeOfDayPresetId = "dawn" | "noon" | "sunset" | "mahaAarti";

export interface AtmosphereSample {
  phase: number;
  skyZenith: string;
  skyMid: string;
  skyHorizon: string;
  fogColor: string;
  fogDensity: number;
  waterDeep: string;
  waterHorizon: string;
  waterSunColor: string;
  waterGlowStrength: number;
  sunColor: string;
  sunGlowColor: string;
  sunIntensity: number;
  hemiSkyColor: string;
  hemiGroundColor: string;
  hemiIntensity: number;
  dirColor: string;
  dirIntensity: number;
  lampIntensity: number;
  diyaVisibility: number;
  emberIntensity: number;
  bloomStrength: number;
  scrimOpacity: number;
  nightFactor: number;
  cloudWarmth: number;
  orbIntensityFactor: number;
}

export const TIME_OF_DAY_PRESET_ORDER: TimeOfDayPresetId[] = [
  "dawn",
  "noon",
  "sunset",
  "mahaAarti",
];

export const LIGHTING_PRESETS: Record<TimeOfDayPresetId, AtmosphereSample> = {
  dawn: {
    phase: 0.2,
    skyZenith: "#2B6CB0",
    skyMid: "#70B5E8",
    skyHorizon: "#FFE2B0",
    fogColor: "#D6E8F6",
    fogDensity: 0.0046,
    waterDeep: "#1B6B82",
    waterHorizon: "#6AB7D1",
    waterSunColor: "#FFF2D2",
    waterGlowStrength: 0.24,
    sunColor: "#FFF2D2",
    sunGlowColor: "#FFD08A",
    sunIntensity: 1.42,
    hemiSkyColor: "#D8ECFC",
    hemiGroundColor: "#DEC39C",
    hemiIntensity: 1.48,
    dirColor: "#FFF3D6",
    dirIntensity: 1.98,
    lampIntensity: 0.08,
    diyaVisibility: 0.14,
    emberIntensity: 0.06,
    bloomStrength: 0.28,
    scrimOpacity: 0.05,
    nightFactor: 0.0,
    cloudWarmth: 0.62,
    orbIntensityFactor: 0.45,
  },
  noon: {
    phase: 0.42,
    skyZenith: "#1D63B8",
    skyMid: "#68B8F0",
    skyHorizon: "#CFE9FA",
    fogColor: "#CBE4F6",
    fogDensity: 0.0038,
    waterDeep: "#15708F",
    waterHorizon: "#6CC6DF",
    waterSunColor: "#FFFFFF",
    waterGlowStrength: 0.18,
    sunColor: "#FFFFFF",
    sunGlowColor: "#BAE6FD",
    sunIntensity: 1.48,
    hemiSkyColor: "#E4F2FF",
    hemiGroundColor: "#DFCAAB",
    hemiIntensity: 1.56,
    dirColor: "#FFF9EE",
    dirIntensity: 2.15,
    lampIntensity: 0.04,
    diyaVisibility: 0.06,
    emberIntensity: 0.02,
    bloomStrength: 0.24,
    scrimOpacity: 0.04,
    nightFactor: 0.0,
    cloudWarmth: 0.25,
    orbIntensityFactor: 0.72,
  },
  sunset: {
    phase: 0.68,
    skyZenith: "#34477D",
    skyMid: "#C97254",
    skyHorizon: "#FFB35C",
    fogColor: "#E8AE82",
    fogDensity: 0.0058,
    waterDeep: "#1B4664",
    waterHorizon: "#D98648",
    waterSunColor: "#FFD494",
    waterGlowStrength: 0.62,
    sunColor: "#FFD596",
    sunGlowColor: "#F59E0B",
    sunIntensity: 1.25,
    hemiSkyColor: "#F3BD9A",
    hemiGroundColor: "#8A6751",
    hemiIntensity: 1.15,
    dirColor: "#FFB668",
    dirIntensity: 1.55,
    lampIntensity: 0.58,
    diyaVisibility: 0.68,
    emberIntensity: 0.55,
    bloomStrength: 0.35,
    scrimOpacity: 0.12,
    nightFactor: 0.06,
    cloudWarmth: 1.0,
    orbIntensityFactor: 0.6,
  },
  mahaAarti: {
    phase: 0.94,
    skyZenith: "#0C1222",
    skyMid: "#191E36",
    skyHorizon: "#4D2C26",
    fogColor: "#141829",
    fogDensity: 0.0086,
    waterDeep: "#0B1526",
    waterHorizon: "#2C222A",
    waterSunColor: "#F5B544",
    waterGlowStrength: 1.0,
    sunColor: "#FF9933",
    sunGlowColor: "#9A4E22",
    sunIntensity: 0.14,
    hemiSkyColor: "#7088B8",
    hemiGroundColor: "#261E2E",
    hemiIntensity: 0.78,
    dirColor: "#F5B544",
    dirIntensity: 0.72,
    lampIntensity: 1.0,
    diyaVisibility: 1.0,
    emberIntensity: 1.0,
    bloomStrength: 0.38,
    scrimOpacity: 0.2,
    nightFactor: 1.0,
    cloudWarmth: 0.24,
    orbIntensityFactor: 0.3,
  },
};

const PRESET_LIST: AtmosphereSample[] = TIME_OF_DAY_PRESET_ORDER.map(
  (id) => LIGHTING_PRESETS[id]
);

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  return [r, g, b];
}

function lerpHex(hexA: string, hexB: string, t: number): string {
  const [r1, g1, b1] = parseHexRgb(hexA);
  const [r2, g2, b2] = parseHexRgb(hexB);
  const r = Math.round(lerpNum(r1, r2, t))
    .toString(16)
    .padStart(2, "0");
  const g = Math.round(lerpNum(g1, g2, t))
    .toString(16)
    .padStart(2, "0");
  const b = Math.round(lerpNum(b1, b2, t))
    .toString(16)
    .padStart(2, "0");
  return `#${r}${g}${b}`;
}

/**
 * Computes a continuous interpolated atmosphere sample across the normalized solar timeline [0..1].
 */
export function sampleAtmosphereAtPhase(rawPhase: number): AtmosphereSample {
  const phase = clamp01(rawPhase);

  if (phase <= PRESET_LIST[0].phase) {
    return { ...PRESET_LIST[0], phase };
  }
  if (phase >= PRESET_LIST[PRESET_LIST.length - 1].phase) {
    return { ...PRESET_LIST[PRESET_LIST.length - 1], phase };
  }

  let idx = 0;
  for (let i = 0; i < PRESET_LIST.length - 1; i++) {
    if (phase >= PRESET_LIST[i].phase && phase <= PRESET_LIST[i + 1].phase) {
      idx = i;
      break;
    }
  }

  const a = PRESET_LIST[idx];
  const b = PRESET_LIST[idx + 1];
  const span = Math.max(0.0001, b.phase - a.phase);
  const t = clamp01((phase - a.phase) / span);

  return {
    phase,
    skyZenith: lerpHex(a.skyZenith, b.skyZenith, t),
    skyMid: lerpHex(a.skyMid, b.skyMid, t),
    skyHorizon: lerpHex(a.skyHorizon, b.skyHorizon, t),
    fogColor: lerpHex(a.fogColor, b.fogColor, t),
    fogDensity: lerpNum(a.fogDensity, b.fogDensity, t),
    waterDeep: lerpHex(a.waterDeep, b.waterDeep, t),
    waterHorizon: lerpHex(a.waterHorizon, b.waterHorizon, t),
    waterSunColor: lerpHex(a.waterSunColor, b.waterSunColor, t),
    waterGlowStrength: lerpNum(a.waterGlowStrength, b.waterGlowStrength, t),
    sunColor: lerpHex(a.sunColor, b.sunColor, t),
    sunGlowColor: lerpHex(a.sunGlowColor, b.sunGlowColor, t),
    sunIntensity: lerpNum(a.sunIntensity, b.sunIntensity, t),
    hemiSkyColor: lerpHex(a.hemiSkyColor, b.hemiSkyColor, t),
    hemiGroundColor: lerpHex(a.hemiGroundColor, b.hemiGroundColor, t),
    hemiIntensity: lerpNum(a.hemiIntensity, b.hemiIntensity, t),
    dirColor: lerpHex(a.dirColor, b.dirColor, t),
    dirIntensity: lerpNum(a.dirIntensity, b.dirIntensity, t),
    lampIntensity: lerpNum(a.lampIntensity, b.lampIntensity, t),
    diyaVisibility: lerpNum(a.diyaVisibility, b.diyaVisibility, t),
    emberIntensity: lerpNum(a.emberIntensity, b.emberIntensity, t),
    bloomStrength: lerpNum(a.bloomStrength, b.bloomStrength, t),
    scrimOpacity: lerpNum(a.scrimOpacity, b.scrimOpacity, t),
    nightFactor: smoothstep(0.66, 0.9, phase),
    cloudWarmth: lerpNum(a.cloudWarmth, b.cloudWarmth, t),
    orbIntensityFactor: lerpNum(a.orbIntensityFactor, b.orbIntensityFactor, t),
  };
}

/**
 * Normalized sun unit vector synchronized between sky dome scattering and water specular path.
 * Sweeps from low eastern horizon at Dawn (~9.5 deg) -> high zenith at Noon (~60 deg)
 * -> western Brahmagiri horizon at Sunset (~7.5 deg) -> below horizon at Maha Aarti (-12 deg).
 */
export function computeSunDirection(
  rawPhase: number,
  out: [number, number, number] = [0, 0, -1]
): [number, number, number] {
  const phase = clamp01(rawPhase);

  let elevationDeg: number;
  let azimuthRad: number;

  if (phase <= 0.2) {
    const t = smoothstep(0.0, 0.2, phase);
    elevationDeg = lerpNum(18.0, 26.0, t);
    azimuthRad = lerpNum(0.38, 0.26, t);
  } else if (phase <= 0.42) {
    const t = smoothstep(0.2, 0.42, phase);
    elevationDeg = lerpNum(26.0, 64.0, t);
    azimuthRad = lerpNum(0.26, 0.06, t);
  } else if (phase <= 0.68) {
    const t = smoothstep(0.42, 0.68, phase);
    elevationDeg = lerpNum(64.0, 10.0, t);
    azimuthRad = lerpNum(0.06, -0.26, t);
  } else {
    const t = smoothstep(0.68, 0.94, phase);
    elevationDeg = lerpNum(10.0, -14.0, t);
    azimuthRad = lerpNum(-0.26, -0.36, t);
  }

  const elevRad = (elevationDeg * Math.PI) / 180;
  const cosE = Math.cos(elevRad);
  const x = Math.sin(azimuthRad) * cosE;
  const y = Math.sin(elevRad);
  const z = -Math.cos(azimuthRad) * cosE;

  const len = Math.hypot(x, y, z) || 1;
  out[0] = x / len;
  out[1] = y / len;
  out[2] = z / len;
  return out;
}

/**
 * Serene waxing crescent moon unit vector above the Brahmagiri / ghat skyline.
 */
export const MOON_DIRECTION_TUPLE: readonly [number, number, number] = (() => {
  const x = 0.22;
  const y = 0.33;
  const z = -0.918;
  const len = Math.hypot(x, y, z) || 1;
  return [x / len, y / len, z / len] as const;
})();

export function getClosestPresetForPhase(rawPhase: number): TimeOfDayPresetId {
  const phase = clamp01(rawPhase);
  let bestId: TimeOfDayPresetId = "dawn";
  let bestDist = Infinity;

  for (const id of TIME_OF_DAY_PRESET_ORDER) {
    const d = Math.abs(LIGHTING_PRESETS[id].phase - phase);
    if (d < bestDist) {
      bestDist = d;
      bestId = id;
    }
  }
  return bestId;
}

export function buildLiteBackdropGradient(sample: AtmosphereSample): string {
  return `linear-gradient(180deg, ${sample.skyZenith} 0%, ${sample.skyMid} 42%, ${sample.skyHorizon} 68%, ${sample.waterDeep} 100%)`;
}
