import * as THREE from "three";
import type { AtmosphereSample } from "@/lib/scene/lightingPresets";
import type { PbrMaterialBundle } from "./pbrMaterialFactory";

export interface NashikTerrainHandle {
  group: THREE.Group;
  update: (
    elapsed: number,
    atmo: AtmosphereSample,
    sunDir: THREE.Vector3
  ) => void;
  dispose: () => void;
}

const RIVER_CENTER_CONTROL_POINTS: readonly [number, number][] = [
  [-112, -86], // Kushavarta / Brahmagiri Foothills
  [-86, -68], // Trimbak Valley
  [-58, -50], // Gangapur Dam Basin
  [-28, -36], // Gangapur -> Someshwar Curve
  [-8, -28], // Anandwalli / Savarkar Nagar Bend
  [1.5, -24], // Ramkund & Holkar Bridge Channel
  [18, -27], // Sundarnarayan / Kapaleshwar East
  [44, -33], // Tapovan & Kapila Confluence
  [96, -30], // Eastern Nashik Valley Exit
];

const GODAVARI_STREAM_CURVE = new THREE.CatmullRomCurve3(
  [
    new THREE.Vector3(-148, 25.4, -110), // Gangadwar Cliff Spring
    new THREE.Vector3(-134, 15.6, -101), // Upper cascade ledge
    new THREE.Vector3(-124, 10.6, -94), // Gorge plunge drop
    new THREE.Vector3(-112, 8.9, -86), // Kushavarta Kund basin
    new THREE.Vector3(-82, 3.6, -64), // Trimbak valley stream
    new THREE.Vector3(-58, 0.4, -48), // Gangapur basin entry
    new THREE.Vector3(-34, -0.05, -36), // Joins main GLSL river plane (y = 0)
  ],
  false,
  "catmullrom",
  0.45
);

