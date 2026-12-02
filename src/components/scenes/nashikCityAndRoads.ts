import * as THREE from "three";
import { sampleSahyadriElevation } from "./nashikTerrain";
import type { PbrMaterialBundle } from "./pbrMaterialFactory";

export type HighlightCorridorKey = "none" | "trimbakeshwar" | "bus" | "railway";

export interface NashikCityAndRoadsHandle {
  group: THREE.Group;
  update: (
    elapsed: number,
    nightFactor: number,
    highlight: HighlightCorridorKey
  ) => void;
  dispose: () => void;
}

function createFacadeAtlasTexture(): {
  albedo: THREE.CanvasTexture;
  emissive: THREE.CanvasTexture;
} {
  const w = 256;
  const h = 256;
  const albCanvas = document.createElement("canvas");
  albCanvas.width = w;
  albCanvas.height = h;
  const actx = albCanvas.getContext("2d");

  const emCanvas = document.createElement("canvas");
  emCanvas.width = w;
  emCanvas.height = h;
  const ectx = emCanvas.getContext("2d");

  if (actx && ectx) {
    actx.fillStyle = "#F4EFE6";
    actx.fillRect(0, 0, w, h);
    ectx.fillStyle = "#000000";
    ectx.fillRect(0, 0, w, h);

    // Subtle limestone horizontal concrete floor ledges & clean Apple-Maps style window strips
    for (let floor = 14; floor < h; floor += 28) {
      actx.fillStyle = "#DDD4C6";
      actx.fillRect(0, floor - 4, w, 4);

      for (let col = 10; col < w - 12; col += 26) {
        const glassSeed = ((floor * 19 + col * 37) % 100) / 100;
        actx.fillStyle = glassSeed > 0.3 ? "#53748C" : "#6B8AA1";
        actx.fillRect(col, floor + 4, 18, 16);

        if (glassSeed > 0.52) {
          ectx.fillStyle = "#FFD580";
          ectx.fillRect(col + 2, floor + 6, 14, 12);
        }
      }
    }
  }

  const albedo = new THREE.CanvasTexture(albCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(1, 2);

  const emissive = new THREE.CanvasTexture(emCanvas);
  emissive.colorSpace = THREE.SRGBColorSpace;
  emissive.wrapS = THREE.RepeatWrapping;
  emissive.wrapT = THREE.RepeatWrapping;
  emissive.repeat.set(1, 2);

  return { albedo, emissive };
}

function buildHighwayRibbonGeo(
  curve: THREE.CatmullRomCurve3,
  segments: number,
  halfWidth: number,
  elevationOffset: number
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

    positions.push(pt.x - right.x * halfWidth, pt.y + elevationOffset, pt.z - right.z * halfWidth);
    positions.push(pt.x + right.x * halfWidth, pt.y + elevationOffset, pt.z + right.z * halfWidth);
    normals.push(0, 1, 0, 0, 1, 0);
    uvs.push(0, t * 24, 1, t * 24);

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

const ROUTE_PULSE_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const ROUTE_PULSE_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uActive;
  uniform vec3 uColor;
  varying vec2 vUv;

  void main() {
    if (uActive <= 0.02) discard;
    float edge = 1.0 - abs(vUv.x - 0.5) * 2.0;
    float core = smoothstep(0.15, 0.85, edge);
    float dash = 0.55 + 0.45 * sin(vUv.y * 2.4 - uTime * 4.5);
    gl_FragColor = vec4(uColor, core * dash * uActive * 0.72);
  }
`;

function seededHash(idx: number, salt: number): number {
  const n = Math.sin((idx + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return n - Math.floor(n);
}

/**
 * Builds Nashik's sunlit urban skyline (InstancedMesh), Heritage Old Nashik wadas,
 * and connectivity highway / flyover / river bridge infrastructure under tight draw-call budgets.
 */
export function createNashikCityAndRoads(
  mats: PbrMaterialBundle,
  isUltra: boolean
): NashikCityAndRoadsHandle {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // A. ARCHITECTURAL FACADE ATLAS FOR MODERN NASHIK TOWERS
  const facadeTex = createFacadeAtlasTexture();
  textures.push(facadeTex.albedo, facadeTex.emissive);

  const towerMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: facadeTex.albedo,
      emissiveMap: facadeTex.emissive,
      emissive: new THREE.Color("#FFE0A3"),
      emissiveIntensity: 0.05,
      roughness: 0.48,
      metalness: 0.14,
      envMapIntensity: 0.9,
    })
  );

  // Define authentic Nashik urban clusters (preserving clear central Godavari & Hero riverfront sightline)
  const urbanDistricts: {
    cx: number;
    cz: number;
    rx: number;
    rz: number;
    minH: number;
    maxH: number;
    count: number;
  }[] = [
    { cx: -52, cz: -66, rx: 14, rz: 10, minH: 5.5, maxH: 13.5, count: 44 }, // Gangapur Road
    { cx: -32, cz: -74, rx: 14, rz: 8, minH: 5.0, maxH: 12.0, count: 38 },  // College Road
    { cx: 52, cz: 16, rx: 14, rz: 10, minH: 5.5, maxH: 13.0, count: 42 },   // Govind Nagar / Mumbai Naka
    { cx: 36, cz: 42, rx: 16, rz: 10, minH: 4.5, maxH: 10.5, count: 42 },   // Indira Nagar
    { cx: 2, cz: 46, rx: 16, rz: 8, minH: 4.0, maxH: 9.5, count: 36 },      // Pathardi Phata
    { cx: -54, cz: -18, rx: 14, rz: 10, minH: 3.8, maxH: 7.5, count: 32 },  // Satpur Belt
    { cx: 74, cz: 26, rx: 18, rz: 14, minH: 4.0, maxH: 8.5, count: 40 },    // Nashik Road Urban Belt
  ];

  const densityScale = isUltra ? 1.0 : 0.52;
  const towerPositions: { x: number; z: number; sx: number; sy: number; sz: number; yaw: number; tint: THREE.Color }[] = [];
  const paletteTints = [
    new THREE.Color("#FFFDF9"),
    new THREE.Color("#F3ECE0"),
    new THREE.Color("#E7DFD3"),
    new THREE.Color("#EAF0F4"),
  ];

  let bSeed = 0;
  for (const dist of urbanDistricts) {
    const n = Math.max(4, Math.round(dist.count * densityScale));
    for (let i = 0; i < n; i++) {
      bSeed++;
      const rx = (seededHash(bSeed, 1.1) - 0.5) * 2.0 * dist.rx;
      const rz = (seededHash(bSeed, 2.3) - 0.5) * 2.0 * dist.rz;
      const x = dist.cx + rx;
      const z = dist.cz + rz;

      // Stay clear of Godavari channel & central Ramkund-Hero sightline
      if (z > -60 && z < 32 && x > -44 && x < 44) continue;
      const groundY = sampleSahyadriElevation(x, z);
      if (groundY < 0.25) continue;

      const sy = THREE.MathUtils.lerp(dist.minH, dist.maxH, seededHash(bSeed, 3.7));
      const sx = 2.0 + seededHash(bSeed, 4.9) * 2.2;
      const sz = 2.0 + seededHash(bSeed, 5.4) * 2.2;
      const yaw = (seededHash(bSeed, 6.2) - 0.5) * 0.45;
      const tint = paletteTints[bSeed % paletteTints.length];

      towerPositions.push({ x, z, sx, sy, sz, yaw, tint });
    }
  }

  const unitBoxGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const towerInstanced = new THREE.InstancedMesh(
    unitBoxGeo,
    towerMat,
    Math.max(1, towerPositions.length)
  );
  towerInstanced.castShadow = true;
  towerInstanced.receiveShadow = true;
  const dummy = new THREE.Object3D();
  towerPositions.forEach((b, idx) => {
    const gy = sampleSahyadriElevation(b.x, b.z);
    dummy.position.set(b.x, gy + b.sy * 0.5 - 0.2, b.z);
    dummy.rotation.set(0, b.yaw, 0);
    dummy.scale.set(b.sx, b.sy, b.sz);
    dummy.updateMatrix();
    towerInstanced.setMatrixAt(idx, dummy.matrix);
    towerInstanced.setColorAt(idx, b.tint);
  });
  towerInstanced.instanceMatrix.needsUpdate = true;
  if (towerInstanced.instanceColor) towerInstanced.instanceColor.needsUpdate = true;
  group.add(towerInstanced);

  // B. LOW-RISE HERITAGE OLD NASHIK & PANCHAVATI WADAS (InstancedMesh — preserves cultural ghat scale)
  const wadaCount = isUltra ? 90 : 48;
  const wadaGeo = trackGeo(new THREE.BoxGeometry(2.6, 1.5, 2.2));
  const wadaInstanced = new THREE.InstancedMesh(wadaGeo, mats.terracotta, wadaCount);
  wadaInstanced.castShadow = true;
  wadaInstanced.receiveShadow = true;
  let wIdx = 0;
  for (let i = 0; i < wadaCount * 2 && wIdx < wadaCount; i++) {
    const northSide = i % 2 === 0;
    const wx = -26 + seededHash(i, 8.1) * 50;
    const wz = northSide
      ? -62 + seededHash(i, 9.2) * 10
      : -18 + seededHash(i, 9.8) * 10;
    // Keep clear of Kalaram (-14,-52) & Ramkund steps
    if (Math.abs(wx + 13.5) < 7 && Math.abs(wz + 52) < 7) continue;
    const gy = sampleSahyadriElevation(wx, wz);
    if (gy < 0.35) continue;

    dummy.position.set(wx, gy + 0.65, wz);
    dummy.rotation.set(0, (seededHash(i, 7.5) - 0.5) * 0.3, 0);
    dummy.scale.set(
      0.85 + seededHash(i, 1.4) * 0.5,
      0.85 + seededHash(i, 2.8) * 0.55,
      0.85 + seededHash(i, 3.3) * 0.5
    );
    dummy.updateMatrix();
    wadaInstanced.setMatrixAt(wIdx++, dummy.matrix);
  }
  wadaInstanced.count = wIdx;
  wadaInstanced.instanceMatrix.needsUpdate = true;
  group.add(wadaInstanced);

  // C. REAL HIGHWAY & FLYOVER NETWORK + ICONIC GODAVARI BRIDGES
  const mkTerrainCurve = (pts: [number, number, number][]) =>
    new THREE.CatmullRomCurve3(
      pts.map(([x, yAdd, z]) => new THREE.Vector3(x, Math.max(0.4, sampleSahyadriElevation(x, z)) + yAdd, z))
    );

  // 1. NH-160 (Mumbai-Agra Highway + Pathardi & Dwarka Elevated Viaduct Flyover)
  const nh160Curve = mkTerrainCurve([
    [-110, 0.35, 86],
    [-68, 0.45, 58],   // Pandavleni & Kasara approach
    [-22, 1.1, 42],    // Pathardi Phata flyover climb
    [8, 3.8, 28],      // Elevated urban viaduct deck
    [36, 4.4, 16],     // Dwarka Circle Elevated Flyover Interchange
    [62, 1.8, -12],
    [86, 0.55, -48],   // Adgaon / Ozar Airport Direction
  ]);

  // 2. NH-60 (Nashik-Pune Highway via Dwarka -> Nashik Road Railway Station)
  const nh60Curve = mkTerrainCurve([
    [36, 0.45, 16],    // Dwarka Ground Junction
    [54, 0.45, 25],
    [72, 0.45, 34],    // Nashik Road Railway Station (NK)
    [114, 0.45, 68],   // Sinnar / Pune exit
  ]);

  // 3. Gangapur Road & Ring Road Corridor
  const gangapurCurve = mkTerrainCurve([
    [-56, 0.4, -42],   // Gangapur Dam basin road
    [-34, 0.4, -22],   // Someshwar / Gangapur Rd
    [-12, 0.4, -14],   // College Rd / CBD
    [12, 0.4, -20],    // Link to Old Nashik / Victoria Bridge
    [36, 0.4, 16],     // Dwarka Circle link
  ]);

  const nh160Geo = trackGeo(buildHighwayRibbonGeo(nh160Curve, 72, 2.25, 0.14));
  const nh60Geo = trackGeo(buildHighwayRibbonGeo(nh60Curve, 44, 1.9, 0.14));
  const gangapurGeo = trackGeo(buildHighwayRibbonGeo(gangapurCurve, 44, 1.55, 0.14));

  group.add(
    new THREE.Mesh(nh160Geo, mats.asphaltRoad),
    new THREE.Mesh(nh60Geo, mats.asphaltRoad),
    new THREE.Mesh(gangapurGeo, mats.asphaltRoad)
  );

  // Elevated Concrete Flyover Viaduct Piers along NH-160 (InstancedMesh — 1 draw call)
  const pierGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.56, 5.0, 8));
  const pierInstanced = new THREE.InstancedMesh(pierGeo, mats.sandstoneStep, 16);
  const ptScratch = new THREE.Vector3();
  for (let p = 0; p < 16; p++) {
    const t = 0.28 + (p / 15) * 0.44;
    nh160Curve.getPointAt(t, ptScratch);
    const groundY = sampleSahyadriElevation(ptScratch.x, ptScratch.z);
    const pierHeight = Math.max(0.4, ptScratch.y - groundY);
    dummy.position.set(ptScratch.x, groundY + pierHeight * 0.5, ptScratch.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, pierHeight / 5.0, 1);
    dummy.updateMatrix();
    pierInstanced.setMatrixAt(p, dummy.matrix);
  }
  pierInstanced.instanceMatrix.needsUpdate = true;
  group.add(pierInstanced);

  // 4. Sculpted Multi-Arch Ahilyabai Holkar / Victoria Stone Bridge across the Godavari (`[11.5, 0, -29]`)
  const bridgeGroup = new THREE.Group();
  bridgeGroup.position.set(11.5, 0, -29.5);
  group.add(bridgeGroup);

  const deckMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.2, 0.55, 22.0)),
    mats.sandstoneStep
  );
  deckMesh.position.set(0, 2.75, 0);
  const parapetL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.45, 22.0)), mats.sandstone);
  parapetL.position.set(-1.45, 3.22, 0);
  const parapetR = new THREE.Mesh(parapetL.geometry, mats.sandstone);
  parapetR.position.set(1.45, 3.22, 0);
  bridgeGroup.add(deckMesh, parapetL, parapetR);

  const bridgePierGeo = trackGeo(new THREE.BoxGeometry(3.5, 3.2, 1.45));
  [-7.5, -2.5, 2.5, 7.5].forEach((bz) => {
    const bp = new THREE.Mesh(bridgePierGeo, mats.basalt);
    bp.position.set(0, 1.1, bz);
    bridgeGroup.add(bp);
  });

  // D. CITY GATEWAY HUBS: NASHIK ROAD RAIL STATION (`NK`) & OZAR AIRPORT (`ISK`)
  const nkGroup = new THREE.Group();
  const nkY = Math.max(0.5, sampleSahyadriElevation(72, 34));
  nkGroup.position.set(72, nkY, 34);
  group.add(nkGroup);

  const nkRoof = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(3.6, 3.6, 11.5, 12, 1, false, 0, Math.PI)),
    mats.sandstone
  );
  nkRoof.rotation.z = Math.PI / 2;
  nkRoof.rotation.y = 0.48;
  nkRoof.scale.set(1, 1, 0.45);
  nkRoof.position.set(0, 2.2, 0);
  const nkPlatform = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12.5, 0.7, 5.2)), mats.basalt);
  nkPlatform.rotation.y = 0.48;
  nkPlatform.position.set(0, 0.35, 0);
  nkGroup.add(nkRoof, nkPlatform);

  // Ozar Airport (ISK) Runway + Luminous Corridor Arc
  const iskGroup = new THREE.Group();
  const iskY = Math.max(0.8, sampleSahyadriElevation(82, -64));
  iskGroup.position.set(82, iskY + 0.15, -64);
  iskGroup.rotation.y = -0.35;
  group.add(iskGroup);

  const runwayMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(4.2, 22.0)),
    mats.asphaltRoad
  );
  runwayMesh.rotation.x = -Math.PI / 2;
  const terminalMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(5.2, 1.8, 3.2)),
    towerMat
  );
  terminalMesh.position.set(-4.6, 0.9, -2.0);
  iskGroup.add(runwayMesh, terminalMesh);

  // Route Glow Overlays for Interactive Highway Selection (`NH-160/Bus` & `NH-60/Rail`)
  const makePulse = () => {
    const uniforms = {
      uTime: { value: 0 },
      uActive: { value: 0 },
      uColor: { value: new THREE.Color("#F5B544") },
    };
    const mat = trackMat(
      new THREE.ShaderMaterial({
        uniforms,
        vertexShader: ROUTE_PULSE_VERT,
        fragmentShader: ROUTE_PULSE_FRAG,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    return { uniforms, mat };
  };

  const busPulse = makePulse();
  const railPulse = makePulse();
  const busPulseMesh = new THREE.Mesh(
    trackGeo(buildHighwayRibbonGeo(nh160Curve, 64, 1.3, 0.24)),
    busPulse.mat
  );
  const railPulseMesh = new THREE.Mesh(
    trackGeo(buildHighwayRibbonGeo(nh60Curve, 40, 1.2, 0.24)),
    railPulse.mat
  );
  group.add(busPulseMesh, railPulseMesh);

  return {
    group,
    update: (elapsed, nightFactor, highlight) => {
      towerMat.emissiveIntensity = 0.04 + nightFactor * 0.58;
      busPulse.uniforms.uTime.value = elapsed;
      railPulse.uniforms.uTime.value = elapsed;
      busPulse.uniforms.uActive.value = highlight === "bus" ? 1.0 : 0.22;
      railPulse.uniforms.uActive.value = highlight === "railway" ? 1.0 : 0.16;
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
