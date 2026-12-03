import * as THREE from "three";
import type { PbrMaterialBundle } from "./pbrMaterialFactory";

export interface SacredFoliageHandle {
  group: THREE.Group;
  update: (elapsed: number) => void;
  dispose: () => void;
}

interface TreePlacement {
  x: number;
  y: number;
  z: number;
  scale: number;
  kind: "banyan" | "peepal" | "neem";
}

/**
 * Realistic wind-animated Indian Banyan (Vatavriksha), Peepal, and Neem trees
 * along Panchavati and Tapovan riverbanks using sculpted bark trunks,
 * aerial roots, and alpha-tested InstancedMesh leaf-cluster cards.
 */
export function createSacredFoliage(
  materials: PbrMaterialBundle
): SacredFoliageHandle {
  const group = new THREE.Group();
  group.name = "sacred-panchavati-foliage";

  const trees: TreePlacement[] = [
    // Panchavati & Tapovan riverbanks (outside central hero sightline)
    { x: -34, y: 0.3, z: -20, scale: 1.35, kind: "banyan" },
    { x: -24, y: 0.3, z: -22, scale: 1.15, kind: "peepal" },
    { x: 25, y: 0.3, z: -21, scale: 1.25, kind: "banyan" },
    { x: 35, y: 0.3, z: -19, scale: 1.1, kind: "neem" },
    { x: -38, y: 0.4, z: 19, scale: 1.18, kind: "peepal" },
    { x: 36, y: 0.4, z: 18, scale: 1.22, kind: "neem" },
    { x: -64, y: 0.5, z: -18, scale: 1.3, kind: "banyan" },
    { x: 62, y: 0.5, z: -17, scale: 1.2, kind: "peepal" },
  ];

  const geometries: THREE.BufferGeometry[] = [];
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.36, 2.8, 7);
  const limbGeo = new THREE.CylinderGeometry(0.08, 0.16, 1.9, 6);
  const rootGeo = new THREE.CylinderGeometry(0.025, 0.04, 2.2, 5);
  const leafCardGeo = new THREE.PlaneGeometry(1.7, 1.5);
  geometries.push(trunkGeo, limbGeo, rootGeo, leafCardGeo);

  const trunkMesh = new THREE.InstancedMesh(trunkGeo, materials.bark, trees.length);
  const limbMesh = new THREE.InstancedMesh(limbGeo, materials.bark, trees.length * 3);
  const banyanCount = trees.filter((t) => t.kind === "banyan").length;
  const rootMesh = new THREE.InstancedMesh(rootGeo, materials.bark, banyanCount * 3);

  const cardsPerTree = 10;
  const leafMesh = new THREE.InstancedMesh(
    leafCardGeo,
    materials.banyanLeafCard,
    trees.length * cardsPerTree
  );

  trunkMesh.castShadow = true;
  trunkMesh.receiveShadow = true;
  leafMesh.castShadow = true;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  let limbIdx = 0;
  let rootIdx = 0;
  let leafIdx = 0;

  trees.forEach((t, ti) => {
    // 1. Main sculpted trunk
    dummy.position.set(t.x, t.y + 1.35 * t.scale, t.z);
    dummy.rotation.set(0, ti * 0.9, 0);
    dummy.scale.set(t.scale, t.scale, t.scale);
    dummy.updateMatrix();
    trunkMesh.setMatrixAt(ti, dummy.matrix);

    // 2. Three forked primary limbs
    for (let b = 0; b < 3; b++) {
      const ang = (b / 3) * Math.PI * 2 + ti * 0.7;
      dummy.position.set(
        t.x + Math.cos(ang) * 0.55 * t.scale,
        t.y + 2.55 * t.scale,
        t.z + Math.sin(ang) * 0.55 * t.scale
      );
      dummy.rotation.set(Math.sin(ang) * 0.55, ang, -Math.cos(ang) * 0.55);
      dummy.scale.set(t.scale, t.scale, t.scale);
      dummy.updateMatrix();
      limbMesh.setMatrixAt(limbIdx++, dummy.matrix);
    }

    // 3. Hanging aerial roots for sacred Banyan (Vatavriksha)
    if (t.kind === "banyan") {
      for (let r = 0; r < 3; r++) {
        const ang = (r / 3) * Math.PI * 2 + 0.5;
        dummy.position.set(
          t.x + Math.cos(ang) * 1.15 * t.scale,
          t.y + 1.25 * t.scale,
          t.z + Math.sin(ang) * 1.15 * t.scale
        );
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(t.scale, t.scale, t.scale);
        dummy.updateMatrix();
        rootMesh.setMatrixAt(rootIdx++, dummy.matrix);
      }
    }

    // 4. Overlapping angled botanical leaf-cluster cards
    for (let c = 0; c < cardsPerTree; c++) {
      const phi = (c / cardsPerTree) * Math.PI * 2 + ti * 0.4;
      const rad = (0.45 + (c % 3) * 0.48) * t.scale;
      const h = (2.85 + (c % 4) * 0.36) * t.scale;
      dummy.position.set(
        t.x + Math.cos(phi) * rad,
        t.y + h,
        t.z + Math.sin(phi) * rad
      );
      dummy.rotation.set(
        ((c % 3) - 1) * 0.35,
        phi + 0.6,
        ((c % 2) - 0.5) * 0.25
      );
      const cardScale = t.scale * (0.95 + (c % 3) * 0.18);
      dummy.scale.set(cardScale, cardScale, cardScale);
      dummy.updateMatrix();
      leafMesh.setMatrixAt(leafIdx, dummy.matrix);

      // Subtle sunlit olive / emerald / golden-green per-instance tint
      if (t.kind === "banyan") {
        color.setHSL(0.28 + (c % 3) * 0.015, 0.46, 0.36 + (c % 2) * 0.06);
      } else if (t.kind === "peepal") {
        color.setHSL(0.25 + (c % 3) * 0.02, 0.52, 0.42 + (c % 2) * 0.07);
      } else {
        color.setHSL(0.31 + (c % 3) * 0.015, 0.42, 0.38 + (c % 2) * 0.05);
      }
      leafMesh.setColorAt(leafIdx, color);
      leafIdx++;
    }
  });

  trunkMesh.instanceMatrix.needsUpdate = true;
  limbMesh.instanceMatrix.needsUpdate = true;
  rootMesh.instanceMatrix.needsUpdate = true;
  leafMesh.instanceMatrix.needsUpdate = true;
  if (leafMesh.instanceColor) leafMesh.instanceColor.needsUpdate = true;

  group.add(trunkMesh, limbMesh, rootMesh, leafMesh);

  return {
    group,
    update: (elapsed: number) => {
      materials.foliageTimeUniform.value = elapsed;
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
    },
  };
}
