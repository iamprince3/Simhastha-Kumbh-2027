import { useTranslations } from "next-intl";
import type { VerificationStatus } from "@/lib/data/schemas";

interface VerificationBadgeProps {
  status: VerificationStatus;
  className?: string;
}

const STATUS_DOT_STYLES: Record<VerificationStatus, string> = {
  unverified_placeholder: "bg-diya-ember",
  tentative: "bg-diya-gold",
  official: "bg-emerald-600",
};

const STATUS_RING_STYLES: Record<VerificationStatus, string> = {
  unverified_placeholder:
    "border-diya-ember/35 bg-diya-ember/10 text-sacred-ivory",
  tentative: "border-diya-gold/30 bg-diya-gold/10 text-sacred-ivory",
  official: "border-emerald-600/35 bg-emerald-600/12 text-sacred-ivory",
};

export function VerificationBadge({
  status,
  className = "",
}: VerificationBadgeProps) {
  const t = useTranslations("status");

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide ${STATUS_RING_STYLES[status]} ${className}`}
    >
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT_STYLES[status]}`}
      />
      <span>{t(status)}</span>
    </span>
  );
}
