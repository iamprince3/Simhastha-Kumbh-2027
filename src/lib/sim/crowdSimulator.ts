import { z } from "zod";
import type { CrowdMockDataset, GhatPlace } from "@/lib/data/schemas";

export const SimulationPresetSchema = z.enum([
  "normal",
  "ramkund_surge",
  "peak_snan",
]);

export type SimulationPreset = z.infer<typeof SimulationPresetSchema>;

export const SimulatedCrowdLevelSchema = z.enum([
  "calm",
  "moderate",
  "high",
  "diverted",
]);

export type SimulatedCrowdLevel = z.infer<typeof SimulatedCrowdLevelSchema>;

export const SimulatedZoneStatusSchema = z.object({
  placeId: z.string().min(1),
  region: z.enum(["nashik", "trimbakeshwar"]),
  badge: z.literal("DEMO DATA"),
  level: SimulatedCrowdLevelSchema,
  loadPercent: z.number().int().min(0).max(100),
  isLive: z.literal(false),
});

export type SimulatedZoneStatus = z.infer<typeof SimulatedZoneStatusSchema>;

export const SimulationResultSchema = z.object({
  preset: SimulationPresetSchema,
  mode: z.literal("DEMO DATA"),
  zones: z.array(SimulatedZoneStatusSchema).min(1),
  alternativePlaceIds: z.array(z.string()),
  rationaleKey: z.enum([
    "normal_rationale",
    "ramkund_surge_rationale",
    "peak_snan_rationale",
  ]),
});

export type SimulationResult = z.infer<typeof SimulationResultSchema>;

interface PresetProfile {
  levels: Record<string, { level: SimulatedCrowdLevel; loadPercent: number }>;
  rationaleKey: SimulationResult["rationaleKey"];
}

const PRESET_PROFILES: Record<SimulationPreset, PresetProfile> = {
  normal: {
    levels: {
      ramkund: { level: "moderate", loadPercent: 54 },
      tapovan: { level: "calm", loadPercent: 28 },
      panchavati: { level: "moderate", loadPercent: 46 },
      sadhugram: { level: "calm", loadPercent: 22 },
      "kushavarta-kund": { level: "moderate", loadPercent: 48 },
    },
    rationaleKey: "normal_rationale",
  },
  ramkund_surge: {
    levels: {
      ramkund: { level: "diverted", loadPercent: 93 },
      panchavati: { level: "high", loadPercent: 79 },
      tapovan: { level: "calm", loadPercent: 34 },
      sadhugram: { level: "calm", loadPercent: 30 },
      "kushavarta-kund": { level: "moderate", loadPercent: 52 },
    },
    rationaleKey: "ramkund_surge_rationale",
  },
  peak_snan: {
    levels: {
      ramkund: { level: "diverted", loadPercent: 96 },
      "kushavarta-kund": { level: "high", loadPercent: 88 },
      panchavati: { level: "high", loadPercent: 83 },
      tapovan: { level: "moderate", loadPercent: 60 },
      sadhugram: { level: "moderate", loadPercent: 54 },
    },
    rationaleKey: "peak_snan_rationale",
  },
};

function mapSampleFallback(
  sampleLevel: "low" | "moderate" | "elevated"
): { level: SimulatedCrowdLevel; loadPercent: number } {
  switch (sampleLevel) {
    case "low":
      return { level: "calm", loadPercent: 25 };
    case "elevated":
      return { level: "high", loadPercent: 80 };
    case "moderate":
    default:
      return { level: "moderate", loadPercent: 50 };
  }
}

export function runCrowdSimulation(
  preset: SimulationPreset,
  crowdMock: CrowdMockDataset,
  places: GhatPlace[]
): SimulationResult {
  const validPreset = SimulationPresetSchema.parse(preset);
  const profile = PRESET_PROFILES[validPreset];

  const regionByPlaceId = new Map(places.map((p) => [p.id, p.region]));

  const zones: SimulatedZoneStatus[] = crowdMock.zones.map((zone) => {
    const presetEntry =
      profile.levels[zone.placeId] ?? mapSampleFallback(zone.sampleLevel);

    return {
      placeId: zone.placeId,
      region: regionByPlaceId.get(zone.placeId) ?? "nashik",
      badge: "DEMO DATA",
      level: presetEntry.level,
      loadPercent: presetEntry.loadPercent,
      isLive: false,
    };
  });

  // Suggest calmer alternatives whenever any primary bathing site is high or diverted
  const hasPressure = zones.some(
    (z) => z.level === "high" || z.level === "diverted"
  );

  const alternativePlaceIds = hasPressure
    ? [...zones]
        .filter((z) => z.level === "calm" || z.level === "moderate")
        .sort((a, b) => a.loadPercent - b.loadPercent)
        .slice(0, 2)
        .map((z) => z.placeId)
    : [...zones]
        .filter((z) => z.level === "calm")
        .sort((a, b) => a.loadPercent - b.loadPercent)
        .slice(0, 2)
        .map((z) => z.placeId);

  return SimulationResultSchema.parse({
    preset: validPreset,
    mode: "DEMO DATA",
    zones,
    alternativePlaceIds,
    rationaleKey: profile.rationaleKey,
  });
}
