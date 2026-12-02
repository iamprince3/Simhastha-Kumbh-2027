"use client";

import React, { useMemo, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import type { SnanCategory, SnanOccasion } from "@/lib/data/schemas";
import type { AppLocale } from "@/lib/i18n/routing";
import { LiquidGlassPillBar } from "@/components/ui/LiquidGlassPrimitives";
import { VerificationBadge } from "@/components/ui/VerificationBadge";

type SnanFilter = "all" | "amrit_snan" | "parva_snan";

interface SnanCalendarInteractiveProps {
  occasions: SnanOccasion[];
  locale: AppLocale;
  initialDateIso: string;
}

const subscribeNoop = () => () => {};

function getClientLocalDateIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function SnanCalendarInteractive({
  occasions,
  locale,
  initialDateIso,
}: SnanCalendarInteractiveProps) {
  const t = useTranslations("snanCalendar");
  const [filter, setFilter] = useState<SnanFilter>("all");

  const todayIso = useSyncExternalStore(
    subscribeNoop,
    getClientLocalDateIso,
    () => initialDateIso
  );

  const sortedOccasions = useMemo(
    () => [...occasions].sort((a, b) => a.sequenceOrder - b.sequenceOrder),
    [occasions]
  );

  const nextUpcomingId = useMemo(() => {
    const next = sortedOccasions.find((item) => {
      const compareIso = item.endDateIso ?? item.dateIso;
      return compareIso ? compareIso >= todayIso : false;
    });
    return next?.id ?? null;
  }, [sortedOccasions, todayIso]);

  const visibleOccasions = useMemo(() => {
    if (filter === "all") return sortedOccasions;
    return sortedOccasions.filter((item) => item.category === filter);
  }, [sortedOccasions, filter]);

  const filterOptions: { id: SnanFilter; label: string }[] = [
    { id: "all", label: t("filters.all") },
    { id: "amrit_snan", label: t("filters.amrit_snan") },
    { id: "parva_snan", label: t("filters.parva_snan") },
  ];

  const categoryStyles: Record<SnanCategory, string> = {
    amrit_snan: "border-diya-gold/55 bg-diya-gold/14 text-diya-gold",
    milestone: "border-[var(--hairline-gold)] bg-[var(--glass-surface-subtle)] text-sacred-ivory",
    parva_snan: "border-[var(--hairline)] bg-[var(--glass-surface-subtle)] text-muted-ash",
  };

  return (
    <section aria-label={t("heading")} className="mt-8 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <LiquidGlassPillBar
          ariaLabel={t("filtersAria")}
          options={filterOptions}
          activeId={filter}
          onSelect={setFilter}
        />

        <span className="rounded-full border border-diya-ember/40 bg-diya-ember/12 px-3 py-1 font-mono text-[10px] font-bold tracking-wider text-diya-ember uppercase">
          {t("crowdDemoNote")}
        </span>
      </div>

      <div className="space-y-4">
        {visibleOccasions.map((occasion) => {
          const compareIso = occasion.endDateIso ?? occasion.dateIso;
          const isCompleted = Boolean(compareIso && compareIso < todayIso);
          const isNextUpcoming = occasion.id === nextUpcomingId;
          const orderNum = String(occasion.sequenceOrder).padStart(2, "0");

          return (
            <article
              key={occasion.id}
              className={`rounded-3xl p-6 transition-[border-color,opacity,transform] duration-300 ${
                isNextUpcoming
                  ? "liquid-glass-strong ring-2 ring-diya-gold/50"
                  : isCompleted
                    ? "liquid-glass-subtle opacity-80"
                    : "liquid-glass-surface hover:border-diya-gold/40"
              }`}
            >
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div className="flex items-start gap-4">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border font-mono text-xs font-semibold ${
                      isNextUpcoming
                        ? "liquid-glass-pill-active border-transparent"
                        : "border-diya-gold/35 bg-[var(--glass-surface-subtle)] text-diya-gold"
                    }`}
                  >
                    {orderNum}
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display-editorial text-2xl font-semibold text-sacred-ivory">
                        {occasion.title[locale]}
                      </h2>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold tracking-wider uppercase ${categoryStyles[occasion.category]}`}
                      >
                        {t(`categories.${occasion.category}`)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-medium tracking-wider text-muted-ash uppercase">
                      {t(`scopes.${occasion.locationScope}`)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {isCompleted && (
                    <span className="rounded-full border border-[var(--hairline)] bg-[var(--glass-surface-subtle)] px-2.5 py-0.5 text-[11px] font-medium text-muted-ash">
                      {t("badges.completed")}
                    </span>
                  )}
                  {isNextUpcoming && (
                    <span className="liquid-glass-pill-active rounded-full px-2.5 py-0.5 text-[11px] font-semibold shadow-sm">
                      {t("badges.nextUpcoming")}
                    </span>
                  )}
                  <VerificationBadge status={occasion.status} />
                </div>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-sacred-ivory/85">
                {occasion.traditionalContext[locale]}
              </p>

              <dl className="mt-5 grid gap-4 border-t border-[var(--hairline)] pt-4 text-xs sm:grid-cols-3">
                <div>
                  <dt className="text-muted-ash">{t("columns.dateStatus")}</dt>
                  <dd className="mt-1 font-semibold text-diya-gold">
                    {occasion.dateDisplay[locale]}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-ash">{t("verifiedAtLabel")}</dt>
                  <dd className="mt-1 font-mono text-[11px] text-sacred-ivory/85">
                    {occasion.verifiedAt ?? t("unverifiedDate")}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-ash">{t("sourceLabel")}</dt>
                  <dd className="mt-1 text-muted-ash">{occasion.source}</dd>
                </div>
              </dl>
            </article>
          );
        })}
      </div>
    </section>
  );
}
