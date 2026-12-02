"use client";

import React, { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import {
  getClosestPresetForPhase,
  LIGHTING_PRESETS,
  TIME_OF_DAY_PRESET_ORDER,
  type TimeOfDayMode,
  type TimeOfDayPresetId,
} from "@/lib/scene/lightingPresets";
import { useGuidedDarshan } from "@/lib/scene/GuidedDarshanContext";
import { usePathname, useRouter } from "@/lib/i18n/navigation";
import { useTimeOfDay } from "@/lib/scene/TimeOfDayContext";

export function AtmosphereModeIcon({
  mode,
  customPhase,
  className = "h-4 w-4 shrink-0",
}: {
  mode: TimeOfDayMode;
  customPhase: number;
  className?: string;
}) {
  const effectivePreset: TimeOfDayMode =
    mode === "custom" ? getClosestPresetForPhase(customPhase) : mode;

  if (effectivePreset === "scroll") {
    return (
      <svg
        viewBox="0 0 20 20"
        aria-hidden="true"
        className={className}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.65"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M2.5 11.5c2.2-2.8 4.4-2.8 6.6 0s4.4 2.8 6.6 0M4 6.5c1.7-1.6 3.5-1.6 5.2 0"
        />
      </svg>
    );
  }

  if (effectivePreset === "dawn") {
    return (
      <svg
        viewBox="0 0 20 20"
        aria-hidden="true"
        className={className}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.65"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M3 14.5h14M6 14.5a4 4 0 0 1 8 0M10 4.5v2.2M5.2 7.2l1.5 1.5M14.8 7.2l-1.5 1.5"
        />
      </svg>
    );
  }

  if (effectivePreset === "noon") {
    return (
      <svg
        viewBox="0 0 20 20"
        aria-hidden="true"
        className={className}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.65"
      >
        <circle cx="10" cy="10" r="3.4" />
        <path
          strokeLinecap="round"
          d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M15.3 4.7l-1.4 1.4M6.1 13.9l-1.4 1.4"
        />
      </svg>
    );
  }

  if (effectivePreset === "sunset") {
    return (
      <svg
        viewBox="0 0 20 20"
        aria-hidden="true"
        className={className}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.65"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M2.5 14h15M5.5 16.5h9M6 14a4 4 0 0 1 8 0M10 5v2"
        />
      </svg>
    );
  }

  // Maha Aarti flame / diya silhouette
  return (
    <svg
      viewBox="0 0 20 20"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M10 3.2c2.1 2.4 3.1 4.1 3.1 5.7a3.1 3.1 0 1 1-6.2 0c0-1.6 1-3.3 3.1-5.7Z"
      />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M4.5 14.5c1.5 1.8 3.4 2.5 5.5 2.5s4-.7 5.5-2.5H4.5Z"
      />
    </svg>
  );
}

interface TimeOfDayControlProps {
  onClose: () => void;
}

export function TimeOfDayPopover({ onClose }: TimeOfDayControlProps) {
  const t = useTranslations("hud.atmosphere");
  const tGuided = useTranslations("guidedDarshan");
  const pathname = usePathname();
  const router = useRouter();
  const {
    mode,
    customPhase,
    subscribeLivePhase,
    setPreset,
    setCustomPhase,
    resetToScrollSync,
  } = useTimeOfDay();
  const { isGuidedActive, toggleGuidedDarshan } = useGuidedDarshan();

  const [liveSyncedPhase, setLiveSyncedPhase] = useState<number>(customPhase);

  useEffect(() => {
    return subscribeLivePhase((phase) => {
      setLiveSyncedPhase(phase);
    });
  }, [subscribeLivePhase]);

  const sliderValue = mode === "scroll" ? liveSyncedPhase : customPhase;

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
          className="liquid-glass-surface min-h-[32px] cursor-pointer rounded-full px-3 py-0.5 text-[11px] text-muted-ash transition-transform duration-150 hover:text-sacred-ivory active:scale-95"
        >
          {t("closeBtn")}
        </button>
      </div>

      {/* Guided Darshan Auto-Pilot Launch */}
      <button
        type="button"
        data-guided-control="true"
        onClick={() => {
          toggleGuidedDarshan();
          onClose();
          if (pathname !== "/") {
            router.push("/");
          }
        }}
        aria-pressed={isGuidedActive}
        className={`mt-3 flex min-h-[42px] w-full cursor-pointer items-center justify-between rounded-2xl border px-3.5 py-2 text-xs font-semibold transition-transform duration-150 active:scale-[0.99] ${
          isGuidedActive
            ? "liquid-glass-pill-active border-transparent shadow-sm"
            : "border-diya-gold/45 bg-diya-gold/12 text-diya-gold hover:bg-diya-gold/20"
        }`}
      >
        <span>{isGuidedActive ? tGuided("stopBtn") : tGuided("startBtn")}</span>
        <span className="font-mono text-[10px] uppercase opacity-85">
          {tGuided("autoTag")}
        </span>
      </button>

      {/* Scroll Sync Toggle Pill */}
      <button
        type="button"
        onClick={resetToScrollSync}
        aria-pressed={mode === "scroll"}
        className={`mt-2.5 flex min-h-[40px] w-full cursor-pointer items-center justify-between rounded-2xl border px-3.5 py-2 text-xs font-medium transition-transform duration-150 active:scale-[0.99] ${
          mode === "scroll"
            ? "border-diya-gold/70 bg-diya-gold/15 text-diya-gold"
            : "border-[var(--hairline)] bg-[var(--glass-surface-subtle)] text-sacred-ivory hover:border-diya-gold/40"
        }`}
      >
        <span className="inline-flex items-center gap-2">
          <AtmosphereModeIcon
            mode="scroll"
            customPhase={sliderValue}
            className="h-3.5 w-3.5"
          />
          <span>{t("scrollSync")}</span>
        </span>
        <span className="font-mono text-[10px] uppercase opacity-80">
          {mode === "scroll" ? t("activeTag") : t("resumeSyncTag")}
        </span>
      </button>

      {/* 4 Tactile Atmosphere Presets */}
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {TIME_OF_DAY_PRESET_ORDER.map((presetId: TimeOfDayPresetId) => {
          const isSelected = mode === presetId;
          return (
            <button
              key={presetId}
              type="button"
              onClick={() => setPreset(presetId)}
              aria-pressed={isSelected}
              className={`flex min-h-[56px] cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border px-2 py-2.5 text-center transition-transform duration-150 active:scale-95 ${
                isSelected
                  ? "liquid-glass-pill-active border-transparent shadow-md"
                  : "border-[var(--hairline)] bg-[var(--glass-surface-subtle)] text-muted-ash hover:text-sacred-ivory"
              }`}
            >
              <AtmosphereModeIcon
                mode={presetId}
                customPhase={LIGHTING_PRESETS[presetId].phase}
                className="h-4 w-4"
              />
              <span className="text-[11px] font-semibold">
                {t(`presets.${presetId}`)}
              </span>
            </button>
          );
        })}
      </div>

      {/* Continuous Celestial Scrubber */}
      <div className="mt-4">
        <div className="flex items-center justify-between text-[11px] text-muted-ash">
          <label htmlFor="tod-celestial-scrubber">{t("scrubberLabel")}</label>
          <span className="font-mono font-semibold text-diya-gold">
            {Math.round(sliderValue * 100)}%
          </span>
        </div>

        <div className="relative mt-2 flex items-center">
          <input
            id="tod-celestial-scrubber"
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={sliderValue}
            aria-label={t("scrubberLabel")}
            onChange={(e) => setCustomPhase(parseFloat(e.target.value))}
            className="h-2.5 w-full cursor-pointer appearance-none rounded-full accent-[var(--diya-gold)] focus-visible:outline-none"
            style={{
              background:
                "linear-gradient(90deg, #70B5E8 0%, #FFE2B0 20%, #68B8F0 44%, #FFB35C 70%, #191E36 96%)",
            }}
          />
        </div>

        {/* Subtle Tick Markers for the 4 Sacred Phases */}
        <div className="relative mt-1.5 flex justify-between px-1 text-[10px] text-muted-ash/85">
          {TIME_OF_DAY_PRESET_ORDER.map((presetId) => (
            <button
              key={presetId}
              type="button"
              onClick={() => setPreset(presetId)}
              className="cursor-pointer transition-colors hover:text-diya-gold"
            >
              {t(`presets.${presetId}`)}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
