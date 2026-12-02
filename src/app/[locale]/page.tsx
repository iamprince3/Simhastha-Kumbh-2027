import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { Godavari3DBackdrop } from "@/components/scenes/Godavari3DBackdrop";
import {
  ALL_BACKDROP_LAYER_IDS,
  type BackdropLayerId,
} from "@/components/scenes/proceduralBackdropTextures";
import {
  ALL_HDRI_PRESET_KEYS,
  type HdriPresetKey,
} from "@/lib/scene/hdriEnvironment";
import {
  ALL_OPTIONAL_MODEL_KEYS,
  type OptionalModelKey,
} from "@/components/scenes/architecturalLandmarks";
import { HeroSection } from "@/components/sections/HeroSection";
import { SacredRouteMap } from "@/components/sections/SacredRouteMap";
import { SacredStorySection } from "@/components/sections/SacredStorySection";
import { SnanTimeline } from "@/components/sections/SnanTimeline";
import {
  getAkhadasData,
  getGhatsData,
  getShahiSnanDatesData,
} from "@/lib/data/loaders";
import { buildLocalizedMetadata } from "@/lib/i18n/metadata";
import { routing, type AppLocale } from "@/lib/i18n/routing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const activeLocale: AppLocale = hasLocale(routing.locales, locale)
    ? (locale as AppLocale)
    : routing.defaultLocale;

  const t = await getTranslations({
    locale: activeLocale,
    namespace: "meta",
  });

  return buildLocalizedMetadata({
    locale: activeLocale,
    routePath: "",
    title: t("siteTitle"),
    description: t("siteDescription"),
    siteName: t("siteTitle"),
  });
}

function getAvailableBackdropLayers(): BackdropLayerId[] {
  const dir = path.join(process.cwd(), "public", "assets", "layers");
  return ALL_BACKDROP_LAYER_IDS.filter((id) =>
    fs.existsSync(path.join(dir, `${id}.webp`))
  );
}

function getAvailableHdriPresets(): HdriPresetKey[] {
  const dir = path.join(process.cwd(), "public", "hdri");
  return ALL_HDRI_PRESET_KEYS.filter((key) =>
    fs.existsSync(path.join(dir, `${key}.hdr`))
  );
}

function getAvailableModels(): OptionalModelKey[] {
  const dir = path.join(process.cwd(), "public", "models");
  return ALL_OPTIONAL_MODEL_KEYS.filter((key) =>
    fs.existsSync(path.join(dir, `${key}.glb`))
  );
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  const activeLocale = locale as AppLocale;
  setRequestLocale(activeLocale);

  const ghatsData = getGhatsData();
  const snanData = getShahiSnanDatesData();
  const akhadasData = getAkhadasData();
  const availableLayers = getAvailableBackdropLayers();
  const availableHdris = getAvailableHdriPresets();
  const availableModels = getAvailableModels();

  return (
    <>
      <Godavari3DBackdrop
        availableLayers={availableLayers}
        availableHdris={availableHdris}
        availableModels={availableModels}
      />
      <HeroSection />
      <SacredStorySection />
      <SacredRouteMap places={ghatsData.places} />
      <SnanTimeline
        occasions={snanData.occasions}
        akhadas={akhadasData.akhadas}
        calendarNotice={snanData.calendarNotice[activeLocale]}
      />
    </>
  );
}
