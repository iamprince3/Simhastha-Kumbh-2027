"use client";

import React, { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { GhatPlace } from "@/lib/data/schemas";
import type { AppLocale } from "@/lib/i18n/routing";
import { VerificationBadge } from "@/components/ui/VerificationBadge";

interface SacredPlacesSectionProps {
  places: GhatPlace[];
}

type RegionFilter = "all" | "nashik" | "trimbakeshwar";

function PlaceCard({
  place,
  locale,
}: {
  place: GhatPlace;
  locale: AppLocale;
}) {
  const t = useTranslations("sacredPlaces");
  const hasCoords =
    place.coordinates.lat !== null && place.coordinates.lng !== null;

  return (
    <article className="flex flex-col justify-between rounded-xl border border-[var(--hairline)] bg-ghat-stone/65 p-6 transition-colors hover:border-diya-gold/35">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-medium tracking-[0.16em] text-diya-gold uppercase">
            {t(`categories.${place.category}`)}
          </span>
          <VerificationBadge status={place.status} />
        </div>

        <h3 className="mt-4 font-display-editorial text-2xl font-semibold text-sacred-ivory sm:text-3xl">
          {place.name[locale]}
        </h3>
        <p className="mt-1 text-xs font-medium tracking-wide text-muted-ash">
          {place.subtitle[locale]}
        </p>

        <p className="mt-4 text-sm leading-relaxed text-sacred-ivory/90">
          {place.significance[locale]}
        </p>

        <div className="mt-5 rounded-lg border border-[var(--hairline)] bg-ink/45 p-3.5">
          <p className="text-[11px] font-semibold tracking-[0.14em] text-muted-ash uppercase">
            {t("labels.pilgrimContext")}
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-muted-ash">
            {place.pilgrimContext[locale]}
          </p>
        </div>
      </div>

      <dl className="mt-6 space-y-2 border-t border-[var(--hairline)] pt-4 text-xs text-muted-ash">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <dt className="font-medium text-sacred-ivory/80">
            {t("labels.coordinates")}:
          </dt>
          <dd className="font-mono text-[11px]">
            {hasCoords
              ? `${place.coordinates.lat}, ${place.coordinates.lng}`
              : t(`regions.${place.region}`)}
          </dd>
        </div>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <dt className="font-medium text-sacred-ivory/80">
            {t("labels.source")}:
          </dt>
          <dd className="text-right text-[11px] text-muted-ash/90">
            {place.source}
          </dd>
        </div>
      </dl>
    </article>
  );
}

export function SacredPlacesSection({ places }: SacredPlacesSectionProps) {
  const t = useTranslations("sacredPlaces");
  const locale = useLocale() as AppLocale;
  const [filter, setFilter] = useState<RegionFilter>("all");

  const nashikPlaces = useMemo(
    () =>
      places
        .filter((p) => p.region === "nashik")
        .sort((a, b) => a.order - b.order),
    [places]
  );

  const trimbakPlaces = useMemo(
    () =>
      places
        .filter((p) => p.region === "trimbakeshwar")
        .sort((a, b) => a.order - b.order),
    [places]
  );

  const showNashik = filter === "all" || filter === "nashik";
  const showTrimbak = filter === "all" || filter === "trimbakeshwar";

  return (
    <section
      id="sacred-places"
      aria-labelledby="sacred-places-heading"
      className="scroll-mt-20 border-t border-[var(--hairline)] bg-river-night py-20 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2.5 text-xs font-medium tracking-[0.2em] text-diya-gold uppercase">
              <span aria-hidden="true" className="h-px w-5 bg-diya-gold/75" />
              {t("eyebrow")}
            </p>
            <h2
              id="sacred-places-heading"
              className="mt-3 font-display-editorial text-3xl font-semibold text-sacred-ivory sm:text-4xl lg:text-5xl"
            >
              {t("heading")}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-ash sm:text-base">
              {t("subheading")}
            </p>
          </div>

          {/* Region Filter Tabs */}
          <div
            role="tablist"
            aria-label={t("heading")}
            className="liquid-glass-subtle inline-flex flex-wrap gap-1.5 self-start rounded-full p-1"
          >
            {(["all", "nashik", "trimbakeshwar"] as const).map((key) => {
              const active = filter === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(key)}
                  className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-medium transition-all active:scale-95 ${
                    active
                      ? "liquid-glass-pill-active font-semibold"
                      : "text-muted-ash hover:text-sacred-ivory"
                  }`}
                >
                  {t(`filters.${key}`)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-12 space-y-14">
          {showNashik && (
            <div>
              <div className="mb-6 flex items-center gap-4">
                <span className="inline-flex items-center gap-2 rounded-full border border-diya-gold/30 bg-ghat-stone px-3.5 py-1 text-xs font-semibold tracking-[0.14em] text-diya-gold uppercase">
                  {t("regions.nashik")}
                </span>
                <span
                  aria-hidden="true"
                  className="h-px flex-1 bg-[var(--hairline)]"
                />
                <span className="font-mono text-xs text-muted-ash">
                  0{nashikPlaces.length}
                </span>
              </div>

              <div className="grid gap-6 md:grid-cols-2">
                {nashikPlaces.map((place) => (
                  <PlaceCard
                    key={place.id}
                    place={place}
                    locale={locale}
                  />
                ))}
              </div>
            </div>
          )}

          {showTrimbak && (
            <div>
              <div className="mb-6 flex items-center gap-4">
                <span className="inline-flex items-center gap-2 rounded-full border border-saffron/35 bg-ghat-stone px-3.5 py-1 text-xs font-semibold tracking-[0.14em] text-saffron uppercase">
                  {t("regions.trimbakeshwar")}
                </span>
                <span
                  aria-hidden="true"
                  className="h-px flex-1 bg-[var(--hairline)]"
                />
                <span className="font-mono text-xs text-muted-ash">
                  0{trimbakPlaces.length}
                </span>
              </div>

              <div className="grid gap-6 md:grid-cols-2">
                {trimbakPlaces.map((place) => (
                  <PlaceCard
                    key={place.id}
                    place={place}
                    locale={locale}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
