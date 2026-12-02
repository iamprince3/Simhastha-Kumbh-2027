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
import { useCrowdSimulator } from "@/components/hud/CrowdSimulatorProvider";
import { useScrollController } from "@/motion/ScrollProvider";

export type CrowdTwinVantage = "aerial" | "ground";
export type CrowdTwinCameraTarget = "overview" | "tapovan";

export const TWIN_BADGE_IDS = [
  "ramkund",
  "panchavati",
  "tapovan",
  "sadhugram",
] as const;

export type TwinBadgeId = (typeof TWIN_BADGE_IDS)[number];

export interface TwinTargetMetrics {
  ramkundDensity: number;
  panchavatiDensity: number;
  tapovanDensity: number;
  sadhugramDensity: number;
  trimbakDensity: number;
  diversionActive: number;
}

interface CrowdTwinContextValue {
  twinOverlayEnabled: boolean;
  vantageMode: CrowdTwinVantage;
  cameraTarget: CrowdTwinCameraTarget;
  setTwinOverlayEnabled: (enabled: boolean) => void;
  toggleTwinOverlay: () => void;
  setVantageMode: (mode: CrowdTwinVantage) => void;
  focusDiversionTapovan: () => void;
  closeTwinOverlay: () => void;
  twinEnabledRef: React.MutableRefObject<boolean>;
  vantageModeRef: React.MutableRefObject<CrowdTwinVantage>;
  cameraTargetRef: React.MutableRefObject<CrowdTwinCameraTarget>;
  targetMetricsRef: React.MutableRefObject<TwinTargetMetrics>;
  orbitOffsetRef: React.MutableRefObject<{ yaw: number; pitch: number }>;
  twinBadgeRefs: React.MutableRefObject<
    Record<TwinBadgeId, HTMLDivElement | null>
  >;
}

const CrowdTwinContext = createContext<CrowdTwinContextValue | null>(null);

export function useCrowdTwin(): CrowdTwinContextValue {
  const ctx = useContext(CrowdTwinContext);
  if (!ctx) {
    throw new Error("useCrowdTwin must be used inside CrowdTwinProvider");
  }
  return ctx;
}

export function CrowdTwinProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { simulation, preset } = useCrowdSimulator();
  const { pauseScroll, resumeScroll } = useScrollController();

  const [twinOverlayEnabled, setTwinOverlayEnabledState] = useState(false);
  const [vantageMode, setVantageModeState] =
    useState<CrowdTwinVantage>("aerial");
  const [cameraTarget, setCameraTargetState] =
    useState<CrowdTwinCameraTarget>("overview");

  const twinEnabledRef = useRef(false);
  const vantageModeRef = useRef<CrowdTwinVantage>("aerial");
  const cameraTargetRef = useRef<CrowdTwinCameraTarget>("overview");
  const orbitOffsetRef = useRef<{ yaw: number; pitch: number }>({
    yaw: 0,
    pitch: 0,
  });
  const twinBadgeRefs = useRef<Record<TwinBadgeId, HTMLDivElement | null>>({
    ramkund: null,
    panchavati: null,
    tapovan: null,
    sadhugram: null,
  });

  const targetMetricsRef = useRef<TwinTargetMetrics>({
    ramkundDensity: 0.54,
    panchavatiDensity: 0.46,
    tapovanDensity: 0.28,
    sadhugramDensity: 0.22,
    trimbakDensity: 0.48,
    diversionActive: 0,
  });

  // Sync live simulator zone loads cleanly to ref without animation loop React rerenders
  useEffect(() => {
    const map = new Map(simulation.zones.map((z) => [z.placeId, z.loadPercent / 100]));
    targetMetricsRef.current = {
      ramkundDensity: map.get("ramkund") ?? 0.5,
      panchavatiDensity: map.get("panchavati") ?? 0.45,
      tapovanDensity: map.get("tapovan") ?? 0.3,
      sadhugramDensity: map.get("sadhugram") ?? 0.25,
      trimbakDensity: map.get("kushavarta-kund") ?? 0.48,
      diversionActive:
        preset === "ramkund_surge" ? 1.0 : preset === "peak_snan" ? 0.9 : 0.0,
    };
  }, [simulation, preset]);

  const setTwinOverlayEnabled = useCallback(
    (enabled: boolean) => {
      twinEnabledRef.current = enabled;
      orbitOffsetRef.current = { yaw: 0, pitch: 0 };
      if (enabled) {
        vantageModeRef.current = "aerial";
        cameraTargetRef.current = "overview";
        setVantageModeState("aerial");
        setCameraTargetState("overview");
        pauseScroll();
      } else {
        cameraTargetRef.current = "overview";
        setCameraTargetState("overview");
        resumeScroll();
      }
      setTwinOverlayEnabledState(enabled);
    },
    [pauseScroll, resumeScroll]
  );

  const toggleTwinOverlay = useCallback(() => {
    setTwinOverlayEnabled(!twinEnabledRef.current);
  }, [setTwinOverlayEnabled]);

  const setVantageMode = useCallback((mode: CrowdTwinVantage) => {
    vantageModeRef.current = mode;
    cameraTargetRef.current = "overview";
    orbitOffsetRef.current = { yaw: 0, pitch: 0 };
    setVantageModeState(mode);
    setCameraTargetState("overview");
  }, []);

  const focusDiversionTapovan = useCallback(() => {
    cameraTargetRef.current = "tapovan";
    orbitOffsetRef.current = { yaw: 0, pitch: 0 };
    setCameraTargetState("tapovan");
  }, []);

  const closeTwinOverlay = useCallback(() => {
    setTwinOverlayEnabled(false);
  }, [setTwinOverlayEnabled]);

  useEffect(() => {
    if (!twinOverlayEnabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeTwinOverlay();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [twinOverlayEnabled, closeTwinOverlay]);

  useEffect(() => {
    return () => {
      if (twinEnabledRef.current) {
        resumeScroll();
      }
    };
  }, [resumeScroll]);

  const value = useMemo<CrowdTwinContextValue>(
    () => ({
      twinOverlayEnabled,
      vantageMode,
      cameraTarget,
      setTwinOverlayEnabled,
      toggleTwinOverlay,
      setVantageMode,
      focusDiversionTapovan,
      closeTwinOverlay,
      twinEnabledRef,
      vantageModeRef,
      cameraTargetRef,
      targetMetricsRef,
      orbitOffsetRef,
      twinBadgeRefs,
    }),
    [
      twinOverlayEnabled,
      vantageMode,
      cameraTarget,
      setTwinOverlayEnabled,
      toggleTwinOverlay,
      setVantageMode,
      focusDiversionTapovan,
      closeTwinOverlay,
    ]
  );

  return (
    <CrowdTwinContext.Provider value={value}>
      {children}
    </CrowdTwinContext.Provider>
  );
}
