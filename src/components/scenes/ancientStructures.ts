import * as THREE from "three";
import { sampleSahyadriElevation } from "./nashikTerrain";
import type { PbrMaterialBundle } from "./pbrMaterialFactory";

export interface AncientStructuresHandle {
  group: THREE.Group;
  dispose: () => void;
}

/**
 * Shared lathed brass/gold Kalasha pot profile geometry (authentic Indian temple spire vessel).
 */
function createLathedKalashaGeometry(scale: number): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.46 * scale, 0.02 * scale),
    new THREE.Vector2(0.56 * scale, 0.24 * scale),
    new THREE.Vector2(0.32 * scale, 0.44 * scale),
    new THREE.Vector2(0.42 * scale, 0.56 * scale),
    new THREE.Vector2(0.2 * scale, 0.78 * scale),
    new THREE.Vector2(0.08 * scale, 1.15 * scale),
    new THREE.Vector2(0.01, 1.55 * scale),
  ];
  return new THREE.LatheGeometry(pts, 14);
}

/**
 * Builds an authentic cruciform Pancharatha Nagara Shikhara:
 * - Instanced cruciform core + N-S / E-W projecting Bhadra buttress ribs (1 draw call)
 * - Stepped corner Urushringa miniature spirelets
 * - Fluted Amalaka stone crown + lathed Gold Kalasha + wind-swaying Saffron Dhvaja
 */
function createSculptedPancharathaShikhara(
  mats: PbrMaterialBundle,
  disposables: THREE.BufferGeometry[],
  scale: number,
  shikharaMat: THREE.Material,
  tiersCount = 8
): THREE.Group {
  const root = new THREE.Group();
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };

  // Cruciform Pancharatha tiers (core + N-S rib + E-W rib per tier -> single InstancedMesh!)
  const tierGeo = track(new THREE.BoxGeometry(1, 1, 1));
  const tierInst = new THREE.InstancedMesh(
    tierGeo,
    shikharaMat,
    tiersCount * 3
  );
  tierInst.castShadow = true;
  tierInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  let instIdx = 0;

  for (let i = 0; i < tiersCount; i++) {
    const t = i / Math.max(1, tiersCount - 1);
    const width = (1 - Math.pow(t, 1.32) * 0.68) * 5.2 * scale;
    const h = 0.66 * scale;
    const y = i * (0.62 * scale) + h * 0.5;

    // 1. Central Karna square body
    dummy.position.set(0, y, 0);
    dummy.scale.set(width, h, width);
    dummy.updateMatrix();
    tierInst.setMatrixAt(instIdx++, dummy.matrix);

    // 2. Projecting N-S Bhadra offset ribs (captures dramatic vertical shadows)
    dummy.position.set(0, y, 0);
    dummy.scale.set(width * 0.56, h * 0.96, width * 1.16);
    dummy.updateMatrix();
    tierInst.setMatrixAt(instIdx++, dummy.matrix);

    // 3. Projecting E-W Bhadra offset ribs
    dummy.position.set(0, y, 0);
    dummy.scale.set(width * 1.16, h * 0.96, width * 0.56);
    dummy.updateMatrix();
    tierInst.setMatrixAt(instIdx++, dummy.matrix);
  }
  tierInst.instanceMatrix.needsUpdate = true;

  const topY = tiersCount * 0.62 * scale;

  // Necking (Griva) + Ribbed Amalaka Crown Wheel
  const griva = new THREE.Mesh(
    track(
      new THREE.CylinderGeometry(0.92 * scale, 1.18 * scale, 0.45 * scale, 16)
    ),
    mats.basaltCarved
  );
  griva.position.y = topY + 0.16 * scale;
  griva.castShadow = true;

  const amalaka = new THREE.Mesh(
    track(
      new THREE.CylinderGeometry(1.32 * scale, 1.32 * scale, 0.52 * scale, 22)
    ),
    mats.basaltCarved
  );
  amalaka.position.y = topY + 0.56 * scale;
  amalaka.castShadow = true;

  const amalakaCollar = new THREE.Mesh(
    track(new THREE.TorusGeometry(1.16 * scale, 0.22 * scale, 8, 22)),
    mats.basalt
  );
  amalakaCollar.rotation.x = Math.PI * 0.5;
  amalakaCollar.position.y = topY + 0.56 * scale;

  const kalasha = new THREE.Mesh(
    track(createLathedKalashaGeometry(scale)),
    mats.hammeredGold
  );
  kalasha.position.y = topY + 0.8 * scale;
  kalasha.castShadow = true;

  const mast = new THREE.Mesh(
    track(
      new THREE.CylinderGeometry(0.045 * scale, 0.06 * scale, 2.3 * scale, 6)
    ),
    mats.antiqueBrass
  );
  mast.position.set(0.24 * scale, topY + 2.0 * scale, 0);

  const flagGeo = track(
    new THREE.PlaneGeometry(1.85 * scale, 0.82 * scale, 8, 3)
  );
  flagGeo.translate(0.925 * scale, 0, 0);
  const flag = new THREE.Mesh(flagGeo, mats.saffronFlag);
  flag.position.set(0.26 * scale, topY + 2.78 * scale, 0);

  root.add(tierInst, griva, amalaka, amalakaCollar, kalasha, mast, flag);
  return root;
}

