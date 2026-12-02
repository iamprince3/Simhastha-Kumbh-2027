"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useCapability } from "@/lib/capability/CapabilityProvider";
import { QUALITY_MODES, type QualityMode } from "@/lib/capability/qualityPresets";
import type { GhatPlace } from "@/lib/data/schemas";
import { usePathname, useRouter } from "@/lib/i18n/navigation";
import type { AppLocale } from "@/lib/i18n/routing";
import {
  SaarthiResponseSchema,
  saarthiGhatToAnchorId,
  type SaarthiAction,
} from "@/lib/saarthi/actionSchema";
import { buildGroundedSaarthiResponse } from "@/lib/saarthi/groundedResponder";
import { useSaarthiVoice } from "@/lib/saarthi/useSaarthiVoice";
import { useDiyaOffering } from "@/lib/scene/DiyaOfferingContext";
import { useGhatFocus } from "@/lib/scene/GhatFocusContext";
import { useGuidedDarshan } from "@/lib/scene/GuidedDarshanContext";
import { useHudUi, type SpatialCommandTabId } from "@/lib/scene/HudUiContext";
import { type TimeOfDayPresetId } from "@/lib/scene/lightingPresets";
import { useTimeOfDay } from "@/lib/scene/TimeOfDayContext";
import {
  useTransitRoute,
  type ActiveTransitRoute,
} from "@/lib/scene/TransitRouteContext";
import type { SimulationPreset } from "@/lib/sim/crowdSimulator";
import { useCrowdTwin } from "@/lib/sim/CrowdTwinContext";
import { useScrollController } from "@/motion/ScrollProvider";
import { GOOGLE_MAPS_TRIMBAK_URL } from "@/components/scenes/RealRoadCorridor";
import { useCrowdSimulator } from "@/components/hud/CrowdSimulatorProvider";
import {
  LiquidGlassPillBar,
  type LiquidPillOption,
} from "@/components/ui/LiquidGlassPrimitives";

const SHEET_TABS: readonly SpatialCommandTabId[] = [
  "routes",
  "light",
  "crowd",
  "saarthi",
  "help",
  "quality",
];

const CROWD_SITE_CARDS = [
  { id: "ramkund", simId: "ramkund" },
  { id: "panchavati", simId: "panchavati" },
  { id: "tapovan", simId: "tapovan" },
  { id: "kushavarta-kund", simId: "kushavarta" },
] as const;

const CROWD_PRESETS: readonly SimulationPreset[] = [
  "normal",
  "ramkund_surge",
  "peak_snan",
];

const HELPLINES = [
  { number: "112", key: "emergency" },
  { number: "108", key: "ambulance" },
  { number: "100", key: "police" },
  { number: "101", key: "fire" },
] as const;

type LightSegmentId = "scroll" | TimeOfDayPresetId;

const LIGHT_SEGMENTS: readonly LightSegmentId[] = [
  "scroll",
  "dawn",
  "noon",
  "sunset",
  "mahaAarti",
];

function TabIcon({ id }: { id: SpatialCommandTabId }) {
  switch (id) {
    case "routes":
      return (
        <svg viewBox="0 0 18 18" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.65" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 14c3-5 8-5 12-10M3 4.5h3v3M12 13.5h3v-3" />
        </svg>
      );
    case "light":
      return (
        <svg viewBox="0 0 18 18" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.65" aria-hidden="true">
          <circle cx="9" cy="9" r="3.2" />
          <path strokeLinecap="round" d="M9 2.2v1.6M9 14.2v1.6M2.2 9h1.6M14.2 9h1.6M4.2 4.2l1.1 1.1M12.7 12.7l1.1 1.1" />
        </svg>
      );
    case "crowd":
      return (
        <svg viewBox="0 0 18 18" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.65" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M2.5 12.5 6.5 8.5l3 3 6-6M12 5.5h3.5V9" />
        </svg>
      );
    case "saarthi":
      return (
        <svg viewBox="0 0 18 18" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.65" aria-hidden="true">
          <rect x="6.5" y="2.5" width="5" height="8" rx="2.5" />
          <path strokeLinecap="round" d="M4.2 8.8a4.8 4.8 0 0 0 9.6 0M9 13.6v2" />
        </svg>
      );
    case "help":
      return (
        <svg viewBox="0 0 18 18" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
          <path strokeLinecap="round" d="M9 3.5v11M3.5 9h11" />
        </svg>
      );
    case "quality":
      return (
        <svg viewBox="0 0 18 18" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.65" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 10.5c1.5-3.2 4-5 6-5s4.5 1.8 6 5M9 5.5v7.5M6 13h6" />
        </svg>
      );
  }
}

