"use client";

import dynamic from "next/dynamic";
import { useCapability } from "@/lib/capability/CapabilityProvider";
import { useDiyaOffering } from "@/lib/scene/DiyaOfferingContext";
import { useGhatFocus } from "@/lib/scene/GhatFocusContext";
import { useHudUi } from "@/lib/scene/HudUiContext";
import {
  buildLiteBackdropGradient,
  sampleAtmosphereAtPhase,
} from "@/lib/scene/lightingPresets";
import type { HdriPresetKey } from "@/lib/scene/hdriEnvironment";
import { useTimeOfDay } from "@/lib/scene/TimeOfDayContext";
import type { OptionalModelKey } from "./architecturalLandmarks";
import { OfferedDiyaOverlay } from "./OfferedDiyaOverlay";
import type { BackdropLayerId } from "./proceduralBackdropTextures";

const DynamicGodavari3DScene = dynamic(
  () =>
    import("./Godavari3DScene").then((mod) => ({
      default: mod.Godavari3DScene,
    })),
  { ssr: false }
);

interface Godavari3DBackdropProps {
  availableLayers?: readonly BackdropLayerId[];
  availableHdris?: readonly HdriPresetKey[];
  availableModels?: readonly OptionalModelKey[];
}

export function Godavari3DBackdrop({
  availableLayers = [],
  availableHdris = [],
  availableModels = [],
}: Godavari3DBackdropProps) {
  const { activeTier, effectiveReducedMotion } = useCapability();
  const { litePhase } = useTimeOfDay();
  const { commandSheetOpen, menuDrawerOpen } = useHudUi();
  const { mode: focusMode } = useGhatFocus();
  const { isModalOpen: isDiyaModalOpen } = useDiyaOffering();

  const isLite = effectiveReducedMotion || activeTier === "lite";
  const shouldRecedeViewport =
    commandSheetOpen ||
    menuDrawerOpen ||
    focusMode === "FOCUS_MODE" ||
    isDiyaModalOpen;

  if (isLite) {
    const sample = sampleAtmosphereAtPhase(litePhase);
    const gradient = buildLiteBackdropGradient(sample);
    const isNight = sample.nightFactor > 0.45;
    const hasBrahmagiri = availableLayers.includes("brahmagiri-far");

    return (
      <div
        className="spatial-stage-viewport pointer-events-none fixed inset-0 z-0 overflow-hidden"
        data-spatial-recede={shouldRecedeViewport ? "true" : "false"}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden transition-all duration-1000"
          style={{ background: gradient }}
        >
          {/* Radiant morning solar halo in daylight OR nocturnal starfield during Maha Aarti */}
          {!isNight ? (
            <div
              className="absolute inset-0 transition-opacity duration-1000"
              style={{
                background:
                  "radial-gradient(circle at 68% 34%, rgba(255, 244, 212, 0.72) 0%, rgba(255, 212, 138, 0.25) 28%, transparent 62%)",
              }}
            />
          ) : (
            <div
              className="absolute inset-0 transition-opacity duration-1000"
              style={{
                opacity: sample.nightFactor * 0.68,
                backgroundImage:
                  "radial-gradient(1px 1px at 18% 16%, rgba(243,235,221,0.8), transparent), radial-gradient(1.5px 1.5px at 34% 22%, rgba(245,181,68,0.65), transparent), radial-gradient(1px 1px at 56% 12%, rgba(243,235,221,0.75), transparent), radial-gradient(1.5px 1.5px at 78% 18%, rgba(243,235,221,0.85), transparent)",
              }}
            />
          )}

          {/* Sculpted sunlit Sahyadri & Brahmagiri mountain silhouette (no harsh dark slab) */}
          {hasBrahmagiri && (
            <div
              className="absolute inset-x-0 bottom-[28vh] h-[34vh] transition-opacity duration-1000"
              style={{
                opacity: isNight ? 0.35 : 0.22,
                backgroundImage: "url(/assets/layers/brahmagiri-far.webp)",
                backgroundSize: "cover",
                backgroundPosition: "center bottom",
                backgroundRepeat: "no-repeat",
                filter: isNight
                  ? "brightness(0.55) saturate(0.7)"
                  : "brightness(1.25) sepia(0.18) saturate(0.75)",
              }}
            />
          )}

          {/* Clean sandstone riverfront temple & ghat silhouette */}
          <svg
            viewBox="0 0 1200 200"
            preserveAspectRatio="none"
            className="absolute inset-x-0 bottom-[22vh] h-[20vh] w-full transition-colors duration-700"
          >
            <path
              d="M0 200 L0 138 L95 138 L120 108 L138 66 L156 108 L195 138 L310 138 L345 96 L362 64 L379 96 L420 138 L560 138 L585 88 L608 42 L631 88 L660 138 L820 138 L848 102 L876 138 L1010 138 L1042 94 L1060 58 L1078 94 L1120 138 L1200 138 L1200 200 Z"
              fill={isNight ? "#151220" : "#C6A882"}
              opacity={isNight ? 0.72 : 0.44}
            />
          </svg>

          {/* Sunlit river shimmer band */}
          <div
            className="absolute inset-x-0 bottom-0 h-1/2 transition-opacity duration-1000"
            style={{
              opacity: isNight ? 0.55 : 0.65,
              background: isNight
                ? "radial-gradient(ellipse at 50% 62%, rgba(245, 181, 68, 0.24) 0%, rgba(255, 138, 43, 0.08) 42%, transparent 75%)"
                : "linear-gradient(180deg, rgba(106,183,209,0.28) 0%, rgba(27,107,130,0.45) 100%)",
            }}
          />
        </div>
        <OfferedDiyaOverlay />
      </div>
    );
  }

  return (
    <div
      className="spatial-stage-viewport pointer-events-none fixed inset-0 z-0"
      data-spatial-recede={shouldRecedeViewport ? "true" : "false"}
    >
      <DynamicGodavari3DScene
        availableLayers={availableLayers}
        availableHdris={availableHdris}
        availableModels={availableModels}
      />
      <OfferedDiyaOverlay />
    </div>
  );
}
