import { useTranslations } from "next-intl";
import { Link } from "@/lib/i18n/navigation";

export default function LocaleNotFound() {
  const t = useTranslations("snanCalendar");

  return (
    <div className="flex min-h-[70svh] flex-col items-center justify-center bg-river-night px-4 pt-28 pb-20 text-center">
      <p className="font-mono text-xs tracking-[0.25em] text-diya-gold uppercase">
        404
      </p>
      <h1 className="mt-3 font-display-editorial text-4xl font-semibold text-sacred-ivory sm:text-5xl">
        SIMHASTHA KUMBH 2027
      </h1>
      <p className="mt-3 max-w-md text-sm text-muted-ash">
        The requested route could not be found in this Phase 1 cultural preview.
      </p>
      <Link
        href="/"
        className="liquid-glass-pill-active mt-8 rounded-full px-6 py-2.5 text-sm font-semibold transition-transform active:scale-95"
      >
        {t("backHome")}
      </Link>
    </div>
  );
}
