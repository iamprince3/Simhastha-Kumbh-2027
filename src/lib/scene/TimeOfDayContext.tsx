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
import { useCapability } from "@/lib/capability/CapabilityProvider";
import { useScrollController } from "@/motion/ScrollProvider";
import {
  LIGHTING_PRESETS,
  sampleAtmosphereAtPhase,
  type TimeOfDayMode,
  type TimeOfDayPresetId,
} from "./lightingPresets";

type PhaseListener = (phase: number, mode: TimeOfDayMode) => void;

interface TimeOfDayContextValue {
  mode: TimeOfDayMode;
  customPhase: number;
  litePhase: number;
  setPreset: (preset: TimeOfDayPresetId) => void;
  setCustomPhase: (phase: number) => void;
  scrubPhaseLive: (phase: number) => void;
  resetToScrollSync: () => void;
  getResolvedTargetPhase: (scrollProgress: number) => number;
  publishLivePhase: (phase: number) => void;
  subscribeLivePhase: (listener: PhaseListener) => () => void;
  modeRef: React.MutableRefObject<TimeOfDayMode>;
  customPhaseRef: React.MutableRefObject<number>;
  livePhaseRef: React.MutableRefObject<number>;
}

const TimeOfDayContext = createContext<TimeOfDayContextValue | null>(null);

export function useTimeOfDay(): TimeOfDayContextValue {
  const ctx = useContext(TimeOfDayContext);
  if (!ctx) {
    throw new Error("useTimeOfDay must be used inside TimeOfDayProvider");
  }
  return ctx;
}