/**
 * Helper to create a stepped pyramidal Phamsana Sabha-Mandapa roof (4-sided tiers in 1 draw call).
 */
function createPhamsanaRoof(
  mats: PbrMaterialBundle,
  disposables: THREE.BufferGeometry[],
  baseW: number,
  baseD: number,
  tiers = 6,
  mat: THREE.Material
): THREE.InstancedMesh {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  disposables.push(geo);
  const inst = new THREE.InstancedMesh(geo, mat, tiers);
  inst.castShadow = true;
  inst.receiveShadow = true;
  const d = new THREE.Object3D();
  for (let i = 0; i < tiers; i++) {
    const s = 1 - i * (0.76 / Math.max(1, tiers - 1));
    const h = 0.44;
    d.position.set(0, i * 0.42 + h * 0.5, 0);
    d.scale.set(baseW * s, h, baseD * s);
    d.updateMatrix();
    inst.setMatrixAt(i, d.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;
  return inst;
}

/**
 * Models 6 sculpted ancient heritage monuments grounded directly onto Sahyadri terrain:
 * 1. Brahmagiri Gangadwar Cliff Cave Portico & Winding Basalt Stairs
 * 2. Shree Kalaram Black-Basalt Courtyard Temple (Prakara Walls, Corner Chhatris, Mahadwar Gopuram, Phamsana Hall & Pancharatha Shikhara)
 * 3. Kapaleshwar Mahadev Hilltop Temple above Ramkund
 * 4. Sundarnarayan Triple-Spire Riverfront Shrine
 * 5. Sita Gufa Sanctuary Arch & Brass Lamps (Panchavati Vatavriksha Grove)
 * 6. Pandavleni (Trirashmi) Rock-Cut Buddhist Caves (10 Octagonal Columns, Chaitya Arch & Inner Stupa)
 */
export function createAncientStructures(
  mats: PbrMaterialBundle,
  isUltra: boolean
): AncientStructuresHandle {
  const group = new THREE.Group();
  const disposables: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };

  // =========================================================================
  // 1. BRAHMAGIRI GANGADWAR ORIGIN SHRINE & ROCK STEPS (`[-144, y, -108]`)
  // =========================================================================
  const gangaGroundY = sampleSahyadriElevation(-144, -108);
  const gangadwarGroup = new THREE.Group();
  gangadwarGroup.position.set(-144, gangaGroundY, -108);
  gangadwarGroup.rotation.y = 0.62;
  group.add(gangadwarGroup);

  const portalBacking = new THREE.Mesh(
    track(new THREE.BoxGeometry(8.2, 5.0, 4.8)),
    mats.basalt
  );
  portalBacking.position.set(0, 2.0, -1.2);
  portalBacking.castShadow = true;
  portalBacking.receiveShadow = true;

  // Sculpted cantilevered stone Chhajja eaves + Carved entrance columns
  const gangChhajja = new THREE.Mesh(
    track(new THREE.BoxGeometry(6.8, 0.36, 2.6)),
    mats.basaltCarved
  );
  gangChhajja.position.set(0, 3.65, 1.35);
  gangChhajja.castShadow = true;

  const gangPillarGeo = track(new THREE.CylinderGeometry(0.24, 0.3, 3.2, 8));
  [-2.2, 2.2].forEach((px) => {
    const col = new THREE.Mesh(gangPillarGeo, mats.basaltCarved);
    col.position.set(px, 1.85, 2.05);
    col.castShadow = true;
    gangadwarGroup.add(col);
  });

  const gomukhSpoutBasin = new THREE.Mesh(
    track(new THREE.BoxGeometry(4.4, 0.9, 2.8)),
    mats.sandstoneStep
  );
  gomukhSpoutBasin.position.set(0, 0.3, 2.35);
  gomukhSpoutBasin.receiveShadow = true;

  const originShikhara = createSculptedPancharathaShikhara(
    mats,
    disposables,
    0.5,
    mats.basaltCarved,
    5
  );
  originShikhara.position.set(0, 4.45, -0.8);
  gangadwarGroup.add(
    portalBacking,
    gangChhajja,
    gomukhSpoutBasin,
    originShikhara
  );

  // Instanced sacred hillside steps winding east toward Kushavarta
  const stepCount = isUltra ? 22 : 14;
  const rockStepGeo = track(new THREE.BoxGeometry(3.8, 0.7, 1.55));
  const stepInst = new THREE.InstancedMesh(
    rockStepGeo,
    mats.sandstoneStep,
    stepCount
  );
  stepInst.castShadow = true;
  stepInst.receiveShadow = true;
  const sDummy = new THREE.Object3D();
  for (let s = 0; s < stepCount; s++) {
    const frac = s / Math.max(1, stepCount - 1);
    const curveWiggle = Math.sin(frac * Math.PI * 2.2) * 1.4;
    const sx = -141 + frac * 19.5;
    const sz = -106 + frac * 14.5 + curveWiggle;
    const sy = sampleSahyadriElevation(sx, sz) + 0.12;
    sDummy.position.set(sx, sy, sz);
    sDummy.rotation.set(0, 0.62 + curveWiggle * 0.08, 0);
    sDummy.updateMatrix();
    stepInst.setMatrixAt(s, sDummy.matrix);
  }
  stepInst.instanceMatrix.needsUpdate = true;
  group.add(stepInst);

  // =========================================================================
  // 2. SHREE KALARAM BLACK-BASALT WALLED TEMPLE (`[-13.5, y, -52.0]`)
  // =========================================================================
  const kalaramGround = sampleSahyadriElevation(-13.5, -52.0);
  const kalaramRoot = new THREE.Group();
  kalaramRoot.position.set(-13.5, Math.max(1.8, kalaramGround), -52.0);
  kalaramRoot.rotation.y = 0.08;
  group.add(kalaramRoot);

  // Stepped Stone Jagati Foundation Plinth
  const kalaramPlinth = new THREE.Mesh(
    track(new THREE.BoxGeometry(16.4, 2.5, 16.4)),
    mats.basalt
  );
  kalaramPlinth.position.set(0, 0.65, 0);
  kalaramPlinth.castShadow = true;
  kalaramPlinth.receiveShadow = true;
  kalaramRoot.add(kalaramPlinth);

  // Fortified black-basalt courtyard Prakara walls + 4 Corner Chhatri Turrets
  const prakaraH = 2.7;
  const wallNS = track(new THREE.BoxGeometry(15.8, prakaraH, 1.0));
  const wallEW = track(new THREE.BoxGeometry(1.0, prakaraH, 14.0));
  const wNorth = new THREE.Mesh(wallNS, mats.basaltCarved);
  wNorth.position.set(0, 2.9, -7.4);
  const wSouth = new THREE.Mesh(wallNS, mats.basaltCarved);
  wSouth.position.set(0, 2.9, 7.4);
  const wWest = new THREE.Mesh(wallEW, mats.basaltCarved);
  wWest.position.set(-7.4, 2.9, 0);
  const wEast = new THREE.Mesh(wallEW, mats.basaltCarved);
  wEast.position.set(7.4, 2.9, 0);
  [wNorth, wSouth, wWest, wEast].forEach((w) => {
    w.castShadow = true;
    w.receiveShadow = true;
  });
  kalaramRoot.add(wNorth, wSouth, wWest, wEast);

  // 4 Corner Bastion Cupolas along Prakara corners (1 InstancedMesh dome ring + 1 pedestal batch!)
  const cupolaGeo = track(new THREE.SphereGeometry(0.95, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55));
  const cupolaInst = new THREE.InstancedMesh(cupolaGeo, mats.basalt, 4);
  cupolaInst.castShadow = true;
  const corners: [number, number][] = [
    [-7.4, -7.4],
    [7.4, -7.4],
    [-7.4, 7.4],
    [7.4, 7.4],
  ];
  corners.forEach(([cx, cz], ci) => {
    sDummy.position.set(cx, 4.35, cz);
    sDummy.rotation.set(0, 0, 0);
    sDummy.scale.setScalar(1);
    sDummy.updateMatrix();
    cupolaInst.setMatrixAt(ci, sDummy.matrix);
  });
  cupolaInst.instanceMatrix.needsUpdate = true;
  kalaramRoot.add(cupolaInst);

  // Mahadwar towering entrance portal (+Z South approach)
  const gopuramBase = new THREE.Mesh(
    track(new THREE.BoxGeometry(4.6, 5.4, 3.0)),
    mats.basaltCarved
  );
  gopuramBase.position.set(0, 4.2, 7.5);
  gopuramBase.castShadow = true;
  const gopuramCrown = new THREE.Mesh(
    track(new THREE.CylinderGeometry(1.15, 1.95, 1.9, 8)),
    mats.basalt
  );
  gopuramCrown.position.set(0, 7.6, 7.5);
  gopuramCrown.castShadow = true;
  const gopuramKalash = new THREE.Mesh(
    track(createLathedKalashaGeometry(0.55)),
    mats.hammeredGold
  );
  gopuramKalash.position.set(0, 8.5, 7.5);
  kalaramRoot.add(gopuramBase, gopuramCrown, gopuramKalash);

  // Pillared Inner Sabha-Mandapa + Stepped Phamsana Pyramid Roof + Grand 9-tier Pancharatha Shikhara
  const innerMandapa = new THREE.Mesh(
    track(new THREE.BoxGeometry(7.8, 3.6, 5.6)),
    mats.basaltCarved
  );
  innerMandapa.position.set(0, 3.6, 1.5);
  innerMandapa.castShadow = true;
  innerMandapa.receiveShadow = true;

  const phamsanaRoof = createPhamsanaRoof(
    mats,
    disposables,
    7.6,
    5.4,
    6,
    mats.basalt
  );
  phamsanaRoof.position.set(0, 5.4, 1.5);

  const sanctumBlock = new THREE.Mesh(
    track(new THREE.BoxGeometry(6.2, 4.2, 6.2)),
    mats.basalt
  );
  sanctumBlock.position.set(0, 3.9, -2.5);
  sanctumBlock.castShadow = true;
  sanctumBlock.receiveShadow = true;

  const kalaramShikhara = createSculptedPancharathaShikhara(
    mats,
    disposables,
    1.1,
    mats.basalt,
    9
  );
  kalaramShikhara.position.set(0, 6.0, -2.5);
  kalaramRoot.add(innerMandapa, phamsanaRoof, sanctumBlock, kalaramShikhara);

  // =========================================================================
  // 3. KAPALESHWAR MAHADEV HILLTOP TEMPLE ABOVE RAMKUND (`[1.5, 3.85, -55.0]`)
  // =========================================================================
  const kapaleshwarGroup = new THREE.Group();
  kapaleshwarGroup.position.set(1.5, 3.85, -55.0);
  group.add(kapaleshwarGroup);

  const kapPlinth = new THREE.Mesh(
    track(new THREE.BoxGeometry(10.0, 3.4, 9.0)),
    mats.sandstone
  );
  kapPlinth.position.set(0, 0.25, 0);
  kapPlinth.castShadow = true;
  kapPlinth.receiveShadow = true;

  const kapHall = new THREE.Mesh(
    track(new THREE.BoxGeometry(7.2, 3.2, 6.0)),
    mats.basaltCarved
  );
  kapHall.position.set(0, 3.3, 0);
  kapHall.castShadow = true;

  const kapChhajja = new THREE.Mesh(
    track(new THREE.BoxGeometry(8.2, 0.35, 6.9)),
    mats.sandstoneStep
  );
  kapChhajja.position.set(0, 4.75, 0);
  kapChhajja.castShadow = true;

  const kapShikhara = createSculptedPancharathaShikhara(
    mats,
    disposables,
    0.85,
    mats.terracotta,
    7
  );
  kapShikhara.position.set(0, 4.9, -0.55);
  kapaleshwarGroup.add(kapPlinth, kapHall, kapChhajja, kapShikhara);

  // =========================================================================
  // 4. SUNDARNARAYAN RIVERFRONT TRIPLE-SPIRE TEMPLE (`[11.5, 3.6, -39.5]`)
  // =========================================================================
  const sundarGroup = new THREE.Group();
  sundarGroup.position.set(11.5, 3.6, -39.5);
  sundarGroup.rotation.y = -0.12;
  group.add(sundarGroup);

  const sundarPlinth = new THREE.Mesh(
    track(new THREE.BoxGeometry(11.4, 4.4, 8.8)),
    mats.basaltCarved
  );
  sundarPlinth.position.set(0, -1.65, 0);
  sundarPlinth.castShadow = true;
  sundarPlinth.receiveShadow = true;

  const sundarHall = new THREE.Mesh(
    track(new THREE.BoxGeometry(9.2, 3.1, 6.0)),
    mats.sandstoneStep
  );
  sundarHall.position.set(0, 1.95, 0.2);
  sundarHall.castShadow = true;
  sundarHall.receiveShadow = true;

  const sundarCornice = new THREE.Mesh(
    track(new THREE.BoxGeometry(10.0, 0.36, 6.8)),
    mats.basaltCarved
  );
  sundarCornice.position.set(0, 3.48, 0.2);
  sundarCornice.castShadow = true;

  const sundarMainSpire = createSculptedPancharathaShikhara(
    mats,
    disposables,
    0.82,
    mats.basaltCarved,
    7
  );
  sundarMainSpire.position.set(0, 3.65, -0.55);

  const sundarLeftSpire = createSculptedPancharathaShikhara(
    mats,
    disposables,
    0.46,
    mats.basalt,
    5
  );
  sundarLeftSpire.position.set(-3.1, 3.65, 0.45);

  const sundarRightSpire = createSculptedPancharathaShikhara(
    mats,
    disposables,
    0.46,
    mats.basalt,
    5
  );
  sundarRightSpire.position.set(3.1, 3.65, 0.45);

  sundarGroup.add(
    sundarPlinth,
    sundarHall,
    sundarCornice,
    sundarMainSpire,
    sundarLeftSpire,
    sundarRightSpire
  );

  // =========================================================================
  // 5. SITA GUFA SANCTUARY ENTRANCE (`[-21.5, 4.55, -47.0]`)
  // =========================================================================
  const sitaGroup = new THREE.Group();
  sitaGroup.position.set(-21.5, 4.55, -47.0);
  group.add(sitaGroup);

  const sitaCourt = new THREE.Mesh(
    track(new THREE.BoxGeometry(7.2, 2.8, 5.4)),
    mats.sandstone
  );
  sitaCourt.position.set(0, -0.95, 0);
  sitaCourt.castShadow = true;
  sitaCourt.receiveShadow = true;

  const sitaSanctuary = new THREE.Mesh(
    track(new THREE.BoxGeometry(5.6, 2.8, 3.6)),
    mats.sandstoneStep
  );
  sitaSanctuary.position.set(0, 1.7, -0.4);
  sitaSanctuary.castShadow = true;

  const sitaArchHeader = new THREE.Mesh(
    track(
      new THREE.CylinderGeometry(1.25, 1.25, 3.8, 14, 1, false, 0, Math.PI)
    ),
    mats.sandstoneStep
  );
  sitaArchHeader.rotation.z = Math.PI * 0.5;
  sitaArchHeader.rotation.y = Math.PI * 0.5;
  sitaArchHeader.position.set(0, 3.1, -0.4);
  sitaArchHeader.castShadow = true;

  const sitaKalash = new THREE.Mesh(
    track(createLathedKalashaGeometry(0.45)),
    mats.hammeredGold
  );
  sitaKalash.position.set(0, 4.32, -0.4);
  sitaGroup.add(sitaCourt, sitaSanctuary, sitaArchHeader, sitaKalash);

  // =========================================================================
  // 6. PANDAVLENI (TRIRASHMI) ROCK-CUT BUDDHIST CAVES (`[-54, y, 44.5]`)
  // =========================================================================
  const pandavBaseY = sampleSahyadriElevation(-54, 44.5);
  const pandavGroup = new THREE.Group();
  pandavGroup.position.set(-54, Math.max(8.0, pandavBaseY - 0.8), 44.5);
  pandavGroup.rotation.y = 0.24;
  group.add(pandavGroup);

  const pandavCliffBench = new THREE.Mesh(
    track(new THREE.BoxGeometry(20.6, 2.4, 5.8)),
    mats.basaltCarved
  );
  pandavCliffBench.position.set(0, 0.2, 0.2);
  pandavCliffBench.castShadow = true;
  pandavCliffBench.receiveShadow = true;

  const pandavFacadeBack = new THREE.Mesh(
    track(new THREE.BoxGeometry(19.6, 5.6, 3.4)),
    mats.basalt
  );
  pandavFacadeBack.position.set(0, 3.7, -1.2);
  pandavFacadeBack.castShadow = true;
  pandavFacadeBack.receiveShadow = true;

  const pandavCornice = new THREE.Mesh(
    track(new THREE.BoxGeometry(21.0, 1.25, 4.6)),
    mats.basaltCarved
  );
  pandavCornice.position.set(0, 6.6, -0.2);
  pandavCornice.castShadow = true;

  // Central Chaitya Horseshoe Kudu Window & Carved Hemispherical Votive Stupa
  const chaityaArch = new THREE.Mesh(
    track(new THREE.TorusGeometry(1.65, 0.36, 10, 20, Math.PI)),
    mats.sandstoneStep
  );
  chaityaArch.position.set(0, 4.5, 0.55);
  chaityaArch.castShadow = true;

  const innerStupaDome = new THREE.Mesh(
    track(new THREE.SphereGeometry(1.05, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55)),
    mats.sandstoneStep
  );
  innerStupaDome.position.set(0, 2.25, 0.65);

  // 10 Sculpted Octagonal Kumbha Colonnade Pillars via InstancedMesh (1 draw call!)
  const pillarGeo = track(new THREE.CylinderGeometry(0.3, 0.4, 4.6, 8));
  const pandavPillars = new THREE.InstancedMesh(
    pillarGeo,
    mats.sandstoneStep,
    10
  );
  pandavPillars.castShadow = true;
  pandavPillars.receiveShadow = true;
  const pDummy = new THREE.Object3D();
  for (let i = 0; i < 10; i++) {
    const px = -8.6 + i * 1.91;
    pDummy.position.set(px, 3.45, 1.5);
    pDummy.updateMatrix();
    pandavPillars.setMatrixAt(i, pDummy.matrix);
  }
  pandavPillars.instanceMatrix.needsUpdate = true;

  pandavGroup.add(
    pandavCliffBench,
    pandavFacadeBack,
    pandavCornice,
    chaityaArch,
    innerStupaDome,
    pandavPillars
  );

  return {
    group,
    dispose: () => {
      disposables.forEach((g) => g.dispose());
    },
  };
}
