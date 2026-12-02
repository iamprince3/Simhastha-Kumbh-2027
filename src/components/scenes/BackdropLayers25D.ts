import * as THREE from "three";
import {
  BACKDROP_LAYER_FRAGMENT_SHADER,
  BACKDROP_LAYER_VERTEX_SHADER,
  createBackdropLayerUniforms,
  type BackdropLayerUniforms,
} from "./shaders/backdropLayerShader";
import {
  createProceduralLayerTexture,
  type BackdropLayerId,
} from "./proceduralBackdropTextures";

export interface LayerSpec {
  id: BackdropLayerId;
  url: string;
  radius: number;
  centerZ: number;
  centerX: number;
  yCenter: number;
  height: number;
  thetaLength: number;
  depthHaze: number;
  bottomFeather: number;
  renderOrder: number;
  zoneWeight: number;
}

const LAYER_SPECS: LayerSpec[] = [
  {
    id: "brahmagiri-far",
    url: "/assets/layers/brahmagiri-far.webp",
    radius: 145, // Apex around z ≈ -135
    centerZ: 10,
    centerX: 0,
    yCenter: 25.0,
    height: 64,
    thetaLength: 1.42,
    depthHaze: 0.42,
    bottomFeather: 0.08,
    renderOrder: 1,
    zoneWeight: 1.0,
  },
  {
    id: "trimbakeshwar-mid",
    url: "/assets/layers/trimbakeshwar-mid.webp",
    radius: 98, // Apex around z ≈ -88
    centerZ: 10,
    centerX: -8.5, // Aligns slight right-of-center shikhara cleanly with Trimbakeshwar beacon
    yCenter: 18.5,
    height: 38,
    thetaLength: 1.06,
    depthHaze: 0.24,
    bottomFeather: 0.07,
    renderOrder: 2,
    zoneWeight: 1.0,
  },
  {
    id: "nashik-ghats-near",
    url: "/assets/layers/nashik-ghats-near.webp",
    radius: 56, // Apex around z ≈ -46
    centerZ: 10,
    centerX: 0,
    yCenter: 10.2,
    height: 22,
    thetaLength: 1.62,
    depthHaze: 0.12,
    bottomFeather: 0.05,
    renderOrder: 3,
    zoneWeight: 1.0,
  },
  {
    id: "panchavati-tapovan-flank",
    url: "/assets/layers/panchavati-tapovan-flank.webp",
    radius: 46, // Apex around z ≈ -36
    centerZ: 10,
    centerX: 0,
    yCenter: 9.8,
    height: 22,
    thetaLength: 1.68,
    depthHaze: 0.08,
    bottomFeather: 0.05,
    renderOrder: 4,
    zoneWeight: 1.0,
  },
];

export interface ManagedBackdropLayer {
  id: BackdropLayerId;
  mesh: THREE.Mesh;
  uniforms: BackdropLayerUniforms;
  loadedTexture: THREE.Texture | null;
  fallbackTexture: THREE.Texture | null;
  targetMix: number;
  currentMix: number;
}

