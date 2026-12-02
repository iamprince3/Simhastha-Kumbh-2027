import { z } from "zod";

export const DiyaGhatZoneSchema = z.enum([
  "ramkund",
  "panchavati",
  "tapovan",
  "trimbakeshwar",
  "river",
]);

export type DiyaGhatZone = z.infer<typeof DiyaGhatZoneSchema>;

export const PublishDiyaPayloadSchema = z.object({
  clientId: z.string().uuid(),
  wish: z.string().max(120).optional(),
  ghatZone: DiyaGhatZoneSchema.default("river"),
  locale: z.enum(["en", "hi", "mr"]).default("en"),
});

export type PublishDiyaPayload = z.infer<typeof PublishDiyaPayloadSchema>;

export const LiveDiyaEventSchema = z.object({
  id: z.string().min(1),
  clientId: z.string().uuid(),
  wish: z.string().max(48).optional(),
  ghatZone: DiyaGhatZoneSchema,
  locale: z.enum(["en", "hi", "mr"]),
  createdAt: z.string(),
  replay: z.boolean().optional(),
});

export type LiveDiyaEvent = z.infer<typeof LiveDiyaEventSchema>;

const URL_OR_DOMAIN_RE =
  /(https?:\/\/|www\.|[a-z0-9-]+\.(com|in|org|net|io|co|xyz|info|biz|app|dev)\b)/i;
const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE_RE = /(\+?\d[\d\s\-()]{6,}\d)/;
const EXCESSIVE_REPEAT_RE = /(.)\1{4,}/u;

// Multilingual blocklist (EN / HI / MR abusive terms & commercial spam markers)
const BLOCKED_TERMS = [
  "fuck",
  "shit",
  "bitch",
  "asshole",
  "bastard",
  "porn",
  "sex",
  "casino",
  "betting",
  "crypto",
  "whatsapp",
  "telegram",
  "madarchod",
  "bhenchod",
  "chutiya",
  "harami",
  "kamina",
  "randi",
  "gaandu",
  "मादरचोद",
  "बहनचोद",
  "चूतिया",
  "हरामी",
  "रंडी",
  "गांडू",
  "भोसडी",
  "आईघाल्या",
  "मादरजात",
  "झवाड्या",
];

/**
 * Sanitizes and moderates optional shared wishes.
 * If a wish contains URLs, phone numbers, spam repetition, or abusive words,
 * it is silently redacted to undefined so the anonymous glowing diya still floats peacefully.
 */
export function sanitizeAndModerateWish(raw?: string): {
  wish?: string;
  redacted: boolean;
} {
  if (!raw) return { wish: undefined, redacted: false };

  const cleaned = raw
    .replace(/<[^>]*>/g, "")
    .replace(/[\u0000-\u001F\u007F<>]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) {
    return { wish: undefined, redacted: false };
  }

  const lower = cleaned.toLowerCase();
  if (
    URL_OR_DOMAIN_RE.test(lower) ||
    EMAIL_RE.test(lower) ||
    PHONE_RE.test(lower) ||
    EXCESSIVE_REPEAT_RE.test(cleaned) ||
    BLOCKED_TERMS.some((term) => lower.includes(term))
  ) {
    return { wish: undefined, redacted: true };
  }

  return {
    wish: cleaned.slice(0, 48).trimEnd(),
    redacted: false,
  };
}
