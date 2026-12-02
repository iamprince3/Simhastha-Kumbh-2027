"use client";

import React from "react";
import { useLocale, useTranslations } from "next-intl";
import type { GhatPlace } from "@/lib/data/schemas";
import type { AppLocale } from "@/lib/i18n/routing";
import { useCapability } from "@/lib/capability/CapabilityProvider";
import {
  GHAT_ANCHOR_IDS,
  useGhatFocus,
} from "@/lib/scene/GhatFocusContext";

interface GhatPinsOverlayProps {
  places: GhatPlace[];
}

export function GhatPinsOverlay({ places }: GhatPinsOverlayProps) {
  const t = useTranslations("ghatFocus");
  const locale = useLocale() as AppLocale;
  const { activeTier, effectiveReducedMotion } = useCapability();
  const {
    focusedGhatId,
    focusGhat,
    hoveredGhatIdRef,
    pinButtonRefs,
  } = useGhatFocus();

  const placeById = new Map(places.map((p) => [p.id, p]));
  const isWebGLActive = !effectiveReducedMotion && activeTier !== "lite";

  return (
    <div
      aria-label={t("tourBtn")}
      className="pointer-events-none fixed inset-0 z-20 overflow-hidden"
    >
      {/* 4 Hybrid 3D-to-2D Projected Clickable Pins (positioned directly via DOM refs at 60fps) */}
      {isWebGLActive &&
        GHAT_ANCHOR_IDS.map((id) => {
          const place = placeById.get(id);
          const label = place
            ? place.name[locale]
            : t(`shortLabels.${id}`);
          const isFocused = focusedGhatId === id;

          return (
            <button
              key={id}
              ref={(el) => {
                pinButtonRefs.current[id] = el;
              }}
              type="button"
              onClick={() => focusGhat(id)}
              onMouseEnter={() => {
                hoveredGhatIdRef.current = id;
              }}
              onMouseLeave={() => {
                if (hoveredGhatIdRef.current === id) {
                  hoveredGhatIdRef.current = null;
                }
              }}
              onFocus={() => {
                hoveredGhatIdRef.current = id;
              }}
              onBlur={() => {
                if (hoveredGhatIdRef.current === id) {
                  hoveredGhatIdRef.current = null;
                }
              }}
              aria-label={t("pinAria", { name: label })}
              aria-pressed={isFocused}
              style={{
                opacity: 0,
                pointerEvents: "none",
                transform: "translate3d(-999px, -999px, 0)",
              }}
              className="group fixed top-0 left-0 flex min-h-[44px] min-w-[44px] cursor-pointer flex-col items-center justify-end gap-1.5 will-change-transform focus-visible:outline-none active:scale-95"
            >
              {/* Liquid Glass Label Pill */}
              <span className="liquid-glass-surface whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold tracking-wide text-sacred-ivory transition-colors group-hover:text-diya-gold group-focus-visible:ring-2 group-focus-visible:ring-diya-gold">
                {label}
              </span>

              {/* Minimal Glowing Diya Gold Pin Ring + Pulsing Halo */}
              <span className="relative flex h-5 w-5 items-center justify-center">
                <span
                  aria-hidden="true"
                  className="absolute inset-0 animate-ping rounded-full bg-diya-gold/45"
                />
                <span
                  aria-hidden="true"
                  className="relative h-3 w-3 rounded-full border border-white/90 bg-diya-gold shadow-[0_0_12px_rgba(217,119,6,0.85)] transition-transform group-hover:scale-125"
                />
              </span>
            </button>
          );
        })}
    </div>
  );
}
