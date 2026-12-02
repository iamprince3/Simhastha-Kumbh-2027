"use client";

import React, { useState } from "react";
import { useTranslations } from "next-intl";
import { Link, usePathname, useRouter } from "@/lib/i18n/navigation";
import { useScrollController } from "@/motion/ScrollProvider";
import { LanguageSwitcher } from "./LanguageSwitcher";

export function SiteHeader() {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const router = useRouter();
  const { scrollTo } = useScrollController();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isHome = pathname === "/";

  const handleScrollOrRoute = (hashId: string, fallbackRoute: string) => {
    setMobileOpen(false);
    if (isHome) {
      scrollTo(hashId, -64);
    } else {
      router.push(fallbackRoute);
    }
  };

  return (
    <header className="sticky top-0 z-50 h-16 w-full border-b border-[var(--hairline)] bg-[var(--glass-surface-strong)] backdrop-blur-xl">
      <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Left: Brand Lockup */}
        <Link
          href="/"
          onClick={(e) => {
            setMobileOpen(false);
            if (isHome) {
              e.preventDefault();
              scrollTo(0);
            }
          }}
          className="inline-flex items-center gap-2 font-display-editorial text-base font-semibold tracking-[0.14em] text-sacred-ivory uppercase transition-colors hover:text-diya-gold sm:text-lg"
        >
          <span
            aria-hidden="true"
            className="inline-block h-2.5 w-2.5 rounded-full bg-[#EA580C]"
          />
          <span>{t("brand")}</span>
        </Link>

        {/* Desktop Nav: Clean Links Aligned With Animated 3D Journey */}
        <nav
          aria-label="Primary Navigation"
          className="hidden items-center gap-1.5 md:flex"
        >
          <button
            type="button"
            onClick={() => handleScrollOrRoute("#sacred-story", "/#sacred-story")}
            className="min-h-[38px] cursor-pointer rounded-full px-3.5 py-1.5 text-sm font-medium text-sacred-ivory transition-colors hover:bg-[var(--glass-surface-subtle)] hover:text-[#EA580C]"
          >
            {t("sacredStory")}
          </button>

          <button
            type="button"
            onClick={() =>
              handleScrollOrRoute("#sacred-journey", "/#sacred-journey")
            }
            className="min-h-[38px] cursor-pointer rounded-full px-3.5 py-1.5 text-sm font-medium text-sacred-ivory transition-colors hover:bg-[var(--glass-surface-subtle)] hover:text-[#EA580C]"
          >
            {t("tour3dLink")}
          </button>

          <Link
            href="/snan-calendar"
            className={`inline-flex min-h-[38px] items-center rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
              pathname === "/snan-calendar"
                ? "bg-[#EA580C] font-semibold text-white"
                : "text-sacred-ivory hover:bg-[var(--glass-surface-subtle)] hover:text-[#EA580C]"
            }`}
          >
            {t("snanDatesLink")}
          </Link>

          <Link
            href="/pilgrim-guide"
            onClick={(e) => {
              if (isHome) {
                e.preventDefault();
                handleScrollOrRoute("#helpline", "/pilgrim-guide");
              }
            }}
            className={`inline-flex min-h-[38px] items-center rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
              pathname === "/pilgrim-guide"
                ? "bg-[#EA580C] font-semibold text-white"
                : "text-sacred-ivory hover:bg-[var(--glass-surface-subtle)] hover:text-[#EA580C]"
            }`}
          >
            {t("helplineLink")}
          </Link>

          <span
            aria-hidden="true"
            className="mx-1 h-4 w-px bg-[var(--hairline)]"
          />

          <LanguageSwitcher compact />
        </nav>

        {/* Mobile Compact Switcher + Menu Toggle */}
        <div className="flex items-center gap-2 md:hidden">
          <LanguageSwitcher compact />
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? t("menuClose") : t("menuOpen")}
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[var(--hairline)] bg-[var(--glass-surface-subtle)] text-sacred-ivory"
          >
            <svg
              viewBox="0 0 20 20"
              aria-hidden="true"
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
            >
              {mobileOpen ? (
                <path strokeLinecap="round" d="M5 5l10 10M15 5L5 15" />
              ) : (
                <path strokeLinecap="round" d="M3 6h14M3 10h14M3 14h14" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Bar */}
      {mobileOpen && (
        <div className="border-b border-[var(--hairline)] bg-[var(--glass-surface-strong)] px-4 py-3 backdrop-blur-xl md:hidden">
          <nav className="grid gap-1.5">
            <button
              type="button"
              onClick={() =>
                handleScrollOrRoute("#sacred-story", "/#sacred-story")
              }
              className="flex min-h-[42px] w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-medium text-sacred-ivory hover:bg-[var(--glass-surface-subtle)]"
            >
              <span>{t("sacredStory")}</span>
              <span aria-hidden="true">→</span>
            </button>
            <button
              type="button"
              onClick={() =>
                handleScrollOrRoute("#sacred-journey", "/#sacred-journey")
              }
              className="flex min-h-[42px] w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-medium text-sacred-ivory hover:bg-[var(--glass-surface-subtle)]"
            >
              <span>{t("tour3dLink")}</span>
              <span aria-hidden="true">→</span>
            </button>
            <Link
              href="/snan-calendar"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[42px] w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium text-sacred-ivory hover:bg-[var(--glass-surface-subtle)]"
            >
              <span>{t("snanDatesLink")}</span>
              <span aria-hidden="true">→</span>
            </Link>
            <Link
              href="/pilgrim-guide"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[42px] w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium text-sacred-ivory hover:bg-[var(--glass-surface-subtle)]"
            >
              <span>{t("helplineLink")}</span>
              <span aria-hidden="true">→</span>
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
