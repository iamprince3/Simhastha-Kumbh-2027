"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { MOTION_TOKENS } from "../tokens";

export interface SacredStoryScrollOptions {
  sectionEl: HTMLElement;
  pinStageEl: HTMLElement;
  chapterEls: HTMLElement[];
  headlineEls: HTMLElement[];
  railDotEls: HTMLElement[];
  progressFillEl: HTMLElement | null;
  allowPinnedScroll: boolean;
  onStoryOverlapChange?: (active: boolean) => void;
}

/**
 * Pure CSS-sticky + GSAP ScrollTrigger scrubbed chapter transition (zero GSAP DOM pin traps).
 */
export function createSacredStoryTimeline({
  sectionEl,
  chapterEls,
  headlineEls,
  railDotEls,
  progressFillEl,
  allowPinnedScroll,
  onStoryOverlapChange,
}: SacredStoryScrollOptions): gsap.MatchMedia {
  gsap.registerPlugin(ScrollTrigger);

  const mm = gsap.matchMedia();

  const applyActiveRail = (activeIdx: number) => {
    railDotEls.forEach((dot, idx) => {
      const isActive = idx === activeIdx;
      dot.setAttribute("data-active", isActive ? "true" : "false");
      dot.style.opacity = isActive ? "1" : "0.4";
      dot.style.transform = isActive ? "translateX(5px)" : "translateX(0px)";
    });
  };

  mm.add(
    {
      isDesktopSticky: `${MOTION_TOKENS.breakpoints.desktopMin} and (prefers-reduced-motion: no-preference)`,
      isCompactOrReduced:
        "(max-width: 1023px), (prefers-reduced-motion: reduce)",
    },
    (context) => {
      const conditions = context.conditions ?? {};
      const useScrub = Boolean(
        conditions.isDesktopSticky &&
          allowPinnedScroll &&
          chapterEls.length === 3
      );

      if (!useScrub) {
        gsap.set([...chapterEls, ...headlineEls], {
          clearProps: "all",
        });
        applyActiveRail(0);

        chapterEls.forEach((el, idx) => {
          gsap.fromTo(
            el,
            { opacity: 0, y: 28 },
            {
              opacity: 1,
              y: 0,
              duration: 0.6,
              delay: idx * 0.06,
              ease: "power2.out",
              scrollTrigger: {
                trigger: el,
                start: "top 86%",
                once: true,
              },
            }
          );
        });
        return;
      }

      chapterEls.forEach((el, idx) => {
        gsap.set(el, {
          opacity: idx === 0 ? 1 : 0,
          y: idx === 0 ? 0 : 42,
          pointerEvents: idx === 0 ? "auto" : "none",
        });
      });

      headlineEls.forEach((el, idx) => {
        gsap.set(el, {
          clipPath:
            idx === 0 ? "inset(0% 0% 0% 0%)" : "inset(0% 0% 100% 0%)",
          y: idx === 0 ? 0 : 28,
        });
      });

      applyActiveRail(0);

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: sectionEl,
          start: "top top",
          end: "bottom bottom",
          scrub: 0.45,
          invalidateOnRefresh: true,
          onToggle: (self) => onStoryOverlapChange?.(self.isActive),
          onUpdate: (self) => {
            const p = self.progress;
            if (progressFillEl) {
              progressFillEl.style.transform = `scaleY(${Math.max(0.08, p)})`;
            }
            const active = p < 0.34 ? 0 : p < 0.68 ? 1 : 2;
            applyActiveRail(active);
          },
        },
      });

      tl.to({}, { duration: 0.35 })
        .to(
          chapterEls[0],
          {
            opacity: 0,
            y: -36,
            pointerEvents: "none",
            duration: 0.28,
            ease: "power2.in",
          },
          0.35
        )
        .to(
          chapterEls[1],
          {
            opacity: 1,
            y: 0,
            pointerEvents: "auto",
            duration: 0.34,
            ease: "power3.out",
          },
          0.45
        )
        .to(
          headlineEls[1],
          {
            clipPath: "inset(0% 0% 0% 0%)",
            y: 0,
            duration: 0.34,
            ease: "power3.out",
          },
          0.45
        )
        .to(
          chapterEls[1],
          {
            opacity: 0,
            y: -36,
            pointerEvents: "none",
            duration: 0.28,
            ease: "power2.in",
          },
          0.95
        )
        .to(
          chapterEls[2],
          {
            opacity: 1,
            y: 0,
            pointerEvents: "auto",
            duration: 0.34,
            ease: "power3.out",
          },
          1.06
        )
        .to(
          headlineEls[2],
          {
            clipPath: "inset(0% 0% 0% 0%)",
            y: 0,
            duration: 0.34,
            ease: "power3.out",
          },
          1.06
        )
        .to({}, { duration: 0.28 });
    }
  );

  return mm;
}
