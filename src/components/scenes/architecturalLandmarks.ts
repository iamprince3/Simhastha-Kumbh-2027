import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import type { PbrMaterialBundle } from "./pbrMaterialFactory";

export const ALL_OPTIONAL_MODEL_KEYS = [
  "ramkund",
  "trimbakeshwar",
  "kalaram",
] as const;

export type OptionalModelKey = (typeof ALL_OPTIONAL_MODEL_KEYS)[number];

export interface ArchitecturalLandmarksHandle {
  group: THREE.Group;
  kushavartaWaterUniforms: {
    uTime: { value: number };
    uWaterDeep: { value: THREE.Color };
    uWaterHorizon: { value: THREE.Color };
    uSunColor: { value: THREE.Color };
    uSunDirection: { value: THREE.Vector3 };
  };
  update: (elapsed: number, atmo: { waterDeep: string; waterHorizon: string; sunColor: string }, sunDir: THREE.Vector3) => void;
  dispose: () => void;
}

const KUSHAVARTA_WATER_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const KUSHAVARTA_WATER_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uWaterDeep;
  uniform vec3 uWaterHorizon;
  uniform vec3 uSunColor;
  uniform vec3 uSunDirection;
  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    float ripple1 = sin(vWorldPos.x * 2.2 + uTime * 1.9) * cos(vWorldPos.z * 2.4 - uTime * 1.6);
    float ripple2 = sin((vWorldPos.x + vWorldPos.z) * 4.2 - uTime * 2.6) * 0.5;
    float edgeFactor = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
    float shallow = smoothstep(0.0, 0.22, edgeFactor);

    vec3 baseCol = mix(uWaterHorizon * 1.08, uWaterDeep * 1.15, shallow * 0.72);
    vec3 N = normalize(vec3(ripple1 * 0.06 + ripple2 * 0.03, 1.0, ripple2 * 0.06));
    vec3 L = normalize(uSunDirection);
    float spec = pow(max(dot(N, normalize(L + vec3(0.0, 0.65, 0.75))), 0.0), 42.0);
    vec3 col = baseCol + uSunColor * spec * 0.55;
    gl_FragColor = vec4(col, 0.94);
  }
