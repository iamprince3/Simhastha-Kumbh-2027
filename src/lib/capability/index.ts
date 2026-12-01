export type DeviceTier = "high" | "medium" | "low";

export interface MotionCapability {
  prefersReducedMotion: boolean;
  tier: DeviceTier;
  allowLenis: boolean;
  allowPinnedScroll: boolean;
  maxDpr: number;
  particleCount: number;
}

interface NavigatorWithHints extends Navigator {
  deviceMemory?: number;
  connection?: {
    saveData?: boolean;
    effectiveType?: string;
  };
}

export function detectMotionCapability(): MotionCapability {
  if (typeof window === "undefined") {
    return {
      prefersReducedMotion: false,
      tier: "medium",
      allowLenis: false,
      allowPinnedScroll: false,
      maxDpr: 1.5,
      particleCount: 28,
    };
  }

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  const nav = navigator as NavigatorWithHints;
  const cores = typeof nav.hardwareConcurrency === "number" ? nav.hardwareConcurrency : 4;
  const memory = typeof nav.deviceMemory === "number" ? nav.deviceMemory : 4;
  const saveData = Boolean(nav.connection?.saveData);
  const slowNet =
    nav.connection?.effectiveType === "slow-2g" ||
    nav.connection?.effectiveType === "2g";

  let tier: DeviceTier = "high";
  if (saveData || slowNet || cores <= 2 || memory <= 2) {
    tier = "low";
  } else if (cores <= 4 || memory <= 4) {
    tier = "medium";
  }

  const isDesktop = window.matchMedia("(min-width: 1024px)").matches;
  const allowLenis = !prefersReducedMotion && tier !== "low";
  const allowPinnedScroll = !prefersReducedMotion && isDesktop && tier !== "low";

  return {
    prefersReducedMotion,
    tier,
    allowLenis,
    allowPinnedScroll,
    maxDpr: tier === "low" || prefersReducedMotion ? 1 : 1.5,
    particleCount: prefersReducedMotion ? 12 : tier === "low" ? 16 : tier === "medium" ? 28 : 42,
  };
}