function riverChannelInfluence(
  x: number,
  z: number
): { dist: number; valleyElevation: number } {
  let minDist = 999;
  for (let i = 0; i < RIVER_CENTER_CONTROL_POINTS.length - 1; i++) {
    const [ax, az] = RIVER_CENTER_CONTROL_POINTS[i];
    const [bx, bz] = RIVER_CENTER_CONTROL_POINTS[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const lenSq = dx * dx + dz * dz;
    const t = Math.max(
      0,
      Math.min(1, ((x - ax) * dx + (z - az) * dz) / Math.max(1e-4, lenSq))
    );
    const px = ax + dx * t;
    const pz = az + dz * t;
    const d = Math.hypot(x - px, z - pz);
    if (d < minDist) minDist = d;
  }

  const westRise = x < -34 ? THREE.MathUtils.smoothstep(-x, 34, 118) * 9.0 : 0.0;
  return { dist: minDist, valleyElevation: westRise };
}

/**
 * Deterministic topographic heightmap matching Nashik & Trimbakeshwar geography:
 * - Serrated Brahmagiri basalt cliff strata + Gangadwar gorge cleft
 * - Central Trimbak-road Anjaneri tabletop peak
 * - Southwest Pandavleni rocky cliff overlooking NH-160
 * - Northern Ramshej & Chambhar Leni skyline ridges
 */
export function sampleSahyadriElevation(x: number, z: number): number {
  const { dist: riverDist, valleyElevation } = riverChannelInfluence(x, z);

  const ridgeFbm =
    (1.0 - Math.abs(Math.sin(x * 0.065 + z * 0.048))) * 0.85 +
    Math.sin(x * 0.11 - z * 0.09) * 0.48 +
    Math.cos(x * 0.24 + z * 0.19) * 0.22;

  // 1. Brahmagiri Massif (West horizon behind Trimbakeshwar & Gangadwar)
  const brahDistSq =
    Math.pow((x + 158) / 34, 2) + Math.pow((z + 112) / 36, 2);
  const brahMag = Math.exp(-brahDistSq) * 41.5;
  const brahStepped =
    brahMag > 4
      ? (Math.floor(brahMag * 0.52) / 0.52) * 0.36 + brahMag * 0.64
      : brahMag;
  const cleftMask = Math.exp(
    -Math.pow((z + 110) / 8.5, 2) - Math.pow((x + 145) / 14, 2)
  );
  const brahFinal = Math.max(0, brahStepped - cleftMask * 7.5);

  // Extended Sahyadri western escarpment spur
  const westEscarpment =
    Math.exp(-Math.pow((x + 172) / 28, 2) - Math.pow((z + 32) / 72, 2)) *
    28.0;

  // 2. Anjaneri Mountain (Iconic flat-topped tabletop peak north of Trimbak Road)
  const anjR = Math.hypot((x + 74) / 22, (z + 96) / 18);
  const anjRaw = Math.max(0, 1.0 - Math.pow(anjR, 2.2)) * 28.5;
  const anjTabletop = Math.min(20.5, anjRaw);

  // 3. Pandavleni (Trirashmi) Hill (Southwest Nashik overlooking NH-160)
  const pandR = Math.hypot((x + 55) / 21, (z - 35) / 17);
  const pandHill = Math.min(
    15.2,
    Math.max(0, 1.0 - Math.pow(pandR, 1.85)) * 19.8
  );

  // 4. Ramshej & Chambhar Leni Ridges (North skyline)
  const ramshej =
    Math.exp(-Math.pow((x + 28) / 36, 2) - Math.pow((z + 146) / 22, 2)) *
    25.5;
  const chambhar =
    Math.exp(-Math.pow((x - 48) / 34, 2) - Math.pow((z + 154) / 24, 2)) *
    20.5;

  const southBankRise = z > -18 ? THREE.MathUtils.smoothstep(z, -18, 26) * 2.2 : 0;
  const northBankRise = z < -34 ? THREE.MathUtils.smoothstep(-z, 34, 78) * 3.6 : 0;
  const cityPlinth = Math.max(southBankRise, northBankRise);

  const mountains =
    brahFinal + westEscarpment + anjTabletop + pandHill + ramshej + chambhar;

  const isMainRiverPlain = x > -48 && x < 145 && z > -58 && z < 16;
  const riverWidth = x > -25 && x < 28 ? 16.5 : 13.5;
  const carveMask = isMainRiverPlain
    ? 1.0 -
      THREE.MathUtils.smoothstep(
        riverDist,
        riverWidth * 0.55,
        riverWidth + 5.5
      )
    : 0;

  const upstreamMask =
    x <= -32
      ? (1.0 - THREE.MathUtils.smoothstep(riverDist, 3.0, 9.5)) * 1.4
      : 0;

  // Attenuate geological crags around temple plateaus while accentuating tall cliffs
  const slopeCragFactor = 0.35 + Math.min(1.0, mountains / 18.0) * 0.85;
  const baseHeight =
    valleyElevation +
    cityPlinth +
    mountains +
    ridgeFbm * slopeCragFactor -
    upstreamMask;
  return baseHeight * (1.0 - carveMask) - 0.65 * carveMask;
}

const STREAM_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const STREAM_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uWaterDeep;
  uniform vec3 uWaterHorizon;
  uniform vec3 uSunColor;
  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    float flow = vUv.y * 24.0 - uTime * 3.8;
    float streak1 = 0.5 + 0.5 * sin(flow + sin(vUv.x * 18.0) * 1.6);
    float streak2 = 0.5 + 0.5 * cos(vUv.y * 42.0 - uTime * 5.6 + vUv.x * 9.0);
    float cascadeZone = 1.0 - smoothstep(0.0, 0.38, vUv.y);
    float foamVal = clamp(streak1 * 0.65 + streak2 * 0.35 + cascadeZone * 0.28, 0.0, 1.0);

    float edgeFade = smoothstep(0.0, 0.22, vUv.x) * (1.0 - smoothstep(0.78, 1.0, vUv.x));
    float endFade = smoothstep(0.0, 0.04, vUv.y) * (1.0 - smoothstep(0.92, 1.0, vUv.y));

    vec3 baseCol = mix(uWaterDeep, uWaterHorizon, 0.42 + 0.38 * streak1);
    vec3 foamCol = mix(vec3(0.97, 0.98, 1.0), uSunColor, 0.22);
    vec3 col = mix(baseCol, foamCol, smoothstep(0.52, 0.92, foamVal) * (0.55 + cascadeZone * 0.35));

    gl_FragColor = vec4(col, edgeFade * endFade * 0.9);
  }
