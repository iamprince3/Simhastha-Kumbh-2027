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
import {
  GHAT_ANCHOR_IDS,
  type ExplorerPoiId,
  type GhatAnchorId,
} from "./landmarkCoords";

export { GHAT_ANCHOR_IDS, type ExplorerPoiId, type GhatAnchorId };

export type GhatFocusMode = "SCROLL_MODE" | "FOCUS_MODE";
export type CameraPerspective = "river" | "aerial";

export function isGhatAnchorId(id: string): id is GhatAnchorId {
  return (GHAT_ANCHOR_IDS as readonly string[]).includes(id);
}

interface GhatFocusContextValue {
  mode: GhatFocusMode;
  focusedGhatId: GhatAnchorId | null;
  selectedExplorerPoi: ExplorerPoiId | null;
  cameraPerspective: CameraPerspective;
  tourPinsForced: boolean;
  setTourPinsForced: (forced: boolean) => void;
  setCameraPerspective: (perspective: CameraPerspective) => void;
  focusGhat: (id: GhatAnchorId) => void;
  focusExplorerPoi: (id: ExplorerPoiId | null) => void;
  exitFocus: () => void;
  nextGhat: () => void;
  prevGhat: () => void;
  hoveredGhatIdRef: React.MutableRefObject<GhatAnchorId | null>;
  pinButtonRefs: React.MutableRefObject<
    Record<GhatAnchorId, HTMLButtonElement | null>
  >;
  orbitOffsetRef: React.MutableRefObject<{ yaw: number; pitch: number }>;
  modeRef: React.MutableRefObject<GhatFocusMode>;
  focusedGhatIdRef: React.MutableRefObject<GhatAnchorId | null>;
  selectedExplorerPoiRef: React.MutableRefObject<ExplorerPoiId | null>;
  cameraPerspectiveRef: React.MutableRefObject<CameraPerspective>;
  tourPinsForcedRef: React.MutableRefObject<boolean>;
  storyOverlapActiveRef: React.MutableRefObject<boolean>;
  inspectorCardRectRef: React.MutableRefObject<DOMRect | null>;
}

const GhatFocusContext = createContext<GhatFocusContextValue | null>(null);

export function useGhatFocus(): GhatFocusContextValue {
  const ctx = useContext(GhatFocusContext);
  if (!ctx) {
    throw new Error("useGhatFocus must be used inside GhatFocusProvider");
  }
  return ctx;
}

