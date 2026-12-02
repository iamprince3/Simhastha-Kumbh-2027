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
import {
  ROAD_MILESTONES,
  type RoadMilestoneSpec,
} from "@/components/scenes/RealRoadCorridor";

export type GuidedStopSpec = RoadMilestoneSpec;

const TOTAL_ROAD_DURATION_SEC = 28.0;

interface GuidedDarshanContextValue {
  isGuidedActive: boolean;
  isPaused: boolean;
  activeStopIndex: number;
  currentStop: RoadMilestoneSpec;
  startGuidedDarshan: (startAtIndex?: number) => void;
  stopGuidedDarshan: () => void;
  toggleGuidedDarshan: () => void;
  togglePause: () => void;
  jumpToStop: (index: number) => void;
  subscribeRoadKm: (listener: (km: number, progress: number) => void) => () => void;
  isGuidedActiveRef: React.MutableRefObject<boolean>;
  guidedProgressRef: React.MutableRefObject<number>;
}

const GuidedDarshanContext = createContext<GuidedDarshanContextValue | null>(
  null
);

export function useGuidedDarshan(): GuidedDarshanContextValue {
  const ctx = useContext(GuidedDarshanContext);
  if (!ctx) {
    throw new Error(
      "useGuidedDarshan must be used inside GuidedDarshanProvider"
    );
  }
  return ctx;
}

function getStopIndexForProgress(progress01: number): number {
  let idx = 0;
  for (let i = 0; i < ROAD_MILESTONES.length; i++) {
    if (progress01 + 0.03 >= ROAD_MILESTONES[i].progress) {
      idx = i;
    }
  }
  return idx;
}

