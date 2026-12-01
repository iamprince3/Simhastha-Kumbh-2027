export const MOTION_TOKENS = {
  dprMax: 1.5,
  lenis: {
    lerp: 0.09,
    wheelMultiplier: 0.9,
    touchMultiplier: 1.15,
    smoothWheel: true,
  },
  durations: {
    reveal: 0.8,
    fast: 0.45,
    chapterTransition: 0.65,
  },
  ease: {
    editorial: "power3.out",
    subtle: "power2.out",
    scrub: "none",
  },
  scrollSpans: {
    heroDesktopRunwayVh: 260,
    heroMobileRunwayVh: 190,
    storyChapterVh: 100,
  },
  breakpoints: {
    desktopMin: "(min-width: 1024px)",
    reducedMotion: "(prefers-reduced-motion: reduce)",
  },
} as const;