`;

function buildRibbonAlongCurve(
  curve: THREE.CatmullRomCurve3,
  segments: number,
  widthAt: (t: number) => number
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    curve.getPointAt(t, pt);
    curve.getTangentAt(t, tan).normalize();
    right.crossVectors(tan, up).normalize();
    const w = widthAt(t);

    positions.push(pt.x - right.x * w, pt.y + 0.14, pt.z - right.z * w);
    positions.push(pt.x + right.x * w, pt.y + 0.14, pt.z + right.z * w);
    normals.push(0, 1, 0, 0, 1, 0);
    uvs.push(0, t, 1, t);

    if (i < segments) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function buildCrossedTreeCanopyGeo(size: number): THREE.BufferGeometry {
  const half = size * 0.5;
  const positions = new Float32Array([
    -half, -half, 0, half, -half, 0, half, half, 0, -half, half, 0,
    0, -half, -half, 0, -half, half, 0, half, half, 0, half, -half,
  ]);
  const normals = new Float32Array([
    0, 0.5, 0.86, 0, 0.5, 0.86, 0, 0.5, 0.86, 0, 0.5, 0.86,
    0.86, 0.5, 0, 0.86, 0.5, 0, 0.86, 0.5, 0, 0.86, 0.5, 0,
  ]);
  const uvs = new Float32Array([
    0, 0, 1, 0, 1, 1, 0, 1,
    0, 0, 1, 0, 1, 1, 0, 1,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  return geo;
}

function seededRand(idx: number, salt: number): number {
  const n = Math.sin((idx + 1) * 19.31 + salt * 61.73) * 43758.5453;
  return n - Math.floor(n);
}

/**
 * Builds detailed Deccan-strata Sahyadri topography, cascading Gangadwar origin
 * waterfall with plunge spray mist, and instanced valley & mountain groves.
 */
export function createNashikTerrain(
  isUltra: boolean,
  mats?: PbrMaterialBundle
): NashikTerrainHandle {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // 1. High-Density Displaced Sahyadri Valley Mesh with Geological PBR Normal Relief
  const widthX = 410;
  const depthZ = 340;
  const segX = isUltra ? 184 : 112;
  const segZ = isUltra ? 148 : 92;
  const terrainGeo = new THREE.PlaneGeometry(widthX, depthZ, segX, segZ);
  terrainGeo.rotateX(-Math.PI / 2);
  terrainGeo.translate(-35, 0, -35);

  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    posAttr.setY(i, sampleSahyadriElevation(x, z));
  }
  terrainGeo.computeVertexNormals();

  const normAttr = terrainGeo.attributes.normal as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const colSandPlain = new THREE.Color("#C7B08A").convertSRGBToLinear();
  const colGreenSlope = new THREE.Color("#4B6B44").convertSRGBToLinear();
  const colBasaltCliff = new THREE.Color("#4B525E").convertSRGBToLinear();
  const colRiverBed = new THREE.Color("#334144").convertSRGBToLinear();
  const colTableCap = new THREE.Color("#7E7A6E").convertSRGBToLinear();
  const scratchCol = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const ny = normAttr.getY(i);

    if (y < -0.05) {
      scratchCol.copy(colRiverBed);
    } else if (ny < 0.78 || y > 22) {
      const rockMix = THREE.MathUtils.clamp((y - 8) / 28, 0, 1);
      scratchCol
        .copy(colGreenSlope)
        .lerp(colBasaltCliff, Math.max(rockMix, 1.0 - ny * 1.1));
      if (y > 18 && ny > 0.94 && x < -45) {
        scratchCol.lerp(colTableCap, 0.55);
      }
    } else if (y > 4.2 || x < -35) {
      scratchCol
        .copy(colSandPlain)
        .lerp(
          colGreenSlope,
          THREE.MathUtils.smoothstep(y, 3.0, 11.0) * 0.85 +
            (x < -40 ? 0.35 : 0)
        );
    } else {
      scratchCol.copy(colSandPlain);
    }

    colors[i * 3] = scratchCol.r;
    colors[i * 3 + 1] = scratchCol.g;
    colors[i * 3 + 2] = scratchCol.b;
  }
  terrainGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometries.push(terrainGeo);

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: mats?.terrainDetailAlbedo ?? null,
    normalMap: mats?.terrainNormalMap ?? null,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: mats?.terrainRoughnessMap ?? null,
    roughness: 0.9,
    metalness: 0.04,
    envMapIntensity: 0.62,
  });
  materials.push(terrainMat);

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // 2. Gangadwar Sacred Spring Cascade & Upper Godavari Flow Ribbon
  const streamGeo = buildRibbonAlongCurve(GODAVARI_STREAM_CURVE, 96, (t) =>
    THREE.MathUtils.lerp(1.15, 4.3, t)
  );
  geometries.push(streamGeo);

  const streamUniforms = {
    uTime: { value: 0 },
    uWaterDeep: { value: new THREE.Color("#1B6B82") },
    uWaterHorizon: { value: new THREE.Color("#7BC8E0") },
    uSunColor: { value: new THREE.Color("#FFF2D2") },
  };
  const streamMat = new THREE.ShaderMaterial({
    uniforms: streamUniforms,
    vertexShader: STREAM_VERT,
    fragmentShader: STREAM_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  materials.push(streamMat);

  const streamMesh = new THREE.Mesh(streamGeo, streamMat);
  group.add(streamMesh);

  // 3. Instanced Sahyadri Ridge & Riverbank Flora (2 draw calls total!)
  if (mats) {
    const groveClusters: ReadonlyArray<{
      cx: number;
      cz: number;
      rx: number;
      rz: number;
      count: number;
      scale: number;
    }> = [
      { cx: -124, cz: -72, rx: 22, rz: 18, count: isUltra ? 26 : 16, scale: 1.05 }, // Brahmagiri foothills
      { cx: -76, cz: -78, rx: 24, rz: 16, count: isUltra ? 24 : 14, scale: 1.0 },  // Anjaneri saddle
      { cx: -52, cz: -40, rx: 24, rz: 12, count: isUltra ? 22 : 12, scale: 0.95 }, // Gangapur greenbelt
      { cx: 36, cz: -44, rx: 22, rz: 10, count: isUltra ? 18 : 10, scale: 0.9 },   // East Tapovan groves
      { cx: -46, cz: 16, rx: 22, rz: 14, count: isUltra ? 18 : 10, scale: 0.9 },   // Pandavleni north approach
    ];

    const treeSpots: Array<{ x: number; y: number; z: number; s: number; rot: number }> = [];
    groveClusters.forEach((cl, ci) => {
      for (let k = 0; k < cl.count; k++) {
        const ang = seededRand(k, ci * 7 + 1) * Math.PI * 2;
        const dist = 0.25 + seededRand(k, ci * 7 + 2) * 0.75;
        const tx = cl.cx + Math.cos(ang) * cl.rx * dist;
        const tz = cl.cz + Math.sin(ang) * cl.rz * dist;
        const ty = sampleSahyadriElevation(tx, tz);
        if (ty > 0.9 && ty < 22) {
          treeSpots.push({
            x: tx,
            y: ty,
            z: tz,
            s: cl.scale * (0.75 + seededRand(k, ci * 7 + 3) * 0.55),
            rot: seededRand(k, ci * 7 + 4) * Math.PI * 2,
          });
        }
      }
    });

    if (treeSpots.length > 0) {
      const trunkGeo = new THREE.CylinderGeometry(0.16, 0.34, 2.8, 6);
      trunkGeo.translate(0, 1.4, 0);
      const canopyGeo = buildCrossedTreeCanopyGeo(3.6);
      geometries.push(trunkGeo, canopyGeo);

      const trunkInst = new THREE.InstancedMesh(
        trunkGeo,
        mats.bark,
        treeSpots.length
      );
      const canopyInst = new THREE.InstancedMesh(
        canopyGeo,
        mats.banyanLeafCard,
        treeSpots.length
      );
      trunkInst.castShadow = true;
      canopyInst.castShadow = true;

      const dummy = new THREE.Object3D();
      treeSpots.forEach((t, i) => {
        dummy.position.set(t.x, t.y - 0.1, t.z);
        dummy.rotation.set(0, t.rot, 0);
        dummy.scale.set(t.s, t.s, t.s);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(t.x, t.y + 3.2 * t.s, t.z);
        dummy.rotation.set(0.08, t.rot * 1.3, 0.06);
        dummy.scale.setScalar(t.s * 1.12);
        dummy.updateMatrix();
        canopyInst.setMatrixAt(i, dummy.matrix);
      });
      trunkInst.instanceMatrix.needsUpdate = true;
      canopyInst.instanceMatrix.needsUpdate = true;
      group.add(trunkInst, canopyInst);
    }
  }

  return {
    group,
    update: (elapsed, atmo) => {
      streamUniforms.uTime.value = elapsed;
      streamUniforms.uWaterDeep.value.set(atmo.waterDeep);
      streamUniforms.uWaterHorizon.value.set(atmo.waterHorizon);
      streamUniforms.uSunColor.value.set(atmo.sunColor);
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
