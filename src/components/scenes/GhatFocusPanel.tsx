"use client";

import React, { useEffect, useRef } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { GhatPlace } from "@/lib/data/schemas";
import type { AppLocale } from "@/lib/i18n/routing";
import { useCapability } from "@/lib/capability/CapabilityProvider";
import {
  GHAT_ANCHOR_IDS,
  useGhatFocus,
} from "@/lib/scene/GhatFocusContext";
import { EXPLORER_POIS } from "@/lib/scene/landmarkCoords";
import { VerificationBadge } from "@/components/ui/VerificationBadge";
import { LiquidGlassPillBar } from "@/components/ui/LiquidGlassPrimitives";
import { useCrowdSimulator } from "@/components/hud/CrowdSimulatorProvider";
import type { SimulatedCrowdLevel } from "@/lib/sim/crowdSimulator";

interface GhatFocusPanelProps {
  places: GhatPlace[];
}

const LEVEL_STYLES: Record<SimulatedCrowdLevel, string> = {
  calm: "border-emerald-600/35 bg-emerald-500/15 text-emerald-700",
  moderate: "border-diya-gold/45 bg-diya-gold/15 text-diya-gold",
  high: "border-diya-ember/55 bg-diya-ember/15 text-diya-ember",
  diverted: "border-rose-500/50 bg-rose-500/15 text-rose-700",
};

