"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

export interface HeroScrollOptions {
  runwayEl: HTMLElement;
  primaryTitleEl: HTMLElement | null;
  titleLeftEl: HTMLElement | null;
  titleRightEl: HTMLElement | null;
  captionGroupEl: HTMLElement | null;
  captionMaskEl: HTMLElement | null;
  progressBarEl: HTMLElement | null;
  chapterLabelEl: HTMLElement | null;
  reducedMotion: boolean;
}

export function createHeroScrollTimeline({
  runwayEl,
  primaryTitleEl,
  titleLeftEl,
  titleRightEl,
  captionGroupEl,
  captionMaskEl,
  progressBarEl,
  chapterLabelEl,
  reducedMotion,
}: HeroScrollOptions): gsap.Context {
  gsap.registerPlugin(ScrollTrigger);

  return gsap.context(() => {
    if (reducedMotion) {
      if (primaryTitleEl) gsap.set(primaryTitleEl, { scale: 1, opacity: 1, y: 0 });
      if (titleLeftEl) gsap.set(titleLeftEl, { x: 0 });
      if (titleRightEl) gsap.set(titleRightEl, { x: 0 });
      if (captionGroupEl) gsap.set(captionGroupEl, { opacity: 0, y: 0 });
      if (progressBarEl) gsap.set(progressBarEl, { scaleY: 0.25 });
      if (chapterLabelEl) chapterLabelEl.textContent = "01 / 04";
      return;
    }

    if (captionGroupEl) gsap.set(captionGroupEl, { opacity: 0, y: 28 });
    if (captionMaskEl) {
      gsap.set(captionMaskEl, { clipPath: "inset(0% 0% 100% 0%)" });
    }

    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: runwayEl,
        start: "top top",
        end: "bottom bottom",
        scrub: 0.45,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          const p = Math.min(1, Math.max(0, self.progress));
          if (progressBarEl) {
            progressBarEl.style.transform = `scaleY(${Math.max(0.18, p)})`;
          }
          if (chapterLabelEl) {
            chapterLabelEl.textContent = p > 0.55 ? "02 / 04" : "01 / 04";
          }
        },
      },
    });

    // Primary lower-left title parts smoothly and fades, opening the sunlit riverfront
    if (primaryTitleEl) {
      tl.to(
        primaryTitleEl,
        {
          scale: 1.08,
          y: -22,
          opacity: 0,
          duration: 0.5,
          ease: "power2.inOut",
        },
        0.08
      );
    }
    if (titleLeftEl) {
      tl.to(titleLeftEl, { x: -24, duration: 0.5, ease: "power2.inOut" }, 0.08);
    }
    if (titleRightEl) {
      tl.to(titleRightEl, { x: 24, duration: 0.5, ease: "power2.inOut" }, 0.08);
    }

    if (captionGroupEl) {
      tl.to(
        captionGroupEl,
        { opacity: 1, y: 0, duration: 0.28, ease: "power3.out" },
        0.44
      ).to(
        captionGroupEl,
        { opacity: 0, y: -16, duration: 0.2, ease: "power2.in" },
        0.84
      );
    }
    if (captionMaskEl) {
      tl.to(
        captionMaskEl,
        {
          clipPath: "inset(0% 0% 0% 0%)",
          duration: 0.28,
          ease: "power3.out",
        },
        0.44
      );
    }
  }, runwayEl);
}
