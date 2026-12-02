"use client";

import React, { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useCapability } from "@/lib/capability/CapabilityProvider";
import { useGuidedDarshan } from "@/lib/scene/GuidedDarshanContext";
import {
  GOOGLE_MAPS_TRIMBAK_URL,
  ROAD_MILESTONES,
} from "@/components/scenes/RealRoadCorridor";

export function GuidedDarshanOverlay() {
  const t = useTranslations("guidedDarshan");
  const { activeTier, effectiveReducedMotion } = useCapability();
  const {
    isGuidedActive,
    isPaused,
    activeStopIndex,
    currentStop,
    togglePause,
    stopGuidedDarshan,
    jumpToStop,
    subscribeRoadKm,
  } = useGuidedDarshan();

  const [liveKm, setLiveKm] = useState(0);

  useEffect(() => {
    if (!isGuidedActive) return;
    return subscribeRoadKm((km) => {
      setLiveKm(km);
    });
  }, [isGuidedActive, subscribeRoadKm]);

  if (!isGuidedActive) return null;

  const isLite = effectiveReducedMotion || activeTier === "lite";
  const nextStop =
    ROAD_MILESTONES[Math.min(ROAD_MILESTONES.length - 1, activeStopIndex + 1)];

  return (
    <div
      data-guided-control="true"
      role="region"
      aria-label={t("overlayAria")}
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-24 z-30 flex justify-center px-3 sm:px-6"
    >
      <div className="liquid-glass-strong pointer-events-auto flex w-full max-w-2xl flex-col gap-2.5 rounded-3xl px-4 py-3.5 sm:px-5">
        {/* Header Row: Live km, Destination Distance Badges, Pause/Resume & Exit */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              aria-hidden="true"
              className={`h-2.5 w-2.5 shrink-0 rounded-full bg-diya-gold ${
                isPaused ? "opacity-50" : "animate-pulse"
              }`}
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-bold tracking-[0.14em] text-diya-gold uppercase">
                  {t("badge")}
                </span>
                <span className="rounded-full border border-diya-gold/35 bg-diya-gold/12 px-2 py-0.5 font-mono text-[10px] font-semibold text-diya-gold">
                  {liveKm.toFixed(1)} km / ~28–30 km
                </span>
              </div>
              <p className="truncate font-display-editorial text-lg font-semibold text-sacred-ivory sm:text-xl">
                {t(`milestones.${currentStop.id}.title`)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={togglePause}
              className="inline-flex min-h-[38px] cursor-pointer items-center rounded-full border border-diya-gold/45 bg-diya-gold/15 px-3.5 py-1 text-xs font-semibold text-diya-gold transition-transform duration-150 hover:bg-diya-gold/25 active:scale-95"
            >
              {isPaused ? t("resumeBtn") : t("pauseBtn")}
            </button>
            <button
              type="button"
              onClick={stopGuidedDarshan}
              aria-label={t("stopAria")}
              className="inline-flex min-h-[38px] cursor-pointer items-center rounded-full border border-[var(--hairline)] px-3.5 py-1 text-xs font-medium text-sacred-ivory transition-transform duration-150 hover:border-diya-ember hover:text-diya-ember active:scale-95"
            >
              {t("stopBtn")}
            </button>
          </div>
        </div>

        {/* Road Direction Summary + 1-Way / Round-Trip + Official Traffic Pending Flag */}
        <p className="text-xs leading-relaxed text-muted-ash">
          {t(`milestones.${currentStop.id}.direction`)}
          {activeStopIndex < ROAD_MILESTONES.length - 1 && (
            <span className="ml-1.5 font-semibold text-sacred-ivory">
              → {t(`milestones.${nextStop.id}.short`)}
            </span>
          )}
        </p>

        {/* Lite Mode Scenic Corridor Ribbon when WebGL is disabled */}
        {isLite && (
          <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--glass-surface-subtle)] p-2.5">
            <svg
              viewBox="0 0 360 54"
              aria-hidden="true"
              className="h-12 w-full"
            >
              <path
                d="M 20 27 C 110 18, 220 36, 340 27"
                fill="none"
                stroke="currentColor"
                className="text-diya-gold/40"
                strokeWidth="4"
                strokeDasharray="6 4"
              />
              {ROAD_MILESTONES.map((m, idx) => {
                const cx = 20 + m.progress * 320;
                const cy = 27 + Math.sin(m.progress * Math.PI * 2) * -5;
                const active = idx === activeStopIndex;
                return (
                  <g key={m.id}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={active ? 6.5 : 4}
                      fill={active ? "#D97706" : "#9CA3AF"}
                    />
                  </g>
                );
              })}
            </svg>
          </div>
        )}

        {/* Clickable 5 Stop-Jump Chips */}
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label={t("stopsAria")}
        >
          {ROAD_MILESTONES.map((stop, idx) => {
            const active = idx === activeStopIndex;
            return (
              <button
                key={stop.id}
                type="button"
                onClick={() => jumpToStop(idx)}
                aria-pressed={active}
                className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-[transform,colors] duration-150 active:scale-95 ${
                  active
                    ? "liquid-glass-pill-active border-transparent font-semibold shadow-sm"
                    : "border-[var(--hairline)] bg-[var(--glass-surface-subtle)] text-muted-ash hover:text-sacred-ivory"
                }`}
              >
                <span className="font-mono text-[10px]">0{idx + 1}</span>
                <span>{t(`milestones.${stop.id}.short`)}</span>
              </button>
            );
          })}
        </div>

        {/* Footer: Verified Distance Pills + Pending Traffic Flag + Google Maps Link */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--hairline)] pt-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-full border border-[var(--hairline)] px-2 py-0.5 font-medium text-sacred-ivory">
              {t("oneWayBadge")}
            </span>
            <span className="rounded-full border border-[var(--hairline)] px-2 py-0.5 font-medium text-sacred-ivory">
              {t("roundTripBadge")}
            </span>
            <span className="rounded-full border border-diya-ember/40 bg-diya-ember/12 px-2 py-0.5 font-semibold text-diya-ember">
              {t("trafficPendingBadge")}
            </span>
          </div>

          <a
            href={GOOGLE_MAPS_TRIMBAK_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[34px] items-center gap-1 font-semibold text-diya-gold underline decoration-diya-gold/40 underline-offset-4 transition-colors hover:text-diya-ember"
          >
            <span>{t("googleMapsCta")}</span>
            <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>
    </div>
  );
}
