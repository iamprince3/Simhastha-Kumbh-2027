import { useTranslations } from "next-intl";
import { Link } from "@/lib/i18n/navigation";
import { LanguageSwitcher } from "./LanguageSwitcher";

export function SiteFooter() {
  const tFooter = useTranslations("footer");
  const tNav = useTranslations("nav");

  return (
    <footer className="liquid-glass-surface relative z-10 border-x-0 border-b-0 pb-12 text-sacred-ivory">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid gap-10 lg:grid-cols-12">
          {/* Identity & Disclaimer */}
          <div className="lg:col-span-6">
            <p className="font-display-editorial text-2xl font-semibold tracking-[0.1em] text-sacred-ivory">
              {tFooter("identity")}
            </p>
            <p className="mt-2 text-sm text-muted-ash">{tFooter("subtitle")}</p>

            <div className="mt-6 rounded-2xl border border-diya-gold/25 bg-[var(--glass-surface-subtle)] p-4">
              <p className="text-xs font-semibold tracking-[0.12em] text-diya-gold uppercase">
                {tFooter("disclaimerTitle")}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-muted-ash">
                {tFooter("disclaimer")}
              </p>
            </div>
          </div>

          {/* Navigation Links */}
          <div className="lg:col-span-3">
            <h2 className="text-xs font-semibold tracking-[0.16em] text-muted-ash uppercase">
              {tFooter("navigationTitle")}
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link
                  href="/"
                  className="text-sacred-ivory/85 transition-colors hover:text-diya-gold"
                >
                  {tNav("home")}
                </Link>
              </li>
              <li>
                <Link
                  href="/#sacred-story"
                  className="text-sacred-ivory/85 transition-colors hover:text-diya-gold"
                >
                  {tNav("sacredStory")}
                </Link>
              </li>
              <li>
                <Link
                  href="/#sacred-journey"
                  className="text-sacred-ivory/85 transition-colors hover:text-diya-gold"
                >
                  {tNav("tour3dLink")}
                </Link>
              </li>
              <li>
                <Link
                  href="/snan-calendar"
                  className="text-sacred-ivory/85 transition-colors hover:text-diya-gold"
                >
                  {tNav("snanCalendar")}
                </Link>
              </li>
              <li>
                <Link
                  href="/pilgrim-guide"
                  className="text-sacred-ivory/85 transition-colors hover:text-diya-gold"
                >
                  {tNav("pilgrimGuide")}
                </Link>
              </li>
            </ul>
          </div>

          {/* Locale Switcher */}
          <div className="lg:col-span-3">
            <h2 className="text-xs font-semibold tracking-[0.16em] text-muted-ash uppercase">
              {tFooter("languageTitle")}
            </h2>
            <div className="mt-4">
              <LanguageSwitcher />
            </div>
            <p className="mt-6 text-xs tracking-wide text-muted-ash/80">
              {tFooter("phaseTag")}
            </p>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-[var(--hairline)] pt-6 text-xs text-muted-ash sm:flex-row sm:items-center">
          <span>{tNav("regionTag")}</span>
          <span>{tFooter("phaseTag")}</span>
        </div>
      </div>
    </footer>
  );
}
