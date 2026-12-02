import * as THREE from "three";
import type {
  ActiveTransitRoute,
  TransitRouteMode,
  TrimbakWaypointId,
} from "@/lib/scene/TransitRouteContext";
import {
  createTransitPulseUniforms,
  HOLO_TERRAIN_FRAGMENT_SHADER,
  HOLO_TERRAIN_VERTEX_SHADER,
  TRANSIT_PULSE_FRAGMENT_SHADER,
  TRANSIT_PULSE_VERTEX_SHADER,
} from "./shaders/transitRouteShader";

interface RoutePulseEntry {
  corridorId: string;
  mesh: THREE.Mesh;
  uniforms: ReturnType<typeof createTransitPulseUniforms>;
  focusBias: THREE.Vector3;
}

export interface TransitRouteStageUpdateParams {
  dt: number;
  elapsed: number;
  activeRoute: TransitRouteMode;
  selectedCorridorId: string | null;
  isUltra: boolean;
  isFlying: boolean;
  flyProgressRef: React.MutableRefObject<number>;
}

const STAGE_WORLD_ORIGIN = new THREE.Vector3(0, 14.5, -34.0);

export class TransitRouteStageManager {
  public readonly group = new THREE.Group();

  private readonly railwayGroup = new THREE.Group();
  private readonly busGroup = new THREE.Group();
  private readonly trimbakGroup = new THREE.Group();

  private readonly railwayRoutes: RoutePulseEntry[] = [];
  private readonly busRoutes: RoutePulseEntry[] = [];
  private readonly trimbakRoutes: RoutePulseEntry[] = [];

  private readonly holoTerrainUniforms: {
    [uniform: string]: THREE.IUniform<unknown>;
    uOpacity: THREE.IUniform<number>;
    uBaseColor: THREE.IUniform<THREE.Color>;
    uGridColor: THREE.IUniform<THREE.Color>;
    uRadialFade: THREE.IUniform<number>;
  };

  private readonly indiaOutlineMat: THREE.LineBasicMaterial;
  private readonly trimbakCorridorCurve: THREE.CatmullRomCurve3;
  private readonly trimbakWaypointLocal: Record<TrimbakWaypointId, THREE.Vector3>;

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private visibilityAlpha = 0;

  constructor(isUltra: boolean) {
    this.group.position.copy(STAGE_WORLD_ORIGIN);
    this.group.visible = false;

    // 1. Holographic Dark Topographic Base Grid
    const segs = isUltra ? 36 : 18;
    const terrainGeo = new THREE.PlaneGeometry(44, 30, segs, segs);
    terrainGeo.rotateX(-Math.PI / 2);

    const posAttr = terrainGeo.getAttribute("position");
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      // Sahyadri western ridge elevation + central Nashik basin contour
      const anjaneri =
        Math.exp(-((x - 1.5) * (x - 1.5) + (z + 0.5) * (z + 0.5)) * 0.08) * 1.9;
      const brahmagiri =
        Math.exp(-((x + 11.5) * (x + 11.5) + (z + 4.5) * (z + 4.5)) * 0.04) *
        3.4;
      const westRidge = Math.max(0, -x - 6) * 0.09;
      posAttr.setY(i, anjaneri + brahmagiri + westRidge * 0.6);
    }
    terrainGeo.computeVertexNormals();
    this.geometries.push(terrainGeo);

