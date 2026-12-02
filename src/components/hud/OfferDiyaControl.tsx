"use client";

import React, { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useAudioSoundscape } from "@/lib/audio/AudioContextProvider";
import { useDiyaOffering } from "@/lib/scene/DiyaOfferingContext";
import { LiquidGlassSheet } from "@/components/ui/LiquidGlassPrimitives";
import { useScrollController } from "@/motion/ScrollProvider";

export function DiyaFlameIcon({ className = "h-4 w-4 shrink-0" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M10 2.5c2 2.4 2.8 4 2.8 5.4a2.8 2.8 0 1 1-5.6 0c0-1.4.8-3 2.8-5.4Z"
      />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M3.8 13.5c1.5 2 3.7 3 6.2 3s4.7-1 6.2-3H3.8Z"
      />
    </svg>
  );
}

export function OfferDiyaModal() {
  const t = useTranslations("hud.offerDiya");
  const {
    offerings,
    isModalOpen,
    cooldownActive,
    showCommunityDiyas,
    shareWishPublicly,
    connectionStatus,
    rateLimitedNotice,
    setShowCommunityDiyas,
    setShareWishPublicly,
    closeModal,
    offerDiya,
    clearOfferings,
  } = useDiyaOffering();
  const { isPlaying, togglePlay } = useAudioSoundscape();
  const { pauseScroll, resumeScroll } = useScrollController();

  const [wishInput, setWishInput] = useState("");
  const [showShelf, setShowShelf] = useState(false);

  const presets = [
    t("presets.peace"),
    t("presets.harmony"),
    t("presets.gratitude"),
  ];

  useEffect(() => {
    if (isModalOpen) {
      pauseScroll();
    } else {
      resumeScroll();
    }
    return () => {
      resumeScroll();
    };
  }, [isModalOpen, pauseScroll, resumeScroll]);

  useEffect(() => {
    if (!isModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeModal();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isModalOpen, closeModal]);

  if (!isModalOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = offerDiya(wishInput);
    if (res.accepted) {
      setWishInput("");
      closeModal();
    }
  };

  return (
    <LiquidGlassSheet
      open={isModalOpen}
      onClose={closeModal}
      ariaLabelledBy="offer-diya-modal-title"
      maxWidthClass="max-w-lg"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.18em] text-diya-gold uppercase">
            <DiyaFlameIcon className="h-3.5 w-3.5" />
            <span>{t("eyebrow")}</span>
          </p>
          <h2
            id="offer-diya-modal-title"
            className="mt-1.5 font-display-editorial text-2xl font-semibold text-sacred-ivory sm:text-3xl"
          >
            {t("title")}
          </h2>
        </div>

        <button
          type="button"
          onClick={closeModal}
          className="liquid-glass-surface min-h-[34px] cursor-pointer rounded-full px-3.5 py-1 text-xs font-medium text-muted-ash transition-transform duration-150 hover:text-sacred-ivory active:scale-95"
        >
          {t("closeBtn")}
        </button>
      </div>

      {/* Live River Connection Status Pill */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs leading-relaxed text-muted-ash sm:text-sm">
          {t("subtitle")}
        </p>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--hairline)] bg-[var(--glass-surface-subtle)] px-2.5 py-0.5 text-[10px] font-medium text-sacred-ivory/85">
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 rounded-full ${
              connectionStatus === "connected"
                ? "animate-pulse bg-diya-gold"
                : connectionStatus === "reconnecting"
                  ? "bg-diya-ember"
                  : "bg-muted-ash"
            }`}
          />
          <span>{t(`streamStatus.${connectionStatus}`)}</span>
        </span>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        {/* Optional Wish / Sankalp Input */}
        <div>
          <div className="flex items-center justify-between text-[11px] text-muted-ash">
            <label htmlFor="sankalp-wish-input">{t("wishLabel")}</label>
            <span className="font-mono">{wishInput.length}/48</span>
          </div>
          <input
            id="sankalp-wish-input"
            type="text"
            maxLength={48}
            value={wishInput}
            onChange={(e) => setWishInput(e.target.value)}
            placeholder={t("wishPlaceholder")}
            className="mt-1.5 min-h-[42px] w-full rounded-2xl border border-[var(--hairline)] bg-[var(--glass-surface-subtle)] px-3.5 py-2.5 text-sm text-sacred-ivory placeholder:text-muted-ash/60 focus:border-diya-gold focus:outline-none"
          />
        </div>

        {/* 3 One-Tap Traditional Blessing Presets */}
        <div>
          <p className="text-[11px] font-medium text-muted-ash">
            {t("presetsLabel")}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {presets.map((presetText) => {
              const trimmed = presetText.slice(0, 48);
              const selected = wishInput === trimmed;
              return (
                <button
                  key={presetText}
                  type="button"
                  onClick={() => setWishInput(trimmed)}
                  className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs transition-transform duration-150 active:scale-95 ${
                    selected
                      ? "liquid-glass-pill-active border-transparent font-semibold shadow-sm"
                      : "border-[var(--hairline)] bg-[var(--glass-surface-subtle)] text-sacred-ivory/85 hover:text-diya-gold"
                  }`}
                >
                  {presetText}
                </button>
              );
            })}
          </div>
        </div>

        {/* Privacy & Live Multiplayer River Controls */}
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-[var(--hairline)] bg-[var(--glass-surface-subtle)] p-2.5 text-xs">
            <input
              type="checkbox"
              checked={shareWishPublicly}
              onChange={(e) => setShareWishPublicly(e.target.checked)}
              className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[var(--diya-gold)]"
            />
            <div>
              <span className="block font-medium text-sacred-ivory">
                {t("shareWishToggle")}
              </span>
              <span className="mt-0.5 block text-[10px] text-muted-ash">
                {shareWishPublicly
                  ? t("shareWishPublicNote")
                  : t("shareWishPrivateNote")}
              </span>
            </div>
          </label>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-[var(--hairline)] bg-[var(--glass-surface-subtle)] p-2.5 text-xs">
            <input
              type="checkbox"
              checked={showCommunityDiyas}
              onChange={(e) => setShowCommunityDiyas(e.target.checked)}
              className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[var(--diya-gold)]"
            />
            <div>
              <span className="block font-medium text-sacred-ivory">
                {t("showOthersToggle")}
              </span>
              <span className="mt-0.5 block text-[10px] text-muted-ash">
                {t("showOthersNote")}
              </span>
            </div>
          </label>
        </div>

        {!isPlaying && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--hairline)] bg-[var(--glass-surface-subtle)] px-3 py-2 text-[11px] text-muted-ash">
            <span>{t("soundHint")}</span>
            <button
              type="button"
              onClick={togglePlay}
              className="cursor-pointer font-semibold text-diya-gold hover:underline"
            >
              {t("enableSoundBtn")}
            </button>
          </div>
        )}

        {rateLimitedNotice && (
          <p className="rounded-xl border border-diya-ember/45 bg-diya-ember/12 px-3 py-1.5 text-[11px] text-diya-ember">
            {t("rateLimitNotice")}
          </p>
        )}

        <button
          type="submit"
          disabled={cooldownActive}
          className="liquid-glass-pill-active flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold shadow-lg transition-transform duration-150 hover:scale-[1.01] active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <DiyaFlameIcon className="h-4 w-4" />
          <span>
            {cooldownActive ? t("cooldownBtn") : t("floatCta")}
          </span>
        </button>
      </form>

      {/* Collapsible Personal Offerings History */}
      <div className="mt-5 border-t border-[var(--hairline)] pt-3.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowShelf((v) => !v)}
            aria-expanded={showShelf}
            className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-muted-ash hover:text-sacred-ivory"
          >
            <span>{t("yourOfferings", { count: offerings.length })}</span>
            <span aria-hidden="true" className="text-[10px]">
              {showShelf ? "▲" : "▼"}
            </span>
          </button>

          {offerings.length > 0 && showShelf && (
            <button
              type="button"
              onClick={clearOfferings}
              className="cursor-pointer text-[11px] text-muted-ash/80 underline-offset-2 hover:text-diya-ember hover:underline"
            >
              {t("clearHistory")}
            </button>
          )}
        </div>

        {showShelf && (
          <div className="mt-3 max-h-36 space-y-2 overflow-y-auto pr-1">
            {offerings.length === 0 ? (
              <p className="text-xs italic text-muted-ash/80">
                {t("emptyHistory")}
              </p>
            ) : (
              offerings.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--hairline)] bg-[var(--glass-surface-subtle)] px-3 py-2 text-xs"
                >
                  <span className="truncate font-display-editorial italic text-sacred-ivory">
                    {item.wish || t("silentPrayerLabel")}
                  </span>
                  <span className="shrink-0 font-mono text-[10px] text-muted-ash">
                    {new Date(item.createdAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </LiquidGlassSheet>
  );
}
