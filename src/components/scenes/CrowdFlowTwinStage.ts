import * as THREE from "three";
import { LANDMARK_WORLD_COORDS } from "@/lib/scene/landmarkCoords";
import type { TwinBadgeId, TwinTargetMetrics } from "@/lib/sim/CrowdTwinContext";
import {
  createCrowdFlowUniforms,
  CROWD_FLOW_FRAGMENT_SHADER,
  CROWD_FLOW_VERTEX_SHADER,
  GHAT_RING_FRAGMENT_SHADER,
  GHAT_RING_VERTEX_SHADER,
} from "./shaders/crowdFlowShader";

interface CorridorRibbon {
  id: string;
  mesh: THREE.Mesh;
  uniforms: ReturnType<typeof createCrowdFlowUniforms>;
  zoneKey: keyof Omit<TwinTargetMetrics, "diversionActive"> | "diversion";
}

interface GhatHaloRing {
  id: TwinBadgeId;
  mesh: THREE.Mesh;
  uniforms: {
    uTime: { value: number };
    uDensity: { value: number };
    uOpacity: { value: number };
  };
  worldAnchor: THREE.Vector3;
}

const SADHUGRAM_WORLD = new THREE.Vector3(36.0, 3.2, -45.5);

export class CrowdFlowTwinStageManager {
  public readonly group = new THREE.Group();

