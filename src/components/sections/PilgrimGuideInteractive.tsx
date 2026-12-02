"use client";

import React, { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useCapability } from "@/lib/capability/CapabilityProvider";
import { useRouter } from "@/lib/i18n/navigation";
import { useGhatFocus } from "@/lib/scene/GhatFocusContext";
import {
  useTransitRoute,
  type ActiveTransitRoute,
} from "@/lib/scene/TransitRouteContext";
import { useCrowdTwin } from "@/lib/sim/CrowdTwinContext";
import { LiquidGlassPillBar } from "@/components/ui/LiquidGlassPrimitives";

interface EntryPointInfo {
  id: string;
  title: string;
  corridorTag: string;
  orientation: string;
  advisoryNote: string;
}

const ENTRY_TO_ROUTE: Record<string, ActiveTransitRoute> = {
  "nashik-road": "railway",
  cbs: "bus",
  "trimbak-road": "trimbakeshwar",
};

interface ChecklistItem {
  id: string;
  title: string;
  detail: string;
}

const CHECKLIST_STORAGE_KEY = "simhastha2027_pilgrim_checklist";

export function PilgrimGuideInteractive() {
  const t = useTranslations("pilgrimGuide");
  const tTransit = useTranslations("transitExplorer");
  const router = useRouter();

  const { activeTier, effectiveReducedMotion } = useCapability();
  const { openRouteExplorer } = useTransitRoute();
  const { exitFocus } = useGhatFocus();
  const { setTwinOverlayEnabled } = useCrowdTwin();
  const isLite = effectiveReducedMotion || activeTier === "lite";

  const entryPoints = t.raw("entryPoints") as EntryPointInfo[];
  const checklistItems = t.raw("checklistItems") as ChecklistItem[];

  const handleLaunchRoute = (route: ActiveTransitRoute) => {
    exitFocus();
    setTwinOverlayEnabled(false);
    openRouteExplorer(route);
    router.push("/");
  };

  const [selectedEntryId, setSelectedEntryId] = useState<string>(
    entryPoints[0]?.id ?? "nashik-road"
  );
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (typeof window === "undefined") return;
    let cancelled = false;
    const rafId = window.requestAnimationFrame(() => {
      if (cancelled) return;
      try {
        const raw = window.localStorage.getItem(CHECKLIST_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as unknown;
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            setCheckedIds(parsed as Record<string, boolean>);
          }
        }
      } catch {
        // Ignore invalid localStorage content
      }
    });
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  const persistChecklist = (next: Record<string, boolean>) => {
    try {
      window.localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  };

  const toggleItem = (id: string) => {
    setCheckedIds((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      persistChecklist(next);
      return next;
    });
  };

  const resetChecklist = () => {
    setCheckedIds({});
    persistChecklist({});
  };

  const activeEntry =
    entryPoints.find((e) => e.id === selectedEntryId) ?? entryPoints[0];

  const completedCount = checklistItems.filter(
    (item) => checkedIds[item.id]
  ).length;

  return (
    <div className="mt-12 space-y-14">
      {/* Entry-Point Selector */}
      <section aria-labelledby="entry-selector-heading">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <h2
              id="entry-selector-heading"
              className="font-display-editorial text-2xl font-semibold text-sacred-ivory sm:text-3xl"
            >
              {t("entrySelectorTitle")}
            </h2>
            <p className="mt-2 text-sm text-muted-ash">
              {t("entrySelectorSubtitle")}
            </p>
          </div>
        </div>

        {/* Liquid Glass Spring Selector Tabs */}
        <div className="mt-6">
          <LiquidGlassPillBar
            ariaLabel={t("entrySelectorTitle")}
            activeId={activeEntry?.id ?? entryPoints[0]?.id ?? "nashik-road"}
            onSelect={(id) => setSelectedEntryId(id)}
            options={entryPoints.map((entry) => ({
              id: entry.id,
              label: entry.title,
            }))}
          />
        </div>

        {/* Selected Entry-Point Orientation Card -> Launches 3D Route Explorer */}
        {activeEntry && (
          <div
            role="tabpanel"
            className="liquid-glass-surface mt-5 rounded-3xl p-6 sm:p-8"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-diya-gold/35 bg-[var(--glass-surface-subtle)] px-3 py-1 text-[11px] font-semibold tracking-[0.14em] text-diya-gold uppercase">
                  {activeEntry.corridorTag}
                </span>
                <span className="rounded-full border border-[var(--hairline)] bg-[var(--glass-surface-subtle)] px-3 py-1 text-[11px] text-sacred-ivory/85">
                  {tTransit(
                    `routes.${ENTRY_TO_ROUTE[activeEntry.id] ?? "railway"}.pills.distance`
                  )}
                </span>
                <span className="rounded-full border border-diya-ember/45 bg-diya-ember/12 px-3 py-1 text-[11px] font-medium text-diya-ember">
                  {t("officialAdvisoryFlag")}
                </span>
              </div>

              <button
                type="button"
                onClick={() =>
                  handleLaunchRoute(
                    ENTRY_TO_ROUTE[activeEntry.id] ?? "railway"
                  )
                }
                className="liquid-glass-pill-active inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold shadow-md transition-transform duration-150 hover:scale-[1.02] active:scale-95"
              >
                <span aria-hidden="true">✦</span>
                <span>
                  {isLite
                    ? tTransit("explore2dRouteCta")
                    : tTransit("explore3dRouteCta")}
                </span>
              </button>
            </div>

            <h3 className="mt-4 font-display-editorial text-2xl font-semibold text-sacred-ivory sm:text-3xl">
              {activeEntry.title}
            </h3>

            <p className="mt-2.5 text-sm leading-relaxed text-sacred-ivory/85">
              {activeEntry.orientation}
            </p>
          </div>
        )}
      </section>

      {/* Persistent Pilgrim Preparation Checklist */}
      <section
        aria-labelledby="checklist-heading"
        className="border-t border-[var(--hairline)] pt-12"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2
              id="checklist-heading"
              className="font-display-editorial text-2xl font-semibold text-sacred-ivory sm:text-3xl"
            >
              {t("checklistTitle")}
            </h2>
            <p className="mt-2 text-sm text-muted-ash">
              {t("checklistSubtitle")}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className="rounded-full border border-diya-gold/35 bg-ghat-stone px-3.5 py-1 text-xs font-medium text-diya-gold">
              {t("checklistProgress", {
                done: completedCount,
                total: checklistItems.length,
              })}
            </span>
            {completedCount > 0 && (
              <button
                type="button"
                onClick={resetChecklist}
                className="cursor-pointer rounded-full border border-[var(--hairline)] bg-ink/70 px-3.5 py-1 text-xs text-muted-ash transition-colors hover:border-diya-gold/40 hover:text-sacred-ivory"
              >
                {t("checklistReset")}
              </button>
            )}
          </div>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {checklistItems.map((item) => {
            const checked = Boolean(checkedIds[item.id]);
            return (
              <label
                key={item.id}
                className={`flex cursor-pointer items-start gap-4 rounded-xl border p-5 transition-colors ${
                  checked
                    ? "border-diya-gold/45 bg-ghat-stone/80"
                    : "border-[var(--hairline)] bg-ghat-stone/45 hover:border-diya-gold/30"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleItem(item.id)}
                  className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-[#F5B544]"
                />
                <div>
                  <span
                    className={`block font-display-editorial text-lg font-semibold ${
                      checked ? "text-diya-gold" : "text-sacred-ivory"
                    }`}
                  >
                    {item.title}
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-muted-ash">
                    {item.detail}
                  </span>
                </div>
              </label>
            );
          })}
        </div>
      </section>
    </div>
  );
}
