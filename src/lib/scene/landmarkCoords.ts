export const GHAT_ANCHOR_IDS = [
  "ramkund",
  "panchavati",
  "tapovan",
  "kushavarta-kund",
] as const;

export type GhatAnchorId = (typeof GHAT_ANCHOR_IDS)[number];

export const EXPLORER_POI_IDS = [
  "gangadwar",
  "kushavarta-kund",
  "anjaneri",
  "pandavleni",
  "ramkund",
  "kalaram",
  "sundarnarayan",
  "panchavati",
  "tapovan",
  "trimbak-road",
  "dwarka-nh160",
  "nashik-road-nk",
  "ozar-airport",
] as const;

export type ExplorerPoiId = (typeof EXPLORER_POI_IDS)[number];

export type ExplorerFilterId =
  | "all"
  | "ancient"
  | "roads"
  | "origin"
  | "city";

export type PoiCategoryKey =
  | "origin"
  | "jyotirlinga"
  | "ancient"
  | "ghat"
  | "highway";

export type Vec3Tuple = readonly [number, number, number];

export interface LandmarkWorldConfig {
  id: GhatAnchorId;
  beaconPos: Vec3Tuple;
  pinOffsetY: number;
  targetPos: Vec3Tuple;
  desktopCamPos: Vec3Tuple;
  mobileCamPos: Vec3Tuple;
  audioAnchor: Vec3Tuple;
}

export interface ExplorerPoiConfig {
  id: ExplorerPoiId;
  filterGroup: Exclude<ExplorerFilterId, "all">;
  categoryKey: PoiCategoryKey;
  region: "nashik" | "trimbakeshwar";
  mapCoords: { xPct: number; yPct: number };
  mapsUrl: string;
  targetPos: Vec3Tuple;
  desktopCamPos: Vec3Tuple;
  mobileCamPos: Vec3Tuple;
  crowdPlaceId?: string;
}

export const LANDMARK_WORLD_COORDS: Record<GhatAnchorId, LandmarkWorldConfig> = {
  ramkund: {
    id: "ramkund",
    beaconPos: [1.5, 1.35, -31.5],
    pinOffsetY: 2.35,
    targetPos: [1.5, 1.85, -32.2],
    desktopCamPos: [4.8, 4.3, -18.2],
    mobileCamPos: [6.2, 5.2, -14.0],
    audioAnchor: [1.5, 2.2, -31.5],
  },
  panchavati: {
    id: "panchavati",
    beaconPos: [-22.0, 5.1, -45.5],
    pinOffsetY: 2.5,
    targetPos: [-21.5, 6.0, -47.0],
    desktopCamPos: [-13.8, 7.8, -28.5],
    mobileCamPos: [-11.8, 8.8, -23.5],
    audioAnchor: [-22.0, 6.0, -45.5],
  },
  tapovan: {
    id: "tapovan",
    beaconPos: [24.5, 2.2, -33.5],
    pinOffsetY: 2.35,
    targetPos: [24.5, 2.9, -35.5],
    desktopCamPos: [15.8, 4.7, -19.8],
    mobileCamPos: [14.5, 5.8, -15.2],
    audioAnchor: [24.5, 3.0, -33.5],
  },
  "kushavarta-kund": {
    id: "kushavarta-kund",
    beaconPos: [-112.0, 11.8, -86.0],
    pinOffsetY: 3.1,
    targetPos: [-120.0, 13.8, -94.0],
    desktopCamPos: [-92.0, 17.5, -58.0],
    mobileCamPos: [-88.0, 19.8, -50.0],
    audioAnchor: [-118.0, 12.0, -92.0],
  },
};

