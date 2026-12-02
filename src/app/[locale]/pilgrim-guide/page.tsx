import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { PilgrimGuideInteractive } from "@/components/sections/PilgrimGuideInteractive";
import { OfflineContactCard } from "@/components/ui/OfflineContactCard";
import { VerificationBadge } from "@/components/ui/VerificationBadge";
import { getCrowdMockData, getGhatsData } from "@/lib/data/loaders";
import { buildLocalizedMetadata } from "@/lib/i18n/metadata";
import { Link } from "@/lib/i18n/navigation";
import { routing, type AppLocale } from "@/lib/i18n/routing";

interface GuideItem {
  title: string;
  detail: string;
}

interface RoadmapItem {
  phase: string;
  title: string;
  detail: string;
}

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
    routePath: "/pilgrim-guide",
    title: t("guideTitle"),
    description: t("guideDescription"),
    siteName: t("siteTitle"),
  });
}

export default async function PilgrimGuidePage({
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

  const t = await getTranslations("pilgrimGuide");
  const tSnan = await getTranslations("snanCalendar");
  const crowdMock = getCrowdMockData();
  const ghatsData = getGhatsData();

  const placeNameById = new Map(
    ghatsData.places.map((p) => [p.id, p.name[activeLocale]])
  );

  const etiquetteItems = t.raw("etiquetteItems") as GuideItem[];
  const roadmapItems = t.raw("roadmapItems") as RoadmapItem[];

  return (
    <div className="bg-river-night pt-12 pb-16 sm:pt-16 sm:pb-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <header className="max-w-3xl">
          <p className="inline-flex items-center gap-2.5 text-xs font-medium tracking-[0.2em] text-diya-gold uppercase">
            <span aria-hidden="true" className="h-px w-5 bg-diya-gold/75" />
            {t("eyebrow")}
          </p>
          <h1 className="mt-3 font-display-editorial text-4xl font-semibold text-sacred-ivory sm:text-5xl">
            {t("heading")}
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-muted-ash sm:text-base">
            {t("subheading")}
          </p>
        </header>

        {/* Phase 2 Interactive Entry-Point Orientation + Persistent Checklist */}
        <PilgrimGuideInteractive />

        {/* Phase 6 Offline Family Meeting-Point Contact Card PNG Generator */}
        <OfflineContactCard places={ghatsData.places} />

        {/* Riverfront Etiquette */}
        <section
          aria-labelledby="etiquette-heading"
          className="mt-16 border-t border-[var(--hairline)] pt-12"
        >
          <h2
            id="etiquette-heading"
            className="font-display-editorial text-2xl font-semibold text-sacred-ivory sm:text-3xl"
          >
            {t("etiquetteTitle")}
          </h2>

          <div className="mt-6 grid gap-5 md:grid-cols-2">
            {etiquetteItems.map((item, idx) => (
              <article
                key={idx}
                className="liquid-glass-surface rounded-3xl p-6"
              >
                <span className="font-mono text-xs text-diya-gold">
                  0{idx + 1}
                </span>
                <h3 className="mt-2 font-display-editorial text-xl font-semibold text-sacred-ivory">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-ash">
                  {item.detail}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* Phase 3 Roadmap */}
        <section
          aria-labelledby="roadmap-heading"
          className="mt-16 border-t border-[var(--hairline)] pt-12"
        >
          <div className="max-w-2xl">
            <h2
              id="roadmap-heading"
              className="font-display-editorial text-2xl font-semibold text-sacred-ivory sm:text-3xl"
            >
              {t("roadmapTitle")}
            </h2>
            <p className="mt-2 text-sm text-muted-ash">
              {t("roadmapSubtitle")}
            </p>
          </div>

          <div className="mt-6 grid gap-5 md:grid-cols-2">
            {roadmapItems.map((item, idx) => (
              <article
                key={idx}
                className="liquid-glass-subtle rounded-2xl border border-dashed border-[var(--hairline-gold)] p-6"
              >
                <span className="inline-block rounded-full border border-diya-gold/30 bg-ghat-stone px-3 py-0.5 text-[11px] font-semibold tracking-wider text-diya-gold uppercase">
                  {item.phase}
                </span>
                <h3 className="mt-3 font-display-editorial text-xl font-semibold text-sacred-ivory">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-ash">
                  {item.detail}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* DEMO DATA Schema Contract Preview */}
        <section
          aria-labelledby="demo-contract-heading"
          className="mt-16 border-t border-[var(--hairline)] pt-12"
        >
          <div className="rounded-xl border border-diya-ember/45 bg-ghat-stone/75 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2
                id="demo-contract-heading"
                className="font-display-editorial text-xl font-semibold text-sacred-ivory sm:text-2xl"
              >
                {t("demoSectionTitle")}
              </h2>
              <span className="rounded-full border border-diya-ember/60 bg-diya-ember/20 px-3 py-1 font-mono text-xs font-bold tracking-widest text-diya-ember uppercase">
                {crowdMock.mode}
              </span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-sacred-ivory/90">
              {crowdMock.disclaimer[activeLocale]}
            </p>

            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {crowdMock.zones.map((zone) => (
                <div
                  key={zone.placeId}
                  className="rounded-xl border border-[var(--hairline)] bg-[var(--glass-surface-subtle)] p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display-editorial text-lg font-semibold text-sacred-ivory">
                      {placeNameById.get(zone.placeId) ?? zone.placeId}
                    </span>
                    <span className="rounded border border-diya-ember/50 bg-diya-ember/15 px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-diya-ember uppercase">
                      {zone.badge}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-diya-gold">
                    {t(`demoLevels.${zone.sampleLevel}`)}
                  </p>
                  <p className="mt-1 text-[11px] text-muted-ash">
                    {t("notLiveNote")}
                  </p>
                  <div className="mt-3">
                    <VerificationBadge status={zone.status} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <div className="mt-12 flex flex-wrap gap-4 border-t border-[var(--hairline)] pt-8">
          <Link
            href="/"
            className="rounded-full border border-[var(--hairline)] bg-ghat-stone/70 px-5 py-2.5 text-sm font-medium text-sacred-ivory transition-colors hover:border-diya-gold/50 hover:text-diya-gold"
          >
            {tSnan("backHome")}
          </Link>
          <Link
            href="/snan-calendar"
            className="liquid-glass-pill-active rounded-full px-5 py-2.5 text-sm font-semibold transition-transform active:scale-95"
          >
            {tSnan("heading")}
          </Link>
        </div>
      </div>
    </div>
  );
}
