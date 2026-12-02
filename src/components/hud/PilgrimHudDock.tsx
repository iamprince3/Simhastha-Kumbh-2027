"use client";

import React from "react";
import { useTranslations } from "next-intl";
import type { GhatPlace } from "@/lib/data/schemas";
import { useAudioSoundscape } from "@/lib/audio/AudioContextProvider";
import { useCapability } from "@/lib/capability/CapabilityProvider";
import { useDiyaOffering } from "@/lib/scene/DiyaOfferingContext";
import { useGuidedDarshan } from "@/lib/scene/GuidedDarshanContext";
import { useHudUi } from "@/lib/scene/HudUiContext";
import { usePathname, useRouter } from "@/lib/i18n/navigation";
import { SpatialCommandSheet } from "@/ui/SpatialCommandSheet";
import { SoundwaveIndicator } from "./AudioControl";
import { DiyaFlameIcon, OfferDiyaModal } from "./OfferDiyaControl";

interface PilgrimHudDockProps {
  places: GhatPlace[];
}

export function PilgrimHudDock({ places }: PilgrimHudDockProps) {
  const t = useTranslations("hud");
  const tDock = useTranslations("hud.capsule");
  const tAudio = useTranslations("hud.audio");
  const pathname = usePathname();
  const router = useRouter();

  const { effectiveReducedMotion } = useCapability();
  const { isGuidedActive, toggleGuidedDarshan, stopGuidedDarshan } =
    useGuidedDarshan();
  const { openModal: openDiyaModal } = useDiyaOffering();
  const { isPlaying: audioPlaying, togglePlay: toggleAudio } =
    useAudioSoundscape();
  const {
    commandSheetOpen,
    toggleCommandSheet,
    closeCommandSheet,
    fpsOverlayVisible,
    liveFps,
  } = useHudUi();

  const handleDarshan = () => {
    closeCommandSheet();
    toggleGuidedDarshan();
    if (pathname !== "/") {
      router.push("/");
    }
  };

  const handleOfferDiya = () => {
    closeCommandSheet();
    stopGuidedDarshan();
    openDiyaModal();
  };

  const handleExplore = () => {
    toggleCommandSheet();
  };

  return (
    <>
      {fpsOverlayVisible && (
        <div
          aria-live="off"
          className="liquid-glass-surface pointer-events-none fixed bottom-20 left-6 z-40 rounded-lg px-2.5 py-1 font-mono text-[11px] font-semibold text-diya-gold"
        >
          {t("fpsLabel")}: {liveFps}
        </div>
      )}

      {/* Centered 4-Control Apple-Style Liquid Glass Capsule */}
      <div className="pointer-events-none fixed right-0 bottom-6 left-0 z-40 flex justify-center px-3 pb-[env(safe-area-inset-bottom)]">
        <div
          role="region"
          aria-label={t("dockAria")}
          className="liquid-glass-strong pointer-events-auto flex w-full max-w-[360px] items-center justify-between gap-1 rounded-full border border-white/25 p-1.5 backdrop-blur-2xl saturate-180"
        >
          {/* 1. Darshan */}
          <button
            type="button"
            data-guided-control="true"
            onClick={handleDarshan}
            aria-pressed={isGuidedActive}
            className={`inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-transform duration-150 active:scale-95 ${
              isGuidedActive
                ? "liquid-glass-pill-active shadow-sm"
                : "text-sacred-ivory hover:text-diya-gold"
            }`}
          >
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                isGuidedActive ? "animate-pulse bg-current" : "bg-diya-gold"
              }`}
            />
            <span className="truncate">{tDock("darshan")}</span>
          </button>

          {/* 2. Offer Diya */}
          <button
            type="button"
            onClick={handleOfferDiya}
            className="inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-sacred-ivory transition-transform duration-150 hover:text-diya-gold active:scale-95"
          >
            <DiyaFlameIcon className="h-3.5 w-3.5 shrink-0 text-diya-gold" />
            <span className="truncate">{tDock("diya")}</span>
          </button>

          {/* 3. Explore (Opens 6-Tab Spatial Command Sheet) */}
          <button
            type="button"
            onClick={handleExplore}
            aria-expanded={commandSheetOpen}
            className={`inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-transform duration-150 active:scale-95 ${
              commandSheetOpen
                ? "liquid-glass-pill-active shadow-sm"
                : "text-sacred-ivory hover:text-diya-gold"
            }`}
          >
            <svg
              viewBox="0 0 18 18"
              aria-hidden="true"
              className="h-3.5 w-3.5 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
            >
              <circle cx="9" cy="9" r="6.5" />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="m11.5 6.5-1.4 3.6-3.6 1.4 1.4-3.6 3.6-1.4Z"
              />
            </svg>
            <span className="truncate">{tDock("explore")}</span>
          </button>

          {/* 4. Compact Circular Audio Mute / Unmute Icon Button */}
          <button
            type="button"
            onClick={toggleAudio}
            aria-pressed={audioPlaying}
            aria-label={audioPlaying ? tAudio("pauseAria") : tAudio("playAria")}
            className={`inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full transition-transform duration-150 active:scale-95 ${
              audioPlaying
                ? "bg-diya-gold/18 text-diya-gold"
                : "text-muted-ash hover:text-sacred-ivory"
            }`}
          >
            <SoundwaveIndicator
              isPlaying={audioPlaying}
              reducedMotion={effectiveReducedMotion}
            />
          </button>
        </div>
      </div>

      <OfferDiyaModal />
      <SpatialCommandSheet places={places} />
    </>
  );
}
