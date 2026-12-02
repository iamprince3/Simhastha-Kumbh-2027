"use client";

import React, { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { useGhatFocus } from "@/lib/scene/GhatFocusContext";
import { useScrollController } from "@/motion/ScrollProvider";
import { createSacredStoryTimeline } from "@/motion/timelines/sacredStoryScroll";

interface StoryChapter {
  id: string;
  number: string;
  sanskritTitle: string;
  title: string;
  subtitle: string;
  summary: string;
  reflection: string;
}

export function SacredStorySection() {
  const t = useTranslations("sacredStory");
  const { capability } = useScrollController();
  const { storyOverlapActiveRef } = useGhatFocus();
  const chapters = t.raw("chapters") as StoryChapter[];

  const sectionRef = useRef<HTMLElement | null>(null);
  const pinStageRef = useRef<HTMLDivElement | null>(null);
  const chapterRefs = useRef<(HTMLElement | null)[]>([]);
  const headlineRefs = useRef<(HTMLHeadingElement | null)[]>([]);
  const railRefs = useRef<(HTMLDivElement | null)[]>([]);
  const progressFillRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const sectionEl = sectionRef.current;
    const pinStageEl = pinStageRef.current;
    if (!sectionEl || !pinStageEl) return;

    const validChapters = chapterRefs.current.filter(
      (el): el is HTMLElement => el !== null
    );
    const validHeadlines = headlineRefs.current.filter(
      (el): el is HTMLHeadingElement => el !== null
    );
    const validRails = railRefs.current.filter(
      (el): el is HTMLDivElement => el !== null
    );

    const mm = createSacredStoryTimeline({
      sectionEl,
      pinStageEl,
      chapterEls: validChapters,
      headlineEls: validHeadlines,
      railDotEls: validRails,
      progressFillEl: progressFillRef.current,
      allowPinnedScroll: capability.allowPinnedScroll,
      onStoryOverlapChange: (active) => {
        storyOverlapActiveRef.current = active;
      },
    });

    return () => {
      storyOverlapActiveRef.current = false;
      mm.revert();
    };
  }, [capability.allowPinnedScroll, storyOverlapActiveRef]);

  const useStickyDesktop = capability.allowPinnedScroll;

  return (
    <section
      id="sacred-story"
      ref={sectionRef}
      aria-labelledby="sacred-story-heading"
      className={`relative scroll-mt-16 border-t border-[var(--hairline)] bg-transparent ${
        useStickyDesktop ? "lg:min-h-[235vh]" : ""
      }`}
    >
      <div
        ref={pinStageRef}
        className={`relative w-full overflow-hidden ${
          useStickyDesktop
            ? "py-16 lg:sticky lg:top-16 lg:h-[calc(100dvh-4rem)] lg:py-0"
            : "py-16"
        }`}
      >
        {/* Subtle edge wash leaving central Amrit Orb clear */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(90deg, var(--hero-scrim-color) 0%, transparent 28%, transparent 72%, var(--hero-scrim-color) 100%)",
          }}
        />

        {/* Far-Left Vertical Progress Indicator (Desktop only, never near bottom dock) */}
        {useStickyDesktop && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-6 z-20 hidden -translate-y-1/2 flex-col items-center gap-3 lg:flex"
          >
            <div className="h-24 w-[2px] overflow-hidden rounded-full bg-[var(--hairline)]">
              <div
                ref={progressFillRef}
                className="h-full w-full origin-top rounded-full bg-diya-gold"
                style={{ transform: "scaleY(0.15)" }}
              />
            </div>
            <ol className="flex flex-col gap-1.5">
              {chapters.map((chapter, index) => (
                <li key={chapter.id}>
                  <div
                    ref={(el) => {
                      railRefs.current[index] = el;
                    }}
                    data-active={index === 0 ? "true" : "false"}
                    className="font-mono text-[10px] font-semibold text-diya-gold transition-transform"
                    style={{ opacity: index === 0 ? 1 : 0.35 }}
                  >
                    {chapter.number}
                  </div>
                </li>
              ))}
            </ol>
          </div>
        )}

        <div
          className={`relative z-10 mx-auto flex max-w-7xl flex-col justify-between px-6 sm:px-10 lg:px-16 ${
            useStickyDesktop ? "lg:h-full lg:pt-24 lg:pb-24" : ""
          }`}
        >
          <div className="max-w-lg">
            <p className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.2em] text-diya-gold uppercase">
              {t("eyebrow")}
            </p>
            <h2
              id="sacred-story-heading"
              className="mt-1.5 font-display-editorial text-3xl font-semibold text-sacred-ivory sm:text-4xl"
            >
              {t("heading")}
            </h2>
          </div>

          <div
            className={
              useStickyDesktop
                ? "my-auto grid items-center"
                : "mt-8 grid gap-6"
            }
          >
            {chapters.map((chapter, index) => {
              const alignRight = index % 2 === 1;

              return (
                <article
                  key={chapter.id}
                  ref={(el) => {
                    chapterRefs.current[index] = el;
                  }}
                  className={`liquid-glass-surface rounded-3xl p-6 sm:p-7 ${
                    useStickyDesktop
                      ? `lg:col-start-1 lg:row-start-1 lg:w-[42%] ${
                          alignRight ? "lg:ml-auto" : "lg:mr-auto"
                        }`
                      : "max-w-xl"
                  }`}
                >
                  <div className="flex items-center gap-3 text-[11px] tracking-[0.18em] text-diya-gold uppercase">
                    <span>
                      {chapter.number} / 03
                    </span>
                    <span
                      aria-hidden="true"
                      className="h-px flex-1 bg-diya-gold/30"
                    />
                    <span className="text-sacred-ivory/80" lang="sa">
                      {chapter.sanskritTitle}
                    </span>
                  </div>

                  <h3
                    ref={(el) => {
                      headlineRefs.current[index] = el;
                    }}
                    className="mt-3 font-display-editorial text-2xl font-semibold text-sacred-ivory sm:text-3xl lg:text-4xl"
                  >
                    {chapter.title}
                  </h3>

                  <p className="mt-1.5 text-xs font-medium tracking-wide text-diya-gold sm:text-sm">
                    {chapter.subtitle}
                  </p>

                  <p className="mt-3 text-sm leading-relaxed text-sacred-ivory/90">
                    {chapter.summary}
                  </p>

                  <blockquote className="mt-4 border-l-2 border-diya-gold/60 pl-3.5 text-xs italic leading-relaxed text-muted-ash">
                    {chapter.reflection}
                  </blockquote>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
