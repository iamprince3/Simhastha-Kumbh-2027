"use client";

import React, { useRef } from "react";
import { useTranslations } from "next-intl";
import { useCapability } from "@/lib/capability/CapabilityProvider";
import { useHudUi } from "@/lib/scene/HudUiContext";
import { ROAD_MILESTONES } from "@/components/scenes/RealRoadCorridor";
import {
  TRIMBAK_WAYPOINT_IDS,
  useTransitRoute,
  type ActiveTransitRoute,
} from "@/lib/scene/TransitRouteContext";

const CORRIDOR_CHIPS: Record<ActiveTransitRoute, string[]> = {
  railway: [
    "western-mumbai",
    "western-gujarat",
    "northern-delhi",
    "eastern-patna",
    "southern-hyderabad",
    "nk-ramkund",
  ],
  bus: ["nh160-sw", "nh60-south", "east-shirdi", "nh60-north", "nw-saputara"],
  trimbakeshwar: ["trimbak-corridor"],
};

function LiteRouteSvgSchematic({
  route,
  selectedCorridorId,
}: {
  route: ActiveTransitRoute;
  selectedCorridorId: string | null;
}) {
  if (route === "railway") {
    const arcs = [
      { id: "northern-delhi", d: "M 160 28 Q 145 100 112 136" },
      { id: "eastern-patna", d: "M 278 72 Q 195 90 112 136" },
      { id: "western-gujarat", d: "M 55 96 Q 82 115 112 136" },
      { id: "western-mumbai", d: "M 86 156 Q 98 148 112 136" },
      { id: "southern-hyderabad", d: "M 185 215 Q 148 175 112 136" },
    ];
    return (
      <svg
        viewBox="0 0 340 240"
        aria-hidden="true"
        className="h-52 w-full max-w-md sm:h-60"
      >
        <path
          d="M158 14 L205 45 L285 65 L252 120 L185 225 L142 185 L86 156 L50 100 L110 42 Z"
          fill="rgba(217,119,6,0.1)"
          stroke="rgba(217,119,6,0.35)"
          strokeWidth="1.2"
        />
        {arcs.map((a) => {
          const active = !selectedCorridorId || selectedCorridorId === a.id;
          return (
            <path
              key={a.id}
              d={a.d}
              fill="none"
              stroke={active ? "#D97706" : "rgba(217,119,6,0.28)"}
              strokeWidth={active ? "2.6" : "1.2"}
              strokeDasharray="6 4"
            />
          );
        })}
        <circle cx="112" cy="136" r="6.5" fill="#D97706" />
        <text
          x="122"
          y="140"
          fill="currentColor"
          className="text-sacred-ivory"
          fontSize="11"
          fontWeight="700"
        >
          NK
        </text>
      </svg>
    );
  }

  if (route === "bus") {
    const highways = [
      { id: "nh160-sw", d: "M 45 190 Q 110 155 170 120" },
      { id: "nh60-south", d: "M 155 215 Q 162 168 170 120" },
      { id: "east-shirdi", d: "M 300 135 Q 235 128 170 120" },
      { id: "nh60-north", d: "M 235 30 Q 202 75 170 120" },
      { id: "nw-saputara", d: "M 70 42 Q 120 82 170 120" },
    ];
    return (
      <svg
        viewBox="0 0 340 240"
        aria-hidden="true"
        className="h-52 w-full max-w-md sm:h-60"
      >
        <rect
          x="14"
          y="14"
          width="312"
          height="212"
          rx="16"
          fill="rgba(217,119,6,0.08)"
          stroke="rgba(217,119,6,0.3)"
        />
        {highways.map((h) => {
          const active = !selectedCorridorId || selectedCorridorId === h.id;
          return (
            <path
              key={h.id}
              d={h.d}
              fill="none"
              stroke={active ? "#C2410C" : "rgba(194,65,12,0.28)"}
              strokeWidth={active ? "2.6" : "1.2"}
              strokeDasharray="7 4"
            />
          );
        })}
        <circle cx="170" cy="120" r="7" fill="#D97706" />
      </svg>
    );
  }

  // Interactive Panchavati -> Trimbak Naka -> Mahiravni -> Anjaneri -> Trimbakeshwar SVG Road Map
  return (
    <svg
      viewBox="0 0 380 160"
      aria-hidden="true"
      className="h-44 w-full max-w-lg sm:h-48"
    >
      <path
        d="M 28 118 Q 105 104 190 86 T 346 46"
        fill="none"
        stroke="#4B5563"
        strokeWidth="9"
        strokeLinecap="round"
      />
      <path
        d="M 28 118 Q 105 104 190 86 T 346 46"
        fill="none"
        stroke="#F59E0B"
        strokeWidth="2.5"
        strokeDasharray="7 5"
      />
      {ROAD_MILESTONES.map((m, i) => {
        const t = m.progress;
        const cx = 28 + t * 318;
        const cy = 118 - t * 72 + Math.sin(t * Math.PI) * -6;
        return (
          <g key={m.id}>
            <circle cx={cx} cy={cy} r={i === 0 || i === 4 ? 6.5 : 5} fill="#D97706" />
            <text
              x={cx}
              y={cy + (i % 2 === 0 ? 18 : -12)}
              textAnchor="middle"
              fill="currentColor"
              className="text-sacred-ivory"
              fontSize="9"
              fontWeight="600"
            >
              {m.km === 0 ? "0 km" : m.km === 29 ? "~28–30 km" : `~${m.km} km`}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function TransitRouteOverlay() {
  const t = useTranslations("transitExplorer");
  const tNav = useTranslations("spatialSheet");
  const { activeTier, effectiveReducedMotion } = useCapability();
  const { commandSheetOpen, openCommandSheet } = useHudUi();
  const {
    activeRoute,
    selectedCorridorId,
    closeRouteExplorer,
    orbitOffsetRef,
    waypointRefs,
  } = useTransitRoute();

  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    startYaw: number;
    startPitch: number;
  }>({ active: false, startX: 0, startY: 0, startYaw: 0, startPitch: 0 });

  if (activeRoute === "none") return null;

  const isWebGLActive = !effectiveReducedMotion && activeTier !== "lite";
  const chips = CORRIDOR_CHIPS[activeRoute];
  const activeChipId = selectedCorridorId ?? chips[0];

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      startYaw: orbitOffsetRef.current.yaw,
      startPitch: orbitOffsetRef.current.pitch,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || !isWebGLActive) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    orbitOffsetRef.current = {
      yaw: Math.max(-0.42, Math.min(0.42, dragRef.current.startYaw - dx * 0.0022)),
      pitch: Math.max(-0.18, Math.min(0.18, dragRef.current.startPitch + dy * 0.0014)),
    };
  };

  return (
    <div className="fixed inset-0 z-30 pointer-events-none">
      {/* Subtle orbit backdrop */}
      <div
        role="presentation"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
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

      {/* Lite Mode Interactive SVG Schematic */}
      {!isWebGLActive && (
        <div className="pointer-events-none absolute inset-x-4 top-24 flex flex-col items-center justify-center sm:top-28">
          <div className="liquid-glass-strong w-full max-w-xl rounded-3xl p-4 text-center">
            <LiteRouteSvgSchematic
              route={activeRoute}
              selectedCorridorId={selectedCorridorId}
            />
          </div>
        </div>
      )}

      {/* Trimbakeshwar 3D Waypoint Labels (direct DOM transforms at 60fps) */}
      {isWebGLActive &&
        TRIMBAK_WAYPOINT_IDS.map((wpId) => (
          <div
            key={wpId}
            ref={(el) => {
              waypointRefs.current[wpId] = el;
            }}
            style={{
              opacity: 0,
              transform: "translate3d(-999px, -999px, 0)",
            }}
            className="liquid-glass-surface pointer-events-none fixed top-0 left-0 z-35 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-semibold text-sacred-ivory will-change-transform"
          >
            {t(`waypoints.${wpId}`)}
          </div>
        ))}

      {/* Minimal Floating Full-3D Chip when SpatialCommandSheet is minimized */}
      {!commandSheetOpen && (
        <div className="pointer-events-none fixed top-24 inset-x-4 z-40 flex justify-center">
          <div className="liquid-glass-strong pointer-events-auto inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs">
            <span className="font-semibold text-diya-gold">
              {t(`routeTitles.${activeRoute}`)}
            </span>
            <span className="hidden text-muted-ash sm:inline">
              · {t(`corridors.${activeChipId}.distance`)}
            </span>
            <button
              type="button"
              onClick={() => openCommandSheet("routes")}
              className="cursor-pointer rounded-full border border-[var(--hairline-gold)] bg-diya-gold/12 px-2.5 py-0.5 text-[11px] font-semibold text-diya-gold transition-transform active:scale-95"
            >
              {tNav("explorePill")}
            </button>
            <button
              type="button"
              onClick={closeRouteExplorer}
              aria-label={t("returnToJourney")}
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