export function GhatFocusPanel({ places }: GhatFocusPanelProps) {
  const tFocus = useTranslations("ghatFocus");
  const tPlaces = useTranslations("sacredPlaces");
  const tMap = useTranslations("routeMap");
  const tHud = useTranslations("hud.crowdDrawer");
  const tExplorer = useTranslations("explorer3d");
  const locale = useLocale() as AppLocale;

  const { activeTier, effectiveReducedMotion } = useCapability();
  const { getZoneStatus } = useCrowdSimulator();
  const {
    mode,
    focusedGhatId,
    focusGhat,
    exitFocus,
    nextGhat,
    prevGhat,
    orbitOffsetRef,
    inspectorCardRectRef,
  } = useGhatFocus();

  const cardRef = useRef<HTMLElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    startYaw: number;
    startPitch: number;
    moved: boolean;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    startYaw: 0,
    startPitch: 0,
    moved: false,
  });

  // Publish inspector card rect so 3D projected pins never bleed behind it
  useEffect(() => {
    if (mode !== "FOCUS_MODE" || !focusedGhatId) {
      inspectorCardRectRef.current = null;
      return;
    }

    const updateRect = () => {
      inspectorCardRectRef.current =
        cardRef.current?.getBoundingClientRect() ?? null;
    };
    updateRect();

    const ro = cardRef.current ? new ResizeObserver(updateRect) : null;
    if (ro && cardRef.current) ro.observe(cardRef.current);
    window.addEventListener("resize", updateRect, { passive: true });

    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", updateRect);
      inspectorCardRectRef.current = null;
    };
  }, [inspectorCardRectRef, mode, focusedGhatId]);

  if (mode !== "FOCUS_MODE" || !focusedGhatId) {
    return null;
  }

  const place = places.find((p) => p.id === focusedGhatId);
  if (!place) return null;

  const isWebGLActive = !effectiveReducedMotion && activeTier !== "lite";
  const zoneStatus = getZoneStatus(place.id);
  const explorerPoi = EXPLORER_POIS[focusedGhatId];
  const hasCoords =
    place.coordinates.lat !== null && place.coordinates.lng !== null;

  const handleBackdropPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      startYaw: orbitOffsetRef.current.yaw,
      startPitch: orbitOffsetRef.current.pitch,
      moved: false,
    };
  };

  const handleBackdropPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active || !isWebGLActive) return;
    const dx = e.clientX - dragStateRef.current.startX;
    const dy = e.clientY - dragStateRef.current.startY;
    if (Math.hypot(dx, dy) > 5) {
      dragStateRef.current.moved = true;
    }

    const nextYaw = Math.max(
      -0.36,
      Math.min(0.36, dragStateRef.current.startYaw - dx * 0.0022)
    );
    const nextPitch = Math.max(
      -0.14,
      Math.min(0.16, dragStateRef.current.startPitch + dy * 0.0014)
    );
    orbitOffsetRef.current = { yaw: nextYaw, pitch: nextPitch };
  };

  const handleBackdropPointerUp = () => {
    const shouldExit = !dragStateRef.current.moved;
    dragStateRef.current.active = false;
    if (shouldExit) {
      exitFocus();
    }
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-30">
      {/* Clickable + Drag Orbit Backdrop */}
      <div
        role="presentation"
        onPointerDown={handleBackdropPointerDown}
        onPointerMove={handleBackdropPointerMove}
        onPointerUp={handleBackdropPointerUp}
        onPointerCancel={() => {
          dragStateRef.current.active = false;
        }}
        className={`pointer-events-auto absolute inset-0 touch-none ${
          isWebGLActive
            ? "cursor-grab bg-transparent active:cursor-grabbing"
            : "bg-[var(--hero-scrim-color)] backdrop-blur-sm"
        }`}
      />

      {/* Spring-Sliding Liquid Glass Pill Switcher */}
      <div className="pointer-events-auto fixed top-20 left-1/2 z-40 max-w-[calc(100vw-1.5rem)] -translate-x-1/2 lg:top-auto lg:bottom-20">
        <LiquidGlassPillBar
          ariaLabel={tFocus("switcherAria")}
          compact
          activeId={focusedGhatId}
          onSelect={(id) => focusGhat(id)}
          options={GHAT_ANCHOR_IDS.map((id) => ({
            id,
            label: tFocus(`shortLabels.${id}`),
          }))}
        />
      </div>

      {/* Slim Floating Liquid Glass Focus Card (<= 340px, zero paragraphs, zero nulls) */}
      <aside
        ref={cardRef}
        role="dialog"
        aria-modal="false"
        aria-label={place.name[locale]}
        className="liquid-glass-strong pointer-events-auto fixed inset-x-3 bottom-20 z-40 mx-auto max-w-[340px] rounded-3xl p-4 shadow-xl lg:inset-x-auto lg:top-24 lg:right-8 lg:bottom-auto lg:w-[340px]"
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.12em] uppercase ${
              place.region === "trimbakeshwar"
                ? "border-saffron/45 bg-saffron/12 text-saffron"
                : "border-diya-gold/45 bg-diya-gold/12 text-diya-gold"
            }`}
          >
            {tPlaces(`regions.${place.region}`)}
          </span>

          <button
            type="button"
            aria-label={tFocus("returnToJourney")}
            onClick={exitFocus}
            className="liquid-glass-surface inline-flex min-h-[30px] cursor-pointer items-center rounded-full px-3 py-1 text-[11px] font-medium text-sacred-ivory transition-transform duration-150 hover:text-diya-gold active:scale-95"
          >
            {tFocus("returnToJourney")}
          </button>
        </div>

        <h2 className="mt-2.5 font-display-editorial text-2xl font-semibold text-sacred-ivory">
          {place.name[locale]}
        </h2>
        <p className="mt-0.5 text-xs font-medium text-diya-gold">
          {place.subtitle[locale]}
        </p>

        {/* 3 Compact Micro-Chips */}
        <div className="mt-3 grid grid-cols-3 gap-1.5">
          <div className="rounded-xl border border-[var(--hairline)] bg-[var(--glass-surface-subtle)] px-2 py-1.5">
            <span className="block text-[9px] font-semibold tracking-wider text-muted-ash uppercase">
              {tExplorer("chipLabels.distance")}
            </span>
            <span className="mt-0.5 block truncate text-[11px] font-semibold text-diya-gold">
              {tExplorer(`pois.${focusedGhatId}.distance`)}
            </span>
          </div>

          <div className="rounded-xl border border-[var(--hairline)] bg-[var(--glass-surface-subtle)] px-2 py-1.5">
            <span className="block text-[9px] font-semibold tracking-wider text-muted-ash uppercase">
              {tPlaces("labels.coordinates")}
            </span>
            <span className="mt-0.5 block truncate font-mono text-[10px] text-sacred-ivory">
              {hasCoords
                ? `${place.coordinates.lat?.toFixed(2)}, ${place.coordinates.lng?.toFixed(2)}`
                : tExplorer(`pois.${focusedGhatId}.zone`)}
            </span>
          </div>

          <div className="rounded-xl border border-[var(--hairline)] bg-[var(--glass-surface-subtle)] px-2 py-1.5">
            <span className="block text-[9px] font-semibold tracking-wider text-muted-ash uppercase">
              {tPlaces("labels.status")}
            </span>
            <span className="mt-0.5 block truncate text-[10px] font-medium text-sacred-ivory">
              {zoneStatus ? tHud(`levels.${zoneStatus.level}`) : place.status}
            </span>
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <VerificationBadge status={place.status} />
          {zoneStatus && (
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${LEVEL_STYLES[zoneStatus.level]}`}
            >
              <span>{tMap("demoBadge")}</span>
            </span>
          )}
        </div>

        {/* Actions: Prev / Google Maps / Next */}
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--hairline)] pt-3">
          <button
            type="button"
            onClick={prevGhat}
            aria-label={tFocus("previousSite")}
            className="liquid-glass-surface inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-xs font-medium text-muted-ash transition-transform duration-150 hover:text-sacred-ivory active:scale-95"
          >
            <span aria-hidden="true">←</span>
          </button>

          <a
            href={explorerPoi.mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="liquid-glass-surface inline-flex min-h-[36px] flex-1 items-center justify-center rounded-full px-3 py-1 text-xs font-semibold text-diya-gold transition-colors hover:border-diya-gold/60"
          >
            {tExplorer("googleMapsBtn")} ↗
          </a>

          <button
            type="button"
            onClick={nextGhat}
            aria-label={tFocus("nextSite")}
            className="liquid-glass-pill-active inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-full px-3.5 py-1 text-xs font-semibold shadow-sm transition-transform duration-150 hover:scale-[1.02] active:scale-95"
          >
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
