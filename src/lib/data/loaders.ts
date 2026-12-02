import rawGhats from "@/data/ghats.json";
import rawShahiSnanDates from "@/data/shahiSnanDates.json";
import rawCrowdMock from "@/data/crowd.mock.json";
import rawAkhadas from "@/data/akhadas.json";
import {
  AkhadasDatasetSchema,
  CrowdMockDatasetSchema,
  GhatsDatasetSchema,
  ShahiSnanDatasetSchema,
  type AkhadasDataset,
  type CrowdMockDataset,
  type GhatsDataset,
  type ShahiSnanDataset,
} from "./schemas";

let cachedGhats: GhatsDataset | null = null;
let cachedSnanDates: ShahiSnanDataset | null = null;
let cachedCrowdMock: CrowdMockDataset | null = null;
let cachedAkhadas: AkhadasDataset | null = null;

export function getGhatsData(): GhatsDataset {
  if (!cachedGhats) {
    cachedGhats = GhatsDatasetSchema.parse(rawGhats);
  }
  return cachedGhats;
}

export function getShahiSnanDatesData(): ShahiSnanDataset {
  if (!cachedSnanDates) {
    cachedSnanDates = ShahiSnanDatasetSchema.parse(rawShahiSnanDates);
  }
  return cachedSnanDates;
}

export function getCrowdMockData(): CrowdMockDataset {
  if (!cachedCrowdMock) {
    cachedCrowdMock = CrowdMockDatasetSchema.parse(rawCrowdMock);
  }
  return cachedCrowdMock;
}

export function getAkhadasData(): AkhadasDataset {
  if (!cachedAkhadas) {
    cachedAkhadas = AkhadasDatasetSchema.parse(rawAkhadas);
  }
  return cachedAkhadas;
}
