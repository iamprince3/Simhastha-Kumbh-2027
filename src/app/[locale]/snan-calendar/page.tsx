import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { SnanCalendarInteractive } from "@/components/sections/SnanCalendarInteractive";
import { VerificationBadge } from "@/components/ui/VerificationBadge";
import {
  getAkhadasData,
  getShahiSnanDatesData,
} from "@/lib/data/loaders";
import { buildLocalizedMetadata } from "@/lib/i18n/metadata";
import { Link } from "@/lib/i18n/navigation";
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
    routePath: "/snan-calendar",
    title: t("snanTitle"),
    description: t("snanDescription"),
    siteName: t("siteTitle"),
  });
}

export default async function SnanCalendarPage({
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

  const t = await getTranslations("snanCalendar");
  const tTimeline = await getTranslations("snanTimeline");
  const snanData = getShahiSnanDatesData();
  const akhadasData = getAkhadasData();

  const occasions = [...snanData.occasions].sort(
    (a, b) => a.sequenceOrder - b.sequenceOrder
  );
  const akhadas = [...akhadasData.akhadas].sort((a, b) => a.order - b.order);
  const initialDateIso = new Date().toISOString().slice(0, 10);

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

        {/* Prominent Verification Integrity Notice */}
        <section
          aria-labelledby="snan-verification-notice"
          className="liquid-glass-surface mt-10 rounded-3xl border-diya-gold/35 p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2
              id="snan-verification-notice"
              className="font-display-editorial text-xl font-semibold text-diya-gold sm:text-2xl"
            >
              {t("noticeTitle")}
            </h2>
            <span className="rounded-full border border-emerald-600/40 bg-emerald-600/12 px-3 py-1 text-[11px] font-semibold tracking-wider text-sacred-ivory uppercase">
              {t("verifiedTag")}
            </span>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-sacred-ivory/90">
            {snanData.calendarNotice[activeLocale]}
          </p>
        </section>

        {/* Filterable Official 2026–2028 Occasions */}
        <SnanCalendarInteractive
          occasions={occasions}
          locale={activeLocale}
          initialDateIso={initialDateIso}
        />

        {/* Traditional Akhada Traditions Section */}
        <section
          aria-labelledby="snan-akhadas-heading"
          className="mt-16 border-t border-[var(--hairline)] pt-12"
        >
          <div className="max-w-3xl">
            <p className="inline-flex items-center gap-2.5 text-xs font-medium tracking-[0.2em] text-diya-gold uppercase">
              <span aria-hidden="true" className="h-px w-5 bg-diya-gold/75" />
              {tTimeline("akhadasEyebrow")}
            </p>
            <h2
              id="snan-akhadas-heading"
              className="mt-3 font-display-editorial text-3xl font-semibold text-sacred-ivory sm:text-4xl"
            >
              {tTimeline("akhadasHeading")}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-ash">
              {akhadasData.datasetNote[activeLocale]}
            </p>
          </div>

          <div className="mt-8 grid gap-6 md:grid-cols-2">
            {akhadas.map((item) => (
              <article
                key={item.id}
                className="liquid-glass-surface flex flex-col justify-between rounded-3xl p-6"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold tracking-[0.14em] text-diya-gold uppercase">
                      {item.sampradaya[activeLocale]}
                    </span>
                    <VerificationBadge status={item.status} />
                  </div>

                  <h3 className="mt-3 font-display-editorial text-2xl font-semibold text-sacred-ivory">
                    {item.name[activeLocale]}
                  </h3>
                  <p className="mt-1 text-xs font-medium text-muted-ash">
                    {tTimeline(`centers.${item.primaryCenter}`)}
                  </p>

                  <p className="mt-4 text-sm leading-relaxed text-sacred-ivory/90">
                    {item.summary[activeLocale]}
                  </p>

                  <div className="mt-4 rounded-xl border border-[var(--hairline)] bg-[var(--glass-surface-subtle)] p-3.5">
                    <p className="text-[11px] font-semibold tracking-[0.12em] text-muted-ash uppercase">
                      {tTimeline("roleLabel")}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-muted-ash">
                      {item.simhasthaRole[activeLocale]}
                    </p>
                  </div>
                </div>

                <dl className="mt-5 space-y-1.5 border-t border-[var(--hairline)] pt-4 text-xs text-muted-ash">
                  <div className="flex flex-wrap justify-between gap-2">
                    <dt className="text-sacred-ivory/80">
                      {tTimeline("timingNoteLabel")}:
                    </dt>
                    <dd className="font-medium text-diya-ember">
                      {item.timingNote[activeLocale]}
                    </dd>
                  </div>
                  <div className="text-[11px]">
                    <dt className="inline text-sacred-ivory/75">
                      {t("sourceLabel")}:{" "}
                    </dt>
                    <dd className="inline">{item.source}</dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>
        </section>

        <div className="mt-12 flex flex-wrap gap-4 border-t border-[var(--hairline)] pt-8">
          <Link
            href="/"
            className="rounded-full border border-[var(--hairline)] bg-ghat-stone/70 px-5 py-2.5 text-sm font-medium text-sacred-ivory transition-colors hover:border-diya-gold/50 hover:text-diya-gold"
          >
            {t("backHome")}
          </Link>
          <Link
            href="/pilgrim-guide"
            className="liquid-glass-pill-active rounded-full px-5 py-2.5 text-sm font-semibold transition-transform active:scale-95"
          >
            {t("viewGuide")}
          </Link>
        </div>
      </div>
    </div>
  );
}
