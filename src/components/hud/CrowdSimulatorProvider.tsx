"use client";

import React, { createContext, useContext, useMemo, useState } from "react";
import type { CrowdMockDataset, GhatPlace } from "@/lib/data/schemas";
import {
  runCrowdSimulation,
  type SimulationPreset,
  type SimulationResult,
  type SimulatedZoneStatus,
} from "@/lib/sim/crowdSimulator";

interface CrowdSimulatorContextValue {
  preset: SimulationPreset;
  setPreset: (preset: SimulationPreset) => void;
  simulation: SimulationResult;
  getZoneStatus: (placeId: string) => SimulatedZoneStatus | undefined;
  disclaimer: CrowdMockDataset["disclaimer"];
}

const CrowdSimulatorContext = createContext<CrowdSimulatorContextValue | null>(
  null
);

export function useCrowdSimulator(): CrowdSimulatorContextValue {
  const ctx = useContext(CrowdSimulatorContext);
  if (!ctx) {
    throw new Error(
      "useCrowdSimulator must be used inside CrowdSimulatorProvider"
    );
  }
  return ctx;
}

export function CrowdSimulatorProvider({
  crowdMock,
  places,
  children,
}: {
  crowdMock: CrowdMockDataset;
  places: GhatPlace[];
  children: React.ReactNode;
}) {
  const [preset, setPreset] = useState<SimulationPreset>("normal");

  const simulation = useMemo(
    () => runCrowdSimulation(preset, crowdMock, places),
    [preset, crowdMock, places]
  );

  const value = useMemo<CrowdSimulatorContextValue>(() => {
    const map = new Map(simulation.zones.map((z) => [z.placeId, z]));
    return {
      preset,
      setPreset,
      simulation,
      getZoneStatus: (placeId: string) => map.get(placeId),
      disclaimer: crowdMock.disclaimer,
    };
  }, [preset, simulation, crowdMock.disclaimer]);

  return (
    <CrowdSimulatorContext.Provider value={value}>
      {children}
    </CrowdSimulatorContext.Provider>
  );
}