export function TimeOfDayProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { activeTier, effectiveReducedMotion } = useCapability();
  const { scrollProgressRef } = useScrollController();

  const [mode, setMode] = useState<TimeOfDayMode>("scroll");
  const [customPhase, setCustomPhaseState] = useState<number>(
    LIGHTING_PRESETS.dawn.phase
  );
  const [litePhase, setLitePhase] = useState<number>(LIGHTING_PRESETS.dawn.phase);

  const modeRef = useRef<TimeOfDayMode>("scroll");
  const customPhaseRef = useRef<number>(LIGHTING_PRESETS.dawn.phase);
  const livePhaseRef = useRef<number>(LIGHTING_PRESETS.dawn.phase);
  const lastScrimRef = useRef<number>(-1);
  const lastNotifyTimeRef = useRef<number>(0);
  const lastNotifyPhaseRef = useRef<number>(-1);
  const listenersRef = useRef<Set<PhaseListener>>(new Set());

  const applyDocumentScrim = useCallback((phase: number) => {
    if (typeof document === "undefined") return;
    const sample = sampleAtmosphereAtPhase(phase);
    const quantized = Math.round(sample.scrimOpacity * 100) / 100;
    const nextTheme = sample.nightFactor >= 0.45 ? "maha-aarti" : "daylight";
    if (document.documentElement.dataset.atmosphere !== nextTheme) {
      document.documentElement.dataset.atmosphere = nextTheme;
    }
    if (quantized !== lastScrimRef.current) {
      lastScrimRef.current = quantized;
      document.documentElement.style.setProperty(
        "--tod-scrim",
        String(quantized)
      );
    }
  }, []);

  const notifyListeners = useCallback((phase: number, force = false) => {
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    if (
      !force &&
      now - lastNotifyTimeRef.current < 75 &&
      Math.abs(phase - lastNotifyPhaseRef.current) < 0.01
    ) {
      return;
    }
    lastNotifyTimeRef.current = now;
    lastNotifyPhaseRef.current = phase;
    listenersRef.current.forEach((cb) => {
      cb(phase, modeRef.current);
    });
  }, []);

  const publishLivePhase = useCallback(
    (phase: number) => {
      const clamped = Math.max(0, Math.min(1, phase));
      livePhaseRef.current = clamped;
      applyDocumentScrim(clamped);
      notifyListeners(clamped, false);
    },
    [applyDocumentScrim, notifyListeners]
  );

  const subscribeLivePhase = useCallback((listener: PhaseListener) => {
    listenersRef.current.add(listener);
    listener(livePhaseRef.current, modeRef.current);
    return () => {
      listenersRef.current.delete(listener);
    };
  }, []);

  const setPreset = useCallback(
    (preset: TimeOfDayPresetId) => {
      const phase = LIGHTING_PRESETS[preset].phase;
      modeRef.current = preset;
      customPhaseRef.current = phase;
      setMode(preset);
      setCustomPhaseState(phase);
      setLitePhase(phase);
      applyDocumentScrim(phase);
      notifyListeners(phase, true);
    },
    [applyDocumentScrim, notifyListeners]
  );

  const setCustomPhase = useCallback(
    (phase: number) => {
      const clamped = Math.max(0, Math.min(1, phase));
      modeRef.current = "custom";
      customPhaseRef.current = clamped;
      setMode("custom");
      setCustomPhaseState(clamped);
      setLitePhase(clamped);
      applyDocumentScrim(clamped);
      notifyListeners(clamped, true);
    },
    [applyDocumentScrim, notifyListeners]
  );

  // Zero-setState continuous drag update routed directly to Three.js mutable refs
  const scrubPhaseLive = useCallback(
    (phase: number) => {
      const clamped = Math.max(0, Math.min(1, phase));
      modeRef.current = "custom";
      customPhaseRef.current = clamped;
      livePhaseRef.current = clamped;
      applyDocumentScrim(clamped);
      if (effectiveReducedMotion || activeTier === "lite") {
        setLitePhase(clamped);
      }
    },
    [activeTier, applyDocumentScrim, effectiveReducedMotion]
  );

  const resetToScrollSync = useCallback(() => {
    const currentScroll = scrollProgressRef.current;
    modeRef.current = "scroll";
    setMode("scroll");
    setCustomPhaseState(currentScroll);
    setLitePhase(currentScroll);
    applyDocumentScrim(currentScroll);
    notifyListeners(currentScroll, true);
  }, [applyDocumentScrim, notifyListeners, scrollProgressRef]);

  const getResolvedTargetPhase = useCallback((scrollProgress: number) => {
    if (modeRef.current === "scroll") {
      return Math.max(0, Math.min(1, scrollProgress));
    }
    return customPhaseRef.current;
  }, []);

  const isWebGLActive = !effectiveReducedMotion && activeTier !== "lite";

  // Keep Lite Mode backdrop, scrim, and audio synchronized when WebGL is inactive
  useEffect(() => {
    applyDocumentScrim(
      modeRef.current === "scroll"
        ? scrollProgressRef.current
        : customPhaseRef.current
    );

    if (isWebGLActive) return;

    const syncFromScroll = () => {
      const target =
        modeRef.current === "scroll"
          ? scrollProgressRef.current
          : customPhaseRef.current;
      livePhaseRef.current = target;
      setLitePhase(target);
      applyDocumentScrim(target);
      notifyListeners(target, false);
    };

    const rafId = window.requestAnimationFrame(syncFromScroll);
    window.addEventListener("scroll", syncFromScroll, { passive: true });
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", syncFromScroll);
    };
  }, [
    isWebGLActive,
    mode,
    customPhase,
    scrollProgressRef,
    applyDocumentScrim,
    notifyListeners,
  ]);

  const value = useMemo<TimeOfDayContextValue>(
    () => ({
      mode,
      customPhase,
      litePhase,
      setPreset,
      setCustomPhase,
      scrubPhaseLive,
      resetToScrollSync,
      getResolvedTargetPhase,
      publishLivePhase,
      subscribeLivePhase,
      modeRef,
      customPhaseRef,
      livePhaseRef,
    }),
    [
      mode,
      customPhase,
      litePhase,
      setPreset,
      setCustomPhase,
      scrubPhaseLive,
      resetToScrollSync,
      getResolvedTargetPhase,
      publishLivePhase,
      subscribeLivePhase,
    ]
  );

  return (
    <TimeOfDayContext.Provider value={value}>
      {children}
    </TimeOfDayContext.Provider>
  );
}
