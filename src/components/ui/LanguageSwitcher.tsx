"use client";

import { useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/lib/i18n/navigation";
import { LOCALES, type AppLocale } from "@/lib/i18n/routing";

const COMPACT_LABELS: Record<AppLocale, string> = {
  en: "EN",
  hi: "HI",
  mr: "MR",
};

const NATIVE_LABELS: Record<AppLocale, string> = {
  en: "EN",
  hi: "हिंदी",
  mr: "मराठी",
};

interface LanguageSwitcherProps {
  compact?: boolean;
  onSelect?: () => void;
}

export function LanguageSwitcher({
  compact = false,
  onSelect,
}: LanguageSwitcherProps) {
  const locale = useLocale() as AppLocale;
  const pathname = usePathname();
  const router = useRouter();
  const t = useTranslations("nav");
  const [isPending, startTransition] = useTransition();

  const handleSwitch = (nextLocale: AppLocale) => {
    if (nextLocale === locale) {
      onSelect?.();
      return;
    }
    startTransition(() => {
      router.replace(pathname, { locale: nextLocale });
    });
    onSelect?.();
  };

  return (
    <div
      role="group"
      aria-label={t("languageLabel")}
      className={`inline-flex items-center gap-0.5 ${
        isPending ? "opacity-70 transition-opacity" : ""
      }`}
    >
      {LOCALES.map((loc, idx) => {
        const active = loc === locale;
        return (
          <span key={loc} className="inline-flex items-center">
            <button
              type="button"
              onClick={() => handleSwitch(loc)}
              aria-pressed={active}
              lang={loc}
              className={`min-h-[34px] cursor-pointer rounded-full px-2 py-1 text-[11px] font-semibold tracking-wider transition-[color,background-color,transform] duration-150 active:scale-95 ${
                active
                  ? "bg-diya-gold/18 text-diya-gold"
                  : "text-muted-ash hover:text-sacred-ivory"
              }`}
            >
              {compact ? COMPACT_LABELS[loc] : NATIVE_LABELS[loc]}
            </button>
            {idx < LOCALES.length - 1 && (
              <span
                aria-hidden="true"
                className="mx-0.5 h-2.5 w-px bg-[var(--hairline)]"
              />
            )}
          </span>
        );
      })}
    </div>
  );
}
