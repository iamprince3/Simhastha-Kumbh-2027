"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { GhatPlace } from "@/lib/data/schemas";
import type { AppLocale } from "@/lib/i18n/routing";

interface OfflineContactCardProps {
  places: GhatPlace[];
}

const CANVAS_W = 1080;
const CANVAS_H = 660;

export function OfflineContactCard({ places }: OfflineContactCardProps) {
  const t = useTranslations("pilgrimGuide.contactCard");
  const locale = useLocale() as AppLocale;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [groupName, setGroupName] = useState("");
  const [primaryPhone, setPrimaryPhone] = useState("");
  const [secondaryContact, setSecondaryContact] = useState("");
  const [selectedPlaceId, setSelectedPlaceId] = useState(
    places[0]?.id ?? "ramkund"
  );
  const [meetingNote, setMeetingNote] = useState("");
  const [downloadConfirm, setDownloadConfirm] = useState(false);

  const selectedPlace = useMemo(
    () => places.find((p) => p.id === selectedPlaceId) ?? places[0],
    [places, selectedPlaceId]
  );

  const drawCard = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const placeName = selectedPlace
      ? selectedPlace.name[locale]
      : "Ramkund";
    const placeSubtitle = selectedPlace
      ? selectedPlace.subtitle[locale]
      : "";

    // Background gradient (deep nocturnal river indigo)
    const bg = ctx.createLinearGradient(0, 0, CANVAS_W, CANVAS_H);
    bg.addColorStop(0, "#070B14");
    bg.addColorStop(0.55, "#0B1220");
    bg.addColorStop(1, "#141C2E");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Subtle warm top glow
    const glow = ctx.createRadialGradient(840, 120, 20, 840, 120, 420);
    glow.addColorStop(0, "rgba(245, 181, 68, 0.16)");
    glow.addColorStop(1, "rgba(245, 181, 68, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Outer & inner hairline gold borders
    ctx.strokeStyle = "rgba(245, 181, 68, 0.55)";
    ctx.lineWidth = 3;
    ctx.strokeRect(24, 24, CANVAS_W - 48, CANVAS_H - 48);

    ctx.strokeStyle = "rgba(243, 235, 221, 0.14)";
    ctx.lineWidth = 1;
    ctx.strokeRect(36, 36, CANVAS_W - 72, CANVAS_H - 72);

    // Header
    ctx.fillStyle = "#F5B544";
    ctx.font = "700 20px system-ui, -apple-system, sans-serif";
    ctx.fillText(t("canvasHeader"), 64, 88);

    ctx.fillStyle = "#F3EBDD";
    ctx.font = "600 34px Georgia, serif";
    ctx.fillText(t("canvasTitle"), 64, 134);

    // Gold divider
    ctx.strokeStyle = "rgba(245, 181, 68, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(64, 160);
    ctx.lineTo(CANVAS_W - 64, 160);
    ctx.stroke();

    // Left column: Family & Group Info
    ctx.fillStyle = "#AEB8CC";
    ctx.font = "600 15px system-ui, sans-serif";
    ctx.fillText(t("groupLabel").toUpperCase(), 64, 204);

    ctx.fillStyle = "#F3EBDD";
    ctx.font = "600 28px system-ui, sans-serif";
    ctx.fillText(
      (groupName.trim() || t("canvasFallbackDash")).slice(0, 34),
      64,
      242
    );

    ctx.fillStyle = "#AEB8CC";
    ctx.font = "600 15px system-ui, sans-serif";
    ctx.fillText(t("primaryPhoneLabel").toUpperCase(), 64, 298);

    ctx.fillStyle = "#F5B544";
    ctx.font = "700 30px monospace";
    ctx.fillText(
      (primaryPhone.trim() || t("canvasFallbackDash")).slice(0, 24),
      64,
      338
    );

    ctx.fillStyle = "#AEB8CC";
    ctx.font = "600 15px system-ui, sans-serif";
    ctx.fillText(t("secondaryLabel").toUpperCase(), 64, 392);

    ctx.fillStyle = "#F3EBDD";
    ctx.font = "500 22px system-ui, sans-serif";
    ctx.fillText(
      (secondaryContact.trim() || t("canvasFallbackDash")).slice(0, 36),
      64,
      426
    );

    // Right panel: Verified Meeting Landmark
    ctx.fillStyle = "rgba(20, 28, 46, 0.85)";
    ctx.fillRect(556, 188, 460, 256);
    ctx.strokeStyle = "rgba(245, 181, 68, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(556, 188, 460, 256);

    ctx.fillStyle = "#F5B544";
    ctx.font = "700 15px system-ui, sans-serif";
    ctx.fillText(t("landmarkLabel").toUpperCase(), 584, 226);

    ctx.fillStyle = "#F3EBDD";
    ctx.font = "700 32px Georgia, serif";
    ctx.fillText(placeName.slice(0, 26), 584, 272);

    ctx.fillStyle = "#AEB8CC";
    ctx.font = "400 17px system-ui, sans-serif";
    ctx.fillText(placeSubtitle.slice(0, 44), 584, 304);

    ctx.fillStyle = "#AEB8CC";
    ctx.font = "600 14px system-ui, sans-serif";
    ctx.fillText(t("noteLabel").toUpperCase(), 584, 356);

    ctx.fillStyle = "#F3EBDD";
    ctx.font = "500 20px system-ui, sans-serif";
    ctx.fillText(
      (meetingNote.trim() || t("canvasDefaultNote")).slice(0, 38),
      584,
      392
    );

    // Bottom Strip: Verified Official National Helplines Only (112 / 108 / 100 / 101)
    ctx.fillStyle = "rgba(7, 11, 20, 0.9)";
    ctx.fillRect(64, 474, CANVAS_W - 128, 108);
    ctx.strokeStyle = "rgba(255, 138, 43, 0.45)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(64, 474, CANVAS_W - 128, 108);

    ctx.fillStyle = "#FF8A2B";
    ctx.font = "700 14px system-ui, sans-serif";
    ctx.fillText(t("canvasHelplinesHeader"), 88, 504);

    const helplines = [
      { num: "112", label: "ERSS" },
      { num: "108", label: "AMBULANCE" },
      { num: "100", label: "POLICE" },
      { num: "101", label: "FIRE" },
    ];
    helplines.forEach((h, i) => {
      const bx = 88 + i * 232;
      ctx.fillStyle = "#F5B544";
      ctx.font = "700 30px monospace";
      ctx.fillText(h.num, bx, 552);

      ctx.fillStyle = "#F3EBDD";
      ctx.font = "600 14px system-ui, sans-serif";
      ctx.fillText(h.label, bx + 68, 548);
    });

    // Footer Privacy Notice
    ctx.fillStyle = "#AEB8CC";
    ctx.font = "400 13px system-ui, sans-serif";
    ctx.fillText(t("canvasFooterNote"), 64, 616);
  }, [
    groupName,
    primaryPhone,
    secondaryContact,
    meetingNote,
    selectedPlace,
    locale,
    t,
  ]);

  useEffect(() => {
    drawCard();
  }, [drawCard]);

  const handleDownloadPng = () => {
    drawCard();
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `simhastha-2027-family-card-${selectedPlaceId}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setDownloadConfirm(true);
      window.setTimeout(() => setDownloadConfirm(false), 3000);
    }, "image/png");
  };

  return (
    <section
      aria-labelledby="offline-card-heading"
      className="mt-16 border-t border-[var(--hairline)] pt-12"
    >
      <div className="liquid-glass-surface rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.16em] text-diya-gold uppercase">
              {t("eyebrow")}
            </p>
            <h2
              id="offline-card-heading"
              className="mt-1 font-display-editorial text-2xl font-semibold text-sacred-ivory sm:text-3xl"
            >
              {t("title")}
            </h2>
          </div>
          <span className="rounded-full border border-emerald-600/35 bg-emerald-500/12 px-3 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
            {t("privacyBadge")}
          </span>
        </div>

        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-ash">
          {t("subtitle")}
        </p>

        <div className="mt-6 grid gap-8 lg:grid-cols-12">
          {/* Local-only form inputs */}
          <div className="space-y-4 lg:col-span-5">
            <div>
              <label
                htmlFor="card-group-name"
                className="block text-xs font-medium text-sacred-ivory"
              >
                {t("groupLabel")}
              </label>
              <input
                id="card-group-name"
                type="text"
                maxLength={34}
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder={t("groupPlaceholder")}
                className="mt-1.5 min-h-[42px] w-full rounded-lg border border-[var(--hairline)] bg-ink/80 px-3.5 py-2 text-sm text-sacred-ivory placeholder:text-muted-ash/55 focus:border-diya-gold focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="card-primary-phone"
                className="block text-xs font-medium text-sacred-ivory"
              >
                {t("primaryPhoneLabel")}
              </label>
              <input
                id="card-primary-phone"
                type="tel"
                maxLength={24}
                value={primaryPhone}
                onChange={(e) => setPrimaryPhone(e.target.value)}
                placeholder={t("primaryPhonePlaceholder")}
                className="mt-1.5 min-h-[42px] w-full rounded-lg border border-[var(--hairline)] bg-ink/80 px-3.5 py-2 text-sm text-sacred-ivory placeholder:text-muted-ash/55 focus:border-diya-gold focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="card-secondary-contact"
                className="block text-xs font-medium text-sacred-ivory"
              >
                {t("secondaryLabel")}
              </label>
              <input
                id="card-secondary-contact"
                type="text"
                maxLength={36}
                value={secondaryContact}
                onChange={(e) => setSecondaryContact(e.target.value)}
                placeholder={t("secondaryPlaceholder")}
                className="mt-1.5 min-h-[42px] w-full rounded-lg border border-[var(--hairline)] bg-ink/80 px-3.5 py-2 text-sm text-sacred-ivory placeholder:text-muted-ash/55 focus:border-diya-gold focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="card-meeting-landmark"
                className="block text-xs font-medium text-sacred-ivory"
              >
                {t("landmarkLabel")}
              </label>
              <select
                id="card-meeting-landmark"
                value={selectedPlaceId}
                onChange={(e) => setSelectedPlaceId(e.target.value)}
                className="mt-1.5 min-h-[42px] w-full rounded-lg border border-[var(--hairline)] bg-ink/80 px-3.5 py-2 text-sm text-sacred-ivory focus:border-diya-gold focus:outline-none"
              >
                {places.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name[locale]} — {p.subtitle[locale]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="card-meeting-note"
                className="block text-xs font-medium text-sacred-ivory"
              >
                {t("noteLabel")}
              </label>
              <input
                id="card-meeting-note"
                type="text"
                maxLength={38}
                value={meetingNote}
                onChange={(e) => setMeetingNote(e.target.value)}
                placeholder={t("notePlaceholder")}
                className="mt-1.5 min-h-[42px] w-full rounded-lg border border-[var(--hairline)] bg-ink/80 px-3.5 py-2 text-sm text-sacred-ivory placeholder:text-muted-ash/55 focus:border-diya-gold focus:outline-none"
              />
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={handleDownloadPng}
                className="liquid-glass-pill-active inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold shadow-md transition-transform duration-150 hover:scale-[1.01] active:scale-95"
              >
                <span>{downloadConfirm ? t("downloadedToast") : t("downloadBtn")}</span>
              </button>
              <p className="mt-2 text-[11px] leading-relaxed text-muted-ash">
                {t("privacyNote")}
              </p>
            </div>
          </div>

          {/* Live HTML5 Canvas Preview */}
          <div className="flex flex-col justify-center lg:col-span-7">
            <div className="overflow-hidden rounded-xl border border-diya-gold/30 bg-ink shadow-2xl">
              <canvas
                ref={canvasRef}
                width={CANVAS_W}
                height={CANVAS_H}
                aria-label={t("canvasAria")}
                className="h-auto w-full block"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
