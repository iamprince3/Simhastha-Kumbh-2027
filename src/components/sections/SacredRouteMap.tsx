"use client";

import React, { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useTranslations } from "next-intl";
import type { GhatPlace } from "@/lib/data/schemas";
import { useCapability } from "@/lib/capability/CapabilityProvider";
import { useGhatFocus } from "@/lib/scene/GhatFocusContext";
import {
  EXPLORER_POIS,
  type ExplorerPoiId,
} from "@/lib/scene/landmarkCoords";

interface SacredRouteMapProps {
  places: GhatPlace[];
}

const VOYAGE_STOPS: readonly ExplorerPoiId[] = [
  "ramkund",
  "kalaram",
  "tapovan",
  "pandavleni",
  "kushavarta-kund",
  "gangadwar",
];

export function SacredRouteMap({ places }: SacredRouteMapProps) {
  void places;
  const tExplorer = useTranslations("explorer3d");
  const { activeTier, effectiveReducedMotion } = useCapability();
  const {
    cameraPerspective,
    setCameraPerspective,
    selectedExplorerPoi,
    focusExplorerPoi,
  } = useGhatFocus();

  const isWebGLActive = !effectiveReducedMotion && activeTier !== "lite";
  const isAerialActive = cameraPerspective === "aerial";

  const sectionRef = useRef<HTMLElement | null>(null);
  const cardRefs = useRef<(HTMLElement | null)[]>([]);

  // Release active POI / aerial lock smoothly when user scrolls past this section
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry && !entry.isIntersecting) {
          focusExplorerPoi(null);
          setCameraPerspective("river");
        }
      },
      { threshold: 0.03 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [focusExplorerPoi, setCameraPerspective]);

  // Smooth native scroll-triggered staggered reveals (no scroll hijacking)
  useEffect(() => {
    const sectionEl = sectionRef.current;
    if (!sectionEl || effectiveReducedMotion) return;

    gsap.registerPlugin(ScrollTrigger);
    const cards = cardRefs.current.filter(
      (el): el is HTMLElement => el !== null
    );

    const ctx = gsap.context(() => {
      cards.forEach((card, idx) => {
        const fromLeft = idx % 2 === 0;
        gsap.fromTo(
          card,
          {
            opacity: 0,
            y: 38,
            x: fromLeft ? -26 : 26,
          },
          {
            opacity: 1,
            y: 0,
            x: 0,
            duration: 0.72,
            ease: "power3.out",
            scrollTrigger: {
              trigger: card,
              start: "top 85%",
              end: "top 45%",
              scrub: 0.45,
            },
          }
        );
      });
    }, sectionEl);

    return () => ctx.revert();
  }, [effectiveReducedMotion]);

  return (
    <section
      ref={sectionRef}
      id="sacred-journey"
      aria-labelledby="sacred-journey-heading"
      className="relative z-10 scroll-mt-16 border-t border-[var(--hairline)] bg-transparent px-4 py-16 sm:px-6 lg:px-10 lg:py-24"
    >
      {/* Subtle side washes preserving wide clear center over the live 3D valley */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(90deg, var(--hero-scrim-color) 0%, transparent 26%, transparent 74%, var(--hero-scrim-color) 100%)",
        }}
      />

      <div className="relative mx-auto max-w-7xl space-y-12">
        {/* Clean Floating Header Bar */}
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="liquid-glass-strong max-w-xl rounded-3xl p-5 sm:p-6">
            <p className="text-[11px] font-semibold tracking-[0.2em] text-diya-gold uppercase">
              {tExplorer("voyageEyebrow")}
            </p>
            <h2
              id="sacred-journey-heading"
              className="mt-1 font-display-editorial text-3xl font-semibold text-sacred-ivory sm:text-4xl"
            >
              {tExplorer("voyageHeading")}
            </h2>
          </div>

          {isWebGLActive && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  focusExplorerPoi(null);
                  setCameraPerspective(isAerialActive ? "river" : "aerial");
                }}
                className={`min-h-[42px] cursor-pointer rounded-full border px-4 py-2 text-xs font-semibold transition-all duration-150 active:scale-95 ${
                  isAerialActive
                    ? "border-transparent bg-[#EA580C] text-white shadow-md"
                    : "liquid-glass-strong border-[var(--hairline)] text-sacred-ivory hover:text-[#EA580C]"
                }`}
              >
                {isAerialActive
                  ? tExplorer("viewRiverBtn")
                  : tExplorer("viewAerialBtn")}
              </button>

              {(isAerialActive || selectedExplorerPoi !== null) && (
                <button
                  type="button"
                  onClick={() => {
                    focusExplorerPoi(null);
                    setCameraPerspective("river");
                  }}
                  className="liquid-glass-surface min-h-[42px] cursor-pointer rounded-full px-4 py-2 text-xs font-semibold text-muted-ash hover:text-sacred-ivory"
                >
                  {tExplorer("resetView")}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Scroll-Animated Left / Right 3D Architectural Stops (Zero Maps!) */}
        <div className="space-y-14 lg:space-y-20">
          {VOYAGE_STOPS.map((poiId, idx) => {
            const poi = EXPLORER_POIS[poiId];
            const isLeft = idx % 2 === 0;
            const isActiveFocus = selectedExplorerPoi === poiId;

            return (
              <div
                key={poiId}
                className={`flex ${
                  isLeft ? "justify-start" : "justify-end"
                }`}
              >
                <article
                  ref={(el) => {
                    cardRefs.current[idx] = el;
                  }}
                  className={`liquid-glass-strong w-full max-w-md rounded-3xl p-5 shadow-lg transition-[border-color,box-shadow] duration-300 sm:p-6 ${
                    isActiveFocus ? "ring-2 ring-[#EA580C]" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold tracking-widest text-diya-gold">
                      0{idx + 1} / 0{VOYAGE_STOPS.length}
                    </span>
                    <span className="rounded-full border border-[var(--hairline)] bg-[var(--glass-surface-subtle)] px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-muted-ash uppercase">
                      {tExplorer(`categories.${poi.categoryKey}`)}
                    </span>
                  </div>

                  <h3 className="mt-2.5 font-display-editorial text-2xl font-semibold text-sacred-ivory">
                    {tExplorer(`pois.${poiId}.title`)}
                  </h3>
                  <p className="mt-0.5 text-xs font-medium text-diya-gold">
                    {tExplorer(`pois.${poiId}.subtitle`)}
                  </p>

                  {/* 3 Micro-Chips (No essays, no nulls) */}
                  <div className="mt-3 grid grid-cols-3 gap-1.5">
                    <div className="rounded-xl border border-[var(--hairline)] bg-[var(--glass-surface-subtle)] px-2 py-1.5">
                      <span className="block text-[9px] font-semibold tracking-wider text-muted-ash uppercase">
                        {tExplorer("chipLabels.zone")}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] font-medium text-sacred-ivory">
                        {tExplorer(`pois.${poiId}.zone`)}
                      </span>
                    </div>
                    <div className="rounded-xl border border-[var(--hairline)] bg-[var(--glass-surface-subtle)] px-2 py-1.5">
                      <span className="block text-[9px] font-semibold tracking-wider text-muted-ash uppercase">
                        {tExplorer("chipLabels.distance")}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] font-semibold text-diya-gold">
                        {tExplorer(`pois.${poiId}.distance`)}
                      </span>
                    </div>
                    <div className="rounded-xl border border-[var(--hairline)] bg-[var(--glass-surface-subtle)] px-2 py-1.5">
                      <span className="block text-[9px] font-semibold tracking-wider text-muted-ash uppercase">
                        {tExplorer("chipLabels.access")}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] font-medium text-sacred-ivory">
                        {tExplorer(`pois.${poiId}.access`)}
                      </span>
                    </div>
                  </div>

                  {/* Clean Action Row */}
                  <div className="mt-4 flex items-center gap-2">
                    {isWebGLActive && (
                      <button
                        type="button"
                        onClick={() =>
                          focusExplorerPoi(isActiveFocus ? null : poiId)
                        }
                        className={`min-h-[38px] flex-1 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all active:scale-95 ${
                          isActiveFocus
                            ? "border border-[var(--hairline)] bg-[var(--glass-surface-subtle)] text-sacred-ivory"
                            : "bg-[#EA580C] text-white shadow-sm hover:bg-[#C2410C]"
                        }`}
                      >
                        {isActiveFocus
                          ? tExplorer("exitPoiBtn")
                          : tExplorer("flyHereBtn")}
                      </button>
                    )}

                    <a
                      href={poi.mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="liquid-glass-surface inline-flex min-h-[38px] items-center justify-center rounded-full px-4 py-1.5 text-xs font-semibold text-diya-gold transition-colors hover:border-diya-gold/60"
                    >
                      {tExplorer("googleMapsBtn")} ↗
                    </a>
                  </div>
                </article>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
