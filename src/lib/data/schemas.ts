import { z } from "zod";

export const VerificationStatusSchema = z.enum([
  "unverified_placeholder",
  "tentative",
  "official",
]);

export type VerificationStatus = z.infer<typeof VerificationStatusSchema>;

export const LocalizedStringSchema = z.object({
  en: z.string().min(1),
  hi: z.string().min(1),
  mr: z.string().min(1),
});

export type LocalizedString = z.infer<typeof LocalizedStringSchema>;

export const CoordinatesSchema = z.object({
  lat: z.number().min(-90).max(90).nullable(),
  lng: z.number().min(-180).max(180).nullable(),
});

export const GhatPlaceSchema = z.object({
  id: z.string().min(1),
  region: z.enum(["nashik", "trimbakeshwar"]),
  category: z.enum(["ghat", "sacred-precinct", "encampment", "kund"]),
  order: z.number().int().positive(),
  name: LocalizedStringSchema,
  subtitle: LocalizedStringSchema,
  significance: LocalizedStringSchema,
  pilgrimContext: LocalizedStringSchema,
  coordinates: CoordinatesSchema,
  source: z.string().min(1),
  verifiedAt: z.string().nullable(),
  status: VerificationStatusSchema,
});

export type GhatPlace = z.infer<typeof GhatPlaceSchema>;

export const GhatsDatasetSchema = z.object({
  schemaVersion: z.string().min(1),
  datasetNote: z.string().min(1),
  places: z.array(GhatPlaceSchema).min(1),
});

export type GhatsDataset = z.infer<typeof GhatsDatasetSchema>;

export const SnanCategorySchema = z.enum([
  "amrit_snan",
  "milestone",
  "parva_snan",
]);

export type SnanCategory = z.infer<typeof SnanCategorySchema>;

export const SnanOccasionSchema = z
  .object({
    id: z.string().min(1),
    sequenceOrder: z.number().int().positive(),
    category: SnanCategorySchema,
    locationScope: z.enum(["both", "nashik", "trimbakeshwar"]),
    title: LocalizedStringSchema,
    traditionalContext: LocalizedStringSchema,
    dateIso: z.string().nullable(),
    endDateIso: z.string().nullable().optional(),
    dateDisplay: LocalizedStringSchema,
    source: z.string().min(1),
    verifiedAt: z.string().nullable(),
    status: VerificationStatusSchema,
  })
  .superRefine((item, ctx) => {
    if (item.status === "official" && (!item.dateIso || !item.verifiedAt)) {
      ctx.addIssue({
        code: "custom",
        message: "Official Snan entries must provide both dateIso and verifiedAt.",
      });
    }
    if (item.status === "unverified_placeholder" && item.dateIso !== null) {
      ctx.addIssue({
        code: "custom",
        message: "Unverified placeholder Snan entries must keep dateIso as null.",
      });
    }
  });

export type SnanOccasion = z.infer<typeof SnanOccasionSchema>;

export const ShahiSnanDatasetSchema = z.object({
  schemaVersion: z.string().min(1),
  calendarNotice: LocalizedStringSchema,
  occasions: z.array(SnanOccasionSchema).min(1),
});

export type ShahiSnanDataset = z.infer<typeof ShahiSnanDatasetSchema>;

export const AkhadaEntrySchema = z.object({
  id: z.string().min(1),
  order: z.number().int().positive(),
  primaryCenter: z.enum(["nashik", "trimbakeshwar", "both"]),
  sampradaya: LocalizedStringSchema,
  name: LocalizedStringSchema,
  summary: LocalizedStringSchema,
  simhasthaRole: LocalizedStringSchema,
  timingNote: LocalizedStringSchema,
  source: z.string().min(1),
  verifiedAt: z.string().nullable(),
  status: VerificationStatusSchema,
});

export type AkhadaEntry = z.infer<typeof AkhadaEntrySchema>;

export const AkhadasDatasetSchema = z.object({
  schemaVersion: z.string().min(1),
  datasetNote: LocalizedStringSchema,
  akhadas: z.array(AkhadaEntrySchema).min(1),
});

export type AkhadasDataset = z.infer<typeof AkhadasDatasetSchema>;

export const CrowdMockZoneSchema = z.object({
  placeId: z.string().min(1),
  badge: z.literal("DEMO DATA"),
  sampleLevel: z.enum(["low", "moderate", "elevated"]),
  isLive: z.literal(false),
  source: z.string().min(1),
  verifiedAt: z.string().nullable(),
  status: VerificationStatusSchema,
});

export type CrowdMockZone = z.infer<typeof CrowdMockZoneSchema>;

export const CrowdMockDatasetSchema = z.object({
  schemaVersion: z.string().min(1),
  mode: z.literal("DEMO DATA"),
  disclaimer: LocalizedStringSchema,
  zones: z.array(CrowdMockZoneSchema).min(1),
});

export type CrowdMockDataset = z.infer<typeof CrowdMockDatasetSchema>;
