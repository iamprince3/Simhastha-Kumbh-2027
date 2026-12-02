"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { detectMotionCapability, type MotionCapability } from "./index";
import {
  detectInitialAutoTier,
  isValidQualityMode,
  QUALITY_PRESETS,
  stepDownQualityTier,
  type QualityMode,
  type QualityPresetConfig,
  type QualityTier,
} from "./qualityPresets";

const QUALITY_MODE_STORAGE_KEY = "simhastha2027_quality_mode";
const LEGACY_LITE_MODE_STORAGE_KEY = "simhastha2027_lite_mode";

interface CapabilityContextValue {
  capability: MotionCapability;
  qualityMode: QualityMode;
  activeTier: QualityTier;
  qualityPreset: QualityPresetConfig;
  autoSteppedDown: boolean;
  liteMode: boolean;
  effectiveReducedMotion: boolean;
  allowLenis: boolean;
  allowPinnedScroll: boolean;
  allowCanvasAnimation: boolean;
  setQualityMode: (mode: QualityMode) => void;
  reportAutoStepDown: (fromTier: QualityTier) => void;
  toggleLiteMode: () => void;
  setLiteMode: (value: boolean) => void;
}

const DEFAULT_CAPABILITY: MotionCapability = {
  prefersReducedMotion: false,
  tier: "medium",
  allowLenis: false,
  allowPinnedScroll: false,
  maxDpr: 1.25,
  particleCount: 28,
};

const CapabilityContext = createContext<CapabilityContextValue>({
  capability: DEFAULT_CAPABILITY,
  qualityMode: "auto",
  activeTier: "balanced",
  qualityPreset: QUALITY_PRESETS.balanced,
  autoSteppedDown: false,
  liteMode: false,
  effectiveReducedMotion: false,
  allowLenis: false,
  allowPinnedScroll: false,
  allowCanvasAnimation: true,
  setQualityMode: () => {},
  reportAutoStepDown: () => {},
  toggleLiteMode: () => {},
  setLiteMode: () => {},
});

export function useCapability(): CapabilityContextValue {
  return useContext(CapabilityContext);
}

export function CapabilityProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [capability, setCapability] =
    useState<MotionCapability>(DEFAULT_CAPABILITY);
  const [qualityMode, setQualityModeState] = useState<QualityMode>("auto");
  const [autoTier, setAutoTier] = useState<QualityTier>("balanced");
  const [autoSteppedDown, setAutoSteppedDown] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    let cancelled = false;
    const syncCapabilities = () => {
      if (cancelled) return;
      const detected = detectMotionCapability();
      const isMobile = window.innerWidth < 768;
      setCapability(detected);
      setAutoTier(detectInitialAutoTier(detected, isMobile));

      try {
        const storedMode = window.localStorage.getItem(QUALITY_MODE_STORAGE_KEY);
        if (isValidQualityMode(storedMode)) {
          setQualityModeState(storedMode);
        } else {
          const legacyLite = window.localStorage.getItem(
            LEGACY_LITE_MODE_STORAGE_KEY
          );
          if (legacyLite === "true") {
            setQualityModeState("lite");
          }
        }
      } catch {
        // Ignore storage errors in restricted environments
      }
    };

    const rafId = window.requestAnimationFrame(syncCapabilities);

    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const handleEnvironmentChange = () => {
      if (cancelled) return;
      const detected = detectMotionCapability();
      const isMobile = window.innerWidth < 768;
      setCapability(detected);
      if (!autoSteppedDown) {
        setAutoTier(detectInitialAutoTier(detected, isMobile));
      }
    };

    mediaQuery.addEventListener("change", handleEnvironmentChange);
    window.addEventListener("resize", handleEnvironmentChange);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      mediaQuery.removeEventListener("change", handleEnvironmentChange);
      window.removeEventListener("resize", handleEnvironmentChange);
    };
  }, [autoSteppedDown]);

  const setQualityMode = useCallback(
    (mode: QualityMode) => {
      setQualityModeState(mode);
      if (mode === "auto") {
        setAutoSteppedDown(false);
        if (typeof window !== "undefined") {
          const detected = detectMotionCapability();
          setAutoTier(
            detectInitialAutoTier(detected, window.innerWidth < 768)
          );
        }
      }
      try {
        window.localStorage.setItem(QUALITY_MODE_STORAGE_KEY, mode);
        window.localStorage.setItem(
          LEGACY_LITE_MODE_STORAGE_KEY,
          String(mode === "lite")
        );
      } catch {
        // Ignore storage errors
      }
    },
    []
  );

  const reportAutoStepDown = useCallback((fromTier: QualityTier) => {
    setAutoTier((current) => {
      if (current !== fromTier) return current;
      const next = stepDownQualityTier(current);
      if (next !== current) {
        setAutoSteppedDown(true);
      }
      return next;
    });
  }, []);

  const setLiteMode = useCallback(
    (value: boolean) => {
      setQualityMode(value ? "lite" : "auto");
    },
    [setQualityMode]
  );

  const toggleLiteMode = useCallback(() => {
    setQualityMode(qualityMode === "lite" ? "auto" : "lite");
  }, [qualityMode, setQualityMode]);

  const value = useMemo<CapabilityContextValue>(() => {
    const activeTier: QualityTier =
      qualityMode === "auto"
        ? capability.prefersReducedMotion
          ? "lite"
          : autoTier
        : qualityMode;

    const qualityPreset = QUALITY_PRESETS[activeTier];
    const liteMode = activeTier === "lite";
    const effectiveReducedMotion = capability.prefersReducedMotion || liteMode;

    return {
      capability: {
        ...capability,
        maxDpr: qualityPreset.maxDpr,
      },
      qualityMode,
      activeTier,
      qualityPreset,
      autoSteppedDown: qualityMode === "auto" && autoSteppedDown,
      liteMode,
      effectiveReducedMotion,
      allowLenis:
        !effectiveReducedMotion &&
        qualityPreset.scrollMode === "full" &&
        capability.allowLenis,
      allowPinnedScroll:
        !effectiveReducedMotion &&
        qualityPreset.scrollMode === "full" &&
        capability.allowPinnedScroll,
      allowCanvasAnimation: !effectiveReducedMotion,
      setQualityMode,
      reportAutoStepDown,
      toggleLiteMode,
      setLiteMode,
    };
  }, [
    capability,
    qualityMode,
    autoTier,
    autoSteppedDown,
    setQualityMode,
    reportAutoStepDown,
    toggleLiteMode,
    setLiteMode,
  ]);

  return (
    <CapabilityContext.Provider value={value}>
      {children}
    </CapabilityContext.Provider>
  );
}
