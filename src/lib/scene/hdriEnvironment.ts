import * as THREE from "three";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";

export const ALL_HDRI_PRESET_KEYS = [
  "dawn",
  "noon",
  "sunset",
  "night",
] as const;

export type HdriPresetKey = (typeof ALL_HDRI_PRESET_KEYS)[number];

export interface HdriLightingState {
  activePreset: HdriPresetKey;
  exposure: number;
  sunDirection: THREE.Vector3;
  sunColor: THREE.Color;
  ambientColor: THREE.Color;
  fogColor: THREE.Color;
  fogDensity: number;
  atmoBlueTint: THREE.Color;
  envMap: THREE.Texture | null;
  equirectMap: THREE.Texture | null;
}

interface PresetSpec {
  key: HdriPresetKey;
  phaseCenter: number;
  file: string;
  exposure: number;
  sunElevationDeg: number;
  sunAzimuthDeg: number;
  sunColor: string;
  ambientColor: string;
  fallbackHorizon: string;
  fallbackZenith: string;
  fogDensity: number;
  atmoBlueTint: string;
}

const PRESET_SPECS: readonly PresetSpec[] = [
  {
    key: "dawn",
    phaseCenter: 0.2,
    file: "/hdri/dawn.hdr",
    exposure: 1.06,
    sunElevationDeg: 24,
    sunAzimuthDeg: -34,
    sunColor: "#fff1d0",
    ambientColor: "#9cc4ec",
    fallbackHorizon: "#fce1b6",
    fallbackZenith: "#2b6cb0",
    fogDensity: 0.0046,
    atmoBlueTint: "#9cc8f0",
  },
  {
    key: "noon",
    phaseCenter: 0.42,
    file: "/hdri/noon.hdr",
    exposure: 0.92,
    sunElevationDeg: 64,
    sunAzimuthDeg: -10,
    sunColor: "#ffffff",
    ambientColor: "#b8dcf9",
    fallbackHorizon: "#d6eefc",
    fallbackZenith: "#1d63b8",
    fogDensity: 0.0038,
    atmoBlueTint: "#a8d2f7",
  },
  {
    key: "sunset",
    phaseCenter: 0.68,
    file: "/hdri/sunset.hdr",
    exposure: 1.12,
    sunElevationDeg: 10,
    sunAzimuthDeg: 40,
    sunColor: "#ffb86c",
    ambientColor: "#b6887c",
    fallbackHorizon: "#f2a663",
    fallbackZenith: "#34477d",
    fogDensity: 0.0058,
    atmoBlueTint: "#8896c8",
  },
  {
    key: "night",
    phaseCenter: 0.94,
    file: "/hdri/night.hdr",
    exposure: 1.24,
    sunElevationDeg: -14,
    sunAzimuthDeg: 55,
    sunColor: "#9eb8e8",
    ambientColor: "#2e4166",
    fallbackHorizon: "#231e2c",
    fallbackZenith: "#0c1222",
    fogDensity: 0.0086,
    atmoBlueTint: "#2d4470",
  },
] as const;

interface LoadedHdriEntry {
  pmremTarget: THREE.WebGLRenderTarget;
  equirectTexture: THREE.Texture;
  horizonColor: THREE.Color;
  isFallback: boolean;
}

function directionFromAngles(
  elevDeg: number,
  azimDeg: number,
  out: THREE.Vector3
): THREE.Vector3 {
  const elev = THREE.MathUtils.degToRad(elevDeg);
  const azim = THREE.MathUtils.degToRad(azimDeg);
  const cosElev = Math.cos(elev);
  return out
    .set(Math.sin(azim) * cosElev, Math.sin(elev), -Math.cos(azim) * cosElev)
    .normalize();
}

/**
 * Samples equator band (v ≈ 0.52) of an equirectangular HDR texture with a
 * Reinhard curve so FogExp2 matches sky horizon hue without solar-disc spikes.
 */
