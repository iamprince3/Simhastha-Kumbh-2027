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
import { useScrollController } from "@/motion/ScrollProvider";

export type TransitRouteMode = "none" | "railway" | "bus" | "trimbakeshwar";
export type ActiveTransitRoute = Exclude<TransitRouteMode, "none">;

export const TRIMBAK_WAYPOINT_IDS = [
  "ramkund-0km",
  "anjaneri-14km",
  "kushavarta-28km",
] as const;

export type TrimbakWaypointId = (typeof TRIMBAK_WAYPOINT_IDS)[number];

interface TransitRouteContextValue {
  activeRoute: TransitRouteMode;
  selectedCorridorId: string | null;
  isFlyingCorridor: boolean;
  openRouteExplorer: (route: ActiveTransitRoute, corridorId?: string) => void;
  selectCorridor: (corridorId: string | null) => void;
  toggleFlyCorridor: () => void;
  setIsFlyingCorridor: (flying: boolean) => void;
  closeRouteExplorer: () => void;
  activeRouteRef: React.MutableRefObject<TransitRouteMode>;
  selectedCorridorIdRef: React.MutableRefObject<string | null>;
  isFlyingCorridorRef: React.MutableRefObject<boolean>;
  flyProgressRef: React.MutableRefObject<number>;
  orbitOffsetRef: React.MutableRefObject<{ yaw: number; pitch: number }>;
  waypointRefs: React.MutableRefObject<
    Record<TrimbakWaypointId, HTMLDivElement | null>
  >;
}

const TransitRouteContext = createContext<TransitRouteContextValue | null>(
  null
);

export function useTransitRoute(): TransitRouteContextValue {
  const ctx = useContext(TransitRouteContext);
  if (!ctx) {
    throw new Error("useTransitRoute must be used inside TransitRouteProvider");
  }
  return ctx;
}

const DEFAULT_CORRIDORS: Record<ActiveTransitRoute, string> = {
  railway: "western-mumbai",
  bus: "nh160-sw",
  trimbakeshwar: "trimbak-corridor",
};

export function TransitRouteProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { pauseScroll, resumeScroll } = useScrollController();

  const [activeRoute, setActiveRoute] = useState<TransitRouteMode>("none");
  const [selectedCorridorId, setSelectedCorridorId] = useState<string | null>(
    null
  );
  const [isFlyingCorridor, setIsFlyingCorridorState] = useState(false);

  const activeRouteRef = useRef<TransitRouteMode>("none");
  const selectedCorridorIdRef = useRef<string | null>(null);
  const isFlyingCorridorRef = useRef<boolean>(false);
  const flyProgressRef = useRef<number>(0);
  const orbitOffsetRef = useRef<{ yaw: number; pitch: number }>({
    yaw: 0,
    pitch: 0,
  });
  const waypointRefs = useRef<Record<TrimbakWaypointId, HTMLDivElement | null>>({
    "ramkund-0km": null,
    "anjaneri-14km": null,
    "kushavarta-28km": null,
  });

  const openRouteExplorer = useCallback(
    (route: ActiveTransitRoute, corridorId?: string) => {
      const nextCorridor = corridorId ?? DEFAULT_CORRIDORS[route];
      activeRouteRef.current = route;
      selectedCorridorIdRef.current = nextCorridor;
      isFlyingCorridorRef.current = false;
      flyProgressRef.current = 0;
      orbitOffsetRef.current = { yaw: 0, pitch: 0 };

      setActiveRoute(route);
      setSelectedCorridorId(nextCorridor);
      setIsFlyingCorridorState(false);
      pauseScroll();
    },
    [pauseScroll]
  );

  const selectCorridor = useCallback((corridorId: string | null) => {
    selectedCorridorIdRef.current = corridorId;
    setSelectedCorridorId(corridorId);
  }, []);

  const setIsFlyingCorridor = useCallback((flying: boolean) => {
    isFlyingCorridorRef.current = flying;
    if (flying) {
      flyProgressRef.current = 0;
    }
    setIsFlyingCorridorState(flying);
  }, []);

  const toggleFlyCorridor = useCallback(() => {
    const next = !isFlyingCorridorRef.current;
    setIsFlyingCorridor(next);
  }, [setIsFlyingCorridor]);

  const closeRouteExplorer = useCallback(() => {
    activeRouteRef.current = "none";
    selectedCorridorIdRef.current = null;
    isFlyingCorridorRef.current = false;
    flyProgressRef.current = 0;
    orbitOffsetRef.current = { yaw: 0, pitch: 0 };

    setActiveRoute("none");
    setSelectedCorridorId(null);
    setIsFlyingCorridorState(false);
    resumeScroll();
  }, [resumeScroll]);

  useEffect(() => {
    if (activeRoute === "none") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeRouteExplorer();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeRoute, closeRouteExplorer]);

  useEffect(() => {
    return () => {
      if (activeRouteRef.current !== "none") {
        resumeScroll();
      }
    };
  }, [resumeScroll]);

  const value = useMemo<TransitRouteContextValue>(
    () => ({
      activeRoute,
      selectedCorridorId,
      isFlyingCorridor,
      openRouteExplorer,
      selectCorridor,
      toggleFlyCorridor,
      setIsFlyingCorridor,
      closeRouteExplorer,
      activeRouteRef,
      selectedCorridorIdRef,
      isFlyingCorridorRef,
      flyProgressRef,
      orbitOffsetRef,
      waypointRefs,
    }),
    [
      activeRoute,
      selectedCorridorId,
      isFlyingCorridor,
      openRouteExplorer,
      selectCorridor,
      toggleFlyCorridor,
      setIsFlyingCorridor,
      closeRouteExplorer,
    ]
  );

  return (
    <TransitRouteContext.Provider value={value}>
      {children}
    </TransitRouteContext.Provider>
  );
}
