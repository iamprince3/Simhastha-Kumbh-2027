"use client";

import React, { useRef } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { GhatPlace } from "@/lib/data/schemas";
import type { AppLocale } from "@/lib/i18n/routing";
import { useCapability } from "@/lib/capability/CapabilityProvider";
import { useHudUi } from "@/lib/scene/HudUiContext";
import type { SimulationPreset } from "@/lib/sim/crowdSimulator";
import { TWIN_BADGE_IDS, useCrowdTwin } from "@/lib/sim/CrowdTwinContext";
import { useCrowdSimulator } from "@/components/hud/CrowdSimulatorProvider";

function LiteTwinSvg({ preset }: { preset: SimulationPreset }) {
  const rkCol =
    preset === "normal" ? "#22C55E" : "#EF4444";
  const pvCol =
    preset === "normal"
      ? "#22C55E"
      : preset === "ramkund_surge"
        ? "#F59E0B"
        : "#EF4444";
  const tpCol = preset === "peak_snan" ? "#F59E0B" : "#22C55E";
  const diversionActive = preset !== "normal";

  return (
    <svg
      viewBox="0 0 360 170"
      aria-hidden="true"
      className="h-40 w-full max-w-lg sm:h-48"
    >
      <rect
        x="10"
        y="10"
        width="340"
        height="150"
        rx="14"
        fill="rgba(20,28,46,0.58)"
        stroke="rgba(245,181,68,0.22)"
      />
      {/* Primary flow ribbons */}
      <path
        d="M 180 140 L 180 96"
        stroke={rkCol}
        strokeWidth="4"
        fill="none"
      />
      <path
        d="M 180 96 Q 120 75 72 62"
        stroke={pvCol}
        strokeWidth="3.5"
        fill="none"
      />
      <path
        d="M 315 58 Q 290 80 278 96"
        stroke={tpCol}
        strokeWidth="3.5"
        fill="none"
      />
      {/* Diversion corridor Ramkund -> Panchavati -> Tapovan */}
      <path
        d="M 180 96 Q 112 42 185 38 T 278 96"
        fill="none"
        stroke={diversionActive ? "#34D399" : "rgba(52,211,153,0.18)"}
        strokeWidth={diversionActive ? "3.5" : "1.5"}
        strokeDasharray="7 5"
      />
      <circle cx="180" cy="96" r="8" fill={rkCol} />
      <circle cx="72" cy="62" r="7" fill={pvCol} />
      <circle cx="278" cy="96" r="7" fill={tpCol} />
      <circle cx="315" cy="58" r="6" fill="#22C55E" />
    </svg>
  );
}

export function CrowdTwinOverlay({ places }: { places: GhatPlace[] }) {
  const tTwin = useTranslations("crowdTwin");
  const tSheet = useTranslations("spatialSheet");
  const locale = useLocale() as AppLocale;
  const { activeTier, effectiveReducedMotion } = useCapability();
  const { preset, getZoneStatus } = useCrowdSimulator();
  const { commandSheetOpen, openCommandSheet } = useHudUi();
  const {
    twinOverlayEnabled,
    closeTwinOverlay,
    orbitOffsetRef,
    twinBadgeRefs,
  } = useCrowdTwin();

  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    startYaw: number;
    startPitch: number;
  }>({ active: false, startX: 0, startY: 0, startYaw: 0, startPitch: 0 });

  if (!twinOverlayEnabled) return null;

  const isWebGLActive = !effectiveReducedMotion && activeTier !== "lite";
  const nameById = new Map(places.map((p) => [p.id, p.name[locale]]));

  return (
    <div className="fixed inset-0 z-30 pointer-events-none">
      {/* Pointer-drag orbit backdrop */}
      <div
        role="presentation"
        onPointerDown={(e) => {
          dragRef.current = {
            active: true,
            startX: e.clientX,
            startY: e.clientY,
            startYaw: orbitOffsetRef.current.yaw,
            startPitch: orbitOffsetRef.current.pitch,
          };
        }}
        onPointerMove={(e) => {
          if (!dragRef.current.active || !isWebGLActive) return;
          const dx = e.clientX - dragRef.current.startX;
          const dy = e.clientY - dragRef.current.startY;
          orbitOffsetRef.current = {
            yaw: Math.max(-0.4, Math.min(0.4, dragRef.current.startYaw - dx * 0.002)),
            pitch: Math.max(-0.18, Math.min(0.18, dragRef.current.startPitch + dy * 0.0014)),
          };
        }}
        onPointerUp={() => {
          dragRef.current.active = false;
        }}
        onPointerCancel={() => {
          dragRef.current.active = false;
        }}
        className={`pointer-events-auto absolute inset-0 touch-none ${
          isWebGLActive
            ? "cursor-grab bg-transparent active:cursor-grabbing"
            : "bg-[var(--hero-scrim-color)] backdrop-blur-sm"
        }`}
      />

      {/* Lite Mode 2D Digital Twin SVG */}
      {!isWebGLActive && (
        <div className="pointer-events-none absolute inset-x-4 top-28 flex flex-col items-center">
          <div className="liquid-glass-strong rounded-3xl p-4">
            <LiteTwinSvg preset={preset} />
          </div>
        </div>
      )}

      {/* 3D-to-2D Projected Ghat Density Badges */}
      {isWebGLActive &&
        TWIN_BADGE_IDS.map((id) => {
          const z = getZoneStatus(id);
          const pct = z?.loadPercent ?? 40;
          const isSurge = z?.level === "diverted" || z?.level === "high";

          return (
            <div
              key={id}
              ref={(el) => {
                twinBadgeRefs.current[id] = el;
              }}
              style={{
                opacity: 0,
                transform: "translate3d(-999px, -999px, 0)",
              }}
              className={`liquid-glass-strong pointer-events-none fixed top-0 left-0 z-35 flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium will-change-transform ${
                isSurge
                  ? "text-rose-700 dark:text-rose-200"
                  : "text-emerald-700 dark:text-emerald-200"
              }`}
            >
              <span>{nameById.get(id) ?? id}</span>
              <span className="font-mono font-bold">{pct}%</span>
              <span className="rounded border border-diya-ember/50 bg-diya-ember/15 px-1 font-mono text-[9px] text-diya-ember">
                DEMO
              </span>
            </div>
          );
        })}

      {/* Minimal Floating Chip when SpatialCommandSheet is minimized */}
      {!commandSheetOpen && (
        <div className="pointer-events-none fixed top-24 inset-x-4 z-40 flex justify-center">
          <div className="liquid-glass-strong pointer-events-auto inline-flex items-center gap-2 rounded-full border-diya-ember/45 px-3 py-1.5 text-xs">
            <span className="font-mono text-[10px] font-bold tracking-wider text-diya-ember uppercase">
              {tSheet("crowd.demoBadge")}
            </span>
            <button
              type="button"
              onClick={() => openCommandSheet("crowd")}
              className="rounded-full border border-[var(--hairline-gold)] bg-diya-gold/12 px-2.5 py-0.5 text-[11px] font-semibold text-diya-gold transition-transform active:scale-95"
            >
              {tSheet("explorePill")}
            </button>
            <button
              type="button"
              onClick={closeTwinOverlay}
              aria-label={tTwin("exitTwin")}
              className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-muted-ash transition-colors hover:text-sacred-ivory"
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
