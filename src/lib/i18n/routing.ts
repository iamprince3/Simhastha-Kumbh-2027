import { defineRouting } from "next-intl/routing";

export const LOCALES = ["en", "hi", "mr"] as const;
export type AppLocale = (typeof LOCALES)[number];

export const routing = defineRouting({
  locales: LOCALES,
  defaultLocale: "en",
  localePrefix: "as-needed",
});

export function isValidLocale(value: string): value is AppLocale {
  return (LOCALES as readonly string[]).includes(value);
}
