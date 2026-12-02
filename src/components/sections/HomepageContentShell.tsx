"use client";

import React from "react";
import { useGhatFocus } from "@/lib/scene/GhatFocusContext";
import { useTransitRoute } from "@/lib/scene/TransitRouteContext";
import { useCrowdTwin } from "@/lib/sim/CrowdTwinContext";

export function HomepageContentShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const { mode } = useGhatFocus();
  const { activeRoute } = useTransitRoute();
  const { twinOverlayEnabled } = useCrowdTwin();

  const isFocused = mode === "FOCUS_MODE";
  const is3DStageActive =
    isFocused || activeRoute !== "none" || twinOverlayEnabled;

  return (
    <div
      aria-hidden={is3DStageActive}
      className={`transition-opacity duration-500 ${
        is3DStageActive ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      {children}
    </div>
  );
}
