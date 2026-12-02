"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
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
import { useHudUi } from "@/lib/scene/HudUiContext";
import { useTimeOfDay } from "@/lib/scene/TimeOfDayContext";
import { useTransitRoute } from "@/lib/scene/TransitRouteContext";
import { useCrowdTwin } from "@/lib/sim/CrowdTwinContext";
import { useScrollController } from "@/motion/ScrollProvider";
import { useCrowdSimulator } from "./CrowdSimulatorProvider";

interface ChatTurn {
  id: string;
  role: "user" | "saarthi";
  text: string;
  mode?: "ai" | "grounded-local";
  actions?: SaarthiAction[];
  citations?: string[];
}

export function SaarthiPopover({ onClose }: { onClose: () => void }) {
  const t = useTranslations("hud.saarthi");
  const locale = useLocale() as AppLocale;
  const pathname = usePathname();
  const router = useRouter();

  const { focusGhat, exitFocus } = useGhatFocus();
  const { openRouteExplorer, closeRouteExplorer } = useTransitRoute();
  const { setPreset: setCrowdPreset } = useCrowdSimulator();
  const { setTwinOverlayEnabled, closeTwinOverlay } = useCrowdTwin();
  const { setPreset, resetToScrollSync } = useTimeOfDay();
  const { offerDiya } = useDiyaOffering();
  const { setActivePanel } = useHudUi();
  const { scrollTo } = useScrollController();

  const {
    sttSupported,
    ttsSupported,
    isListening,
    isSpeaking,
    speechError,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
  } = useSaarthiVoice(locale);

  const [inputValue, setInputValue] = useState("");
  const [voiceOutputEnabled, setVoiceOutputEnabled] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [turns, setTurns] = useState<ChatTurn[]>(() => [
    {
      id: "greeting",
      role: "saarthi",
      text: t("greeting"),
      mode: "grounded-local",
    },
  ]);

  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    listRef.current?.scrollTo({
      top: listRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [turns]);

  const executeActions = useCallback(
    (actions: SaarthiAction[]) => {
      for (const action of actions) {
        if (action.type === "focus_ghat") {
          closeRouteExplorer();
          closeTwinOverlay();
          focusGhat(saarthiGhatToAnchorId(action.ghatId));
        } else if (action.type === "return_to_journey") {
          exitFocus();
          closeRouteExplorer();
          closeTwinOverlay();
        } else if (action.type === "open_route_explorer") {
          exitFocus();
          closeTwinOverlay();
          openRouteExplorer(action.route);
          if (pathname !== "/") {
            router.push("/");
          }
        } else if (action.type === "simulate_crowd_twin") {
          exitFocus();
          closeRouteExplorer();
          setCrowdPreset(action.preset);
          setTwinOverlayEnabled(action.enableOverlay);
          if (pathname !== "/") {
            router.push("/");
          }
        } else if (action.type === "set_time_of_day") {
          if (action.preset === "scroll") {
            resetToScrollSync();
          } else {
            setPreset(action.preset);
          }
        } else if (action.type === "offer_diya") {
          offerDiya(action.wish);
        } else if (action.type === "open_hud_panel") {
          if (action.panel === "crowd" || action.panel === "emergency") {
            setActivePanel(action.panel);
          } else {
            setActivePanel("none");
          }
        } else if (action.type === "navigate_section") {
          exitFocus();
          closeRouteExplorer();
          closeTwinOverlay();
          if (action.target === "pilgrim-guide") {
            router.push("/pilgrim-guide");
          } else if (action.target === "snan-calendar") {
            if (pathname === "/") {
              scrollTo("#snan-timeline", -64);
            } else {
              router.push("/snan-calendar");
            }
          } else {
            const selectorMap = {
              hero: 0,
              "sacred-story": "#sacred-story",
              "sacred-route": "#sacred-places",
            } as const;
            const dest = selectorMap[action.target];
            if (pathname === "/") {
              scrollTo(dest, typeof dest === "number" ? 0 : -64);
            } else {
              const hash = typeof dest === "string" ? dest : "";
              router.push(`/${hash}`);
            }
          }
        }
      }
    },
    [
      focusGhat,
      exitFocus,
      openRouteExplorer,
      closeRouteExplorer,
      setCrowdPreset,
      setTwinOverlayEnabled,
      closeTwinOverlay,
      resetToScrollSync,
      setPreset,
      offerDiya,
      setActivePanel,
      router,
      pathname,
      scrollTo,
    ]
  );

  const submitQuery = useCallback(
    async (rawText: string) => {
      const query = rawText.trim();
      if (!query || isLoading) return;

      setInputValue("");
      setTurns((prev) => [
        ...prev.slice(-7),
        { id: `u-${Date.now()}`, role: "user", text: query },
      ]);
      setIsLoading(true);

      let responseData;
      try {
        const res = await fetch("/api/saarthi", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query, locale }),
        });
        if (res.ok) {
          const parsed = SaarthiResponseSchema.safeParse(await res.json());
          if (parsed.success) {
            responseData = parsed.data;
          }
        }
      } catch {
        // Fallback to local grounded responder cleanly
      }

      if (!responseData) {
        responseData = buildGroundedSaarthiResponse(query, locale);
      }

      setTurns((prev) => [
        ...prev.slice(-7),
        {
          id: `s-${Date.now()}`,
          role: "saarthi",
          text: responseData.reply,
          mode: responseData.mode,
          actions: responseData.actions,
          citations: responseData.citations,
        },
      ]);
      setIsLoading(false);

      if (responseData.actions.length > 0) {
        executeActions(responseData.actions);
      }

      if (voiceOutputEnabled && ttsSupported) {
        speak(responseData.spokenReply);
      }
    },
    [isLoading, locale, executeActions, voiceOutputEnabled, ttsSupported, speak]
  );

  const quickPrompts = [
    t("prompts.ramkundAarti"),
    t("prompts.trimbakSunset"),
    t("prompts.railCorridor"),
    t("prompts.crowdTwin"),
    t("prompts.offerDiya"),
    t("prompts.snanDates"),
    t("prompts.emergency"),
  ];

  const handleVoiceToggle = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening((transcript) => {
        void submitQuery(transcript);
      });
    }
  };

  return (
    <div
      role="dialog"
      aria-label={t("panelTitle")}
      data-lenis-prevent
      className="liquid-glass-strong pointer-events-auto flex w-full max-w-lg max-h-[72dvh] flex-col rounded-3xl p-4 sm:p-5"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[var(--hairline)] pb-3">
        <div>
          <p className="text-xs font-semibold tracking-[0.14em] text-diya-gold uppercase">
            {t("panelTitle")}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-ash">{t("subtitle")}</p>
        </div>

        <div className="flex items-center gap-1.5">
          {ttsSupported && (
            <button
              type="button"
              onClick={() => {
                if (isSpeaking) stopSpeaking();
                setVoiceOutputEnabled((v) => !v);
              }}
              aria-pressed={voiceOutputEnabled}
              className={`min-h-[32px] cursor-pointer rounded-full border px-2.5 py-1 text-[10px] font-medium transition-transform duration-150 active:scale-95 ${
                voiceOutputEnabled
                  ? "border-diya-gold/50 bg-diya-gold/15 text-diya-gold"
                  : "border-[var(--hairline)] text-muted-ash hover:text-sacred-ivory"
              }`}
            >
              {voiceOutputEnabled ? t("voiceOutOn") : t("voiceOutOff")}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              stopListening();
              stopSpeaking();
              onClose();
            }}
            className="liquid-glass-surface min-h-[32px] cursor-pointer rounded-full px-3 py-1 text-[11px] text-muted-ash transition-transform duration-150 hover:text-sacred-ivory active:scale-95"
          >
            {t("closeBtn")}
          </button>
        </div>
      </div>

      {/* Transcript / Reply Feed */}
      <div
        ref={listRef}
        className="mt-3 flex-1 space-y-2.5 overflow-y-auto pr-1 text-xs leading-relaxed"
      >
        {turns.map((turn) => (
          <div
            key={turn.id}
            className={`rounded-2xl px-3.5 py-2.5 ${
              turn.role === "user"
                ? "ml-8 border border-[var(--hairline)] bg-[var(--glass-surface-subtle)] text-sacred-ivory"
                : "mr-6 border border-diya-gold/25 bg-[var(--glass-surface)] text-sacred-ivory"
            }`}
          >
            <p>{turn.text}</p>

            {turn.role === "saarthi" &&
              (turn.mode || (turn.actions && turn.actions.length > 0)) && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {turn.mode && (
                    <span className="rounded border border-[var(--hairline)] px-1.5 py-0.5 font-mono text-[9px] text-muted-ash uppercase">
                      {t(`modes.${turn.mode}`)}
                    </span>
                  )}
                  {turn.actions?.map((act, idx) => (
                    <span
                      key={`${act.type}-${idx}`}
                      className="rounded-full border border-diya-gold/35 bg-diya-gold/12 px-2 py-0.5 text-[10px] font-medium text-diya-gold"
                    >
                      {t(`actionBadges.${act.type}`)}
                    </span>
                  ))}
                </div>
              )}
          </div>
        ))}

        {isLoading && (
          <p className="px-2 text-[11px] italic text-diya-gold/80">
            {t("thinking")}
          </p>
        )}
      </div>

      {/* Suggested One-Tap Trilingual Commands */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {quickPrompts.map((promptText) => (
          <button
            key={promptText}
            type="button"
            onClick={() => void submitQuery(promptText)}
            className="cursor-pointer rounded-full border border-[var(--hairline)] bg-[var(--glass-surface-subtle)] px-2.5 py-1 text-[11px] text-muted-ash transition-transform duration-150 hover:text-diya-gold active:scale-95"
          >
            {promptText}
          </button>
        ))}
      </div>

      {/* Speech Recognition Error / Fallback Note */}
      {speechError && (
        <p className="mt-2 text-[11px] text-diya-ember">
          {t("micFallbackNote")}
        </p>
      )}

      {/* Voice Mic + Text Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitQuery(inputValue);
        }}
        className="mt-3 flex items-center gap-2"
      >
        <button
          type="button"
          onClick={handleVoiceToggle}
          disabled={!sttSupported}
          aria-pressed={isListening}
          aria-label={isListening ? t("micStopAria") : t("micStartAria")}
          title={sttSupported ? t("micStartAria") : t("micUnsupported")}
          className={`inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-transform duration-150 active:scale-95 disabled:cursor-not-allowed disabled:opacity-45 ${
            isListening
              ? "animate-pulse border-diya-ember bg-diya-ember text-white"
              : "liquid-glass-surface text-diya-gold hover:text-diya-ember"
          }`}
        >
          <svg
            viewBox="0 0 20 20"
            aria-hidden="true"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.65"
          >
            <rect x="7.2" y="2.8" width="5.6" height="9.2" rx="2.8" />
            <path
              strokeLinecap="round"
              d="M4.5 9.8a5.5 5.5 0 0 0 11 0M10 15.3v2.5M7.5 17.8h5"
            />
          </svg>
        </button>

        <input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          placeholder={t("inputPlaceholder")}
          aria-label={t("inputPlaceholder")}
          className="h-10 min-w-0 flex-1 rounded-full border border-[var(--hairline)] bg-[var(--glass-surface-subtle)] px-4 text-xs text-sacred-ivory placeholder:text-muted-ash/65 focus:border-diya-gold focus:outline-none"
        />

        <button
          type="submit"
          disabled={!inputValue.trim() || isLoading}
          className="liquid-glass-pill-active inline-flex h-10 shrink-0 cursor-pointer items-center justify-center rounded-full px-4 text-xs font-semibold shadow-sm transition-transform duration-150 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {t("sendBtn")}
        </button>
      </form>
    </div>
  );
}