    this.holoTerrainUniforms = {
      uOpacity: { value: 1.0 },
      uBaseColor: { value: new THREE.Color("#070B14") },
      uGridColor: { value: new THREE.Color("#F5B544") },
      uRadialFade: { value: 0.96 },
    };
    const holoMat = new THREE.ShaderMaterial({
      uniforms: this.holoTerrainUniforms,
      vertexShader: HOLO_TERRAIN_VERTEX_SHADER,
      fragmentShader: HOLO_TERRAIN_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.materials.push(holoMat);

    const terrainMesh = new THREE.Mesh(terrainGeo, holoMat);
    this.group.add(terrainMesh);

    const buildRouteTube = (
      id: string,
      pts: THREE.Vector3[],
      colorHex: string,
      radius: number,
      speed: number,
      focusBias: THREE.Vector3,
      targetGroup: THREE.Group,
      list: RoutePulseEntry[]
    ) => {
      const curve = new THREE.CatmullRomCurve3(pts);
      const tubeGeo = new THREE.TubeGeometry(curve, isUltra ? 48 : 26, radius, 8, false);
      this.geometries.push(tubeGeo);

      const uniforms = createTransitPulseUniforms(colorHex, speed);
      const mat = new THREE.ShaderMaterial({
        uniforms,
        vertexShader: TRANSIT_PULSE_VERTEX_SHADER,
        fragmentShader: TRANSIT_PULSE_FRAGMENT_SHADER,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.materials.push(mat);

      const mesh = new THREE.Mesh(tubeGeo, mat);
      targetGroup.add(mesh);
      list.push({ corridorId: id, mesh, uniforms, focusBias });
      return curve;
    };

    const nodeGeo = new THREE.SphereGeometry(0.28, 12, 12);
    const hubBeaconGeo = new THREE.OctahedronGeometry(0.55, 0);
    this.geometries.push(nodeGeo, hubBeaconGeo);

    const nodeMat = new THREE.MeshBasicMaterial({ color: "#F5B544" });
    const emberNodeMat = new THREE.MeshBasicMaterial({ color: "#FF8A2B" });
    this.materials.push(nodeMat, emberNodeMat);

    // =========================================================================
    // VIEW A: ALL-INDIA RAILWAY NETWORK -> NASHIK ROAD (NK)
    // =========================================================================
    this.group.add(this.railwayGroup);

    // Stylized polygonal India silhouette resting slightly above grid
    const indiaOutlinePts = [
      new THREE.Vector3(-1.5, 0.25, -11.5), // Kashmir North
      new THREE.Vector3(3.2, 0.25, -8.5), // Himachal / Uttarakhand
      new THREE.Vector3(9.8, 0.25, -5.0), // Northeast border
      new THREE.Vector3(12.2, 0.25, -4.5), // Arunachal
      new THREE.Vector3(9.4, 0.25, -1.8), // Bengal delta
      new THREE.Vector3(6.8, 0.25, 2.2), // Odisha coast
      new THREE.Vector3(3.2, 0.25, 6.2), // Andhra coast
      new THREE.Vector3(0.4, 0.25, 11.4), // Kanyakumari South
      new THREE.Vector3(-2.6, 0.25, 6.5), // Kerala/Karnataka coast
      new THREE.Vector3(-4.8, 0.25, 2.8), // Konkan / Mumbai west coast
      new THREE.Vector3(-8.4, 0.25, 0.4), // Gujarat Saurashtra
      new THREE.Vector3(-5.8, 0.25, -5.8), // Rajasthan
      new THREE.Vector3(-1.5, 0.25, -11.5),
    ];
    const indiaOutlineGeo = new THREE.BufferGeometry().setFromPoints(
      indiaOutlinePts
    );
    this.geometries.push(indiaOutlineGeo);
    this.indiaOutlineMat = new THREE.LineBasicMaterial({
      color: "#F5B544",
      transparent: true,
      opacity: 0.45,
    });
    this.materials.push(this.indiaOutlineMat);
    this.railwayGroup.add(new THREE.Line(indiaOutlineGeo, this.indiaOutlineMat));

    // Nashik Road Station (NK) radiant beacon
    const nkPos = new THREE.Vector3(-3.4, 0.45, 2.2);
    const nkBeacon = new THREE.Mesh(hubBeaconGeo, nodeMat);
    nkBeacon.position.copy(nkPos).add(new THREE.Vector3(0, 0.6, 0));
    this.railwayGroup.add(nkBeacon);

    const railArcs: {
      id: string;
      origin: THREE.Vector3;
      peakY: number;
      color: string;
      bias: THREE.Vector3;
    }[] = [
      {
        id: "western-mumbai",
        origin: new THREE.Vector3(-4.9, 0.35, 3.1),
        peakY: 2.2,
        color: "#F5B544",
        bias: new THREE.Vector3(-2.2, 0, 1.5),
      },
      {
        id: "western-gujarat",
        origin: new THREE.Vector3(-7.4, 0.35, -0.4),
        peakY: 3.1,
        color: "#FFB86C",
        bias: new THREE.Vector3(-3.0, 0, -0.5),
      },
      {
        id: "northern-delhi",
        origin: new THREE.Vector3(-0.2, 0.35, -7.2),
        peakY: 4.8,
        color: "#F5B544",
        bias: new THREE.Vector3(-0.5, 0.5, -2.5),
      },
      {
        id: "eastern-patna",
        origin: new THREE.Vector3(7.6, 0.35, -3.2),
        peakY: 5.2,
        color: "#FF8A2B",
        bias: new THREE.Vector3(2.8, 0.4, -1.2),
      },
      {
        id: "southern-hyderabad",
        origin: new THREE.Vector3(1.6, 0.35, 7.6),
        peakY: 4.1,
        color: "#F5B544",
        bias: new THREE.Vector3(0.8, 0.2, 2.8),
      },
    ];

    railArcs.forEach((arc) => {
      const originMarker = new THREE.Mesh(nodeGeo, emberNodeMat);
      originMarker.position.copy(arc.origin);
      this.railwayGroup.add(originMarker);

      const mid = arc.origin
        .clone()
        .lerp(nkPos, 0.5)
        .add(new THREE.Vector3(0, arc.peakY, 0));
      buildRouteTube(
        arc.id,
        [arc.origin, mid, nkPos],
        arc.color,
        0.095,
        0.46,
        arc.bias,
        this.railwayGroup,
        this.railwayRoutes
      );
    });

    // Local Transfer Connector: Nashik Road (NK) -> Ramkund / Panchavati (~10 km)
    const ramkundLocal = new THREE.Vector3(-4.1, 0.45, 1.7);
    const localMarker = new THREE.Mesh(nodeGeo, nodeMat);
    localMarker.position.copy(ramkundLocal);
    this.railwayGroup.add(localMarker);
    buildRouteTube(
      "nk-ramkund",
      [
        nkPos,
        new THREE.Vector3(-3.75, 0.9, 1.95),
        ramkundLocal,
      ],
      "#34D399",
      0.085,
      0.7,
      new THREE.Vector3(-1.5, -0.4, 1.2),
      this.railwayGroup,
      this.railwayRoutes
    );

    // =========================================================================
    // VIEW B: REGIONAL BUS & HIGHWAY CORRIDORS -> NASHIK CBS / MAHAMARG
    // =========================================================================
    this.group.add(this.busGroup);
    const cbsCenter = new THREE.Vector3(0, 0.65, 0);
    const cbsBeacon = new THREE.Mesh(hubBeaconGeo, nodeMat);
    cbsBeacon.position.copy(cbsCenter).add(new THREE.Vector3(0, 0.65, 0));
    this.busGroup.add(cbsBeacon);

    const busSpecs: {
      id: string;
      pts: THREE.Vector3[];
      color: string;
      bias: THREE.Vector3;
    }[] = [
      {
        id: "nh160-sw",
        pts: [
          new THREE.Vector3(-12.5, 0.5, 7.8),
          new THREE.Vector3(-6.8, 1.2, 4.2), // Kasara Ghat climb
          new THREE.Vector3(-2.6, 0.9, 1.8), // Igatpuri
          cbsCenter,
        ],
        color: "#F5B544",
        bias: new THREE.Vector3(-3.5, 0, 2.2),
      },
      {
        id: "nh60-south",
        pts: [
          new THREE.Vector3(-1.5, 0.5, 10.6), // Pune
          new THREE.Vector3(-0.8, 0.85, 6.2), // Sangamner
          new THREE.Vector3(-0.3, 0.7, 3.0), // Sinnar
          cbsCenter,
        ],
        color: "#FF8A2B",
        bias: new THREE.Vector3(-0.6, 0, 3.4),
      },
      {
        id: "east-shirdi",
        pts: [
          new THREE.Vector3(12.2, 0.5, 2.2), // Sambhajinagar
          new THREE.Vector3(6.4, 0.7, 1.8), // Shirdi approach
          cbsCenter,
        ],
        color: "#FFB86C",
        bias: new THREE.Vector3(3.4, 0, 0.8),
      },
      {
        id: "nh60-north",
        pts: [
          new THREE.Vector3(5.6, 0.5, -10.5), // Dhule / Malegaon
          new THREE.Vector3(2.8, 0.8, -5.2),
          cbsCenter,
        ],
        color: "#F5B544",
        bias: new THREE.Vector3(1.8, 0.3, -3.2),
      },
      {
        id: "nw-saputara",
        pts: [
          new THREE.Vector3(-9.5, 2.2, -8.5), // Saputara / Peth mountain route
          new THREE.Vector3(-4.8, 1.4, -4.1),
          cbsCenter,
        ],
        color: "#34D399",
        bias: new THREE.Vector3(-3.2, 0.5, -2.5),
      },
    ];

    busSpecs.forEach((b) => {
      const originNode = new THREE.Mesh(nodeGeo, emberNodeMat);
      originNode.position.copy(b.pts[0]);
      this.busGroup.add(originNode);
      buildRouteTube(
        b.id,
        b.pts,
        b.color,
        0.13,
        0.54,
        b.bias,
        this.busGroup,
        this.busRoutes
      );
    });

    // =========================================================================
    // VIEW C: NASHIK RAMKUND -> TRIMBAKESHWAR (~28 KM) FLY-THROUGH CORRIDOR
    // =========================================================================
    this.group.add(this.trimbakGroup);

    const trimbakPts = [
      new THREE.Vector3(13.5, 0.65, 5.2), // 0 km: Ramkund / Panchavati
      new THREE.Vector3(6.8, 1.15, 2.8),
      new THREE.Vector3(0.4, 1.95, 0.2), // ~14 km: Anjaneri Foothills
      new THREE.Vector3(-6.2, 2.65, -2.1),
      new THREE.Vector3(-12.6, 3.85, -4.6), // ~28 km: Kushavarta Kund & Trimbakeshwar
    ];

    this.trimbakWaypointLocal = {
      "ramkund-0km": trimbakPts[0].clone().add(new THREE.Vector3(0, 1.1, 0)),
      "anjaneri-14km": trimbakPts[2].clone().add(new THREE.Vector3(0, 1.3, 0)),
      "kushavarta-28km": trimbakPts[4].clone().add(new THREE.Vector3(0, 1.4, 0)),
    };

    [trimbakPts[0], trimbakPts[2], trimbakPts[4]].forEach((pt, idx) => {
      const marker = new THREE.Mesh(
        idx === 0 || idx === 2 ? hubBeaconGeo : nodeGeo,
        nodeMat
      );
      marker.position.copy(pt).add(new THREE.Vector3(0, 0.45, 0));
      this.trimbakGroup.add(marker);
    });

    this.trimbakCorridorCurve = buildRouteTube(
      "trimbak-corridor",
      trimbakPts,
      "#F5B544",
      0.16,
      0.48,
      new THREE.Vector3(0, 0, 0),
      this.trimbakGroup,
      this.trimbakRoutes
    );
  }

  public getStageCameraTarget(
    route: ActiveTransitRoute,
    selectedCorridorId: string | null,
    isMobile: boolean,
    isFlying: boolean,
    flyProgress: number,
    outCamPos: THREE.Vector3,
    outLookAt: THREE.Vector3
  ): void {
    const o = STAGE_WORLD_ORIGIN;

    if (route === "trimbakeshwar" && isFlying) {
      const t = THREE.MathUtils.clamp(flyProgress, 0, 1);
      this.trimbakCorridorCurve.getPointAt(t, outCamPos);
      outCamPos.add(o).add(new THREE.Vector3(0.5, isMobile ? 4.8 : 3.6, isMobile ? 6.2 : 5.0));

      const lookT = Math.min(1, t + 0.14);
      this.trimbakCorridorCurve.getPointAt(lookT, outLookAt);
      outLookAt.add(o);
      return;
    }

    if (route === "railway") {
      const match = this.railwayRoutes.find(
        (r) => r.corridorId === selectedCorridorId
      );
      const bx = match ? match.focusBias.x : 0;
      const bz = match ? match.focusBias.z : 0;
      outCamPos.set(
        o.x + bx * 0.45,
        o.y + (isMobile ? 21.5 : 17.5),
        o.z + (isMobile ? 22.0 : 18.0) + bz * 0.35
      );
      outLookAt.set(o.x + bx * 0.35, o.y + 0.8, o.z + bz * 0.35);
      return;
    }

    if (route === "bus") {
      const match = this.busRoutes.find(
        (r) => r.corridorId === selectedCorridorId
      );
      const bx = match ? match.focusBias.x : 0;
      const bz = match ? match.focusBias.z : 0;
      outCamPos.set(
        o.x + bx * 0.55,
        o.y + (isMobile ? 19.5 : 15.8),
        o.z + (isMobile ? 21.0 : 17.5) + bz * 0.4
      );
      outLookAt.set(o.x + bx * 0.3, o.y + 0.6, o.z + bz * 0.3);
      return;
    }

    // Default static overview of the full 28 km Trimbakeshwar valley corridor
    outCamPos.set(
      o.x + 1.5,
      o.y + (isMobile ? 16.5 : 12.2),
      o.z + (isMobile ? 23.0 : 18.5)
    );
    outLookAt.set(o.x, o.y + 1.8, o.z);
  }

  public getWaypointWorldPosition(
    id: TrimbakWaypointId,
    out: THREE.Vector3
  ): THREE.Vector3 {
    return out.copy(this.trimbakWaypointLocal[id]).add(STAGE_WORLD_ORIGIN);
  }

  public update(params: TransitRouteStageUpdateParams): boolean {
    const {
      dt,
      elapsed,
      activeRoute,
      selectedCorridorId,
      isFlying,
      flyProgressRef,
    } = params;

    const targetAlpha = activeRoute === "none" ? 0 : 1;
    this.visibilityAlpha +=
      (targetAlpha - this.visibilityAlpha) * Math.min(1, dt * 6.5);

    if (this.visibilityAlpha <= 0.01 && targetAlpha === 0) {
      this.group.visible = false;
      return false;
    }

    this.group.visible = true;
    this.railwayGroup.visible = activeRoute === "railway";
    this.busGroup.visible = activeRoute === "bus";
    this.trimbakGroup.visible = activeRoute === "trimbakeshwar";

    this.holoTerrainUniforms.uOpacity.value = this.visibilityAlpha;
    this.indiaOutlineMat.opacity = 0.45 * this.visibilityAlpha;

    if (activeRoute === "trimbakeshwar" && isFlying) {
      flyProgressRef.current = Math.min(1, flyProgressRef.current + dt * 0.085);
    }

    const updateEntries = (list: RoutePulseEntry[]) => {
      for (const item of list) {
        const isSelected =
          !selectedCorridorId || selectedCorridorId === item.corridorId;
        item.uniforms.uTime.value = elapsed;
        item.uniforms.uHighlight.value = isSelected ? 1.28 : 0.42;
        item.uniforms.uOpacity.value =
          this.visibilityAlpha * (isSelected ? 1.0 : 0.48);
      }
    };

    if (this.railwayGroup.visible) updateEntries(this.railwayRoutes);
    if (this.busGroup.visible) updateEntries(this.busRoutes);
    if (this.trimbakGroup.visible) updateEntries(this.trimbakRoutes);

    return true;
  }

  public dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}
