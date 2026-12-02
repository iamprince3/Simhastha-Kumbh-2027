"use client";

import React from "react";
import { useTranslations } from "next-intl";
import { LiquidGlassSheet } from "@/components/ui/LiquidGlassPrimitives";

interface EmergencyDrawerProps {
  open: boolean;
  onClose: () => void;
}

interface HelplineItem {
  number: string;
  label: string;
  desc: string;
}

interface OfficialSlot {
  title: string;
  status: string;
}

export function EmergencyDrawer({ open, onClose }: EmergencyDrawerProps) {
  const t = useTranslations("hud.emergencyDrawer");

  const helplines = t.raw("helplines") as HelplineItem[];
  const officialSlots = t.raw("officialSlots") as OfficialSlot[];

  return (
    <LiquidGlassSheet
      open={open}
      onClose={onClose}
      ariaLabelledBy="emergency-drawer-title"
      maxWidthClass="max-w-xl"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2
            id="emergency-drawer-title"
            className="font-display-editorial text-2xl font-semibold text-sacred-ivory sm:text-3xl"
          >
            {t("title")}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-ash">
            {t("subtitle")}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="liquid-glass-surface min-h-[36px] cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium text-muted-ash transition-transform duration-150 hover:text-sacred-ivory active:scale-95"
        >
          {t("closeBtn")}
        </button>
      </div>

      {/* Universal Verified Helplines */}
      <div className="mt-5">
        <p className="text-[11px] font-semibold tracking-[0.16em] text-diya-gold uppercase">
          {t("universalTitle")}
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {helplines.map((line) => (
            <a
              key={line.number}
              href={`tel:${line.number}`}
              className="liquid-glass-surface group flex flex-col justify-between rounded-2xl p-4 transition-transform duration-150 hover:scale-[1.01] active:scale-[0.98]"
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-mono text-2xl font-bold text-diya-gold group-hover:text-saffron">
                  {line.number}
                </span>
                <span className="rounded-full border border-emerald-600/35 bg-emerald-500/12 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
                  tel:{line.number}
                </span>
              </div>
              <p className="mt-2 text-sm font-semibold text-sacred-ivory">
                {line.label}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted-ash">
                {line.desc}
              </p>
            </a>
          ))}
        </div>
      </div>

      {/* Official 2027 Simhastha Placeholder Slots */}
      <div className="mt-6">
        <p className="text-[11px] font-semibold tracking-[0.16em] text-muted-ash uppercase">
          {t("kumbhSlotsTitle")}
        </p>
        <div className="mt-3 space-y-2.5">
          {officialSlots.map((slot, idx) => (
            <div
              key={idx}
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-dashed border-[var(--hairline)] bg-[var(--glass-surface-subtle)] px-4 py-3"
            >
              <span className="text-xs font-medium text-sacred-ivory">
                {slot.title}
              </span>
              <span className="rounded-full border border-diya-ember/40 bg-diya-ember/12 px-2.5 py-0.5 text-[11px] font-medium text-diya-ember">
                {slot.status}
              </span>
            </div>
          ))}
        </div>
      </div>

      <p className="mt-5 rounded-2xl border border-[var(--hairline)] bg-[var(--glass-surface-subtle)] p-3.5 text-xs leading-relaxed text-muted-ash">
        {t("safetyNote")}
      </p>
    </LiquidGlassSheet>
  );
}