function sampleHdriHorizonColor(
  texture: THREE.DataTexture,
  exposure: number
): THREE.Color {
  const img = texture.image as
    | { width: number; height: number; data?: ArrayLike<number> }
    | undefined;
  if (!img?.data || img.width <= 0 || img.height <= 0) {
    return new THREE.Color("#142038");
  }

  const { width, height, data } = img;
  const row = Math.min(height - 1, Math.max(0, Math.floor(height * 0.52)));
  const stride = data.length / (width * height);
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let count = 0;

  for (let x = 0; x < width; x += 2) {
    const idx = (row * width + x) * stride;
    let r: number;
    let g: number;
    let b: number;

    if (data instanceof Uint16Array) {
      r = THREE.DataUtils.fromHalfFloat(data[idx] ?? 0);
      g = THREE.DataUtils.fromHalfFloat(data[idx + 1] ?? 0);
      b = THREE.DataUtils.fromHalfFloat(data[idx + 2] ?? 0);
    } else {
      r = Number(data[idx] ?? 0);
      g = Number(data[idx + 1] ?? 0);
      b = Number(data[idx + 2] ?? 0);
    }

    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
      rSum += Math.min(r * exposure, 2.2);
      gSum += Math.min(g * exposure, 2.2);
      bSum += Math.min(b * exposure, 2.2);
      count++;
    }
  }

  if (count === 0) return new THREE.Color("#142038");

  const toneMap = (v: number) => v / (1.0 + v);
  const color = new THREE.Color(
    toneMap(rSum / count),
    toneMap(gSum / count),
    toneMap(bSum / count)
  );
  return color.convertSRGBToLinear();
}

/**
 * Generates a lightweight 128x64 float equirectangular DataTexture when
 * real CC0 .hdr files are absent from /public/hdri/.
 */