export function GhatFocusProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { pauseScroll, resumeScroll } = useScrollController();

  const [mode, setMode] = useState<GhatFocusMode>("SCROLL_MODE");
  const [focusedGhatId, setFocusedGhatId] = useState<GhatAnchorId | null>(null);
  const [selectedExplorerPoi, setSelectedExplorerPoi] =
    useState<ExplorerPoiId | null>(null);
  const [cameraPerspective, setCameraPerspectiveState] =
    useState<CameraPerspective>("river");
  const [tourPinsForced, setTourPinsForcedState] = useState(false);

  const hoveredGhatIdRef = useRef<GhatAnchorId | null>(null);
  const pinButtonRefs = useRef<Record<GhatAnchorId, HTMLButtonElement | null>>({
    ramkund: null,
    panchavati: null,
    tapovan: null,
    "kushavarta-kund": null,
  });
  const orbitOffsetRef = useRef<{ yaw: number; pitch: number }>({
    yaw: 0,
    pitch: 0,
  });
  const modeRef = useRef<GhatFocusMode>("SCROLL_MODE");
  const focusedGhatIdRef = useRef<GhatAnchorId | null>(null);
  const selectedExplorerPoiRef = useRef<ExplorerPoiId | null>(null);
  const cameraPerspectiveRef = useRef<CameraPerspective>("river");
  const tourPinsForcedRef = useRef<boolean>(false);
  const storyOverlapActiveRef = useRef<boolean>(false);
  const inspectorCardRectRef = useRef<DOMRect | null>(null);

  const setTourPinsForced = useCallback((forced: boolean) => {
    tourPinsForcedRef.current = forced;
    setTourPinsForcedState(forced);
  }, []);

  const setCameraPerspective = useCallback((perspective: CameraPerspective) => {
    cameraPerspectiveRef.current = perspective;
    setCameraPerspectiveState(perspective);
    if (perspective === "aerial") {
      selectedExplorerPoiRef.current = null;
      setSelectedExplorerPoi(null);
      modeRef.current = "SCROLL_MODE";
      focusedGhatIdRef.current = null;
      setMode("SCROLL_MODE");
      setFocusedGhatId(null);
    }
  }, []);

  const focusGhat = useCallback(
    (id: GhatAnchorId) => {
      orbitOffsetRef.current = { yaw: 0, pitch: 0 };
      modeRef.current = "FOCUS_MODE";
      focusedGhatIdRef.current = id;
      selectedExplorerPoiRef.current = id;
      setMode("FOCUS_MODE");
      setFocusedGhatId(id);
      setSelectedExplorerPoi(id);
      pauseScroll();
    },
    [pauseScroll]
  );

  const focusExplorerPoi = useCallback((id: ExplorerPoiId | null) => {
    orbitOffsetRef.current = { yaw: 0, pitch: 0 };
    selectedExplorerPoiRef.current = id;
    setSelectedExplorerPoi(id);
    if (id && isGhatAnchorId(id)) {
      focusedGhatIdRef.current = id;
      setFocusedGhatId(id);
    }
  }, []);

  const exitFocus = useCallback(() => {
    orbitOffsetRef.current = { yaw: 0, pitch: 0 };
    modeRef.current = "SCROLL_MODE";
    focusedGhatIdRef.current = null;
    selectedExplorerPoiRef.current = null;
    setMode("SCROLL_MODE");
    setFocusedGhatId(null);
    setSelectedExplorerPoi(null);
    resumeScroll();
  }, [resumeScroll]);

  const nextGhat = useCallback(() => {
    const current = focusedGhatIdRef.current;
    const idx = current ? GHAT_ANCHOR_IDS.indexOf(current) : -1;
    const nextId = GHAT_ANCHOR_IDS[(idx + 1) % GHAT_ANCHOR_IDS.length];
    orbitOffsetRef.current = { yaw: 0, pitch: 0 };
    modeRef.current = "FOCUS_MODE";
    focusedGhatIdRef.current = nextId;
    selectedExplorerPoiRef.current = nextId;
    setMode("FOCUS_MODE");
    setFocusedGhatId(nextId);
    setSelectedExplorerPoi(nextId);
  }, []);

  const prevGhat = useCallback(() => {
    const current = focusedGhatIdRef.current;
    const idx = current ? GHAT_ANCHOR_IDS.indexOf(current) : 0;
    const prevId =
      GHAT_ANCHOR_IDS[
        (idx - 1 + GHAT_ANCHOR_IDS.length) % GHAT_ANCHOR_IDS.length
      ];
    orbitOffsetRef.current = { yaw: 0, pitch: 0 };
    modeRef.current = "FOCUS_MODE";
    focusedGhatIdRef.current = prevId;
    selectedExplorerPoiRef.current = prevId;
    setMode("FOCUS_MODE");
    setFocusedGhatId(prevId);
    setSelectedExplorerPoi(prevId);
  }, []);

  // Support Escape key and clean scroll restoration on unmount
  useEffect(() => {
    if (mode !== "FOCUS_MODE") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        exitFocus();
      } else if (e.key === "ArrowRight") {
        nextGhat();
      } else if (e.key === "ArrowLeft") {
        prevGhat();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mode, exitFocus, nextGhat, prevGhat]);

  useEffect(() => {
    return () => {
      if (modeRef.current === "FOCUS_MODE") {
        resumeScroll();
      }
    };
  }, [resumeScroll]);

  const value = useMemo<GhatFocusContextValue>(
    () => ({
      mode,
      focusedGhatId,
      selectedExplorerPoi,
      cameraPerspective,
      tourPinsForced,
      setTourPinsForced,
      setCameraPerspective,
      focusGhat,
      focusExplorerPoi,
      exitFocus,
      nextGhat,
      prevGhat,
      hoveredGhatIdRef,
      pinButtonRefs,
      orbitOffsetRef,
      modeRef,
      focusedGhatIdRef,
      selectedExplorerPoiRef,
      cameraPerspectiveRef,
      tourPinsForcedRef,
      storyOverlapActiveRef,
      inspectorCardRectRef,
    }),
    [
      mode,
      focusedGhatId,
      selectedExplorerPoi,
      cameraPerspective,
      tourPinsForced,
      setTourPinsForced,
      setCameraPerspective,
      focusGhat,
      focusExplorerPoi,
      exitFocus,
      nextGhat,
      prevGhat,
    ]
  );

  return (
    <GhatFocusContext.Provider value={value}>
      {children}
    </GhatFocusContext.Provider>
  );
}
