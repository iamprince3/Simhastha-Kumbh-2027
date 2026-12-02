"use client";

import React from "react";
import { useTranslations } from "next-intl";
import { useAudioSoundscape } from "@/lib/audio/AudioContextProvider";
import { useCapability } from "@/lib/capability/CapabilityProvider";

export function SoundwaveIndicator({
  isPlaying,
  reducedMotion,
}: {
  isPlaying: boolean;
  reducedMotion: boolean;
}) {
  if (!isPlaying) {
    return (
      <svg
        viewBox="0 0 20 20"
        aria-hidden="true"
        className="h-3.5 w-3.5 shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.65"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M9 4.5 5.5 7.5H3v5h2.5L9 15.5V4.5ZM13 7.5l4 5M17 7.5l-4 5"
        />
      </svg>
    );
  }

  return (
    <span
      aria-hidden="true"
      className="inline-flex h-3.5 w-3.5 items-end justify-center gap-[2px]"
    >
      <span
        className={`w-[2px] rounded-full bg-current ${
          reducedMotion ? "h-2" : "h-2.5 animate-pulse"
        }`}
      />
      <span
        className={`w-[2px] rounded-full bg-current ${
          reducedMotion ? "h-3" : "h-3.5 animate-pulse"
        }`}
        style={reducedMotion ? undefined : { animationDelay: "180ms" }}
      />
      <span
        className={`w-[2px] rounded-full bg-current ${
          reducedMotion ? "h-1.5" : "h-2 animate-pulse"
        }`}
        style={reducedMotion ? undefined : { animationDelay: "360ms" }}
      />
    </span>
  );
}

interface AudioPopoverProps {
  onClose: () => void;
}

export function AudioPopover({ onClose }: AudioPopoverProps) {
  const t = useTranslations("hud.audio");
  const { activeTier, effectiveReducedMotion } = useCapability();
  const {
    isPlaying,
    spatialEnabled,
    volume,
    activeWeights,
    togglePlay,
    setVolume,
    setSpatialEnabled,
  } = useAudioSoundscape();

  const isWebGLActive = !effectiveReducedMotion && activeTier !== "lite";

  const activeLayerLabels: string[] = [t("layers.river")];
  if (activeWeights.birds > 0.1) activeLayerLabels.push(t("layers.birds"));
  if (activeWeights.bells > 0.15) activeLayerLabels.push(t("layers.bells"));
  if (activeWeights.drone > 0.15 || activeWeights.shankh > 0.15) {
    activeLayerLabels.push(t("layers.mahaAarti"));
  }

  return (
    <div
      role="dialog"
      aria-label={t("panelTitle")}
      className="liquid-glass-strong pointer-events-auto w-full max-w-md rounded-3xl p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold tracking-[0.14em] text-diya-gold uppercase">
          {t("panelTitle")}
        </p>
        <button
          type="button"
          onClick={onClose}
          className="min-h-[32px] cursor-pointer rounded-full border border-[var(--hairline)] px-3 py-0.5 text-[11px] text-muted-ash transition-transform duration-150 hover:text-sacred-ivory active:scale-95"
        >
          {t("closeBtn")}
        </button>
      </div>

      {/* Play / Mute Control */}
      <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-[var(--hairline)] bg-[var(--glass-surface-subtle)] p-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-sacred-ivory">
            {isPlaying ? t("soundOn") : t("soundOff")}
          </p>
          <p className="mt-0.5 truncate text-[11px] text-muted-ash">
            {activeLayerLabels.join(" · ")}
          </p>
        </div>

        <button
          type="button"
          onClick={togglePlay}
          aria-pressed={isPlaying}
          className={`inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-transform duration-150 active:scale-95 ${
            isPlaying
              ? "liquid-glass-pill-active shadow-sm"
              : "liquid-glass-surface text-diya-gold hover:text-diya-ember"
          }`}
        >
          <SoundwaveIndicator
            isPlaying={isPlaying}
            reducedMotion={effectiveReducedMotion}
          />
          <span>{isPlaying ? t("muteBtn") : t("enableBtn")}</span>
        </button>
      </div>

      {/* 3D Spatial Audio (Headphones) Toggle */}
      <button
        type="button"
        onClick={() => setSpatialEnabled(!spatialEnabled)}
        aria-pressed={spatialEnabled && isWebGLActive}
        disabled={!isWebGLActive}
        className={`mt-3 flex min-h-[40px] w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border px-3 py-2 text-xs transition-transform duration-150 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 ${
          spatialEnabled && isWebGLActive
            ? "border-diya-gold/50 bg-diya-gold/14 text-sacred-ivory"
            : "border-[var(--hairline)] bg-[var(--glass-surface-subtle)] text-muted-ash"
        }`}
      >
        <span className="text-left font-medium">{t("spatialLabel")}</span>
        <span
          className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
            spatialEnabled && isWebGLActive
              ? "liquid-glass-pill-active"
              : "border border-[var(--hairline)] text-muted-ash"
          }`}
        >
          {spatialEnabled && isWebGLActive ? t("spatialOn") : t("spatialOff")}
        </span>
      </button>

      {/* Master Volume Slider */}
      <div className="mt-4">
        <div className="flex items-center justify-between text-[11px] text-muted-ash">
          <label htmlFor="soundscape-volume-slider">{t("volumeLabel")}</label>
          <span className="font-mono font-semibold text-diya-gold">
            {Math.round(volume * 100)}%
          </span>
        </div>
        <input
          id="soundscape-volume-slider"
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={volume}
          aria-label={t("volumeLabel")}
          onChange={(e) => setVolume(parseFloat(e.target.value))}
          className="mt-2 h-2 w-full cursor-pointer appearance-none rounded-full bg-[var(--hairline)] accent-[var(--diya-gold)]"
        />
      </div>

      <p className="mt-3 text-[11px] text-muted-ash/85">
        {t("shortcutHint")}
      </p>
    </div>
  );
}
