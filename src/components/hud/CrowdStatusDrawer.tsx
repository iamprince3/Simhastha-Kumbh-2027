"use client";

import React from "react";
import { useLocale, useTranslations } from "next-intl";
import { useCapability } from "@/lib/capability/CapabilityProvider";
import type { GhatPlace } from "@/lib/data/schemas";
import { usePathname, useRouter } from "@/lib/i18n/navigation";
import type { AppLocale } from "@/lib/i18n/routing";
import { useGhatFocus } from "@/lib/scene/GhatFocusContext";
import { useTransitRoute } from "@/lib/scene/TransitRouteContext";
import { useCrowdTwin } from "@/lib/sim/CrowdTwinContext";
import type {
  SimulatedCrowdLevel,
  SimulationPreset,
} from "@/lib/sim/crowdSimulator";
import {
  LiquidGlassPillBar,
  LiquidGlassSheet,
} from "@/components/ui/LiquidGlassPrimitives";
import { useCrowdSimulator } from "./CrowdSimulatorProvider";

interface CrowdStatusDrawerProps {
  open: boolean;
  places: GhatPlace[];
  onClose: () => void;
}

const LEVEL_STYLES: Record<
  SimulatedCrowdLevel,
  { badge: string; bar: string }
> = {
  calm: {
    badge: "border-emerald-600/35 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
    bar: "bg-emerald-500/85",
  },
  moderate: {
    badge: "border-diya-gold/45 bg-diya-gold/15 text-diya-gold",
    bar: "bg-diya-gold",
  },
  high: {
    badge: "border-diya-ember/55 bg-diya-ember/15 text-diya-ember",
    bar: "bg-diya-ember",
  },
  diverted: {
    badge: "border-rose-500/50 bg-rose-500/15 text-rose-700 dark:text-rose-300",
    bar: "bg-rose-500",
  },
};

const PRESETS: SimulationPreset[] = ["normal", "ramkund_surge", "peak_snan"];

