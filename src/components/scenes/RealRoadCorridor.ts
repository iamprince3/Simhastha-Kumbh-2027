import * as THREE from "three";
import type { PbrMaterialBundle } from "./pbrMaterialFactory";

export const ROAD_MILESTONE_IDS = [
  "ramkund-0km",
  "trimbak-naka-3km",
  "mahiravni-10km",
  "anjaneri-20km",
  "trimbakeshwar-28km",
] as const;

export type RoadMilestoneId = (typeof ROAD_MILESTONE_IDS)[number];

export interface RoadMilestoneSpec {
  id: RoadMilestoneId;
  progress: number;
  km: number;
  position: readonly [number, number, number];
}

export const ROAD_MILESTONES: readonly RoadMilestoneSpec[] = [
  {
    id: "ramkund-0km",
    progress: 0.0,
    km: 0.0,
    position: [-2, 5.2, -52.5],
  },
  {
    id: "trimbak-naka-3km",
    progress: 0.16,
    km: 3.0,
    position: [-26, 5.8, -58.5],
  },
  {
    id: "mahiravni-10km",
    progress: 0.42,
    km: 10.0,
    position: [-54, 7.0, -68.0],
  },
  {
    id: "anjaneri-20km",
    progress: 0.72,
    km: 20.0,
    position: [-82, 8.3, -78.0],
  },
  {
    id: "trimbakeshwar-28km",
    progress: 1.0,
    km: 29.0,
    position: [-106, 9.4, -85.5],
  },
] as const;

export const GOOGLE_MAPS_TRIMBAK_URL =
  "https://www.google.com/maps/dir/Ramkund+Nashik/Trimbakeshwar+Temple";

export interface RealRoadCorridorHandle {
  group: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  getMilestoneWorldPos: (id: RoadMilestoneId, out: THREE.Vector3) => THREE.Vector3;
  sampleDronePose: (
    progress01: number,
    isMobile: boolean,
    elapsed: number,
    outPos: THREE.Vector3,
    outLookAt: THREE.Vector3
  ) => void;
  update: (dt: number, elapsed: number, tourHighlighted: boolean) => void;
  dispose: () => void;
}

/**
 * Extrudes a flat ribbon mesh along a horizontal-up CatmullRomCurve3.
 */