export class BackdropLayers25DManager {
  public readonly group = new THREE.Group();
  public readonly layers: ManagedBackdropLayer[] = [];

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];
  private disposed = false;

  private readonly ambientColor = new THREE.Color();
  private readonly sunColor = new THREE.Color();
  private readonly uplightColor = new THREE.Color("#F5B544");

  constructor(
    maxAnisotropy: number,
    initialRimEnabled: boolean,
    availableLayerIds: readonly BackdropLayerId[]
  ) {
    const loader = new THREE.TextureLoader();
    const availableSet = new Set(availableLayerIds);

    for (const spec of LAYER_SPECS) {
      // 14 radial segments x 1 height segment x 2 tris = 28 tris/layer (112 total < 120 budget)
      const halfArc = spec.thetaLength * 0.5;
      const geo = new THREE.CylinderGeometry(
        spec.radius,
        spec.radius,
        spec.height,
        14,
        1,
        true,
        Math.PI - halfArc,
        spec.thetaLength
      );

      // Flip horizontal UVs so inner concave surface (BackSide) reads left -> right cleanly
      const uvAttr = geo.getAttribute("uv");
      for (let i = 0; i < uvAttr.count; i++) {
        uvAttr.setX(i, 1.0 - uvAttr.getX(i));
      }
      uvAttr.needsUpdate = true;
      this.geometries.push(geo);

      const fallbackTex = createProceduralLayerTexture(spec.id);
      fallbackTex.anisotropy = Math.min(maxAnisotropy, 4);
      this.textures.push(fallbackTex);

      const uniforms = createBackdropLayerUniforms(
        fallbackTex,
        spec.depthHaze,
        spec.bottomFeather,
        initialRimEnabled ? 1.0 : 0.0
      );

      const mat = new THREE.ShaderMaterial({
        uniforms,
        vertexShader: BACKDROP_LAYER_VERTEX_SHADER,
        fragmentShader: BACKDROP_LAYER_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        side: THREE.BackSide,
        fog: false,
      });
      this.materials.push(mat);

      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(spec.centerX, spec.yCenter, spec.centerZ);
      mesh.renderOrder = spec.renderOrder;
      mesh.frustumCulled = false;
      this.group.add(mesh);

      const entry: ManagedBackdropLayer = {
        id: spec.id,
        mesh,
        uniforms,
        loadedTexture: null,
        fallbackTexture: fallbackTex,
        targetMix: 0.0,
        currentMix: 0.0,
      };
      this.layers.push(entry);

      // Progressive async fetch ONLY when asset exists cleanly on disk (prevents console 404s)
      if (availableSet.has(spec.id)) {
        loader.load(
          spec.url,
          (tex) => {
            if (this.disposed) {
              tex.dispose();
              return;
            }
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.generateMipmaps = true;
            tex.minFilter = THREE.LinearMipmapLinearFilter;
            tex.magFilter = THREE.LinearFilter;
            tex.anisotropy = Math.min(maxAnisotropy, 4);
            tex.wrapS = THREE.ClampToEdgeWrapping;
            tex.wrapT = THREE.ClampToEdgeWrapping;
            tex.needsUpdate = true;

            this.textures.push(tex);
            entry.loadedTexture = tex;
            entry.uniforms.uTexture.value = tex;
            entry.targetMix = 1.0;
          },
          undefined,
          () => {}
        );
      }
    }
  }

  /**
   * Returns overall crossfade progress [0..1] when photorealistic textures have replaced
   * fallback boxes so overlapping low-poly proxy shapes can gently dissolve.
   */
  public update(params: {
    dt: number;
    elapsed: number;
    phase: number;
    fogColor: THREE.Color;
    atmoBlueTint?: THREE.Color;
    sunDir: readonly [number, number, number];
    sunColorHex: string;
    skyMidHex: string;
    nightFactor: number;
    lampIntensity: number;
    rimEnabled: boolean;
  }): number {
    const {
      dt,
      elapsed,
      phase,
      fogColor,
      atmoBlueTint,
      sunDir,
      sunColorHex,
      skyMidHex,
      nightFactor,
      lampIntensity,
      rimEnabled,
    } = params;

    // Relight daytime albedo by TimeOfDay: Dawn cool rose-indigo, Noon neutral stone,
    // Sunset copper-plum, Maha Aarti deep river night silhouette
    this.ambientColor.set(skyMidHex).lerp(fogColor, 0.35);
    const noonLift = 1.0 - nightFactor * 0.62;
    this.ambientColor.multiplyScalar(0.75 + noonLift * 0.55);

    this.sunColor.set(sunColorHex);
    const rimStrength =
      (1.0 - nightFactor * 0.55) * (0.28 + Math.max(0, 1.0 - Math.abs(sunDir[1])) * 0.65);

    let realTextureSum = 0;

    for (let i = 0; i < this.layers.length; i++) {
      const layer = this.layers[i];
      const u = layer.uniforms;

      if (layer.currentMix < layer.targetMix) {
        layer.currentMix = Math.min(
          layer.targetMix,
          layer.currentMix + dt / 0.5 // smooth 500ms crossfade
        );
      }
      u.uTextureMix.value = layer.currentMix;
      if (layer.loadedTexture) {
        realTextureSum += layer.currentMix;
        if (layer.currentMix >= 1.0 && layer.fallbackTexture) {
          u.uFallbackTexture.value = layer.loadedTexture;
          layer.fallbackTexture.dispose();
          const fIdx = this.textures.indexOf(layer.fallbackTexture);
          if (fIdx !== -1) {
            this.textures.splice(fIdx, 1);
          }
          layer.fallbackTexture = null;
        }
      }

      u.uTime.value = elapsed;
      u.uPhase.value = phase;
      u.uRimEnabled.value = rimEnabled ? 1.0 : 0.0;
      u.uSunOffset2D.value.set(sunDir[0], Math.max(0.15, sunDir[1]));
      u.uAmbientTint.value.copy(this.ambientColor);
      u.uSunColor.value.copy(this.sunColor);
      u.uRimStrength.value = rimStrength;
      u.uUplightColor.value.copy(this.uplightColor);

      // Far mountains catch very faint horizon haze bounce; near ghats glow with diya uplight
      const nearFactor = i === 0 ? 0.12 : i === 1 ? 0.38 : 0.92;
      u.uUplightStrength.value = lampIntensity * 0.65 * nearFactor;
      u.uFogColor.value.copy(fogColor);
      if (atmoBlueTint) {
        u.uAtmoBlueTint.value.copy(atmoBlueTint);
      }
      u.uNightFactor.value = nightFactor;
    }

    return realTextureSum / this.layers.length;
  }

  public dispose(): void {
    this.disposed = true;
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
  }
}
