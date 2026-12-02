"use client";

import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useLocale, useTranslations } from "next-intl";
import type { AkhadaEntry, SnanOccasion } from "@/lib/data/schemas";
import type { AppLocale } from "@/lib/i18n/routing";
import { useCapability } from "@/lib/capability/CapabilityProvider";
import { Link } from "@/lib/i18n/navigation";

interface SnanTimelineProps {
  occasions: SnanOccasion[];
  akhadas: AkhadaEntry[];
  calendarNotice: string;
}

type DateFilter = "all" | "amrit_snan" | "parva_snan";

const subscribeNoop = () => () => {};

function getClientLocalDateIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const HELPLINE_NUMBERS = [
  { number: "112", key: "emergency" },
  { number: "108", key: "ambulance" },
  { number: "100", key: "police" },
  { number: "101", key: "fire" },
] as const;

export function SnanTimeline({
  occasions,
  akhadas,
  calendarNotice,
}: SnanTimelineProps) {
  void akhadas;
  void calendarNotice;
  const tTimeline = useTranslations("snanTimeline");
  const tCalendar = useTranslations("snanCalendar");
  const tHelp = useTranslations("spatialSheet.help.labels");
  const tNav = useTranslations("nav");
  const locale = useLocale() as AppLocale;
  const { effectiveReducedMotion } = useCapability();

  const [filter, setFilter] = useState<DateFilter>("all");
  const initialDateIso = "2026-12-02";
  const todayIso = useSyncExternalStore(
    subscribeNoop,
    getClientLocalDateIso,
    () => initialDateIso
  );

  const listRef = useRef<HTMLDivElement | null>(null);
  const helplineRef = useRef<HTMLDivElement | null>(null);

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

  const visibleDates = useMemo(() => {
    if (filter === "all") return sortedOccasions;
    return sortedOccasions.filter((item) => item.category === filter);
  }, [sortedOccasions, filter]);

  // Smooth staggered scroll entrance over translucent evening Godavari 3D riverfront
  useEffect(() => {
    const listEl = listRef.current;
    const helpEl = helplineRef.current;
    if (effectiveReducedMotion || (!listEl && !helpEl)) return;

    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      if (listEl) {
        const rows = listEl.querySelectorAll<HTMLElement>("[data-snan-row]");
        if (rows.length > 0) {
          gsap.fromTo(
            rows,
            { opacity: 0, y: 18 },
            {
              opacity: 1,
              y: 0,
              duration: 0.48,
              stagger: 0.045,
              ease: "power2.out",
              scrollTrigger: {
                trigger: listEl,
                start: "top 86%",
                once: true,
              },
            }
          );
        }
      }

      if (helpEl) {
        const tiles = helpEl.querySelectorAll<HTMLElement>("[data-help-tile]");
        if (tiles.length > 0) {
          gsap.fromTo(
            tiles,
            { opacity: 0, scale: 0.94, y: 20 },
            {
              opacity: 1,
              scale: 1,
              y: 0,
              duration: 0.5,
              stagger: 0.06,
              ease: "power2.out",
              scrollTrigger: {
                trigger: helpEl,
                start: "top 88%",
                once: true,
              },
            }
          );
        }
      }
    });

    return () => ctx.revert();
  }, [effectiveReducedMotion, filter]);

  return (
    <>
      {/* Translucent Scroll-Animated Official 2026–2028 Snan Dates Section */}
      <section
        id="snan-timeline"
        aria-labelledby="snan-timeline-heading"
        className="relative z-10 scroll-mt-16 border-t border-[var(--hairline)] bg-transparent px-4 py-16 sm:px-6 lg:px-8 lg:py-20"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[var(--glass-surface-subtle)] opacity-45"
        />

        <div className="relative mx-auto max-w-6xl space-y-6">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div className="liquid-glass-strong rounded-3xl p-5 sm:p-6">
              <p className="text-[11px] font-semibold tracking-[0.2em] text-diya-gold uppercase">
                {tCalendar("eyebrow")}
              </p>
              <h2
                id="snan-timeline-heading"
                className="mt-1 font-display-editorial text-3xl font-semibold text-sacred-ivory sm:text-4xl"
              >
                {tTimeline("heading")}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(["all", "amrit_snan", "parva_snan"] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`min-h-[38px] cursor-pointer rounded-full border px-3.5 py-1 text-xs font-semibold transition-colors ${
                    filter === key
                      ? "border-transparent bg-[#EA580C] text-white shadow-sm"
                      : "liquid-glass-surface border-[var(--hairline)] text-muted-ash hover:text-sacred-ivory"
                  }`}
                >
                  {tCalendar(`filters.${key}`)}
                </button>
              ))}

              <Link
                href="/snan-calendar"
                className="liquid-glass-strong inline-flex min-h-[38px] items-center rounded-full px-4 py-1 text-xs font-semibold text-diya-gold transition-colors hover:border-diya-gold"
              >
                {tTimeline("fullCalendarLink")} →
              </Link>
            </div>
          </div>

          <div
            ref={listRef}
            className="liquid-glass-strong divide-y divide-[var(--hairline)] overflow-hidden rounded-3xl shadow-lg"
          >
            {visibleDates.map((occasion) => {
              const compareIso = occasion.endDateIso ?? occasion.dateIso;
              const isCompleted = Boolean(compareIso && compareIso < todayIso);
              const isNextUpcoming = occasion.id === nextUpcomingId;

              return (
                <div
                  key={occasion.id}
                  data-snan-row
                  className={`flex flex-col justify-between gap-2 px-5 py-3.5 sm:flex-row sm:items-center ${
                    isNextUpcoming ? "bg-orange-500/12" : ""
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span className="min-w-[140px] font-mono text-xs font-bold text-diya-gold">
                      {occasion.dateDisplay[locale]}
                    </span>
                    <span className="font-display-editorial text-lg font-semibold text-sacred-ivory">
                      {occasion.title[locale]}
                    </span>
                    <span className="text-xs font-medium text-muted-ash">
                      · {tCalendar(`scopes.${occasion.locationScope}`)}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {isCompleted && (
                      <span className="rounded-full border border-[var(--hairline)] px-2.5 py-0.5 text-[11px] font-medium text-muted-ash">
                        {tCalendar("badges.completed")}
                      </span>
                    )}
                    {isNextUpcoming && (
                      <span className="rounded-full bg-[#EA580C] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                        {tCalendar("badges.nextUpcoming")}
                      </span>
                    )}
                    {!isCompleted && !isNextUpcoming && (
                      <span className="rounded-full border border-emerald-600/35 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                        {tCalendar(`categories.${occasion.category}`)}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Instant Tap-to-Call Helpline Strip */}
      <section
        id="helpline"
        aria-labelledby="helpline-heading"
        className="relative z-10 scroll-mt-16 border-t border-[var(--hairline)] bg-transparent px-4 py-14 sm:px-6 lg:px-8"
      >
        <div ref={helplineRef} className="mx-auto max-w-6xl space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="liquid-glass-strong rounded-3xl px-5 py-4">
              <p className="text-[11px] font-semibold tracking-[0.2em] text-diya-gold uppercase">
                {tNav("helplineLink")}
              </p>
              <h2
                id="helpline-heading"
                className="mt-1 font-display-editorial text-2xl font-semibold text-sacred-ivory sm:text-3xl"
              >
                {tTimeline("helplinesHeading")}
              </h2>
            </div>

            <Link
              href="/pilgrim-guide"
              className="liquid-glass-strong inline-flex min-h-[40px] items-center rounded-full px-4 py-1.5 text-xs font-semibold text-sacred-ivory transition-colors hover:text-[#EA580C]"
            >
              {tNav("pilgrimGuide")} →
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {HELPLINE_NUMBERS.map((item) => (
              <a
                key={item.number}
                data-help-tile
                href={`tel:${item.number}`}
                className="liquid-glass-strong flex min-h-[82px] flex-col items-center justify-center rounded-2xl p-4 text-center transition-transform duration-150 hover:scale-[1.02] hover:border-orange-500 active:scale-95"
              >
                <span className="font-mono text-2xl font-bold text-[#EA580C]">
                  {item.number}
                </span>
                <span className="mt-1 text-xs font-semibold text-sacred-ivory">
                  {tHelp(item.key)}
                </span>
              </a>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
