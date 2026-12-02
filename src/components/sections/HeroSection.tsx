"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/lib/i18n/navigation";
import { useAudioSoundscape } from "@/lib/audio/AudioContextProvider";
import { useCapability } from "@/lib/capability/CapabilityProvider";
import { useDiyaOffering } from "@/lib/scene/DiyaOfferingContext";
import { useTimeOfDay } from "@/lib/scene/TimeOfDayContext";
import { useScrollController } from "@/motion/ScrollProvider";
import { createHeroScrollTimeline } from "@/motion/timelines/heroScroll";
import { SoundwaveIndicator } from "@/components/hud/AudioControl";
import {
  DiyaFlameIcon,
  OfferDiyaModal,
} from "@/components/hud/OfferDiyaControl";

function splitHeadlineWords(text: string, locale: string): [string, string] {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    const segmenter = new Intl.Segmenter(locale, { granularity: "word" });
    const words = Array.from(segmenter.segment(text))
      .filter((seg) => seg.isWordLike)
      .map((seg) => seg.segment);
    if (words.length >= 2) {
      const idx = text.indexOf(words[1]);
      return [text.slice(0, idx).trimEnd(), text.slice(idx)];
    }
  }
  const parts = text.split(" ");
  return [parts[0] ?? text, parts.slice(1).join(" ")];
}