function downloadQuickHelpCard(locale: AppLocale) {
  if (typeof document === "undefined") return;
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 540;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const grad = ctx.createLinearGradient(0, 0, 960, 540);
  grad.addColorStop(0, "#FAF4E8");
  grad.addColorStop(1, "#EDE0CA");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 960, 540);

  ctx.strokeStyle = "#D97706";
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, 912, 492);

  ctx.fillStyle = "#B45309";
  ctx.font = "bold 20px sans-serif";
  ctx.fillText("SIMHASTHA KUMBH 2027 · OFFLINE EMERGENCY CARD", 54, 78);

  ctx.fillStyle = "#1E1610";
  ctx.font = "bold 40px sans-serif";
  const subtitle =
    locale === "hi"
      ? "नासिक · त्र्यंबकेश्वर — सत्यापित सहायता"
      : locale === "mr"
        ? "नाशिक · त्र्यंबकेश्वर — अधिकृत मदत"
        : "Nashik · Trimbakeshwar Verified Helplines";
  ctx.fillText(subtitle, 54, 134);

  const items = [
    ["112", "ERSS National Emergency"],
    ["108", "Ambulance Service"],
    ["100", "Police Control"],
    ["101", "Fire & Rescue"],
  ];

  items.forEach(([num, label], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 54 + col * 432;
    const y = 178 + row * 124;

    ctx.fillStyle = "rgba(255,255,255,0.78)";
    ctx.fillRect(x, y, 404, 102);
    ctx.strokeStyle = "rgba(217,119,6,0.35)";
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, 404, 102);

    ctx.fillStyle = "#D97706";
    ctx.font = "bold 36px monospace";
    ctx.fillText(num, x + 22, y + 52);

    ctx.fillStyle = "#1E1610";
    ctx.font = "600 18px sans-serif";
    ctx.fillText(label, x + 22, y + 82);
  });

  ctx.fillStyle = "#5C4A3A";
  ctx.font = "16px sans-serif";
  ctx.fillText(
    "Key Landmarks: Ramkund (Nashik) · Panchavati · Tapovan · Kushavarta Kund (Trimbakeshwar)",
    54,
    476
  );

  const link = document.createElement("a");
  link.download = `simhastha-2027-helplines-${locale}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}

export function SpatialCommandSheet({ places }: { places: GhatPlace[] }) {
  const t = useTranslations("spatialSheet");
  const tCrowdPresets = useTranslations("hud.crowdDrawer.presets");
  const tQuality = useTranslations("hud.quality");
  const locale = useLocale() as AppLocale;
  const pathname = usePathname();
  const router = useRouter();

  const {
    commandSheetOpen,
    activeSheetTab,
    setActiveSheetTab,
    closeCommandSheet,
  } = useHudUi();

  const {
    qualityMode,
    activeTier,
    qualityPreset,
    autoSteppedDown,
    setQualityMode,
  } = useCapability();

  const { scrollTo } = useScrollController();
  const { startGuidedDarshan } = useGuidedDarshan();
  const { focusGhat, exitFocus, cameraPerspective, setCameraPerspective } =
    useGhatFocus();
  const { offerDiya } = useDiyaOffering();

  // Tab 1: Routes
  const {
    activeRoute,
    isFlyingCorridor,
    openRouteExplorer,
    closeRouteExplorer,
    toggleFlyCorridor,
  } = useTransitRoute();

  // Tab 2: Light
  const {
    mode: todMode,
    customPhase,
    setPreset,
    setCustomPhase,
    scrubPhaseLive,
    resetToScrollSync,
    livePhaseRef,
  } = useTimeOfDay();

  // Tab 3: Crowd
  const { preset: crowdPreset, setPreset: setCrowdPreset, getZoneStatus } =
    useCrowdSimulator();
  const {
    twinOverlayEnabled,
    vantageMode,
    cameraTarget,
    setTwinOverlayEnabled,
    setVantageMode,
    closeTwinOverlay,
  } = useCrowdTwin();

  // Tab 4: Saarthi
  const {
    sttSupported,
    ttsSupported,
    isListening,
    startListening,
    stopListening,
    speak,
  } = useSaarthiVoice(locale);

  const [saarthiInput, setSaarthiInput] = useState("");
  const [saarthiReply, setSaarthiReply] = useState<string>("");
  const [saarthiLoading, setSaarthiLoading] = useState(false);

  // Tab 5: Help card feedback
  const [cardSaved, setCardSaved] = useState(false);

  // Sheet swipe-down gesture state
  const [dragY, setDragY] = useState(0);
  const [isDraggingSheet, setIsDraggingSheet] = useState(false);
  const sheetDragRef = useRef<{ active: boolean; startY: number }>({
    active: false,
    startY: 0,
  });

  // Zero-setState Light Scrubber DOM refs
  const scrubTrackRef = useRef<HTMLDivElement | null>(null);
  const scrubFillRef = useRef<HTMLDivElement | null>(null);
  const scrubThumbRef = useRef<HTMLDivElement | null>(null);
  const scrubbingRef = useRef(false);
  const latestScrubValRef = useRef(customPhase);

  const placeNameMap = useMemo(
    () => new Map(places.map((p) => [p.id, p.name[locale]])),
    [places, locale]
  );

  // Escape & ArrowLeft/ArrowRight tab switching
  useEffect(() => {
    if (!commandSheetOpen) return;

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeCommandSheet();
        return;
      }

      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
        return;
      }

      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        if (target?.getAttribute("role") === "slider") return;
        const idx = SHEET_TABS.indexOf(activeSheetTab);
        const delta = e.key === "ArrowRight" ? 1 : -1;
        const nextIdx = (idx + delta + SHEET_TABS.length) % SHEET_TABS.length;
        setActiveSheetTab(SHEET_TABS[nextIdx]);
      }
    };

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [commandSheetOpen, activeSheetTab, setActiveSheetTab, closeCommandSheet]);

  // Sync light scrubber DOM cleanly without per-frame React state
  const updateScrubVisuals = useCallback((phase: number) => {
    const pct = Math.max(0, Math.min(1, phase)) * 100;
    if (scrubFillRef.current) {
      scrubFillRef.current.style.width = `${pct.toFixed(2)}%`;
    }
    if (scrubThumbRef.current) {
      scrubThumbRef.current.style.left = `calc(${pct.toFixed(2)}% - 18px)`;
    }
    if (scrubTrackRef.current) {
      scrubTrackRef.current.setAttribute(
        "aria-valuenow",
        String(Math.round(pct))
      );
    }
  }, []);

  useEffect(() => {
    if (!commandSheetOpen || activeSheetTab !== "light") return;
    const current =
      todMode === "scroll" ? livePhaseRef.current : customPhase;
    latestScrubValRef.current = current;
    updateScrubVisuals(current);
  }, [commandSheetOpen, activeSheetTab, todMode, customPhase, livePhaseRef, updateScrubVisuals]);

  const computePhaseFromPointer = (clientX: number): number => {
    const el = scrubTrackRef.current;
    if (!el) return latestScrubValRef.current;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return latestScrubValRef.current;
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  };

  // Sheet Drag-to-Dismiss handlers
  const onHandlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    sheetDragRef.current = { active: true, startY: e.clientY };
    setIsDraggingSheet(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onHandlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!sheetDragRef.current.active) return;
    const dy = e.clientY - sheetDragRef.current.startY;
    setDragY(dy > 0 ? dy * 0.72 : Math.max(-14, dy * 0.16));
  };

  const onHandlePointerEnd = () => {
    if (!sheetDragRef.current.active) return;
    sheetDragRef.current.active = false;
    setIsDraggingSheet(false);
    if (dragY > 64) {
      setDragY(0);
      closeCommandSheet();
    } else {
      setDragY(0);
    }
  };

  // Saarthi Actions Executor
  const executeSaarthiActions = useCallback(
    (actions: SaarthiAction[]) => {
      for (const action of actions) {
        if (action.type === "focus_ghat") {
          closeRouteExplorer();
          closeTwinOverlay();
          focusGhat(saarthiGhatToAnchorId(action.ghatId));
        } else if (action.type === "open_route_explorer") {
          exitFocus();
          closeTwinOverlay();
          openRouteExplorer(action.route);
        } else if (action.type === "simulate_crowd_twin") {
          exitFocus();
          closeRouteExplorer();
          setCrowdPreset(action.preset);
          setTwinOverlayEnabled(action.enableOverlay);
        } else if (action.type === "set_time_of_day") {
          if (action.preset === "scroll") {
            resetToScrollSync();
          } else {
            setPreset(action.preset);
          }
        } else if (action.type === "offer_diya") {
          offerDiya(action.wish);
        } else if (action.type === "open_hud_panel") {
          if (action.panel === "crowd") setActiveSheetTab("crowd");
          else if (action.panel === "emergency") setActiveSheetTab("help");
        } else if (action.type === "navigate_section") {
          closeCommandSheet();
          if (action.target === "snan-calendar") {
            if (pathname === "/") scrollTo("#snan-timeline", -48);
            else router.push("/snan-calendar");
          } else if (action.target === "pilgrim-guide") {
            router.push("/pilgrim-guide");
          }
        }
      }
    },
    [
      closeRouteExplorer,
      closeTwinOverlay,
      focusGhat,
      exitFocus,
      openRouteExplorer,
      setCrowdPreset,
      setTwinOverlayEnabled,
      resetToScrollSync,
      setPreset,
      offerDiya,
      setActiveSheetTab,
      closeCommandSheet,
      pathname,
      scrollTo,
      router,
    ]
  );

  const handleSaarthiSend = useCallback(
    async (rawText: string) => {
      const q = rawText.trim();
      if (!q || saarthiLoading) return;
      setSaarthiInput("");
      setSaarthiLoading(true);

      let parsedData;
      try {
        const res = await fetch("/api/saarthi", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: q, locale }),
        });
        if (res.ok) {
          const check = SaarthiResponseSchema.safeParse(await res.json());
          if (check.success) parsedData = check.data;
        }
      } catch {
        // Fallback to grounded local responder
      }

      if (!parsedData) {
        parsedData = buildGroundedSaarthiResponse(q, locale);
      }

      setSaarthiReply(parsedData.reply);
      setSaarthiLoading(false);

      if (parsedData.actions.length > 0) {
        executeSaarthiActions(parsedData.actions);
      }
      if (ttsSupported && parsedData.spokenReply) {
        speak(parsedData.spokenReply);
      }
    },
    [saarthiLoading, locale, executeSaarthiActions, ttsSupported, speak]
  );

  if (!commandSheetOpen) return null;

  const tabOptions: LiquidPillOption<SpatialCommandTabId>[] = SHEET_TABS.map(
    (tabId) => ({
      id: tabId,
      label: (
        <span className="inline-flex items-center gap-1.5">
          <TabIcon id={tabId} />
          <span>{t(`tabs.${tabId}`)}</span>
        </span>
      ),
    })
  );

  const selectedRoute: ActiveTransitRoute =
    activeRoute === "none" ? "trimbakeshwar" : activeRoute;

  const isWebGLActive = activeTier !== "lite";
  const activeLightSegment: LightSegmentId =
    todMode === "scroll"
      ? "scroll"
      : todMode === "custom"
        ? "dawn"
        : todMode;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[var(--hero-scrim-color)] p-3 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-sm sm:p-6"
      onClick={closeCommandSheet}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("dialogAria")}
        data-lenis-prevent
        onClick={(e) => e.stopPropagation()}
        style={{
          transform: `translate3d(0, ${dragY.toFixed(1)}px, 0) scale(${
            dragY > 0 ? Math.max(0.95, 1 - dragY * 0.0005).toFixed(3) : "1"
          })`,
          transition: isDraggingSheet
            ? "none"
            : "transform 440ms var(--spring-ease), opacity 280ms ease",
        }}
        className="liquid-glass-strong max-h-[78dvh] w-[calc(100vw-1.5rem)] max-w-[520px] overflow-y-auto rounded-[28px] p-4 sm:p-5"
      >
        {/* Swipe-down Drag Handle */}
        <div
          role="presentation"
          onPointerDown={onHandlePointerDown}
          onPointerMove={onHandlePointerMove}
          onPointerUp={onHandlePointerEnd}
          onPointerCancel={onHandlePointerEnd}
          className="mx-auto mb-3 flex w-full cursor-grab touch-none justify-center py-1 active:cursor-grabbing"
        >
          <span className="h-1 w-10 rounded-full bg-[var(--hairline-gold)]" />
        </div>

        {/* Spring-Animated 6-Tab Rail */}
        <div className="flex items-center justify-between gap-2">
          <LiquidGlassPillBar
            ariaLabel={t("dialogAria")}
            compact
            options={tabOptions}
            activeId={activeSheetTab}
            onSelect={setActiveSheetTab}
            className="w-full"
          />
        </div>

        {/* Tab Body Container */}
        <div className="mt-4" key={activeSheetTab}>
          {/* TAB 1: ROUTES (Zero-Paragraph) */}
          {activeSheetTab === "routes" && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                {(["railway", "bus", "trimbakeshwar"] as const).map((rKey) => {
                  const active = activeRoute === rKey;
                  return (
                    <button
                      key={rKey}
                      type="button"
                      onClick={() => openRouteExplorer(rKey)}
                      aria-pressed={active}
                      className={`flex min-h-[60px] cursor-pointer flex-col items-center justify-center rounded-2xl border px-2 py-2.5 text-center transition-transform duration-150 active:scale-95 ${
                        active
                          ? "liquid-glass-pill-active border-transparent shadow-md"
                          : "border-[var(--hairline)] bg-[var(--glass-surface-subtle)] text-sacred-ivory hover:border-diya-gold/45"
                      }`}
                    >
                      <span className="text-xs font-semibold">
                        {t(`routes.tiles.${rKey}`)}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Bottom 3 Micro-Chips (No Sentences) */}
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--glass-surface-subtle)] px-2.5 py-2">
                  <span className="block text-[9px] font-semibold tracking-wider text-muted-ash uppercase">
                    {t("routes.chipLabels.corridor")}
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] font-semibold text-sacred-ivory">
                    {t(`routes.corridors.${selectedRoute}`)}
                  </span>
                </div>
                <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--glass-surface-subtle)] px-2.5 py-2">
                  <span className="block text-[9px] font-semibold tracking-wider text-muted-ash uppercase">
                    {t("routes.chipLabels.distance")}
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] font-semibold text-diya-gold">
                    {t(`routes.distances.${selectedRoute}`)}
                  </span>
                </div>
                <div className="rounded-2xl border border-diya-ember/35 bg-diya-ember/10 px-2.5 py-2">
                  <span className="block text-[9px] font-semibold tracking-wider text-diya-ember uppercase">
                    {t("routes.chipLabels.status")}
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] font-medium text-sacred-ivory">
                    {t("routes.statusChip")}
                  </span>
                </div>
              </div>

              {/* View Full 3D + Aerial City + Trimbak Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (activeRoute === "none") {
                        openRouteExplorer("trimbakeshwar");
                      }
                      closeCommandSheet();
                    }}
                    className="liquid-glass-surface min-h-[44px] cursor-pointer rounded-full px-4 py-2 text-xs font-semibold text-sacred-ivory transition-transform duration-150 hover:text-diya-gold active:scale-95"
                  >
                    {t("routes.viewFull3d")}
                  </button>

                  {isWebGLActive && (
                    <button
                      type="button"
                      onClick={() => {
                        closeRouteExplorer();
                        exitFocus();
                        setCameraPerspective(
                          cameraPerspective === "aerial" ? "river" : "aerial"
                        );
                        closeCommandSheet();
                        scrollTo("#sacred-places", -12);
                      }}
                      className={`min-h-[44px] cursor-pointer rounded-full border px-3.5 py-2 text-xs font-semibold transition-transform active:scale-95 ${
                        cameraPerspective === "aerial"
                          ? "liquid-glass-pill-active border-transparent"
                          : "liquid-glass-surface border-[var(--hairline)] text-sacred-ivory hover:text-diya-gold"
                      }`}
                    >
                      {t("routes.aerialValley")}
                    </button>
                  )}
                </div>

                {selectedRoute === "trimbakeshwar" && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      data-guided-control="true"
                      onClick={() => {
                        if (activeRoute === "trimbakeshwar" && isWebGLActive) {
                          toggleFlyCorridor();
                        } else {
                          closeRouteExplorer();
                          closeCommandSheet();
                          startGuidedDarshan(0);
                        }
                      }}
                      className={`min-h-[44px] cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-transform active:scale-95 ${
                        isFlyingCorridor
                          ? "liquid-glass-pill-active border-transparent"
                          : "border-diya-gold/45 bg-diya-gold/12 text-diya-gold"
                      }`}
                    >
                      {t("routes.flyRoad")}
                    </button>

                    <a
                      href={GOOGLE_MAPS_TRIMBAK_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center rounded-full border border-[var(--hairline)] bg-[var(--glass-surface-subtle)] px-3.5 py-1.5 text-xs font-semibold text-diya-gold transition-colors hover:border-diya-gold/60"
                    >
                      {t("routes.googleMaps")} ↗
                    </a>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: LIGHT (Presets + Wide Zero-setState Scrub Track) */}
          {activeSheetTab === "light" && (
            <div className="space-y-3.5">
              <div className="grid grid-cols-5 gap-1.5">
                {LIGHT_SEGMENTS.map((seg) => {
                  const selected = activeLightSegment === seg;
                  return (
                    <button
                      key={seg}
                      type="button"
                      onClick={() => {
                        if (seg === "scroll") {
                          resetToScrollSync();
                        } else {
                          setPreset(seg);
                        }
                      }}
                      aria-pressed={selected}
                      className={`min-h-[44px] cursor-pointer rounded-2xl border px-1.5 py-2 text-[11px] font-semibold transition-transform duration-150 active:scale-95 ${
                        selected
                          ? "liquid-glass-pill-active border-transparent shadow-sm"
                          : "border-[var(--hairline)] bg-[var(--glass-surface-subtle)] text-muted-ash hover:text-sacred-ivory"
                      }`}
                    >
                      {t(`light.presets.${seg}`)}
                    </button>
                  );
                })}
              </div>

              {/* Wide Apple-style Translucent Scrubbing Track */}
              <div
                ref={scrubTrackRef}
                role="slider"
                tabIndex={0}
                aria-label={t("light.scrubberAria")}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(customPhase * 100)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                    e.preventDefault();
                    const step = e.key === "ArrowRight" ? 0.05 : -0.05;
                    const next = Math.max(
                      0,
                      Math.min(1, latestScrubValRef.current + step)
                    );
                    latestScrubValRef.current = next;
                    updateScrubVisuals(next);
                    setCustomPhase(next);
                  }
                }}
                onPointerDown={(e) => {
                  scrubbingRef.current = true;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  const val = computePhaseFromPointer(e.clientX);
                  latestScrubValRef.current = val;
                  updateScrubVisuals(val);
                  scrubPhaseLive(val);
                }}
                onPointerMove={(e) => {
                  if (!scrubbingRef.current) return;
                  const val = computePhaseFromPointer(e.clientX);
                  latestScrubValRef.current = val;
                  updateScrubVisuals(val);
                  scrubPhaseLive(val);
                }}
                onPointerUp={() => {
                  if (!scrubbingRef.current) return;
                  scrubbingRef.current = false;
                  setCustomPhase(latestScrubValRef.current);
                }}
                onPointerCancel={() => {
                  if (!scrubbingRef.current) return;
                  scrubbingRef.current = false;
                  setCustomPhase(latestScrubValRef.current);
                }}
                className="relative h-11 w-full cursor-ew-resize touch-none overflow-hidden rounded-2xl border border-[var(--hairline-gold)] bg-[var(--glass-surface-subtle)] select-none"
              >
                <div
                  ref={scrubFillRef}
                  className="pointer-events-none h-full rounded-2xl bg-gradient-to-r from-sky-400/35 via-amber-400/50 to-indigo-900/60"
                  style={{ width: "20%" }}
                />
                <div
                  ref={scrubThumbRef}
                  className="pointer-events-none absolute top-1 bottom-1 flex w-9 items-center justify-center rounded-xl bg-[var(--glass-surface-strong)] shadow-md ring-1 ring-white/50"
                  style={{ left: "calc(20% - 18px)" }}
                >
                  <span className="h-4 w-1 rounded-full bg-diya-gold" />
                </div>
                <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[11px] font-semibold text-sacred-ivory/80">
                  ☀
                </span>
                <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-[11px] font-semibold text-sacred-ivory/80">
                  ☽
                </span>
              </div>
            </div>
          )}

          {/* TAB 3: CROWD (Demo Digital Twin — Zero Paragraphs) */}
          {activeSheetTab === "crowd" && (
            <div className="space-y-3">
              {/* Single-Line Header */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setTwinOverlayEnabled(!twinOverlayEnabled)}
                    aria-pressed={twinOverlayEnabled}
                    className={`min-h-[38px] cursor-pointer rounded-full border px-3 py-1 text-[11px] font-semibold transition-transform active:scale-95 ${
                      twinOverlayEnabled
                        ? "bg-emerald-700 text-[#F4FFF8] border-transparent"
                        : "border-[var(--hairline)] bg-[var(--glass-surface-subtle)] text-sacred-ivory"
                    }`}
                  >
                    {t("crowd.ribbons")}:{" "}
                    {twinOverlayEnabled ? t("crowd.on") : t("crowd.off")}
                  </button>

                  {isWebGLActive && (
                    <div className="inline-flex rounded-full border border-[var(--hairline)] bg-[var(--glass-surface-subtle)] p-0.5">
                      {(["aerial", "ground"] as const).map((v) => {
                        const active =
                          vantageMode === v && cameraTarget === "overview";
                        return (
                          <button
                            key={v}
                            type="button"
                            onClick={() => {
                              setTwinOverlayEnabled(true);
                              setVantageMode(v);
                            }}
                            className={`min-h-[34px] cursor-pointer rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                              active
                                ? "liquid-glass-pill-active font-semibold"
                                : "text-muted-ash"
                            }`}
                          >
                            {v === "aerial"
                              ? t("crowd.aerial")
                              : t("crowd.river")}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <span className="rounded-full border border-diya-ember/55 bg-diya-ember/15 px-2.5 py-1 font-mono text-[10px] font-bold tracking-wider text-diya-ember uppercase">
                  {t("crowd.demoBadge")}
                </span>
              </div>

              {/* 3 Preset Pills */}
              <div className="grid grid-cols-3 gap-2">
                {CROWD_PRESETS.map((pId) => {
                  const selected = crowdPreset === pId;
                  return (
                    <button
                      key={pId}
                      type="button"
                      onClick={() => setCrowdPreset(pId)}
                      aria-pressed={selected}
                      className={`min-h-[44px] cursor-pointer rounded-2xl border px-2 py-2 text-[11px] font-semibold transition-transform active:scale-95 ${
                        selected
                          ? "liquid-glass-pill-active border-transparent shadow-sm"
                          : "border-[var(--hairline)] bg-[var(--glass-surface-subtle)] text-sacred-ivory"
                      }`}
                    >
                      {tCrowdPresets(pId)}
                    </button>
                  );
                })}
              </div>

              {/* 4-Site Compact Clickable Status Strip */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {CROWD_SITE_CARDS.map((site) => {
                  const zone = getZoneStatus(site.simId);
                  const dotClass =
                    zone?.level === "high" || zone?.level === "diverted"
                      ? "bg-rose-500"
                      : zone?.level === "moderate"
                        ? "bg-amber-500"
                        : "bg-emerald-500";
                  return (
                    <button
                      key={site.id}
                      type="button"
                      onClick={() => {
                        closeTwinOverlay();
                        closeCommandSheet();
                        focusGhat(site.id);
                      }}
                      className="flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-2xl border border-[var(--hairline)] bg-[var(--glass-surface-subtle)] px-2.5 py-2 text-xs font-semibold text-sacred-ivory transition-transform hover:border-diya-gold/55 active:scale-95"
                    >
                      <span
                        aria-hidden="true"
                        className={`h-2 w-2 shrink-0 rounded-full ${dotClass}`}
                      />
                      <span className="truncate">
                        {site.id === "kushavarta-kund"
                          ? t("crowd.sites.kushavarta")
                          : (placeNameMap.get(site.id) ??
                            t(`crowd.sites.${site.simId}`))}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4: SAARTHI (Mic Orb + Single Pill Input + 3 Chips + 2-Line Reply) */}
          {activeSheetTab === "saarthi" && (
            <div className="space-y-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSaarthiSend(saarthiInput);
                }}
                className="flex items-center gap-2"
              >
                <button
                  type="button"
                  disabled={!sttSupported}
                  onClick={() => {
                    if (isListening) {
                      stopListening();
                    } else {
                      startListening((spokenText) => {
                        void handleSaarthiSend(spokenText);
                      });
                    }
                  }}
                  aria-label={t("saarthi.micAria")}
                  className={`flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-transform active:scale-95 ${
                    isListening
                      ? "animate-pulse border-diya-ember bg-diya-ember text-white"
                      : "liquid-glass-pill-active border-transparent shadow-md disabled:opacity-45"
                  }`}
                >
                  <svg viewBox="0 0 20 20" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
                    <rect x="7" y="3" width="6" height="9" rx="3" />
                    <path strokeLinecap="round" d="M4.5 9.5a5.5 5.5 0 0 0 11 0M10 15v2.5" />
                  </svg>
                </button>

                <input
                  type="text"
                  value={saarthiInput}
                  onChange={(e) => setSaarthiInput(e.target.value)}
                  placeholder={t("saarthi.placeholder")}
                  className="min-h-[44px] min-w-0 flex-1 rounded-full border border-[var(--hairline)] bg-[var(--glass-surface-subtle)] px-4 text-xs text-sacred-ivory placeholder:text-muted-ash focus:border-diya-gold focus:outline-none"
                />

                <button
                  type="submit"
                  disabled={saarthiLoading || !saarthiInput.trim()}
                  aria-label={t("saarthi.sendAria")}
                  className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--hairline-gold)] bg-diya-gold/15 text-diya-gold transition-transform active:scale-95 disabled:opacity-40"
                >
                  →
                </button>
              </form>

              {/* 3 Single-Tap Quick Chips */}
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    {
                      id: "trimbakTour",
                      onTap: () => {
                        closeCommandSheet();
                        startGuidedDarshan(0);
                      },
                    },
                    {
                      id: "mahaAarti",
                      onTap: () => setPreset("mahaAarti"),
                    },
                    {
                      id: "offerDiya",
                      onTap: () => offerDiya(),
                    },
                  ] as const
                ).map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    data-guided-control={chip.id === "trimbakTour" ? "true" : undefined}
                    onClick={chip.onTap}
                    className="min-h-[44px] cursor-pointer rounded-2xl border border-[var(--hairline)] bg-[var(--glass-surface-subtle)] px-2 py-2 text-[11px] font-semibold text-sacred-ivory transition-transform hover:border-diya-gold/50 active:scale-95"
                  >
                    {t(`saarthi.quick.${chip.id}`)}
                  </button>
                ))}
              </div>

              {(saarthiLoading || saarthiReply) && (
                <div className="rounded-2xl border border-[var(--hairline-gold)] bg-[var(--glass-surface-subtle)] px-3.5 py-2.5 text-xs text-sacred-ivory">
                  <p className="line-clamp-2">
                    {saarthiLoading ? t("saarthi.thinking") : saarthiReply}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: HELP (2x2 Tap-to-Call Helplines + Offline Card Download) */}
          {activeSheetTab === "help" && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                {HELPLINES.map((item) => (
                  <a
                    key={item.number}
                    href={`tel:${item.number}`}
                    className="liquid-glass-surface flex min-h-[68px] flex-col justify-center rounded-2xl px-4 py-2.5 transition-transform duration-150 hover:border-diya-gold/60 active:scale-95"
                  >
                    <span className="font-mono text-xl font-bold text-diya-gold">
                      {item.number}
                    </span>
                    <span className="text-xs font-semibold text-sacred-ivory">
                      {t(`help.labels.${item.key}`)}
                    </span>
                  </a>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  downloadQuickHelpCard(locale);
                  setCardSaved(true);
                  window.setTimeout(() => setCardSaved(false), 2600);
                }}
                className="liquid-glass-pill-active flex min-h-[46px] w-full cursor-pointer items-center justify-center rounded-2xl px-4 py-2.5 text-xs font-semibold shadow-sm transition-transform duration-150 active:scale-[0.98]"
              >
                {cardSaved ? t("help.cardSaved") : t("help.offlineCard")}
              </button>
            </div>
          )}

          {/* TAB 6: QUALITY (4-Way Tier Pill + 3 Read-Only Chips) */}
          {activeSheetTab === "quality" && (
            <div className="space-y-3">
              <div className="grid grid-cols-4 gap-1.5">
                {QUALITY_MODES.map((mId: QualityMode) => {
                  const selected = qualityMode === mId;
                  return (
                    <button
                      key={mId}
                      type="button"
                      onClick={() => setQualityMode(mId)}
                      aria-pressed={selected}
                      className={`min-h-[44px] cursor-pointer rounded-2xl border px-2 py-2 text-xs font-semibold transition-transform duration-150 active:scale-95 ${
                        selected
                          ? "liquid-glass-pill-active border-transparent shadow-sm"
                          : "border-[var(--hairline)] bg-[var(--glass-surface-subtle)] text-sacred-ivory"
                      }`}
                    >
                      {tQuality(`modes.${mId}`)}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--glass-surface-subtle)] px-2.5 py-2 text-center">
                  <span className="block text-[9px] font-semibold tracking-wider text-muted-ash uppercase">
                    {t("quality.dpr")}
                  </span>
                  <span className="mt-0.5 block font-mono text-xs font-bold text-diya-gold">
                    {qualityPreset.maxDpr}x
                  </span>
                </div>
                <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--glass-surface-subtle)] px-2.5 py-2 text-center">
                  <span className="block text-[9px] font-semibold tracking-wider text-muted-ash uppercase">
                    {t("quality.bloom")}
                  </span>
                  <span className="mt-0.5 block font-mono text-xs font-bold text-sacred-ivory">
                    {qualityPreset.bloomEnabled ? t("crowd.on") : t("crowd.off")}
                  </span>
                </div>
                <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--glass-surface-subtle)] px-2.5 py-2 text-center">
                  <span className="block text-[9px] font-semibold tracking-wider text-muted-ash uppercase">
                    {t("quality.engine")}
                  </span>
                  <span className="mt-0.5 block text-xs font-semibold text-sacred-ivory">
                    {activeTier === "lite"
                      ? t("quality.liteEngine")
                      : t("quality.webglEngine")}
                  </span>
                </div>
              </div>

              {autoSteppedDown && (
                <div className="rounded-full border border-diya-gold/40 bg-diya-gold/12 px-3 py-1 text-center text-[11px] font-medium text-diya-gold">
                  {t("quality.autoTuned")}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
