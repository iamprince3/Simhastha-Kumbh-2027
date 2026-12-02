"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { MotionCapability } from "@/lib/capability";
import { useCapability } from "@/lib/capability/CapabilityProvider";
import { usePathname } from "@/lib/i18n/navigation";
import { MOTION_TOKENS } from "./tokens";

interface ScrollContextValue {
  capability: MotionCapability;
  isReady: boolean;
  scrollTo: (target: string | number | HTMLElement, offset?: number) => void;
  pauseScroll: () => void;
  resumeScroll: () => void;
  getScrollVelocity: () => number;
  getScrollProgress: () => number;
  scrollProgressRef: React.MutableRefObject<number>;
  scrollVelocityRef: React.MutableRefObject<number>;
}

const DEFAULT_CAPABILITY: MotionCapability = {
  prefersReducedMotion: false,
  tier: "medium",
  allowLenis: false,
  allowPinnedScroll: true,
  maxDpr: MOTION_TOKENS.dprMax,
  particleCount: 28,
};

const FALLBACK_PROGRESS_REF = { current: 0 };
const FALLBACK_VELOCITY_REF = { current: 0 };

const ScrollContext = createContext<ScrollContextValue>({
  capability: DEFAULT_CAPABILITY,
  isReady: true,
  scrollTo: () => {},
  pauseScroll: () => {},
  resumeScroll: () => {},
  getScrollVelocity: () => 0,
  getScrollProgress: () => 0,
  scrollProgressRef: FALLBACK_PROGRESS_REF,
  scrollVelocityRef: FALLBACK_VELOCITY_REF,
});

export function useScrollController(): ScrollContextValue {
  return useContext(ScrollContext);
}

interface ScrollProviderProps {
  locale: string;
  children: React.ReactNode;
}

export function ScrollProvider({ locale, children }: ScrollProviderProps) {
  const pathname = usePathname();
  const { capability: rawCapability, effectiveReducedMotion } =
    useCapability();

  const velocityRef = useRef<number>(0);
  const progressRef = useRef<number>(0);
  const lastScrollYRef = useRef<number>(0);
  const lastScrollTimeRef = useRef<number>(0);
  const [isReady, setIsReady] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined") return;

    gsap.registerPlugin(ScrollTrigger);
    document.body.style.overflow = "";
    lastScrollYRef.current = window.scrollY;
    lastScrollTimeRef.current = performance.now();

    const updateProgress = () => {
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const y = window.scrollY;
      progressRef.current = Math.min(1, Math.max(0, y / maxScroll));

      const now = performance.now();
      const dt = Math.max(8, now - lastScrollTimeRef.current);
      velocityRef.current = ((y - lastScrollYRef.current) / dt) * 16;
      lastScrollYRef.current = y;
      lastScrollTimeRef.current = now;
      ScrollTrigger.update();
    };

    const handleResize = () => {
      ScrollTrigger.refresh();
      updateProgress();
    };

    window.addEventListener("scroll", updateProgress, { passive: true });
    window.addEventListener("resize", handleResize, { passive: true });

    const rafId = window.requestAnimationFrame(() => {
      setIsReady(true);
      ScrollTrigger.refresh();
      updateProgress();

      const hash = window.location.hash;
      if (hash && hash.length > 1) {
        const targetEl = document.querySelector<HTMLElement>(hash);
        if (targetEl) {
          const top =
            targetEl.getBoundingClientRect().top + window.scrollY - 64;
          window.scrollTo({ top: Math.max(0, top), behavior: "auto" });
        }
      }
    });

    if ("fonts" in document) {
      document.fonts.ready.then(handleResize).catch(() => {});
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", updateProgress);
      window.removeEventListener("resize", handleResize);
    };
  }, [locale, pathname, effectiveReducedMotion]);

  const scrollTo = useCallback(
    (target: string | number | HTMLElement, offset = -64) => {
      if (typeof window === "undefined") return;

      if (typeof target === "number") {
        window.scrollTo({
          top: Math.max(0, target),
          behavior: effectiveReducedMotion ? "auto" : "smooth",
        });
        return;
      }

      const element =
        typeof target === "string"
          ? document.querySelector<HTMLElement>(target)
          : target;

      if (element) {
        const top =
          element.getBoundingClientRect().top + window.scrollY + offset;
        window.scrollTo({
          top: Math.max(0, top),
          behavior: effectiveReducedMotion ? "auto" : "smooth",
        });
      }
    },
    [effectiveReducedMotion]
  );

  // Native smooth scroll stays unlocked unless explicit focus inspection closes modal
  const pauseScroll = useCallback(() => {}, []);
  const resumeScroll = useCallback(() => {
    if (typeof document !== "undefined") {
      document.body.style.overflow = "";
    }
  }, []);

  const getScrollVelocity = useCallback(() => velocityRef.current, []);
  const getScrollProgress = useCallback(() => progressRef.current, []);

  const effectiveCapability = useMemo<MotionCapability>(
    () => ({
      ...rawCapability,
      prefersReducedMotion: effectiveReducedMotion,
      allowLenis: false,
      allowPinnedScroll: !effectiveReducedMotion,
    }),
    [rawCapability, effectiveReducedMotion]
  );

  const value = useMemo<ScrollContextValue>(
    () => ({
      capability: effectiveCapability,
      isReady,
      scrollTo,
      pauseScroll,
      resumeScroll,
      getScrollVelocity,
      getScrollProgress,
      scrollProgressRef: progressRef,
      scrollVelocityRef: velocityRef,
    }),
    [
      effectiveCapability,
      isReady,
      scrollTo,
      pauseScroll,
      resumeScroll,
      getScrollVelocity,
      getScrollProgress,
    ]
  );

  return (
    <ScrollContext.Provider value={value}>{children}</ScrollContext.Provider>
  );
}
