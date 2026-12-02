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

export type HudPanelId =
  | "none"
  | "crowd"
  | "emergency"
  | "quality"
  | "atmosphere"
  | "audio"
  | "saarthi";

export type SpatialCommandTabId =
  | "routes"
  | "light"
  | "crowd"
  | "saarthi"
  | "help"
  | "quality";

const HUD_TO_SHEET_TAB: Record<Exclude<HudPanelId, "none">, SpatialCommandTabId> = {
  crowd: "crowd",
  emergency: "help",
  quality: "quality",
  atmosphere: "light",
  audio: "light",
  saarthi: "saarthi",
};

interface HudUiContextValue {
  activePanel: HudPanelId;
  setActivePanel: (panel: HudPanelId) => void;
  togglePanel: (panel: Exclude<HudPanelId, "none">) => void;
  closePanel: () => void;
  commandSheetOpen: boolean;
  activeSheetTab: SpatialCommandTabId;
  setActiveSheetTab: (tab: SpatialCommandTabId) => void;
  openCommandSheet: (tab?: SpatialCommandTabId) => void;
  closeCommandSheet: () => void;
  toggleCommandSheet: (tab?: SpatialCommandTabId) => void;
  menuDrawerOpen: boolean;
  setMenuDrawerOpen: (open: boolean) => void;
  uiOcclusionRef: React.MutableRefObject<boolean>;
  fpsOverlayVisible: boolean;
  setFpsOverlayVisible: (visible: boolean) => void;
  liveFps: number;
  publishFps: (fps: number) => void;
}

const HudUiContext = createContext<HudUiContextValue | null>(null);

export function useHudUi(): HudUiContextValue {
  const ctx = useContext(HudUiContext);
  if (!ctx) {
    throw new Error("useHudUi must be used inside HudUiProvider");
  }
  return ctx;
}

export function HudUiProvider({ children }: { children: React.ReactNode }) {
  const [activePanel, setActivePanelState] = useState<HudPanelId>("none");
  const [commandSheetOpen, setCommandSheetOpen] = useState(false);
  const [activeSheetTab, setActiveSheetTab] =
    useState<SpatialCommandTabId>("routes");
  const [menuDrawerOpen, setMenuDrawerOpen] = useState(false);
  const [fpsOverlayVisible, setFpsOverlayVisible] = useState(false);
  const [liveFps, setLiveFps] = useState(60);
  const lastPublishedAtRef = useRef<number>(0);
  const uiOcclusionRef = useRef<boolean>(false);

  useEffect(() => {
    uiOcclusionRef.current = commandSheetOpen || menuDrawerOpen;
  }, [commandSheetOpen, menuDrawerOpen]);

  const openCommandSheet = useCallback((tab?: SpatialCommandTabId) => {
    setMenuDrawerOpen(false);
    if (tab) {
      setActiveSheetTab(tab);
    }
    setCommandSheetOpen(true);
  }, []);

  const closeCommandSheet = useCallback(() => {
    setCommandSheetOpen(false);
    setActivePanelState("none");
  }, []);

  const toggleCommandSheet = useCallback(
    (tab?: SpatialCommandTabId) => {
      setMenuDrawerOpen(false);
      if (tab) {
        setActiveSheetTab(tab);
        setCommandSheetOpen(true);
        return;
      }
      setCommandSheetOpen((prev) => !prev);
    },
    []
  );

  const setActivePanel = useCallback((panel: HudPanelId) => {
    setActivePanelState(panel);
    if (panel === "none") {
      setCommandSheetOpen(false);
    } else {
      setMenuDrawerOpen(false);
      setActiveSheetTab(HUD_TO_SHEET_TAB[panel]);
      setCommandSheetOpen(true);
    }
  }, []);

  const togglePanel = useCallback(
    (panel: Exclude<HudPanelId, "none">) => {
      const targetTab = HUD_TO_SHEET_TAB[panel];
      if (commandSheetOpen && activeSheetTab === targetTab) {
        closeCommandSheet();
      } else {
        setActivePanelState(panel);
        openCommandSheet(targetTab);
      }
    },
    [commandSheetOpen, activeSheetTab, closeCommandSheet, openCommandSheet]
  );

  const closePanel = useCallback(() => {
    closeCommandSheet();
  }, [closeCommandSheet]);

  const publishFps = useCallback((fps: number) => {
    const now = performance.now();
    if (now - lastPublishedAtRef.current < 450) return;
    lastPublishedAtRef.current = now;
    setLiveFps(Math.round(fps));
  }, []);

  // Shift + F shortcut toggles the optional developer FPS diagnostic overlay
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.shiftKey || (e.key !== "F" && e.key !== "f")) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      setFpsOverlayVisible((prev) => !prev);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const value = useMemo<HudUiContextValue>(
    () => ({
      activePanel,
      setActivePanel,
      togglePanel,
      closePanel,
      commandSheetOpen,
      activeSheetTab,
      setActiveSheetTab,
      openCommandSheet,
      closeCommandSheet,
      toggleCommandSheet,
      menuDrawerOpen,
      setMenuDrawerOpen,
      uiOcclusionRef,
      fpsOverlayVisible,
      setFpsOverlayVisible,
      liveFps,
      publishFps,
    }),
    [
      activePanel,
      setActivePanel,
      togglePanel,
      closePanel,
      commandSheetOpen,
      activeSheetTab,
      openCommandSheet,
      closeCommandSheet,
      toggleCommandSheet,
      menuDrawerOpen,
      fpsOverlayVisible,
      liveFps,
      publishFps,
    ]
  );

  return (
    <HudUiContext.Provider value={value}>{children}</HudUiContext.Provider>
  );
}