export function CrowdStatusDrawer({
  open,
  places,
  onClose,
}: CrowdStatusDrawerProps) {
  const t = useTranslations("hud.crowdDrawer");
  const tTwin = useTranslations("crowdTwin");
  const tPlaces = useTranslations("sacredPlaces");
  const tHud = useTranslations("hud");
  const locale = useLocale() as AppLocale;
  const pathname = usePathname();
  const router = useRouter();

  const { preset, setPreset, simulation, disclaimer } = useCrowdSimulator();
  const { setTwinOverlayEnabled } = useCrowdTwin();
  const { exitFocus } = useGhatFocus();
  const { closeRouteExplorer } = useTransitRoute();
  const { activeTier, effectiveReducedMotion } = useCapability();
  const isLite = effectiveReducedMotion || activeTier === "lite";

  const placeMap = new Map(places.map((p) => [p.id, p]));

  const handleLaunchTwin = () => {
    exitFocus();
    closeRouteExplorer();
    onClose();
    setTwinOverlayEnabled(true);
    if (pathname !== "/") {
      router.push("/");
    }
  };

  return (
    <LiquidGlassSheet
      open={open}
      onClose={onClose}
      ariaLabelledBy="crowd-drawer-title"
      maxWidthClass="max-w-2xl"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2
            id="crowd-drawer-title"
            className="font-display-editorial text-2xl font-semibold text-sacred-ivory sm:text-3xl"
          >
            {t("title")}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleLaunchTwin}
            className="liquid-glass-pill-active min-h-[36px] cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold shadow-sm transition-transform duration-150 hover:scale-[1.02] active:scale-95"
          >
            {isLite ? tTwin("launch2dTwin") : tTwin("launch3dTwin")}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="liquid-glass-surface min-h-[36px] cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium text-muted-ash transition-transform duration-150 hover:text-sacred-ivory active:scale-95"
          >
            {t("closeBtn")}
          </button>
        </div>
      </div>

      {/* Unmistakable DEMO DATA Banner */}
      <div className="mt-4 rounded-2xl border border-diya-ember/45 bg-diya-ember/10 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-xs font-bold tracking-widest text-diya-ember uppercase">
            {t("demoBannerTitle")}
          </span>
          <span className="rounded-md border border-diya-ember/45 bg-[var(--glass-surface-strong)] px-2 py-0.5 font-mono text-[10px] font-bold text-diya-ember">
            {simulation.mode}
          </span>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-sacred-ivory/90">
          {t("demoBannerBody")}
        </p>
        <p className="mt-1.5 text-[11px] text-muted-ash">
          {disclaimer[locale]}
        </p>
      </div>

      {/* Animated 2D SVG Schematic preview inside Drawer in Lite Mode */}
      {isLite && (
        <div className="mt-4 rounded-2xl border border-diya-ember/40 bg-[var(--glass-surface-subtle)] p-3 text-center">
          <p className="mb-2 font-mono text-[10px] font-bold tracking-wider text-diya-ember uppercase">
            {tTwin("simulatedBanner")}
          </p>
          <svg viewBox="0 0 360 110" aria-hidden="true" className="mx-auto h-24 w-full max-w-md">
            <path
              d="M 180 96 Q 112 24 185 26 T 278 82"
              fill="none"
              stroke={preset !== "normal" ? "#10B981" : "rgba(16,185,129,0.28)"}
              strokeWidth={preset !== "normal" ? "3" : "1.5"}
              strokeDasharray="6 4"
            />
            <circle cx="180" cy="84" r="7" fill={preset === "normal" ? "#16A34A" : "#DC2626"} />
            <circle cx="72" cy="52" r="6" fill={preset === "normal" ? "#16A34A" : "#D97706"} />
            <circle cx="278" cy="82" r="6" fill="#16A34A" />
          </svg>
        </div>
      )}

      {/* Demo Simulator Preset Spring Pill Bar */}
      <div className="mt-5">
        <p className="text-[11px] font-semibold tracking-[0.16em] text-muted-ash uppercase">
          {t("simulatorLabel")}
        </p>
        <div className="mt-2.5">
          <LiquidGlassPillBar
            ariaLabel={t("simulatorLabel")}
            compact
            activeId={preset}
            onSelect={(key) => setPreset(key)}
            options={PRESETS.map((key) => ({
              id: key,
              label: t(`presets.${key}`),
            }))}
          />
        </div>
      </div>

      {/* Suggested Calmer Alternatives & Rationale */}
      <div className="mt-5 rounded-2xl border border-[var(--hairline)] bg-[var(--glass-surface-subtle)] p-4">
        <p className="text-xs font-semibold tracking-[0.12em] text-diya-gold uppercase">
          {t("recommendedTitle")}
        </p>
        <p className="mt-1.5 text-xs leading-relaxed text-sacred-ivory/90">
          {t(`rationale.${simulation.rationaleKey}`)}
        </p>

        {simulation.alternativePlaceIds.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {simulation.alternativePlaceIds.map((altId) => {
              const place = placeMap.get(altId);
              if (!place) return null;
              return (
                <span
                  key={altId}
                  className="inline-flex items-center gap-2 rounded-full border border-emerald-600/35 bg-emerald-500/12 px-3 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300"
                >
                  <span>{place.name[locale]}</span>
                  <span className="font-mono text-[10px] opacity-80">
                    {tHud("demoPill")}
                  </span>
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* Simulated Ghat Zone Rows */}
      <div className="mt-5 space-y-3">
        {simulation.zones.map((zone) => {
          const place = placeMap.get(zone.placeId);
          const styles = LEVEL_STYLES[zone.level];

          return (
            <div
              key={zone.placeId}
              className="rounded-2xl border border-[var(--hairline)] bg-[var(--glass-surface-subtle)] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-display-editorial text-lg font-semibold text-sacred-ivory">
                    {place ? place.name[locale] : zone.placeId}
                  </p>
                  <p className="text-[11px] text-muted-ash">
                    {tPlaces(`regions.${zone.region}`)}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="rounded border border-diya-ember/45 bg-diya-ember/12 px-1.5 py-0.5 font-mono text-[10px] font-bold text-diya-ember">
                    {zone.badge}
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles.badge}`}
                  >
                    {t(`levels.${zone.level}`)}
                  </span>
                </div>
              </div>

              <div className="mt-3 flex items-center gap-3">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--hairline)]">
                  <div
                    className={`h-full rounded-full transition-[width] duration-300 ${styles.bar}`}
                    style={{ width: `${zone.loadPercent}%` }}
                  />
                </div>
                <span className="w-10 text-right font-mono text-[11px] text-muted-ash">
                  {zone.loadPercent}%
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </LiquidGlassSheet>
  );
}
