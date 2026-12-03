import * as THREE from "three";
import type { PbrMaterialBundle } from "./pbrMaterialFactory";

export interface HeritageBuildingsHandle {
  group: THREE.Group;
  updateAtmosphere: (aartiFactor: number) => void;
  dispose: () => void;
}

interface WadaSpec {
  x: number;
  y: number;
  z: number;
  rotY: number;
  width: number;
  depth: number;
  floors: number;
}

/**
 * Authentic Old Nashik / Panchavati Maratha Wadas & Dharamshalas
 * rendered via instanced architectural parts (sandstone plinths,
 * lime-plaster upper facades, carved teak Jharokha balconies,
 * recessed windows, and sloped terracotta roofs).
 */
export function createHeritageBuildings(
  materials: PbrMaterialBundle
): HeritageBuildingsHandle {
  const group = new THREE.Group();
  group.name = "nashik-heritage-wadas";

  // Carefully placed along the north & south riverfront banks,
  // keeping the central Ramkund/Kalaram/Godavari hero sightline open.
  const specs: WadaSpec[] = [
    // North Bank (Panchavati East & West)
    { x: -58, y: 0.4, z: -26, rotY: 0.14, width: 7.4, depth: 5.2, floors: 2 },
    { x: -49, y: 0.45, z: -28, rotY: 0.08, width: 6.2, depth: 4.8, floors: 3 },
    { x: 46, y: 0.45, z: -27, rotY: -0.1, width: 7.8, depth: 5.4, floors: 2 },
    { x: 56, y: 0.5, z: -25, rotY: -0.18, width: 6.8, depth: 5.0, floors: 3 },
    { x: 66, y: 0.5, z: -24, rotY: -0.22, width: 7.2, depth: 5.2, floors: 2 },
    // South Bank (Old Nashik Ghat Skyline)
    { x: -62, y: 0.5, z: 22, rotY: Math.PI - 0.12, width: 8.0, depth: 5.6, floors: 2 },
    { x: -51, y: 0.55, z: 24, rotY: Math.PI - 0.05, width: 6.6, depth: 5.0, floors: 3 },
    { x: 48, y: 0.55, z: 23, rotY: Math.PI + 0.08, width: 7.6, depth: 5.2, floors: 2 },
    { x: 59, y: 0.6, z: 22, rotY: Math.PI + 0.16, width: 6.9, depth: 4.9, floors: 3 },
    { x: 70, y: 0.6, z: 24, rotY: Math.PI + 0.2, width: 7.5, depth: 5.4, floors: 2 },
  ];

  const count = specs.length;
  const geometries: THREE.BufferGeometry[] = [];

  const plinthGeo = new THREE.BoxGeometry(1, 1.35, 1);
  const upperGeo = new THREE.BoxGeometry(0.94, 1, 0.92);
  const roofGeo = new THREE.ConeGeometry(0.76, 1.35, 4);
  roofGeo.rotateY(Math.PI / 4);
  const jharokhaGeo = new THREE.BoxGeometry(0.32, 0.55, 0.24);
  const windowGeo = new THREE.BoxGeometry(0.16, 0.42, 0.08);
  geometries.push(plinthGeo, upperGeo, roofGeo, jharokhaGeo, windowGeo);

  const plinthMesh = new THREE.InstancedMesh(plinthGeo, materials.sandstone, count);
  const upperMesh = new THREE.InstancedMesh(upperGeo, materials.limePlaster, count);
  const roofMesh = new THREE.InstancedMesh(roofGeo, materials.terracotta, count);
  const jharokhaMesh = new THREE.InstancedMesh(
    jharokhaGeo,
    materials.carvedWood,
    count * 2
  );
  const windowMesh = new THREE.InstancedMesh(
    windowGeo,
    materials.windowGlow,
    count * 4
  );

  plinthMesh.castShadow = true;
  plinthMesh.receiveShadow = true;
  upperMesh.castShadow = true;
  upperMesh.receiveShadow = true;
  roofMesh.castShadow = true;

  const dummy = new THREE.Object3D();
  let jIdx = 0;
  let wIdx = 0;

  specs.forEach((s, i) => {
    const upperH = s.floors * 1.45;

    // 1. Heavy sandstone plinth
    dummy.position.set(s.x, s.y + 0.675, s.z);
    dummy.rotation.set(0, s.rotY, 0);
    dummy.scale.set(s.width, 1, s.depth);
    dummy.updateMatrix();
    plinthMesh.setMatrixAt(i, dummy.matrix);

    // 2. Lime-plaster upper facade
    dummy.position.set(s.x, s.y + 1.35 + upperH * 0.5, s.z);
    dummy.scale.set(s.width, upperH, s.depth);
    dummy.updateMatrix();
    upperMesh.setMatrixAt(i, dummy.matrix);

    // 3. Sloped terracotta tiled roof
    dummy.position.set(s.x, s.y + 1.35 + upperH + 0.65, s.z);
    dummy.scale.set(s.width * 1.06, 1, s.depth * 1.06);
    dummy.updateMatrix();
    roofMesh.setMatrixAt(i, dummy.matrix);

    // 4. Projecting carved teak Jharokha balconies on front facade
    const cos = Math.cos(s.rotY);
    const sin = Math.sin(s.rotY);
    const frontOffset = s.depth * 0.48;
    [-s.width * 0.24, s.width * 0.24].forEach((lx) => {
      const wx = s.x + lx * cos + frontOffset * sin;
      const wz = s.z - lx * sin + frontOffset * cos;
      dummy.position.set(wx, s.y + 1.35 + upperH * 0.52, wz);
      dummy.rotation.set(0, s.rotY, 0);
      dummy.scale.set(s.width * 0.72, 1.1, s.depth * 0.6);
      dummy.updateMatrix();
      jharokhaMesh.setMatrixAt(jIdx++, dummy.matrix);
    });

    // 5. Recessed windows (warm golden glow at Sunset / Maha Aarti)
    [-s.width * 0.3, -s.width * 0.1, s.width * 0.1, s.width * 0.3].forEach(
      (lx) => {
        const wx = s.x + lx * cos + (s.depth * 0.47) * sin;
        const wz = s.z - lx * sin + (s.depth * 0.47) * cos;
        dummy.position.set(wx, s.y + 1.35 + upperH * 0.74, wz);
        dummy.rotation.set(0, s.rotY, 0);
        dummy.scale.set(s.width * 0.48, 1.0, 1.0);
        dummy.updateMatrix();
        windowMesh.setMatrixAt(wIdx++, dummy.matrix);
      }
    );
  });

  plinthMesh.instanceMatrix.needsUpdate = true;
  upperMesh.instanceMatrix.needsUpdate = true;
  roofMesh.instanceMatrix.needsUpdate = true;
  jharokhaMesh.instanceMatrix.needsUpdate = true;
  windowMesh.instanceMatrix.needsUpdate = true;

  group.add(plinthMesh, upperMesh, roofMesh, jharokhaMesh, windowMesh);

  return {
    group,
    updateAtmosphere: (aartiFactor: number) => {
      materials.windowGlow.emissiveIntensity = 0.04 + aartiFactor * 1.15;
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
    },
  };
}