function buildRoadRibbonGeometry(
  curve: THREE.CatmullRomCurve3,
  segments: number,
  halfWidth: number,
  yOffset: number
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const right = new THREE.Vector3();
  const worldUp = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    curve.getPointAt(t, pt);
    curve.getTangentAt(t, tangent).normalize();
    right.crossVectors(tangent, worldUp).normalize();

    const lx = pt.x - right.x * halfWidth;
    const lz = pt.z - right.z * halfWidth;
    const rx = pt.x + right.x * halfWidth;
    const rz = pt.z + right.z * halfWidth;

    positions.push(lx, pt.y + yOffset, lz);
    positions.push(rx, pt.y + yOffset, rz);
    normals.push(0, 1, 0, 0, 1, 0);
    uvs.push(0, t, 1, t);

    if (i < segments) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Extrudes sculpted green Sahyadri valley embankment sloping away cleanly under the highway.
 */
function buildRoadEmbankmentGeometry(
  curve: THREE.CatmullRomCurve3,
  segments: number
): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const right = new THREE.Vector3();
  const worldUp = new THREE.Vector3(0, 1, 0);

  const offsets = [
    { d: -16.0, dy: -2.4, col: [0.42, 0.54, 0.32] },
    { d: -4.2, dy: -0.25, col: [0.49, 0.56, 0.36] },
    { d: 4.2, dy: -0.25, col: [0.49, 0.56, 0.36] },
    { d: 14.5, dy: -2.8, col: [0.4, 0.5, 0.3] },
  ];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    curve.getPointAt(t, pt);
    curve.getTangentAt(t, tangent).normalize();
    right.crossVectors(tangent, worldUp).normalize();

    offsets.forEach((o, oi) => {
      const undulate =
        oi === 0 || oi === 3 ? Math.sin(i * 0.65 + oi) * 0.65 : 0;
      positions.push(
        pt.x + right.x * o.d,
        pt.y + o.dy + undulate,
        pt.z + right.z * o.d
      );
      colors.push(o.col[0], o.col[1], o.col[2]);
    });

    if (i < segments) {
      const rowA = i * 4;
      const rowB = (i + 1) * 4;
      for (let c = 0; c < 3; c++) {
        indices.push(
          rowA + c,
          rowA + c + 1,
          rowB + c,
          rowA + c + 1,
          rowB + c + 1,
          rowB + c
        );
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createRealRoadCorridor(
  mats: PbrMaterialBundle,
  isUltra: boolean
): RealRoadCorridorHandle {
  const group = new THREE.Group();
  const disposableGeometries: THREE.BufferGeometry[] = [];
  const disposableMaterials: THREE.Material[] = [];

  const curvePts = ROAD_MILESTONES.map(
    (m) => new THREE.Vector3(m.position[0], m.position[1], m.position[2])
  );
  // Subtle natural bend at Satpur & Anjaneri foothills
  curvePts.splice(
    2,
    0,
    new THREE.Vector3(-40, 6.4, -62.5)
  );
  const curve = new THREE.CatmullRomCurve3(curvePts);

  const roadSegs = isUltra ? 96 : 56;
  const roadGeo = buildRoadRibbonGeometry(curve, roadSegs, 2.35, 0.08);
  const kerbGeo = buildRoadRibbonGeometry(curve, roadSegs, 2.7, 0.03);
  const terrainGeo = buildRoadEmbankmentGeometry(curve, roadSegs);
  disposableGeometries.push(roadGeo, kerbGeo, terrainGeo);

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.02,
  });
  disposableMaterials.push(terrainMat);

  const roadMesh = new THREE.Mesh(roadGeo, mats.asphaltRoad);
  const kerbMesh = new THREE.Mesh(kerbGeo, mats.kerbStone);
  const embankmentMesh = new THREE.Mesh(terrainGeo, terrainMat);
  group.add(embankmentMesh, kerbMesh, roadMesh);

  // Junction Circle Island at Stop 2 (Trimbak Naka / CBS Junction)
  const juncSpec = ROAD_MILESTONES[1];
  const islandGeo = new THREE.CylinderGeometry(2.1, 2.35, 0.32, 16);
  const islandRingGeo = new THREE.CylinderGeometry(3.6, 3.6, 0.09, 20);
  disposableGeometries.push(islandGeo, islandRingGeo);
  const juncRing = new THREE.Mesh(islandRingGeo, mats.asphaltRoad);
  juncRing.position.set(juncSpec.position[0], juncSpec.position[1] + 0.05, juncSpec.position[2]);
  const juncIsland = new THREE.Mesh(islandGeo, mats.sandstoneStep);
  juncIsland.position.set(juncSpec.position[0], juncSpec.position[1] + 0.18, juncSpec.position[2]);
  group.add(juncRing, juncIsland);

  // Instanced Roadside Shade Trees (Trunks + Organic Alpha-Tested Leaf Cards)
  const roadsideTreeCount = isUltra ? 26 : 14;
  const treeTrunkGeo = new THREE.CylinderGeometry(0.16, 0.28, 2.4, 6);
  const treeLeafGeo = new THREE.PlaneGeometry(2.8, 2.4);
  disposableGeometries.push(treeTrunkGeo, treeLeafGeo);

  const trunksInstanced = new THREE.InstancedMesh(
    treeTrunkGeo,
    mats.bark,
    roadsideTreeCount
  );
  const canopiesInstanced = new THREE.InstancedMesh(
    treeLeafGeo,
    mats.banyanLeafCard,
    roadsideTreeCount * 2
  );

  const pt = new THREE.Vector3();
  const tang = new THREE.Vector3();
  const right = new THREE.Vector3();
  const worldUp = new THREE.Vector3(0, 1, 0);
  const dummy = new THREE.Object3D();

  for (let i = 0; i < roadsideTreeCount; i++) {
    const t = 0.06 + (i / (roadsideTreeCount - 1)) * 0.88;
    curve.getPointAt(t, pt);
    curve.getTangentAt(t, tang).normalize();
    right.crossVectors(tang, worldUp).normalize();

    const side = i % 2 === 0 ? 1 : -1;
    const distOut = 4.6 + ((i * 17) % 10) * 0.15;
    const tx = pt.x + right.x * side * distOut;
    const ty = pt.y - 0.15;
    const tz = pt.z + right.z * side * distOut;

    dummy.position.set(tx, ty + 1.15, tz);
    dummy.rotation.set(0, i * 1.1, 0);
    dummy.scale.setScalar(0.9 + ((i % 4) * 0.12));
    dummy.updateMatrix();
    trunksInstanced.setMatrixAt(i, dummy.matrix);

    // Crossed pair of organic leaf cluster cards per roadside tree
    dummy.position.set(tx, ty + 2.85, tz);
    dummy.rotation.set(0.1, i * 0.8, 0);
    dummy.scale.setScalar(1.0 + ((i % 3) * 0.18));
    dummy.updateMatrix();
    canopiesInstanced.setMatrixAt(i * 2, dummy.matrix);

    dummy.rotation.set(0.1, i * 0.8 + Math.PI / 2, 0);
    dummy.updateMatrix();
    canopiesInstanced.setMatrixAt(i * 2 + 1, dummy.matrix);
  }
  trunksInstanced.instanceMatrix.needsUpdate = true;
  canopiesInstanced.instanceMatrix.needsUpdate = true;
  group.add(trunksInstanced, canopiesInstanced);

  // 5 Clickable Sculpted Sandstone & Brass Milestone Signboard Pillars
  const postGeo = new THREE.CylinderGeometry(0.12, 0.16, 2.3, 8);
  const boardGeo = new THREE.BoxGeometry(1.6, 0.85, 0.16);
  const orbGeo = new THREE.OctahedronGeometry(0.26, 0);
  disposableGeometries.push(postGeo, boardGeo, orbGeo);

  const milestoneOrbs: THREE.Mesh[] = [];
  const milestoneOrbMat = new THREE.MeshStandardMaterial({
    color: "#F59E0B",
    emissive: "#D97706",
    emissiveIntensity: 0.75,
    roughness: 0.25,
    metalness: 0.65,
  });
  disposableMaterials.push(milestoneOrbMat);

  ROAD_MILESTONES.forEach((m, idx) => {
    const t = m.progress;
    curve.getPointAt(t, pt);
    curve.getTangentAt(t, tang).normalize();
    right.crossVectors(tang, worldUp).normalize();

    const pGroup = new THREE.Group();
    pGroup.position.set(
      pt.x + right.x * 3.15,
      pt.y,
      pt.z + right.z * 3.15
    );
    pGroup.lookAt(
      pt.x + right.x * 3.15,
      pt.y,
      pt.z + right.z * 3.15 + 4.0
    );

    const post = new THREE.Mesh(postGeo, mats.sandstoneStep);
    post.position.y = 1.15;
    const board = new THREE.Mesh(boardGeo, mats.basaltCarved);
    board.position.y = 2.05;
    const orb = new THREE.Mesh(orbGeo, milestoneOrbMat);
    orb.position.y = 2.85 + (idx === 4 ? 0.2 : 0);
    pGroup.add(post, board, orb);
    group.add(pGroup);
    milestoneOrbs.push(orb);
  });

  // Animated Sunlit Highway Chevron Guides along centerline (InstancedMesh)
  const chevronCount = isUltra ? 18 : 10;
  const chevronGeo = new THREE.ConeGeometry(0.32, 0.72, 3);
  chevronGeo.rotateX(-Math.PI / 2);
  const chevronMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color("#F59E0B"),
    transparent: true,
    opacity: 0.65,
  });
  disposableGeometries.push(chevronGeo);
  disposableMaterials.push(chevronMat);

  const chevronsInstanced = new THREE.InstancedMesh(
    chevronGeo,
    chevronMat,
    chevronCount
  );
  group.add(chevronsInstanced);

  const droneTangentScratch = new THREE.Vector3();
  const droneRightScratch = new THREE.Vector3();
  const milestoneScratch = new THREE.Vector3();

  return {
    group,
    curve,
    getMilestoneWorldPos: (id, out) => {
      const m = ROAD_MILESTONES.find((item) => item.id === id) ?? ROAD_MILESTONES[0];
      return out.set(m.position[0], m.position[1] + 3.2, m.position[2]);
    },
    sampleDronePose: (progress01, isMobile, elapsed, outPos, outLookAt) => {
      const u = THREE.MathUtils.clamp(progress01, 0, 1);
      curve.getPointAt(u, outPos);
      curve.getTangentAt(u, droneTangentScratch).normalize();
      droneRightScratch
        .crossVectors(droneTangentScratch, worldUp)
        .normalize();

      // Cinematic scenic drone elevation above & slightly south of the highway
      const liftY = isMobile ? 6.8 : 5.4;
      const sideSway = Math.sin(u * Math.PI * 2.0 + elapsed * 0.25) * 1.4;
      outPos.addScaledVector(droneRightScratch, sideSway + 4.2);
      outPos.y += liftY;

      const lookAheadT = Math.min(1, u + 0.14);
      curve.getPointAt(lookAheadT, outLookAt);
      // As we reach Trimbakeshwar (u > 0.85), sweep gaze gracefully up toward the golden Kalasha & Brahmagiri
      if (u > 0.82) {
        const finaleMix = THREE.MathUtils.smoothstep(u, 0.82, 1.0);
        outLookAt.lerp(milestoneScratch.set(-120, 15.2, -96), finaleMix * 0.85);
      } else {
        outLookAt.y += 1.6;
      }
    },
    update: (_dt, elapsed, tourHighlighted) => {
      milestoneOrbs.forEach((orb, idx) => {
        orb.rotation.y = elapsed * 1.2 + idx * 0.8;
      });

      chevronMat.opacity = tourHighlighted ? 0.85 : 0.36;
      for (let i = 0; i < chevronCount; i++) {
        const flowT = (i / chevronCount + elapsed * (tourHighlighted ? 0.08 : 0.035)) % 1;
        curve.getPointAt(flowT, pt);
        curve.getTangentAt(flowT, tang).normalize();
        dummy.position.set(pt.x, pt.y + 0.18, pt.z);
        dummy.lookAt(pt.x + tang.x * 2, pt.y + 0.18 + tang.y * 2, pt.z + tang.z * 2);
        dummy.scale.setScalar(tourHighlighted ? 1.1 : 0.72);
        dummy.updateMatrix();
        chevronsInstanced.setMatrixAt(i, dummy.matrix);
      }
      chevronsInstanced.instanceMatrix.needsUpdate = true;
    },
    dispose: () => {
      disposableGeometries.forEach((g) => g.dispose());
      disposableMaterials.forEach((m) => m.dispose());
    },
  };
}
