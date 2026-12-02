import type { Metadata } from "next";
import { routing, type AppLocale } from "./routing";

const FALLBACK_SITE_URL = "https://simhasthakumbh2027.in";

export function getSiteBaseUrl(): URL {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!raw) return new URL(FALLBACK_SITE_URL);
  try {
    return new URL(raw);
  } catch {
    return new URL(FALLBACK_SITE_URL);
  }
}

const OG_LOCALE_MAP: Record<AppLocale, string> = {
  en: "en_IN",
  hi: "hi_IN",
  mr: "mr_IN",
};

export function buildLocalizedMetadata({
  locale,
  routePath,
  title,
  description,
  siteName,
}: {
  locale: AppLocale;
  routePath: "" | "/snan-calendar" | "/pilgrim-guide";
  title: string;
  description: string;
  siteName: string;
}): Metadata {
  const canonicalPath = `/${locale}${routePath}`;
  const languagePaths: Record<string, string> = {};
  for (const loc of routing.locales) {
    languagePaths[loc] = `/${loc}${routePath}`;
  }
  languagePaths["x-default"] = `/${routing.defaultLocale}${routePath}`;

  const alternateLocale = routing.locales
    .filter((l) => l !== locale)
    .map((l) => OG_LOCALE_MAP[l]);

  return {
    title,
    description,
    manifest: "/manifest.webmanifest",
    alternates: {
      canonical: canonicalPath,
      languages: languagePaths,
    },
    openGraph: {
      type: "website",
      locale: OG_LOCALE_MAP[locale],
      alternateLocale,
      url: canonicalPath,
      siteName,
      title,
      description,
      images: [
        {
          url: "/icons/icon-512.png",
          width: 512,
          height: 512,
          alt: siteName,
        },
      ],
    },
    twitter: {
      card: "summary",
      title,
      description,
      images: ["/icons/icon-512.png"],
    },
  };
}