export const EXPLORER_POIS: Record<ExplorerPoiId, ExplorerPoiConfig> = {
  gangadwar: {
    id: "gangadwar",
    filterGroup: "origin",
    categoryKey: "origin",
    region: "trimbakeshwar",
    mapCoords: { xPct: 7, yPct: 38 },
    mapsUrl: "https://www.google.com/maps/search/Brahmagiri+Gangadwar+Trimbakeshwar",
    targetPos: [-144, 24.5, -108],
    desktopCamPos: [-114, 33.5, -72],
    mobileCamPos: [-108, 37.5, -64],
  },
  "kushavarta-kund": {
    id: "kushavarta-kund",
    filterGroup: "ancient",
    categoryKey: "jyotirlinga",
    region: "trimbakeshwar",
    mapCoords: { xPct: 16, yPct: 45 },
    mapsUrl: "https://www.google.com/maps/search/Trimbakeshwar+Jyotirlinga+Temple",
    targetPos: [-120.0, 13.8, -94.0],
    desktopCamPos: [-92.0, 18.5, -58.0],
    mobileCamPos: [-88.0, 21.0, -48.0],
    crowdPlaceId: "kushavarta-kund",
  },
  anjaneri: {
    id: "anjaneri",
    filterGroup: "origin",
    categoryKey: "origin",
    region: "trimbakeshwar",
    mapCoords: { xPct: 33, yPct: 42 },
    mapsUrl: "https://www.google.com/maps/search/Anjaneri+Hills+Nashik",
    targetPos: [-74, 18.5, -94],
    desktopCamPos: [-52, 26.5, -52],
    mobileCamPos: [-48, 30.0, -44],
  },
  pandavleni: {
    id: "pandavleni",
    filterGroup: "ancient",
    categoryKey: "ancient",
    region: "nashik",
    mapCoords: { xPct: 45, yPct: 76 },
    mapsUrl: "https://www.google.com/maps/search/Pandavleni+Caves+Nashik",
    targetPos: [-54, 12.2, 32],
    desktopCamPos: [-32, 18.0, 62],
    mobileCamPos: [-28, 21.0, 68],
  },
  ramkund: {
    id: "ramkund",
    filterGroup: "ancient",
    categoryKey: "ghat",
    region: "nashik",
    mapCoords: { xPct: 60, yPct: 46 },
    mapsUrl: "https://www.google.com/maps/search/Ramkund+Panchavati+Nashik",
    targetPos: [1.5, 2.2, -32.2],
    desktopCamPos: [4.8, 4.8, -17.5],
    mobileCamPos: [6.2, 5.8, -13.0],
    crowdPlaceId: "ramkund",
  },
  kalaram: {
    id: "kalaram",
    filterGroup: "ancient",
    categoryKey: "ancient",
    region: "nashik",
    mapCoords: { xPct: 57, yPct: 37 },
    mapsUrl: "https://www.google.com/maps/search/Shree+Kalaram+Temple+Nashik",
    targetPos: [-13.5, 6.2, -52.0],
    desktopCamPos: [-2.0, 11.5, -34.0],
    mobileCamPos: [0.5, 13.0, -29.0],
  },
  sundarnarayan: {
    id: "sundarnarayan",
    filterGroup: "ancient",
    categoryKey: "ancient",
    region: "nashik",
    mapCoords: { xPct: 64, yPct: 42 },
    mapsUrl: "https://www.google.com/maps/search/Sundarnarayan+Temple+Nashik",
    targetPos: [11.5, 4.5, -39.5],
    desktopCamPos: [14.5, 8.8, -22.5],
    mobileCamPos: [16.0, 10.5, -18.5],
  },
  panchavati: {
    id: "panchavati",
    filterGroup: "ancient",
    categoryKey: "ancient",
    region: "nashik",
    mapCoords: { xPct: 54, yPct: 41 },
    mapsUrl: "https://www.google.com/maps/search/Sita+Gufa+Panchavati+Nashik",
    targetPos: [-21.5, 6.0, -47.0],
    desktopCamPos: [-13.8, 7.8, -28.5],
    mobileCamPos: [-11.8, 8.8, -23.5],
    crowdPlaceId: "panchavati",
  },
  tapovan: {
    id: "tapovan",
    filterGroup: "origin",
    categoryKey: "ghat",
    region: "nashik",
    mapCoords: { xPct: 72, yPct: 48 },
    mapsUrl: "https://www.google.com/maps/search/Tapovan+Nashik",
    targetPos: [26.5, 3.0, -35.5],
    desktopCamPos: [17.8, 5.2, -18.8],
    mobileCamPos: [16.5, 6.4, -14.2],
    crowdPlaceId: "tapovan",
  },
  "trimbak-road": {
    id: "trimbak-road",
    filterGroup: "roads",
    categoryKey: "highway",
    region: "nashik",
    mapCoords: { xPct: 37, yPct: 53 },
    mapsUrl: "https://www.google.com/maps/dir/Ramkund+Nashik/Trimbakeshwar+Temple",
    targetPos: [-56, 7.2, -68],
    desktopCamPos: [-34, 24, -36],
    mobileCamPos: [-30, 29, -28],
  },
  "dwarka-nh160": {
    id: "dwarka-nh160",
    filterGroup: "roads",
    categoryKey: "highway",
    region: "nashik",
    mapCoords: { xPct: 68, yPct: 68 },
    mapsUrl: "https://www.google.com/maps/search/Dwarka+Circle+Nashik",
    targetPos: [36, 7.2, 16],
    desktopCamPos: [20, 26, 48],
    mobileCamPos: [18, 32, 56],
  },
  "nashik-road-nk": {
    id: "nashik-road-nk",
    filterGroup: "city",
    categoryKey: "highway",
    region: "nashik",
    mapCoords: { xPct: 86, yPct: 76 },
    mapsUrl: "https://www.google.com/maps/search/Nashik+Road+Railway+Station",
    targetPos: [72, 5.5, 34],
    desktopCamPos: [54, 24, 62],
    mobileCamPos: [48, 29, 70],
  },
  "ozar-airport": {
    id: "ozar-airport",
    filterGroup: "city",
    categoryKey: "highway",
    region: "nashik",
    mapCoords: { xPct: 88, yPct: 26 },
    mapsUrl: "https://www.google.com/maps/search/Nashik+Airport+Ozar",
    targetPos: [82, 7.0, -64],
    desktopCamPos: [62, 28, -28],
    mobileCamPos: [56, 34, -18],
  },
};