function createProceduralEquirectFallback(spec: PresetSpec): THREE.DataTexture {
  const width = 128;
  const height = 64;
  const data = new Float32Array(width * height * 4);

  const horizon = new THREE.Color(spec.fallbackHorizon).convertSRGBToLinear();
  const zenith = new THREE.Color(spec.fallbackZenith).convertSRGBToLinear();
  const sunTint = new THREE.Color(spec.sunColor).convertSRGBToLinear();
  const sunDir = directionFromAngles(
    spec.sunElevationDeg,
    spec.sunAzimuthDeg,
    new THREE.Vector3()
  );
  const ray = new THREE.Vector3();
  const pixel = new THREE.Color();

  for (let y = 0; y < height; y++) {
    const v = y / (height - 1);
    const theta = (1.0 - v) * Math.PI;
    const sinTheta = Math.sin(theta);
    const cosTheta = Math.cos(theta);

    for (let x = 0; x < width; x++) {
      const u = x / (width - 1);
      const phi = (u - 0.5) * Math.PI * 2.0;
      ray
        .set(Math.cos(phi) * sinTheta, cosTheta, Math.sin(phi) * sinTheta)
        .normalize();

      const upFactor = Math.pow(Math.max(ray.y, 0.0), 0.55);
      pixel.copy(horizon).lerp(zenith, upFactor);

      const sunDot = Math.max(ray.dot(sunDir), 0.0);
      const glow = Math.pow(sunDot, 12.0) * 1.15;
      pixel.r += sunTint.r * glow;
      pixel.g += sunTint.g * glow;
      pixel.b += sunTint.b * glow;

      const idx = (y * width + x) * 4;
      data[idx] = pixel.r;
      data[idx + 1] = pixel.g;
      data[idx + 2] = pixel.b;
      data[idx + 3] = 1.0;
    }
  }

  const tex = new THREE.DataTexture(
    data,
    width,
    height,
    THREE.RGBAFormat,
    THREE.FloatType
  );
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export class HdriEnvironmentManager {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly pmrem: THREE.PMREMGenerator;
  private readonly loader: RGBELoader;
  private readonly entries = new Map<HdriPresetKey, LoadedHdriEntry>();
  private disposed = false;

  // Pre-allocated scratch math instances (zero per-frame heap allocations)
  private readonly sunDirA = new THREE.Vector3();
  private readonly sunDirB = new THREE.Vector3();
  private readonly colorA = new THREE.Color();
  private readonly colorB = new THREE.Color();

  public readonly state: HdriLightingState = {
    activePreset: "dawn",
    exposure: 1.06,
    sunDirection: new THREE.Vector3(0.3, 0.4, -0.86).normalize(),
    sunColor: new THREE.Color("#fff1d0"),
    ambientColor: new THREE.Color("#9cc4ec"),
    fogColor: new THREE.Color("#fce1b6"),
    fogDensity: 0.0046,
    atmoBlueTint: new THREE.Color("#9cc8f0"),
    envMap: null,
    equirectMap: null,
  };

  constructor(
    renderer: THREE.WebGLRenderer,
    availableHdriKeys: readonly HdriPresetKey[] = []
  ) {
    this.renderer = renderer;
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.pmrem.compileEquirectangularShader();

    this.loader = new RGBELoader();
    this.loader.setDataType(THREE.HalfFloatType);

    for (const spec of PRESET_SPECS) {
      const fallbackTex = createProceduralEquirectFallback(spec);
      const pmremTarget = this.pmrem.fromEquirectangular(fallbackTex);
      this.entries.set(spec.key, {
        pmremTarget,
        equirectTexture: fallbackTex,
        horizonColor: new THREE.Color(spec.fallbackHorizon),
        isFallback: true,
      });
    }

    const availableSet = new Set(availableHdriKeys);
    if (availableSet.size > 0) {
      void this.loadRealHdris(availableSet);
    }
  }

  private async loadRealHdris(
    availableSet: Set<HdriPresetKey>
  ): Promise<void> {
    const specsToLoad = PRESET_SPECS.filter((s) => availableSet.has(s.key));
    await Promise.all(
      specsToLoad.map(
        (spec) =>
          new Promise<void>((resolve) => {
            this.loader.load(
              spec.file,
              (hdrTexture) => {
                if (this.disposed) {
                  hdrTexture.dispose();
                  resolve();
                  return;
                }

                hdrTexture.mapping = THREE.EquirectangularReflectionMapping;
                hdrTexture.minFilter = THREE.LinearFilter;
                hdrTexture.magFilter = THREE.LinearFilter;

                const pmremTarget = this.pmrem.fromEquirectangular(hdrTexture);
                const horizonColor = sampleHdriHorizonColor(
                  hdrTexture,
                  spec.exposure
                );

                const prev = this.entries.get(spec.key);
                if (prev) {
                  prev.pmremTarget.dispose();
                  prev.equirectTexture.dispose();
                }

                this.entries.set(spec.key, {
                  pmremTarget,
                  equirectTexture: hdrTexture,
                  horizonColor,
                  isFallback: false,
                });
                resolve();
              },
              undefined,
              () => {
                resolve();
              }
            );
          })
      )
    );
  }

  public update(phase: number): HdriLightingState {
    const clamped = THREE.MathUtils.clamp(phase, 0, 1);

    let idxA = 0;
    let idxB = 0;
    let t = 0;

    if (clamped <= PRESET_SPECS[0].phaseCenter) {
      idxA = 0;
      idxB = 0;
    } else if (clamped >= PRESET_SPECS[PRESET_SPECS.length - 1].phaseCenter) {
      idxA = PRESET_SPECS.length - 1;
      idxB = idxA;
    } else {
      for (let i = 0; i < PRESET_SPECS.length - 1; i++) {
        const curr = PRESET_SPECS[i];
        const next = PRESET_SPECS[i + 1];
        if (clamped >= curr.phaseCenter && clamped <= next.phaseCenter) {
          idxA = i;
          idxB = i + 1;
          const rawT =
            (clamped - curr.phaseCenter) /
            (next.phaseCenter - curr.phaseCenter);
          t = rawT * rawT * (3 - 2 * rawT);
          break;
        }
      }
    }

    const specA = PRESET_SPECS[idxA];
    const specB = PRESET_SPECS[idxB];
    const dominantSpec = t < 0.5 ? specA : specB;
    const dominantEntry = this.entries.get(dominantSpec.key);

    this.state.activePreset = dominantSpec.key;
    this.state.exposure = THREE.MathUtils.lerp(
      specA.exposure,
      specB.exposure,
      t
    );
    this.state.fogDensity = THREE.MathUtils.lerp(
      specA.fogDensity,
      specB.fogDensity,
      t
    );

    directionFromAngles(
      specA.sunElevationDeg,
      specA.sunAzimuthDeg,
      this.sunDirA
    );
    directionFromAngles(
      specB.sunElevationDeg,
      specB.sunAzimuthDeg,
      this.sunDirB
    );
    this.state.sunDirection
      .copy(this.sunDirA)
      .lerp(this.sunDirB, t)
      .normalize();

    this.colorA.set(specA.sunColor);
    this.colorB.set(specB.sunColor);
    this.state.sunColor.copy(this.colorA).lerp(this.colorB, t);

    this.colorA.set(specA.ambientColor);
    this.colorB.set(specB.ambientColor);
    this.state.ambientColor.copy(this.colorA).lerp(this.colorB, t);

    this.colorA.set(specA.atmoBlueTint);
    this.colorB.set(specB.atmoBlueTint);
    this.state.atmoBlueTint.copy(this.colorA).lerp(this.colorB, t);

    const entryA = this.entries.get(specA.key);
    const entryB = this.entries.get(specB.key);
    if (entryA && entryB) {
      this.state.fogColor
        .copy(entryA.horizonColor)
        .lerp(entryB.horizonColor, t);
    }

    this.state.envMap = dominantEntry?.pmremTarget.texture ?? null;
    this.state.equirectMap = dominantEntry?.equirectTexture ?? null;

    this.renderer.toneMappingExposure = this.state.exposure;
    return this.state;
  }

  public dispose(): void {
    this.disposed = true;
    for (const entry of this.entries.values()) {
      entry.pmremTarget.dispose();
      entry.equirectTexture.dispose();
    }
    this.entries.clear();
    this.pmrem.dispose();
  }
}
