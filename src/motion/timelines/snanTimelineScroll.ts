"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { MOTION_TOKENS } from "../tokens";

export interface SnanTimelineScrollOptions {
  stageEl: HTMLElement;
  viewportEl: HTMLElement;
  trackEl: HTMLElement;
  progressBarEl: HTMLElement | null;
  allowPinnedScroll: boolean;
}

export function createSnanTimelineScroll({
  stageEl,
  viewportEl,
  trackEl,
  progressBarEl,
  allowPinnedScroll,
}: SnanTimelineScrollOptions): gsap.MatchMedia {
  gsap.registerPlugin(ScrollTrigger);

  const mm = gsap.matchMedia();

  mm.add(
    {
      isDesktopPinned: `${MOTION_TOKENS.breakpoints.desktopMin} and (prefers-reduced-motion: no-preference)`,
      isCompactOrReduced: "(max-width: 1023px), (prefers-reduced-motion: reduce)",
    },
    (context) => {
      const conditions = context.conditions ?? {};
      const shouldPin = Boolean(conditions.isDesktopPinned && allowPinnedScroll);

      if (!shouldPin) {
        gsap.set(trackEl, { clearProps: "all" });
        if (progressBarEl) {
          gsap.set(progressBarEl, { scaleX: 1 });
        }
        return;
      }

      const getTravelDistance = () =>
        Math.max(0, trackEl.scrollWidth - viewportEl.clientWidth);

      if (getTravelDistance() <= 12) {
        gsap.set(trackEl, { clearProps: "transform" });
        return;
      }

      gsap.to(trackEl, {
        x: () => -getTravelDistance(),
        ease: "none",
        scrollTrigger: {
          trigger: stageEl,
          pin: stageEl,
          start: "top top",
          end: () => `+=${Math.max(900, getTravelDistance() + 260)}`,
          scrub: 0.65,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            if (progressBarEl) {
              progressBarEl.style.transform = `scaleX(${Math.max(0.06, self.progress)})`;
            }
          },
        },
      });
    }
  );

  return mm;
}