export function HeroSection() {
  const t = useTranslations("hero");
  const tDock = useTranslations("hud.capsule");
  const locale = useLocale();
  const { scrollTo } = useScrollController();
  const { effectiveReducedMotion } = useCapability();
  const { mode: todMode, setPreset } = useTimeOfDay();
  const { isPlaying: audioPlaying, togglePlay: toggleAudio } =
    useAudioSoundscape();
  const { openModal: openDiyaModal } = useDiyaOffering();

  const runwayRef = useRef<HTMLElement | null>(null);
  const primaryTitleRef = useRef<HTMLDivElement | null>(null);
  const titleLeftRef = useRef<HTMLSpanElement | null>(null);
  const titleRightRef = useRef<HTMLSpanElement | null>(null);
  const captionGroupRef = useRef<HTMLDivElement | null>(null);
  const captionMaskRef = useRef<HTMLHeadingElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const chapterLabelRef = useRef<HTMLSpanElement | null>(null);

  const headingText = t("minimalTitle");
  const [headingFirst, headingRest] = useMemo(
    () => splitHeadlineWords(headingText, locale),
    [headingText, locale]
  );

  useEffect(() => {
    const runwayEl = runwayRef.current;
    if (!runwayEl) return;

    const ctx = createHeroScrollTimeline({
      runwayEl,
      primaryTitleEl: primaryTitleRef.current,
      titleLeftEl: titleLeftRef.current,
      titleRightEl: titleRightRef.current,
      captionGroupEl: captionGroupRef.current,
      captionMaskEl: captionMaskRef.current,
      progressBarEl: progressBarRef.current,
      chapterLabelEl: chapterLabelRef.current,
      reducedMotion: effectiveReducedMotion,
    });

    return () => {
      ctx.revert();
    };
  }, [effectiveReducedMotion]);

  const isAarti = todMode === "mahaAarti";
  const handleToggleDayAarti = () => {
    setPreset(isAarti ? "noon" : "mahaAarti");
  };

  return (
    <section
      id="hero-godavari"
      ref={runwayRef}
      aria-label={headingText}
      className={`relative w-full bg-transparent ${
        effectiveReducedMotion ? "min-h-[calc(100dvh-4rem)]" : "min-h-[165vh]"
      }`}
    >
      <div className="sticky top-16 flex h-[calc(100dvh-4rem)] w-full flex-col justify-end overflow-hidden px-4 py-8 sm:px-8 sm:py-12 lg:px-14">
        {/* Clean contrast scrim on lower-left only — keeps live WebGL Godavari & temples visible */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse at 18% 80%, var(--hero-scrim-color) 0%, rgba(255,250,243,0.34) 30%, transparent 62%)",
          }}
        />

        {/* Far-Left Vertical Scroll Indicator (Desktop) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-6 z-20 hidden -translate-y-1/2 flex-col items-center gap-3 lg:flex"
        >
          <span
            ref={chapterLabelRef}
            className="[writing-mode:vertical-rl] font-mono text-[10px] font-semibold tracking-[0.22em] text-muted-ash"
          >
            01 / 04
          </span>
          <div className="h-20 w-[2px] overflow-hidden rounded-full bg-[var(--hairline)]">
            <div
              ref={progressBarRef}
              className="h-full w-full origin-top rounded-full bg-diya-gold transition-none"
              style={{ transform: "scaleY(0.22)" }}
            />
          </div>
        </div>

        {/* Scroll-Animated Typography + Immediate Action CTAs */}
        <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-col items-start justify-end gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="relative grid max-w-2xl items-end">
            <div
              ref={primaryTitleRef}
              className="liquid-glass-strong col-start-1 row-start-1 rounded-3xl p-6 shadow-xl will-change-transform sm:p-8"
            >
              <h1 className="font-display-editorial text-4xl font-semibold tracking-wide text-sacred-ivory sm:text-5xl lg:text-6xl">
                <span
                  ref={titleLeftRef}
                  className="inline-block will-change-transform"
                >
                  {headingFirst}
                </span>
                {headingRest ? (
                  <>
                    {" "}
                    <span
                      ref={titleRightRef}
                      className="inline-block bg-gradient-to-r from-diya-gold to-diya-ember bg-clip-text text-transparent will-change-transform"
                    >
                      {headingRest}
                    </span>
                  </>
                ) : null}
              </h1>

              <p className="mt-2 text-sm font-semibold tracking-[0.18em] text-diya-gold uppercase sm:text-base">
                {t("minimalSubtitle")}
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => scrollTo("#sacred-story", -64)}
                  className="inline-flex min-h-[48px] cursor-pointer items-center gap-2.5 rounded-full bg-[#EA580C] px-6 py-2.5 text-base font-semibold text-white shadow-md transition-transform duration-150 hover:scale-[1.02] hover:bg-[#C2410C] active:scale-95"
                >
                  <span>{t("primaryJourneyCta")}</span>
                  <span aria-hidden="true">↓</span>
                </button>

                <Link
                  href="/snan-calendar"
                  className="liquid-glass-surface inline-flex min-h-[48px] items-center rounded-full px-6 py-2.5 text-base font-semibold text-sacred-ivory transition-transform duration-150 hover:scale-[1.02] hover:text-[#EA580C] active:scale-95"
                >
                  {t("secondarySnanCta")}
                </Link>
              </div>
            </div>

            {!effectiveReducedMotion && (
              <div
                ref={captionGroupRef}
                className="pointer-events-none col-start-1 row-start-1 max-w-2xl pb-4 will-change-transform"
              >
                <h2
                  ref={captionMaskRef}
                  className="font-display-editorial text-3xl font-semibold text-sacred-ivory drop-shadow-sm sm:text-5xl lg:text-6xl"
                >
                  {t("scrollCaption")}
                </h2>
              </div>
            )}
          </div>

          {/* Hero-Scoped Atmospheric Micro Controls (Day/Aarti · Offer Diya · Audio) */}
          <div
            role="group"
            aria-label={t("heroControlsAria")}
            className="liquid-glass-strong inline-flex items-center gap-1.5 rounded-full p-1.5 shadow-lg"
          >
            <button
              type="button"
              onClick={handleToggleDayAarti}
              aria-pressed={isAarti}
              className={`inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                isAarti
                  ? "bg-[#EA580C] text-white"
                  : "text-sacred-ivory hover:text-[#EA580C]"
              }`}
            >
              <span>{isAarti ? t("aartiMode") : t("dayMode")}</span>
            </button>

            <button
              type="button"
              onClick={openDiyaModal}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-sacred-ivory transition-colors hover:text-[#EA580C]"
            >
              <DiyaFlameIcon className="h-3.5 w-3.5 text-diya-gold" />
              <span>{tDock("diya")}</span>
            </button>

            <button
              type="button"
              onClick={toggleAudio}
              aria-pressed={audioPlaying}
              aria-label={audioPlaying ? t("audioMute") : t("audioPlay")}
              className={`inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full transition-colors ${
                audioPlaying
                  ? "bg-[#EA580C] text-white"
                  : "text-sacred-ivory hover:text-[#EA580C]"
              }`}
            >
              <SoundwaveIndicator
                isPlaying={audioPlaying}
                reducedMotion={effectiveReducedMotion}
              />
            </button>
          </div>
        </div>
      </div>

      <OfferDiyaModal />
    </section>
  );
}