  private readonly ribbons: CorridorRibbon[] = [];
  private readonly halos: GhatHaloRing[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private overlayAlpha = 0;
  private readonly smoothedMetrics: TwinTargetMetrics = {
    ramkundDensity: 0.54,
    panchavatiDensity: 0.46,
    tapovanDensity: 0.28,
    sadhugramDensity: 0.22,
    trimbakDensity: 0.48,
    diversionActive: 0,
  };

  constructor(isUltra: boolean) {
    this.group.visible = false;

    const rk = LANDMARK_WORLD_COORDS.ramkund.beaconPos;
    const pv = LANDMARK_WORLD_COORDS.panchavati.beaconPos;
    const tp = LANDMARK_WORLD_COORDS.tapovan.beaconPos;
    const tr = LANDMARK_WORLD_COORDS["kushavarta-kund"].beaconPos;

    const tubularSegs = isUltra ? 48 : 24;

    const addCorridor = (
      id: string,
      pts: THREE.Vector3[],
      radius: number,
      repeat: number,
      isDiversion: number,
      zoneKey: CorridorRibbon["zoneKey"]
    ) => {
      const curve = new THREE.CatmullRomCurve3(pts);
      const geo = new THREE.TubeGeometry(curve, tubularSegs, radius, 8, false);
      this.geometries.push(geo);

      const uniforms = createCrowdFlowUniforms(isDiversion, repeat);
      const mat = new THREE.ShaderMaterial({
        uniforms,
        vertexShader: CROWD_FLOW_VERTEX_SHADER,
        fragmentShader: CROWD_FLOW_FRAGMENT_SHADER,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.materials.push(mat);

      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = 4;
      this.group.add(mesh);
      this.ribbons.push({ id, mesh, uniforms, zoneKey });
    };

    // Elevation +0.55 above river water/steps prevents z-fighting cleanly
    // 1. Approach Corridor -> Ramkund
    addCorridor(
      "approach-ramkund",
      [
        new THREE.Vector3(2.0, 0.85, -11.0),
        new THREE.Vector3(1.8, 1.0, -21.0),
        new THREE.Vector3(rk[0], rk[1] + 0.55, rk[2]),
      ],
      0.34,
      6.0,
      0,
      "ramkundDensity"
    );

    // 2. Ramkund <-> Panchavati Bank Ribbon
    addCorridor(
      "ramkund-panchavati",
      [
        new THREE.Vector3(rk[0], rk[1] + 0.55, rk[2]),
        new THREE.Vector3(-10.5, 3.8, -39.5),
        new THREE.Vector3(pv[0], pv[1] + 0.65, pv[2]),
      ],
      0.28,
      7.0,
      0,
      "panchavatiDensity"
    );

    // 3. Sadhugram <-> Tapovan Eastern Flow Corridor
    addCorridor(
      "sadhugram-tapovan",
      [
        SADHUGRAM_WORLD.clone(),
        new THREE.Vector3(30.5, 2.6, -39.5),
        new THREE.Vector3(tp[0], tp[1] + 0.65, tp[2]),
      ],
      0.28,
      5.5,
      0,
      "tapovanDensity"
    );

    // 4. Trimbakeshwar Horizon Link
    addCorridor(
      "trimbakeshwar-link",
      [
        new THREE.Vector3(pv[0], pv[1] + 0.65, pv[2]),
        new THREE.Vector3(-14.5, 8.2, -59.5),
        new THREE.Vector3(tr[0], tr[1] + 0.8, tr[2]),
      ],
      0.22,
      8.0,
      0,
      "trimbakDensity"
    );

    // 5. Prominent Animated Diversion Arc: Ramkund -> Panchavati -> Tapovan
    addCorridor(
      "diversion-arc",
      [
        new THREE.Vector3(rk[0], rk[1] + 1.0, rk[2]),
        new THREE.Vector3(-11.0, 5.4, -39.5),
        new THREE.Vector3(4.5, 6.2, -31.0),
        new THREE.Vector3(tp[0], tp[1] + 1.0, tp[2]),
      ],
      0.42,
      10.0,
      1.0,
      "diversion"
    );

    // 4 Ground-Hugging Ghat Perimeter Density Halos
    const ringGeo = new THREE.PlaneGeometry(8.5, 8.5);
    ringGeo.rotateX(-Math.PI / 2);
    this.geometries.push(ringGeo);

    const haloCoords: Record<TwinBadgeId, THREE.Vector3> = {
      ramkund: new THREE.Vector3(rk[0], rk[1] + 0.45, rk[2]),
      panchavati: new THREE.Vector3(pv[0], pv[1] + 0.55, pv[2]),
      tapovan: new THREE.Vector3(tp[0], tp[1] + 0.55, tp[2]),
      sadhugram: SADHUGRAM_WORLD.clone(),
    };

    (["ramkund", "panchavati", "tapovan", "sadhugram"] as const).forEach(
      (id) => {
        const uniforms = {
          uTime: { value: 0 },
          uDensity: { value: 0.4 },
          uOpacity: { value: 0 },
        };
        const mat = new THREE.ShaderMaterial({
          uniforms,
          vertexShader: GHAT_RING_VERTEX_SHADER,
          fragmentShader: GHAT_RING_FRAGMENT_SHADER,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        this.materials.push(mat);

        const mesh = new THREE.Mesh(ringGeo, mat);
        mesh.position.copy(haloCoords[id]);
        mesh.renderOrder = 4;
        this.group.add(mesh);

        this.halos.push({
          id,
          mesh,
          uniforms,
          worldAnchor: haloCoords[id].clone().add(new THREE.Vector3(0, 2.2, 0)),
        });
      }
    );
  }

  public getBadgeWorldPosition(
    id: TwinBadgeId,
    out: THREE.Vector3
  ): THREE.Vector3 {
    const match = this.halos.find((h) => h.id === id);
    if (match) {
      return out.copy(match.worldAnchor);
    }
    return out.set(0, 2, -32);
  }

  public update(params: {
    dt: number;
    elapsed: number;
    enabled: boolean;
    targetMetrics: TwinTargetMetrics;
  }): boolean {
    const { dt, elapsed, enabled, targetMetrics } = params;

    const targetAlpha = enabled ? 1.0 : 0.0;
    this.overlayAlpha +=
      (targetAlpha - this.overlayAlpha) * Math.min(1, dt * 6.0);

    if (this.overlayAlpha <= 0.01 && targetAlpha === 0) {
      this.group.visible = false;
      return false;
    }

    this.group.visible = true;

    // Smooth ~1.2s density transitions between simulator presets
    const lerpAlpha = 1 - Math.exp(-2.8 * dt);
    this.smoothedMetrics.ramkundDensity +=
      (targetMetrics.ramkundDensity - this.smoothedMetrics.ramkundDensity) *
      lerpAlpha;
    this.smoothedMetrics.panchavatiDensity +=
      (targetMetrics.panchavatiDensity -
        this.smoothedMetrics.panchavatiDensity) *
      lerpAlpha;
    this.smoothedMetrics.tapovanDensity +=
      (targetMetrics.tapovanDensity - this.smoothedMetrics.tapovanDensity) *
      lerpAlpha;
    this.smoothedMetrics.sadhugramDensity +=
      (targetMetrics.sadhugramDensity -
        this.smoothedMetrics.sadhugramDensity) *
      lerpAlpha;
    this.smoothedMetrics.trimbakDensity +=
      (targetMetrics.trimbakDensity - this.smoothedMetrics.trimbakDensity) *
      lerpAlpha;
    this.smoothedMetrics.diversionActive +=
      (targetMetrics.diversionActive - this.smoothedMetrics.diversionActive) *
      lerpAlpha;

    for (const r of this.ribbons) {
      r.uniforms.uTime.value = elapsed;
      if (r.zoneKey === "diversion") {
        const divStrength = this.smoothedMetrics.diversionActive;
        r.uniforms.uOpacity.value =
          this.overlayAlpha * (0.08 + divStrength * 0.92);
        r.uniforms.uChevronMode.value = divStrength > 0.15 ? 1.0 : 0.0;
        r.uniforms.uDensity.value = 0.2;
      } else {
        r.uniforms.uOpacity.value = this.overlayAlpha * 0.92;
        r.uniforms.uChevronMode.value = 1.0;
        r.uniforms.uDensity.value = this.smoothedMetrics[r.zoneKey];
      }
    }

    for (const h of this.halos) {
      h.uniforms.uTime.value = elapsed;
      h.uniforms.uOpacity.value = this.overlayAlpha * 0.92;
      const densityKey: keyof TwinTargetMetrics =
        h.id === "ramkund"
          ? "ramkundDensity"
          : h.id === "panchavati"
            ? "panchavatiDensity"
            : h.id === "tapovan"
              ? "tapovanDensity"
              : "sadhugramDensity";
      h.uniforms.uDensity.value = this.smoothedMetrics[densityKey];
    }

    return true;
  }

  public dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}