`;

/**
 * Helper to create crossed foliage cluster geometry for instanced alpha-tested leaf cards.
 */
function createCrossedLeafCardGeometry(size: number): THREE.BufferGeometry {
  const half = size * 0.5;
  const positions = new Float32Array([
    // Plane A (XY)
    -half, -half, 0,  half, -half, 0,  half, half, 0,  -half, half, 0,
    // Plane B (YZ rotated 90 deg)
    0, -half, -half,  0, -half, half,  0, half, half,  0, half, -half,
  ]);
  const normals = new Float32Array([
    0, 0.4, 0.9,  0, 0.4, 0.9,  0, 0.4, 0.9,  0, 0.4, 0.9,
    0.9, 0.4, 0,  0.9, 0.4, 0,  0.9, 0.4, 0,  0.9, 0.4, 0,
  ]);
  const uvs = new Float32Array([
    0, 0, 1, 0, 1, 1, 0, 1,
    0, 0, 1, 0, 1, 1, 0, 1,
  ]);
  const indices = [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7];

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Builds an authentic multi-tier Hemadpanthi Nagara temple (Trimbakeshwar / Kalaram style):
 * - Stepped sandstone/basalt adhishthana stone plinth
 * - Pillared sabha-mandapa with segmented square->octagonal->16-sided columns + 4-way bracket capitals + stepped phamsana roof
 * - Curvilinear bhumi Nagara Shikhara with corner urushringa turrets
 * - Deeply ribbed stone Amalaka, hammered matte-gold Kalasha finial & swaying dhvaja flag
 */
function buildHemadpanthiTemple(
  mats: PbrMaterialBundle,
  disposableGeometries: THREE.BufferGeometry[],
  scale = 1.0
): THREE.Group {
  const root = new THREE.Group();
  root.scale.setScalar(scale);

  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeometries.push(g);
    return g;
  };

  // 1. Stepped Adhishthana Stone Plinth (3 sculpted courses)
  const plinth1 = new THREE.Mesh(track(new THREE.BoxGeometry(15.2, 1.05, 19.6)), mats.basalt);
  plinth1.position.set(0, 0.525, 0);
  const plinth2 = new THREE.Mesh(track(new THREE.BoxGeometry(14.0, 0.85, 18.2)), mats.basaltCarved);
  plinth2.position.set(0, 1.45, 0);
  const plinth3 = new THREE.Mesh(track(new THREE.BoxGeometry(12.8, 0.65, 16.8)), mats.basalt);
  plinth3.position.set(0, 2.2, 0);
  root.add(plinth1, plinth2, plinth3);

  // Entry stairs descending front (+Z)
  for (let s = 0; s < 5; s++) {
    const step = new THREE.Mesh(
      track(new THREE.BoxGeometry(4.4 + s * 0.35, 0.42, 0.9)),
      mats.basaltCarved
    );
    step.position.set(0, 2.25 - s * 0.44, 8.6 + s * 0.65);
    root.add(step);
  }

  // 2. Garbhagriha Sanctum Core + Outer Recessed Stone Wall Niches
  const sanctum = new THREE.Mesh(track(new THREE.BoxGeometry(7.6, 5.2, 7.6)), mats.basalt);
  sanctum.position.set(0, 5.1, -3.4);
  root.add(sanctum);

  // Buttress projections (Ratha offsets) on all 4 walls
  const rathaH = track(new THREE.BoxGeometry(4.4, 5.2, 8.3));
  const rathaW = track(new THREE.BoxGeometry(8.3, 5.2, 4.4));
  const mRathaH = new THREE.Mesh(rathaH, mats.basaltCarved);
  mRathaH.position.set(0, 5.1, -3.4);
  const mRathaW = new THREE.Mesh(rathaW, mats.basaltCarved);
  mRathaW.position.set(0, 5.1, -3.4);
  root.add(mRathaH, mRathaW);

  // 3. Multi-Tier Curvilinear Nagara Shikhara + Vertical Urushringa Turrets
  const shikharaLevels = 9;
  const turretBoxGeo = track(new THREE.BoxGeometry(1.15, 1.35, 1.15));
  const turretCapGeo = track(new THREE.ConeGeometry(0.72, 1.1, 4));
  turretCapGeo.rotateY(Math.PI / 4);

  for (let lvl = 0; lvl < shikharaLevels; lvl++) {
    const t = lvl / (shikharaLevels - 1);
    const curve = 1 - Math.pow(t, 1.25) * 0.68;
    const w = 7.4 * curve;
    const tierH = 0.92;
    const y = 8.15 + lvl * 0.88;

    const tierGeo = track(new THREE.BoxGeometry(w, tierH, w));
    const tierMesh = new THREE.Mesh(
      tierGeo,
      lvl % 2 === 0 ? mats.basalt : mats.basaltCarved
    );
    tierMesh.position.set(0, y, -3.4);
    root.add(tierMesh);

    // Interlocking miniature Urushringa spirelets on lower 5 tiers
    if (lvl < 5) {
      const offset = w * 0.5 + 0.25;
      const dirs: [number, number][] = [
        [0, offset],
        [0, -offset],
        [offset, 0],
        [-offset, 0],
      ];
      dirs.forEach(([dx, dz]) => {
        const uMesh = new THREE.Mesh(turretBoxGeo, mats.basaltCarved);
        uMesh.position.set(dx, y + 0.15, -3.4 + dz);
        root.add(uMesh);
        if (lvl === 4) {
          const uCap = new THREE.Mesh(turretCapGeo, mats.basalt);
          uCap.position.set(dx, y + 1.25, -3.4 + dz);
          root.add(uCap);
        }
      });
    }
  }

  // Necking (Griva), Ribbed Circular Stone Amalaka Crown & Hammered Gold Kalasha
  const griva = new THREE.Mesh(track(new THREE.CylinderGeometry(1.5, 1.85, 0.75, 16)), mats.basaltCarved);
  griva.position.set(0, 16.05, -3.4);
  const amalaka = new THREE.Mesh(track(new THREE.CylinderGeometry(2.3, 2.3, 0.95, 20)), mats.basaltCarved);
  amalaka.position.set(0, 16.85, -3.4);
  const kalashaBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.65, 1.05, 0.9, 14)), mats.hammeredGold);
  kalashaBase.position.set(0, 17.7, -3.4);
  const kalashaFinial = new THREE.Mesh(track(new THREE.ConeGeometry(0.42, 1.65, 14)), mats.hammeredGold);
  kalashaFinial.position.set(0, 18.85, -3.4);
  root.add(griva, amalaka, kalashaBase, kalashaFinial);

  // Flag mast + Wind-swaying Saffron Dhvaja Flag
  const mast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.08, 3.4, 8)), mats.antiqueBrass);
  mast.position.set(0.3, 19.8, -3.4);
  const flagGeo = track(new THREE.PlaneGeometry(2.4, 1.05, 10, 4));
  flagGeo.translate(1.2, 0, 0);
  const flag = new THREE.Mesh(flagGeo, mats.saffronFlag);
  flag.position.set(0.32, 20.9, -3.4);
  root.add(mast, flag);

  // 4. Pillared Sabha-Mandapa Porch (+Z front) with Hemadpanthi Segmented Pillars & Stepped Phamsana Roof
  const baseGeo = track(new THREE.BoxGeometry(0.86, 0.65, 0.86));
  const lowerShaftGeo = track(new THREE.CylinderGeometry(0.3, 0.34, 1.6, 8));
  const flutedShaftGeo = track(new THREE.CylinderGeometry(0.26, 0.3, 1.5, 16));
  const capGeo = track(new THREE.BoxGeometry(1.15, 0.42, 1.15));

  const pillarCoords: [number, number][] = [
    [-4.2, 2.2], [4.2, 2.2],
    [-4.2, 4.9], [4.2, 4.9],
    [-4.2, 7.3], [-1.7, 7.3], [1.7, 7.3], [4.2, 7.3],
  ];
  pillarCoords.forEach(([px, pz]) => {
    const pBase = new THREE.Mesh(baseGeo, mats.basaltCarved);
    pBase.position.set(px, 2.85, pz);
    const pOct = new THREE.Mesh(lowerShaftGeo, mats.basalt);
    pOct.position.set(px, 3.95, pz);
    const pFlute = new THREE.Mesh(flutedShaftGeo, mats.basaltCarved);
    pFlute.position.set(px, 5.45, pz);
    const pMadala = new THREE.Mesh(capGeo, mats.basaltCarved);
    pMadala.position.set(px, 6.4, pz);
    root.add(pBase, pOct, pFlute, pMadala);
  });

  // Mandapa Chhajja Cornice & Stepped Pyramidal Phamsana Roof
  const chhajja = new THREE.Mesh(track(new THREE.BoxGeometry(10.6, 0.45, 7.6)), mats.basaltCarved);
  chhajja.position.set(0, 6.82, 4.6);
  root.add(chhajja);

  for (let r = 0; r < 6; r++) {
    const scaleR = 1 - r * 0.145;
    const roofTier = new THREE.Mesh(
      track(new THREE.BoxGeometry(9.4 * scaleR, 0.62, 6.6 * scaleR)),
      r % 2 === 0 ? mats.basalt : mats.basaltCarved
    );
    roofTier.position.set(0, 7.35 + r * 0.58, 4.5);
    root.add(roofTier);
  }
  const mandapaKalash = new THREE.Mesh(track(new THREE.ConeGeometry(0.32, 1.1, 10)), mats.hammeredGold);
  mandapaKalash.position.set(0, 11.2, 4.5);
  root.add(mandapaKalash);

  return root;
}

/**
 * Builds a traditional Maharashtrian Deepstambh (sculpted stepped base, tapering octagonal stone shaft,
 * staggered radial diya lamp brackets, lotus-cap finial).
 */
function buildDeepstambh(
  mats: PbrMaterialBundle,
  disposableGeometries: THREE.BufferGeometry[],
  height = 6.2
): THREE.Group {
  const g = new THREE.Group();
  const track = <T extends THREE.BufferGeometry>(geo: T): T => {
    disposableGeometries.push(geo);
    return geo;
  };

  const ped1 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.95, 1.12, 0.65, 8)), mats.sandstoneStep);
  ped1.position.y = 0.32;
  const ped2 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.75, 0.9, 0.55, 8)), mats.sandstone);
  ped2.position.y = 0.9;
  const shaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.54, height, 8)), mats.sandstone);
  shaft.position.y = 1.15 + height * 0.5;
  const cap = new THREE.Mesh(track(new THREE.ConeGeometry(0.45, 0.68, 8)), mats.antiqueBrass);
  cap.position.y = 1.15 + height + 0.34;
  g.add(ped1, ped2, shaft, cap);

  const armGeo = track(new THREE.BoxGeometry(0.55, 0.11, 0.14));
  const tiers = 5;
  for (let t = 0; t < tiers; t++) {
    const ty = 2.1 + t * ((height - 1.4) / tiers);
    const arms = 4;
    for (let a = 0; a < arms; a++) {
      const ang = (a / arms) * Math.PI * 2 + (t % 2) * (Math.PI / 4);
      const arm = new THREE.Mesh(armGeo, mats.sandstoneStep);
      arm.position.set(Math.cos(ang) * 0.54, ty, Math.sin(ang) * 0.54);
      arm.rotation.y = -ang;
      g.add(arm);
    }
  }
  return g;
}

/**
 * Builds Maratha-era scalloped sandstone Toran archway + octagonal domed Chhatri pavilion.
 */
function buildMarathaToranChhatri(
  mats: PbrMaterialBundle,
  disposableGeometries: THREE.BufferGeometry[],
  withChhatri = true
): THREE.Group {
  const g = new THREE.Group();
  const track = <T extends THREE.BufferGeometry>(geo: T): T => {
    disposableGeometries.push(geo);
    return geo;
  };

  const colGeo = track(new THREE.CylinderGeometry(0.28, 0.36, 4.4, 12));
  const plinthGeo = track(new THREE.BoxGeometry(1.1, 0.55, 1.1));
  [-2.6, 2.6].forEach((px) => {
    const pBase = new THREE.Mesh(plinthGeo, mats.sandstoneStep);
    pBase.position.set(px, 0.275, 0);
    const col = new THREE.Mesh(colGeo, mats.sandstone);
    col.position.set(px, 2.5, 0);
    g.add(pBase, col);
  });

  // Ornate arch lintel + cusped side spandrels + overhanging chhajja cornice
  const lintel = new THREE.Mesh(track(new THREE.BoxGeometry(7.2, 0.65, 1.35)), mats.sandstoneStep);
  lintel.position.set(0, 4.95, 0);
  const archSpanL = new THREE.Mesh(track(new THREE.BoxGeometry(1.8, 0.85, 0.8)), mats.sandstone);
  archSpanL.position.set(-1.6, 4.2, 0);
  archSpanL.rotation.z = 0.42;
  const archSpanR = new THREE.Mesh(track(new THREE.BoxGeometry(1.8, 0.85, 0.8)), mats.sandstone);
  archSpanR.position.set(1.6, 4.2, 0);
  archSpanR.rotation.z = -0.42;
  const chhajja = new THREE.Mesh(track(new THREE.BoxGeometry(7.8, 0.26, 1.9)), mats.terracotta);
  chhajja.position.set(0, 5.4, 0);
  g.add(lintel, archSpanL, archSpanR, chhajja);

  // Lotus-bud stone finials along parapet
  const budGeo = track(new THREE.ConeGeometry(0.18, 0.48, 8));
  [-2.6, -1.3, 0, 1.3, 2.6].forEach((bx) => {
    const bud = new THREE.Mesh(budGeo, mats.sandstoneStep);
    bud.position.set(bx, 5.75, 0.72);
    g.add(bud);
  });

  if (withChhatri) {
    // Smooth ribbed onion dome pavilion atop center crown
    const drum = new THREE.Mesh(track(new THREE.CylinderGeometry(1.45, 1.55, 0.9, 8)), mats.sandstone);
    drum.position.set(0, 6.0, 0);
    const onionDome = new THREE.Mesh(track(new THREE.SphereGeometry(1.65, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62)), mats.sandstoneStep);
    onionDome.scale.set(1, 1.15, 1);
    onionDome.position.set(0, 6.45, 0);
    const brassKalasha = new THREE.Mesh(track(new THREE.ConeGeometry(0.24, 0.95, 10)), mats.antiqueBrass);
    brassKalasha.position.set(0, 8.7, 0);
    g.add(drum, onionDome, brassKalasha);
  }

  return g;
}

/**
 * Builds clean modular 7-step sandstone ghat riverfront with basalt trim borders and upper bollards.
 */
function buildSteppedRiverGhatSection(
  mats: PbrMaterialBundle,
  disposableGeometries: THREE.BufferGeometry[],
  width: number
): THREE.Group {
  const g = new THREE.Group();
  const track = <T extends THREE.BufferGeometry>(geo: T): T => {
    disposableGeometries.push(geo);
    return geo;
  };

  // 7 descending horizontal sandstone steps + subtle basalt trim coping
  for (let i = 0; i < 7; i++) {
    const h = 0.65;
    const d = 1.65;
    const y = i * 0.62 + 0.12;
    const z = -i * 1.48;
    const tread = new THREE.Mesh(
      track(new THREE.BoxGeometry(width, h, d)),
      i % 2 === 0 ? mats.sandstoneStep : mats.sandstone
    );
    tread.position.set(0, y, z);
    g.add(tread);
  }

  // Flat upper promenade deck
  const deck = new THREE.Mesh(track(new THREE.BoxGeometry(width, 1.4, 14.0)), mats.sandstone);
  deck.position.set(0, 3.85, -16.2);
  const kerbBorder = new THREE.Mesh(track(new THREE.BoxGeometry(width, 0.25, 0.6)), mats.basaltCarved);
  kerbBorder.position.set(0, 4.65, -9.5);
  g.add(deck, kerbBorder);

  return g;
}

export function createArchitecturalLandmarks(
  mats: PbrMaterialBundle,
  availableModels: readonly OptionalModelKey[] = []
): ArchitecturalLandmarksHandle {
  const group = new THREE.Group();
  const disposableGeometries: THREE.BufferGeometry[] = [];
  const disposableMaterials: THREE.Material[] = [];
  const loadedGltfScenes: THREE.Object3D[] = [];
  let disposed = false;

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeometries.push(g);
    return g;
  };

  // A. NASHIK RIVERFRONT STEPPED SANDSTONE GHAT BANK (Spanning Ramkund - Panchavati - Tapovan)
  const nashikGhatBank = buildSteppedRiverGhatSection(mats, disposableGeometries, 132);
  nashikGhatBank.position.set(0, 0, -35.8);
  group.add(nashikGhatBank);

  // B. LANDMARK 1 — RAMKUND SACRED KUND & MARATHA TORAN ARCH (`[1.5, 0, -31.5]`)
  const ramkundGroup = new THREE.Group();
  ramkundGroup.position.set(1.5, 0, -31.5);
  group.add(ramkundGroup);

  const kundWallLeft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 1.5, 7.6)), mats.sandstoneStep);
  kundWallLeft.position.set(-7.4, 0.75, -1.8);
  const kundWallRight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 1.5, 7.6)), mats.sandstoneStep);
  kundWallRight.position.set(7.4, 0.75, -1.8);
  const kundWallFront = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16.2, 1.25, 1.35)), mats.sandstone);
  kundWallFront.position.set(0, 0.62, 1.9);
  ramkundGroup.add(kundWallLeft, kundWallRight, kundWallFront);

  // Brass ritual railing along front edge
  const railPostGeo = trackGeo(new THREE.CylinderGeometry(0.04, 0.05, 0.9, 6));
  const railBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(13.6, 0.06, 0.06)), mats.antiqueBrass);
  railBar.position.set(0, 1.62, 1.9);
  ramkundGroup.add(railBar);
  for (let rx = -6; rx <= 6; rx += 2) {
    const rPost = new THREE.Mesh(railPostGeo, mats.antiqueBrass);
    rPost.position.set(rx, 1.25, 1.9);
    ramkundGroup.add(rPost);
  }

  // Paired Sandstone Deepstambh Lamp Towers + Maratha Toran & Chhatri Gateway
  [-8.2, 8.2].forEach((dx) => {
    const deepstambh = buildDeepstambh(mats, disposableGeometries, 5.4);
    deepstambh.position.set(dx, 1.2, 1.6);
    ramkundGroup.add(deepstambh);
  });

  const ramkundToran = buildMarathaToranChhatri(mats, disposableGeometries, true);
  ramkundToran.position.set(0, 4.55, -14.2);
  ramkundGroup.add(ramkundToran);

  // Corner Ghat Chhatri Pavilions along the stone balustrade
  [-36, -12, 12, 36].forEach((cx) => {
    const chhatri = buildMarathaToranChhatri(mats, disposableGeometries, true);
    chhatri.scale.setScalar(0.66);
    chhatri.position.set(cx, 4.55, -48.2);
    group.add(chhatri);
  });

  // C. LANDMARK 2 — PANCHAVATI HERITAGE (Instanced Vatavriksha Banyan Grove; Kalaram & Sita Gufa in ancientStructures)
  const panchavatiGroup = new THREE.Group();
  panchavatiGroup.position.set(-22.0, 4.55, -51.0);
  group.add(panchavatiGroup);

  // Sacred Vatavriksha Banyan Trunks & Branches
  const banyanTrunks = [
    { x: -7.5, z: 2.2, s: 1.0 },
    { x: -11.2, z: -1.5, s: 0.85 },
    { x: 11.4, z: 1.8, s: 0.92 },
  ];
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.45, 0.88, 5.2, 8));
  const branchGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.36, 4.4, 6));
  const leafCardGeo = trackGeo(createCrossedLeafCardGeometry(3.1));

  // Instanced alpha-tested organic leaf cards (zero green spheres!)
  const cardsPerTree = 28;
  const totalLeafCards = banyanTrunks.length * cardsPerTree + 36; // +36 Tapovan trees
  const leafInstanced = new THREE.InstancedMesh(
    leafCardGeo,
    mats.banyanLeafCard,
    totalLeafCards
  );
  const dummy = new THREE.Object3D();
  let leafIdx = 0;

  banyanTrunks.forEach((tr, ti) => {
    const tMesh = new THREE.Mesh(trunkGeo, mats.bark);
    tMesh.position.set(tr.x, 2.5, tr.z);
    panchavatiGroup.add(tMesh);

    for (let b = 0; b < 3; b++) {
      const ang = (b / 3) * Math.PI * 2 + ti;
      const br = new THREE.Mesh(branchGeo, mats.bark);
      br.position.set(tr.x + Math.cos(ang) * 1.4, 4.6, tr.z + Math.sin(ang) * 1.4);
      br.rotation.z = Math.cos(ang) * 0.55;
      br.rotation.x = Math.sin(ang) * 0.55;
      panchavatiGroup.add(br);
    }

    for (let c = 0; c < cardsPerTree; c++) {
      const rAng = (c * 2.3999) + ti;
      const rad = 1.2 + ((c % 7) / 7) * 3.2 * tr.s;
      const ly = 5.4 + ((c % 5) / 5) * 2.4 * tr.s;
      dummy.position.set(
        panchavatiGroup.position.x + tr.x + Math.cos(rAng) * rad,
        panchavatiGroup.position.y + ly,
        panchavatiGroup.position.z + tr.z + Math.sin(rAng) * rad
      );
      dummy.rotation.set(((c % 3) - 1) * 0.25, rAng, ((c % 5) - 2) * 0.14);
      dummy.scale.setScalar((0.85 + ((c % 4) * 0.16)) * tr.s);
      dummy.updateMatrix();
      leafInstanced.setMatrixAt(leafIdx++, dummy.matrix);
    }
  });

  // D. LANDMARK 3 — TAPOVAN SANCTUARY (`[24.5, 0, -34.5]`)
  const tapovanGroup = new THREE.Group();
  tapovanGroup.position.set(24.5, 0, -34.5);
  group.add(tapovanGroup);

  const meditationJetty = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(15.0, 1.4, 8.5)), mats.sandstoneStep);
  meditationJetty.position.set(0, 0.7, -1.0);
  const ashramMandap = buildMarathaToranChhatri(mats, disposableGeometries, true);
  ashramMandap.scale.setScalar(0.84);
  ashramMandap.position.set(0, 1.35, -1.6);
  tapovanGroup.add(meditationJetty, ashramMandap);

  const tapovanTrees = [-6.2, 6.2];
  tapovanTrees.forEach((tx, ti) => {
    const tr = new THREE.Mesh(trunkGeo, mats.bark);
    tr.position.set(tx, 3.4, -3.5);
    tapovanGroup.add(tr);
    for (let c = 0; c < 18; c++) {
      const ang = c * 2.1 + ti;
      const rad = 0.8 + (c % 5) * 0.65;
      dummy.position.set(
        tapovanGroup.position.x + tx + Math.cos(ang) * rad,
        5.8 + (c % 4) * 0.7,
        tapovanGroup.position.z - 3.5 + Math.sin(ang) * rad
      );
      dummy.rotation.set(0.15, ang, 0.1);
      dummy.scale.setScalar(0.8 + (c % 3) * 0.15);
      dummy.updateMatrix();
      leafInstanced.setMatrixAt(leafIdx++, dummy.matrix);
    }
  });
  leafInstanced.instanceMatrix.needsUpdate = true;
  group.add(leafInstanced);

  // E. LANDMARK 4 — SPATIALLY SEPARATED WEST TRIMBAKESHWAR JYOTIRLINGA + KUSHAVARTA KUND + BRAHMAGIRI
  const trimbakSanctuary = new THREE.Group();
  trimbakSanctuary.position.set(-124, 9.6, -98);
  trimbakSanctuary.rotation.y = 0.42;
  group.add(trimbakSanctuary);

  const trimbakTemple = buildHemadpanthiTemple(mats, disposableGeometries, 1.25);
  trimbakSanctuary.add(trimbakTemple);

  // Adjacent Walled Stepped Black-Basalt Kushavarta Kund (`[-112, 9.2, -86]`)
  const kundGroup = new THREE.Group();
  kundGroup.position.set(-112, 9.2, -86);
  kundGroup.rotation.y = 0.25;
  group.add(kundGroup);

  const kundSize = 15.6;
  const kWallNS = trackGeo(new THREE.BoxGeometry(kundSize, 1.65, 1.3));
  const kWallEW = trackGeo(new THREE.BoxGeometry(1.3, 1.65, kundSize));
  const kwN = new THREE.Mesh(kWallNS, mats.basaltCarved);
  kwN.position.set(0, 0.8, -kundSize * 0.5);
  const kwS = new THREE.Mesh(kWallNS, mats.basaltCarved);
  kwS.position.set(0, 0.8, kundSize * 0.5);
  const kwE = new THREE.Mesh(kWallEW, mats.basaltCarved);
  kwE.position.set(kundSize * 0.5, 0.8, 0);
  const kwW = new THREE.Mesh(kWallEW, mats.basaltCarved);
  kwW.position.set(-kundSize * 0.5, 0.8, 0);
  kundGroup.add(kwN, kwS, kwE, kwW);

  // 4 inner concentric descending stone steps around Kushavarta basin
  for (let st = 0; st < 4; st++) {
    const innerSpan = kundSize - 1.6 - st * 1.45;
    const stepH = 0.34;
    const stepY = 0.9 - st * 0.32;
    const stepMat = st % 2 === 0 ? mats.basalt : mats.basaltCarved;
    const barNS = trackGeo(new THREE.BoxGeometry(innerSpan, stepH, 0.72));
    const barEW = trackGeo(new THREE.BoxGeometry(0.72, stepH, innerSpan));
    const sN = new THREE.Mesh(barNS, stepMat);
    sN.position.set(0, stepY, -innerSpan * 0.5 + 0.35);
    const sS = new THREE.Mesh(barNS, stepMat);
    sS.position.set(0, stepY, innerSpan * 0.5 - 0.35);
    const sE = new THREE.Mesh(barEW, stepMat);
    sE.position.set(innerSpan * 0.5 - 0.35, stepY, 0);
    const sW = new THREE.Mesh(barEW, stepMat);
    sW.position.set(-innerSpan * 0.5 + 0.35, stepY, 0);
    kundGroup.add(sN, sS, sE, sW);
  }

  // Carved Stone Gomukh Spout Pavilion on north-west inner edge + corner niches
  const spoutPavilion = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 2.2, 2.0)), mats.basaltCarved);
  spoutPavilion.position.set(0, 1.55, -kundSize * 0.5 + 0.45);
  kundGroup.add(spoutPavilion);

  // Live sunlit spring water shader inside Kushavarta Kund basin
  const kushavartaWaterUniforms = {
    uTime: { value: 0 },
    uWaterDeep: { value: new THREE.Color("#1B6B82") },
    uWaterHorizon: { value: new THREE.Color("#6AB7D1") },
    uSunColor: { value: new THREE.Color("#FFF2D2") },
    uSunDirection: { value: new THREE.Vector3(0.35, 0.45, -0.82) },
  };
  const kushWaterMat = new THREE.ShaderMaterial({
    uniforms: kushavartaWaterUniforms,
    vertexShader: KUSHAVARTA_WATER_VERT,
    fragmentShader: KUSHAVARTA_WATER_FRAG,
    transparent: true,
  });
  disposableMaterials.push(kushWaterMat);
  const kushWaterGeo = trackGeo(new THREE.PlaneGeometry(9.6, 9.6));
  kushWaterGeo.rotateX(-Math.PI / 2);
  const kushWaterMesh = new THREE.Mesh(kushWaterGeo, kushWaterMat);
  kushWaterMesh.position.set(0, 0.15, 0);
  kundGroup.add(kushWaterMesh);

  // Optional progressive Kalaram .glb mount anchor aligned with ancientStructures.ts
  const kalaramOptionalMount = new THREE.Group();
  kalaramOptionalMount.position.set(-13.5, 4.2, -52.0);
  group.add(kalaramOptionalMount);

  // F. OPTIONAL GLTFLoader + DRACOLoader PROGRESSIVE UPGRADE HOOK (`/public/models/{name}.glb`)
  let dracoLoader: DRACOLoader | null = null;
  if (availableModels.length > 0) {
    dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath("/draco/");
    const gltfLoader = new GLTFLoader();
    gltfLoader.setDRACOLoader(dracoLoader);

    const mountMap: Record<
      OptionalModelKey,
      { target: THREE.Group; desiredHeight: number }
    > = {
      ramkund: { target: ramkundGroup, desiredHeight: 11.0 },
      kalaram: { target: kalaramOptionalMount, desiredHeight: 14.5 },
      trimbakeshwar: { target: trimbakTemple, desiredHeight: 21.0 },
    };

    availableModels.forEach((modelKey) => {
      const slot = mountMap[modelKey];
      gltfLoader.load(
        `/models/${modelKey}.glb`,
        (gltf) => {
          if (disposed) return;
          const modelScene = gltf.scene;
          const box = new THREE.Box3().setFromObject(modelScene);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);

          const scaleFactor =
            size.y > 0.05 ? slot.desiredHeight / size.y : 1.0;
          modelScene.scale.setScalar(scaleFactor);
          modelScene.position.set(
            -center.x * scaleFactor,
            -box.min.y * scaleFactor,
            -center.z * scaleFactor
          );

          // Swap out procedural children gracefully while keeping anchor alignment
          slot.target.children.forEach((child) => {
            child.visible = false;
          });
          slot.target.add(modelScene);
          loadedGltfScenes.push(modelScene);
        },
        undefined,
        () => {
          // Graceful silent retention of procedural architecture on load failure
        }
      );
    });
  }

  return {
    group,
    kushavartaWaterUniforms,
    update: (elapsed, atmo, sunDir) => {
      kushavartaWaterUniforms.uTime.value = elapsed;
      kushavartaWaterUniforms.uWaterDeep.value.set(atmo.waterDeep);
      kushavartaWaterUniforms.uWaterHorizon.value.set(atmo.waterHorizon);
      kushavartaWaterUniforms.uSunColor.value.set(atmo.sunColor);
      kushavartaWaterUniforms.uSunDirection.value.copy(sunDir);
    },
    dispose: () => {
      disposed = true;
      dracoLoader?.dispose();
      disposableGeometries.forEach((g) => g.dispose());
      disposableMaterials.forEach((m) => m.dispose());
      loadedGltfScenes.forEach((obj) => {
        obj.traverse((node) => {
          if (node instanceof THREE.Mesh) {
            node.geometry.dispose();
            const matsList = Array.isArray(node.material)
              ? node.material
              : [node.material];
            matsList.forEach((m) => m?.dispose());
          }
        });
      });
    },
  };
}
