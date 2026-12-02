"use client";

import React from "react";
import { useTranslations } from "next-intl";
import { useCapability } from "@/lib/capability/CapabilityProvider";
import {
  MAX_COMMUNITY_WISH_LABELS,
  MAX_OFFERED_DIYA_POOL,
  useDiyaOffering,
} from "@/lib/scene/DiyaOfferingContext";

export function OfferedDiyaOverlay() {
  const t = useTranslations("hud.offerDiya");
  const { activeTier, effectiveReducedMotion } = useCapability();
  const {
    wishElementRefs,
    communityWishElementRefs,
    recentWhisper,
    communityToast,
    liteRitualOffering,
    liteCommunityDiyas,
    showCommunityDiyas,
  } = useDiyaOffering();

  const isWebGLActive = !effectiveReducedMotion && activeTier !== "lite";

  return (
    <>
      {/* WebGL 3D-to-2D Projected Personal Hero Wish Labels */}
      {isWebGLActive && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-25 overflow-hidden"
        >
          {Array.from({ length: MAX_OFFERED_DIYA_POOL }, (_, idx) => (
            <div
              key={idx}
              ref={(el) => {
                wishElementRefs.current[idx] = el;
              }}
              style={{
                opacity: 0,
                transform: "translate3d(-999px, -999px, 0)",
              }}
              className="fixed top-0 left-0 max-w-[230px] rounded-full border border-[var(--hairline-gold)] bg-[var(--glass-surface-strong)] px-3 py-1 text-center font-display-editorial text-sm italic text-sacred-ivory shadow-lg backdrop-blur-md will-change-transform"
            />
          ))}

          {/* Max 3 Subtle Simultaneous Community Pilgrim Wish Whispers */}
          {showCommunityDiyas &&
            Array.from({ length: MAX_COMMUNITY_WISH_LABELS }, (_, idx) => (
              <div
                key={`comm-${idx}`}
                ref={(el) => {
                  communityWishElementRefs.current[idx] = el;
                }}
                style={{
                  opacity: 0,
                  transform: "translate3d(-999px, -999px, 0)",
                }}
                className="fixed top-0 left-0 max-w-[200px] rounded-full border border-[var(--hairline-gold)] bg-[var(--glass-surface)] px-2.5 py-0.5 text-center font-display-editorial text-xs italic text-sacred-ivory/85 backdrop-blur-sm will-change-transform"
              />
            ))}
        </div>
      )}

      {/* Lite Mode & Reduced-Motion Personal + Community 2D SVG Diya Ritual */}
      {!isWebGLActive && liteRitualOffering && (
        <div
          key={liteRitualOffering.id}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-25 flex items-center justify-center overflow-hidden"
        >
          <div className="relative flex flex-col items-center">
            {liteRitualOffering.wish && (
              <p className="mb-4 max-w-xs rounded-full border border-[var(--hairline-gold)] bg-[var(--glass-surface-strong)] px-4 py-1.5 text-center font-display-editorial text-base italic text-sacred-ivory shadow-lg backdrop-blur-md">
                “{liteRitualOffering.wish}”
              </p>
            )}

            <div className="relative flex h-24 w-24 items-center justify-center">
              {!effectiveReducedMotion && (
                <>
                  <span className="absolute inset-0 animate-ping rounded-full border border-[#F5B544]/55" />
                  <span
                    className="absolute inset-3 animate-ping rounded-full border border-[#FF8A2B]/45"
                    style={{ animationDelay: "280ms" }}
                  />
                </>
              )}
              <svg
                viewBox="0 0 64 64"
                className="relative h-14 w-14 drop-shadow-[0_0_18px_rgba(245,181,68,0.75)]"
              >
                <defs>
                  <radialGradient id="liteFlame" cx="50%" cy="60%" r="50%">
                    <stop offset="0%" stopColor="#FFF2CC" />
                    <stop offset="55%" stopColor="#F5B544" />
                    <stop offset="100%" stopColor="#FF8A2B" />
                  </radialGradient>
                </defs>
                <path
                  d="M32 10c5.5 7 8 12.5 8 17.5a8 8 0 1 1-16 0C24 22.5 26.5 17 32 10Z"
                  fill="url(#liteFlame)"
                />
                <path
                  d="M12 37c4.5 9.5 12 13 20 13s15.5-3.5 20-13H12Z"
                  fill="#7A4428"
                  stroke="#F5B544"
                  strokeWidth="1.5"
                />
              </svg>
            </div>
          </div>
        </div>
      )}

      {/* Lite Mode Subtle Floating Community Pulses */}
      {!isWebGLActive && showCommunityDiyas && liteCommunityDiyas.length > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 bottom-28 z-25 flex flex-wrap justify-center gap-4 px-4"
        >
          {liteCommunityDiyas.map((cDiya) => (
            <div
              key={cDiya.id}
              className="flex items-center gap-2 rounded-full border border-[var(--hairline-gold)] bg-[var(--glass-surface-strong)] px-3 py-1 text-xs italic text-sacred-ivory shadow-lg backdrop-blur-sm"
            >
              <span className="h-2.5 w-2.5 rounded-full bg-saffron shadow-[0_0_10px_#FF9933]" />
              <span>{cDiya.wish ? `“${cDiya.wish}”` : t("silentPrayerLabel")}</span>
            </div>
          ))}
        </div>
      )}

      {/* Brief Refined Personal Confirmation Whisper */}
      {recentWhisper && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed top-20 left-1/2 z-40 max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-full border border-[var(--hairline-gold)] bg-[var(--glass-surface-strong)] px-4 py-1.5 text-center text-xs font-medium text-diya-gold shadow-xl backdrop-blur-md"
        >
          {t("offeredConfirmation")}
        </div>
      )}

      {/* Gentle Auto-Dismissing Fellow Pilgrim Community Toast */}
      {communityToast && !recentWhisper && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed top-20 left-1/2 z-40 max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-full border border-[var(--hairline-gold)] bg-[var(--glass-surface-strong)] px-4 py-1.5 text-center text-[11px] text-sacred-ivory shadow-lg backdrop-blur-md"
        >
          {communityToast.wish
            ? t("communityArrivedWithWish", { wish: communityToast.wish })
            : t("communityArrivedAnon")}
        </div>
      )}
    </>
  );
}
