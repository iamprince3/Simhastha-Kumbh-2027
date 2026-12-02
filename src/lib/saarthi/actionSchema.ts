import { z } from "zod";
import type { GhatAnchorId } from "@/lib/scene/landmarkCoords";

export const SaarthiGhatIdSchema = z.enum([
  "ramkund",
  "panchavati",
  "tapovan",
  "trimbakeshwar",
]);

export type SaarthiGhatId = z.infer<typeof SaarthiGhatIdSchema>;

export const SaarthiTimePresetSchema = z.enum([
  "scroll",
  "dawn",
  "noon",
  "sunset",
  "mahaAarti",
]);

export const SaarthiSectionTargetSchema = z.enum([
  "hero",
  "sacred-story",
  "sacred-route",
  "snan-calendar",
  "pilgrim-guide",
]);

export const SaarthiActionSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("focus_ghat"),
    ghatId: SaarthiGhatIdSchema,
  }),
  z.object({
    type: z.literal("return_to_journey"),
  }),
  z.object({
    type: z.literal("set_time_of_day"),
    preset: SaarthiTimePresetSchema,
  }),
  z.object({
    type: z.literal("offer_diya"),
    wish: z.string().max(60).optional(),
  }),
  z.object({
    type: z.literal("open_hud_panel"),
    panel: z.enum(["crowd", "emergency", "none"]),
  }),
  z.object({
    type: z.literal("navigate_section"),
    target: SaarthiSectionTargetSchema,
  }),
  z.object({
    type: z.literal("open_route_explorer"),
    route: z.enum(["railway", "bus", "trimbakeshwar"]),
  }),
  z.object({
    type: z.literal("simulate_crowd_twin"),
    preset: z.enum(["normal", "ramkund_surge", "peak_snan"]),
    enableOverlay: z.boolean().default(true),
  }),
]);

export type SaarthiAction = z.infer<typeof SaarthiActionSchema>;

export const SaarthiResponseSchema = z.object({
  reply: z.string().min(1).max(420),
  spokenReply: z.string().min(1).max(320),
  actions: z.array(SaarthiActionSchema).max(3),
  mode: z.enum(["ai", "grounded-local"]),
  citations: z.array(z.string()).optional(),
});

export type SaarthiResponse = z.infer<typeof SaarthiResponseSchema>;

export const SaarthiRequestSchema = z.object({
  query: z.string().trim().min(1).max(300),
  locale: z.enum(["en", "hi", "mr"]).default("en"),
});

export function saarthiGhatToAnchorId(ghatId: SaarthiGhatId): GhatAnchorId {
  return ghatId === "trimbakeshwar" ? "kushavarta-kund" : ghatId;
}