export function GuidedDarshanProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { activeTier, effectiveReducedMotion } = useCapability();

  const [isGuidedActive, setIsGuidedActive] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [activeStopIndex, setActiveStopIndex] = useState(0);

  const isGuidedActiveRef = useRef(false);
  const isPausedRef = useRef(false);
  const guidedProgressRef = useRef(0);
  const activeStopIndexRef = useRef(0);
  const lastUiNotifyRef = useRef(0);
  const kmListenersRef = useRef<Set<(km: number, progress: number) => void>>(
    new Set()
  );

  const isLite = effectiveReducedMotion || activeTier === "lite";
  const currentStop = ROAD_MILESTONES[activeStopIndex] ?? ROAD_MILESTONES[0];

  const notifyKm = useCallback((progress01: number) => {
    const km = Math.round(progress01 * 290) / 10;
    kmListenersRef.current.forEach((cb) => cb(km, progress01));
  }, []);

  const subscribeRoadKm = useCallback(
    (listener: (km: number, progress: number) => void) => {
      kmListenersRef.current.add(listener);
      listener(
        Math.round(guidedProgressRef.current * 290) / 10,
        guidedProgressRef.current
      );
      return () => {
        kmListenersRef.current.delete(listener);
      };
    },
    []
  );

  const stopGuidedDarshan = useCallback(() => {
    if (!isGuidedActiveRef.current) return;
    isGuidedActiveRef.current = false;
    isPausedRef.current = false;
    setIsGuidedActive(false);
    setIsPaused(false);
  }, []);

  const jumpToStop = useCallback(
    (index: number) => {
      const safeIdx =
        ((index % ROAD_MILESTONES.length) + ROAD_MILESTONES.length) %
        ROAD_MILESTONES.length;
      const stop = ROAD_MILESTONES[safeIdx];
      guidedProgressRef.current = stop.progress;
      activeStopIndexRef.current = safeIdx;
      setActiveStopIndex(safeIdx);
      notifyKm(stop.progress);
    },
    [notifyKm]
  );

  const startGuidedDarshan = useCallback(
    (startAtIndex = 0) => {
      jumpToStop(startAtIndex);
      isPausedRef.current = false;
      isGuidedActiveRef.current = true;
      setIsPaused(false);
      setIsGuidedActive(true);
    },
    [jumpToStop]
  );

  const toggleGuidedDarshan = useCallback(() => {
    if (isGuidedActiveRef.current) {
      stopGuidedDarshan();
    } else {
      startGuidedDarshan(0);
    }
  }, [startGuidedDarshan, stopGuidedDarshan]);

  const togglePause = useCallback(() => {
    const next = !isPausedRef.current;
    isPausedRef.current = next;
    setIsPaused(next);
  }, []);

  // Continuous 3D Road Drone Flight Clock + Instant Manual Takeover
  useEffect(() => {
    if (!isGuidedActive) return;

    let rafId = 0;
    let timerId: number | null = null;
    let lastMs = performance.now();

    if (isLite) {
      timerId = window.setInterval(() => {
        if (!isGuidedActiveRef.current || isPausedRef.current) return;
        const nextIdx =
          (activeStopIndexRef.current + 1) % ROAD_MILESTONES.length;
        jumpToStop(nextIdx);
      }, 4500);
    } else {
      const tick = (nowMs: number) => {
        if (!isGuidedActiveRef.current) return;
        const dt = Math.min(0.08, Math.max(0.001, (nowMs - lastMs) * 0.001));
        lastMs = nowMs;

        if (!isPausedRef.current) {
          let nextP = guidedProgressRef.current + dt / TOTAL_ROAD_DURATION_SEC;
          if (nextP > 1.0) {
            nextP = 0.0;
          }
          guidedProgressRef.current = nextP;

          const nextStopIdx = getStopIndexForProgress(nextP);
          if (nextStopIdx !== activeStopIndexRef.current) {
            activeStopIndexRef.current = nextStopIdx;
            setActiveStopIndex(nextStopIdx);
          }

          if (nowMs - lastUiNotifyRef.current >= 90) {
            lastUiNotifyRef.current = nowMs;
            notifyKm(nextP);
          }
        }

        rafId = window.requestAnimationFrame(tick);
      };
      rafId = window.requestAnimationFrame(tick);
    }

    const cancelOnManualGesture = (target: EventTarget | null) => {
      if (
        target instanceof Element &&
        target.closest("[data-guided-control='true']")
      ) {
        return;
      }
      stopGuidedDarshan();
    };

    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) > 1 || Math.abs(e.deltaX) > 1) {
        cancelOnManualGesture(e.target);
      }
    };
    const onTouchStart = (e: TouchEvent) => cancelOnManualGesture(e.target);
    const onPointerDown = (e: PointerEvent) => cancelOnManualGesture(e.target);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        stopGuidedDarshan();
      }
    };

    window.addEventListener("wheel", onWheel, { passive: true, capture: true });
    window.addEventListener("touchstart", onTouchStart, {
      passive: true,
      capture: true,
    });
    window.addEventListener("pointerdown", onPointerDown, {
      passive: true,
      capture: true,
    });
    window.addEventListener("keydown", onKeyDown, { capture: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (timerId !== null) window.clearInterval(timerId);
      window.removeEventListener("wheel", onWheel, { capture: true });
      window.removeEventListener("touchstart", onTouchStart, { capture: true });
      window.removeEventListener("pointerdown", onPointerDown, {
        capture: true,
      });
      window.removeEventListener("keydown", onKeyDown, { capture: true });
    };
  }, [isGuidedActive, isLite, jumpToStop, notifyKm, stopGuidedDarshan]);

  const value = useMemo<GuidedDarshanContextValue>(
    () => ({
      isGuidedActive,
      isPaused,
      activeStopIndex,
      currentStop,
      startGuidedDarshan,
      stopGuidedDarshan,
      toggleGuidedDarshan,
      togglePause,
      jumpToStop,
      subscribeRoadKm,
      isGuidedActiveRef,
      guidedProgressRef,
    }),
    [
      isGuidedActive,
      isPaused,
      activeStopIndex,
      currentStop,
      startGuidedDarshan,
      stopGuidedDarshan,
      toggleGuidedDarshan,
      togglePause,
      jumpToStop,
      subscribeRoadKm,
    ]
  );

  return (
    <GuidedDarshanContext.Provider value={value}>
      {children}
    </GuidedDarshanContext.Provider>
  );
}
