"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useCapability } from "@/lib/capability/CapabilityProvider";
import { useGhatFocus } from "@/lib/scene/GhatFocusContext";
import { useTimeOfDay } from "@/lib/scene/TimeOfDayContext";
import {
  sampleAudioWeightsAtPhase,
  SoundscapeEngine,
  type AudioMixWeights,
  type UiClickVariant,
} from "./SoundscapeEngine";

const AUDIO_VOLUME_STORAGE_KEY = "simhastha2027_audio_volume";
const SPATIAL_AUDIO_STORAGE_KEY = "simhastha2027_spatial_audio";

interface AudioContextValue {
  isPlaying: boolean;
  explicitlyMuted: boolean;
  spatialEnabled: boolean;
  volume: number;
  activeWeights: AudioMixWeights;
  togglePlay: () => void;
  setVolume: (next: number) => void;
  setSpatialEnabled: (enabled: boolean) => void;
  playDiyaOfferingCue: () => void;
  playWaterDropletCue: () => void;
  playRemoteDiyaCue: () => void;
  playUiClickCue: (variant?: UiClickVariant) => void;
  updateListenerTransform: (
    px: number,
    py: number,
    pz: number,
    fx: number,
    fy: number,
    fz: number,
    ux: number,
    uy: number,
    uz: number
  ) => void;
  resetListenerToNeutral: () => void;
}

const AudioProviderContext = createContext<AudioContextValue>({
  isPlaying: false,
  explicitlyMuted: false,
  spatialEnabled: true,
  volume: 0.65,
  activeWeights: sampleAudioWeightsAtPhase(0.08),
  togglePlay: () => {},
  setVolume: () => {},
  setSpatialEnabled: () => {},
  playDiyaOfferingCue: () => {},
  playWaterDropletCue: () => {},
  playRemoteDiyaCue: () => {},
  playUiClickCue: () => {},
  updateListenerTransform: () => {},
  resetListenerToNeutral: () => {},
});

export function useAudioSoundscape(): AudioContextValue {
  return useContext(AudioProviderContext);
}

export function AudioContextProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { activeTier, effectiveReducedMotion } = useCapability();
  const { subscribeLivePhase, livePhaseRef } = useTimeOfDay();
  const { focusedGhatId } = useGhatFocus();

  const [isPlaying, setIsPlaying] = useState(false);
  const [explicitlyMuted, setExplicitlyMuted] = useState(false);
  const [spatialEnabled, setSpatialEnabledState] = useState(true);
  const [volume, setVolumeState] = useState(0.65);
  const [activeWeights, setActiveWeights] = useState<AudioMixWeights>(() =>
    sampleAudioWeightsAtPhase(0.08)
  );

  const engineRef = useRef<SoundscapeEngine | null>(null);
  const isPlayingRef = useRef(false);
  const explicitlyMutedRef = useRef(false);
  const spatialEnabledRef = useRef(true);
  const volumeRef = useRef(0.65);
  const prevFocusedRef = useRef(focusedGhatId);

  const isWebGLActive = !effectiveReducedMotion && activeTier !== "lite";

  const getOrCreateEngine = useCallback(() => {
    if (!engineRef.current) {
      engineRef.current = new SoundscapeEngine();
      engineRef.current.setVolume(volumeRef.current);
      engineRef.current.setPhase(livePhaseRef.current);
      engineRef.current.setFocusedGhat(focusedGhatId);
      engineRef.current.setSpatialEnabled(
        spatialEnabledRef.current && isWebGLActive
      );
    }
    return engineRef.current;
  }, [livePhaseRef, focusedGhatId, isWebGLActive]);

  // Restore saved preferences safely on client without SSR hydration mismatch
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const savedVol = window.localStorage.getItem(AUDIO_VOLUME_STORAGE_KEY);
      if (savedVol !== null) {
        const parsed = parseFloat(savedVol);
        if (Number.isFinite(parsed)) {
          const clamped = Math.max(0, Math.min(1, parsed));
          volumeRef.current = clamped;
          window.requestAnimationFrame(() => setVolumeState(clamped));
        }
      }
      const savedSpatial = window.localStorage.getItem(SPATIAL_AUDIO_STORAGE_KEY);
      if (savedSpatial === "false" || savedSpatial === "true") {
        const flag = savedSpatial === "true";
        spatialEnabledRef.current = flag;
        window.requestAnimationFrame(() => setSpatialEnabledState(flag));
      }
    } catch {
      // Ignore storage failures
    }
  }, []);

  // Automatically bypass spatial 3D panning in Lite mode cleanly
  useEffect(() => {
    engineRef.current?.setSpatialEnabled(spatialEnabled && isWebGLActive);
  }, [spatialEnabled, isWebGLActive]);

  useEffect(() => {
    let lastUiUpdate = 0;
    return subscribeLivePhase((phase) => {
      engineRef.current?.setPhase(phase);
      const now = performance.now();
      if (now - lastUiUpdate > 160) {
        lastUiUpdate = now;
        setActiveWeights(sampleAudioWeightsAtPhase(phase));
      }
    });
  }, [subscribeLivePhase]);

  useEffect(() => {
    engineRef.current?.setFocusedGhat(focusedGhatId);
    if (
      focusedGhatId &&
      focusedGhatId !== prevFocusedRef.current &&
      isPlayingRef.current
    ) {
      engineRef.current?.playGhatFocusCue(focusedGhatId);
    }
    prevFocusedRef.current = focusedGhatId;
  }, [focusedGhatId]);

  useEffect(() => {
    const onVisChange = () => {
      engineRef.current?.setDocumentHidden(document.hidden);
    };
    document.addEventListener("visibilitychange", onVisChange);
    return () => document.removeEventListener("visibilitychange", onVisChange);
  }, []);

  const togglePlay = useCallback(() => {
    const engine = getOrCreateEngine();
    if (isPlayingRef.current) {
      isPlayingRef.current = false;
      explicitlyMutedRef.current = true;
      setIsPlaying(false);
      setExplicitlyMuted(true);
      engine.mute();
    } else {
      isPlayingRef.current = true;
      explicitlyMutedRef.current = false;
      setIsPlaying(true);
      setExplicitlyMuted(false);
      engine.setPhase(livePhaseRef.current);
      engine.setFocusedGhat(focusedGhatId);
      engine.setVolume(volumeRef.current);
      engine.setSpatialEnabled(spatialEnabledRef.current && isWebGLActive);
      void engine.start();
    }
  }, [getOrCreateEngine, livePhaseRef, focusedGhatId, isWebGLActive]);

  const setVolume = useCallback((next: number) => {
    const clamped = Math.max(0, Math.min(1, next));
    volumeRef.current = clamped;
    setVolumeState(clamped);
    engineRef.current?.setVolume(clamped);
    try {
      window.localStorage.setItem(AUDIO_VOLUME_STORAGE_KEY, String(clamped));
    } catch {
      // Ignore storage failures
    }
  }, []);

  const setSpatialEnabled = useCallback(
    (enabled: boolean) => {
      spatialEnabledRef.current = enabled;
      setSpatialEnabledState(enabled);
      engineRef.current?.setSpatialEnabled(enabled && isWebGLActive);
      try {
        window.localStorage.setItem(SPATIAL_AUDIO_STORAGE_KEY, String(enabled));
      } catch {
        // Ignore storage failures
      }
    },
    [isWebGLActive]
  );

  const playDiyaOfferingCue = useCallback(() => {
    if (explicitlyMutedRef.current && !isPlayingRef.current) return;
    const engine = getOrCreateEngine();
    const cueVol = isPlayingRef.current
      ? volumeRef.current
      : Math.min(0.48, volumeRef.current * 0.72);
    void engine.playDiyaOfferingCue(cueVol);
  }, [getOrCreateEngine]);

  const playWaterDropletCue = useCallback(() => {
    engineRef.current?.playWaterDropletCue();
  }, []);

  const playRemoteDiyaCue = useCallback(() => {
    engineRef.current?.playRemoteDiyaCue();
  }, []);

  const playUiClickCue = useCallback(
    (variant: UiClickVariant = "soft") => {
      if (explicitlyMutedRef.current) return;
      const engine = getOrCreateEngine();
      const clickVol = isPlayingRef.current
        ? Math.min(0.65, volumeRef.current)
        : Math.min(0.45, volumeRef.current * 0.68);
      engine.playUiClickCue(variant, clickVol);
    },
    [getOrCreateEngine]
  );

  // Subtle global acoustic click feedback on interactive buttons, tabs, and nav links
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 || explicitlyMutedRef.current) return;
      const target = e.target as HTMLElement | null;
      const interactive = target?.closest(
        'button, a[href], [role="button"], [role="tab"]'
      ) as HTMLElement | null;
      if (!interactive) return;
      if (
        interactive.hasAttribute("disabled") ||
        interactive.getAttribute("aria-disabled") === "true" ||
        interactive.dataset.audioSilent === "true"
      ) {
        return;
      }

      const explicitVariant = interactive.dataset.audioCue as
        | UiClickVariant
        | undefined;
      let variant: UiClickVariant = explicitVariant ?? "soft";
      if (!explicitVariant) {
        if (interactive.closest("header, nav")) {
          variant = "nav";
        } else if (
          interactive.className.includes("from-amber") ||
          interactive.className.includes("bg-saffron")
        ) {
          variant = "primary";
        }
      }
      playUiClickCue(variant);
    };

    document.addEventListener("pointerdown", onPointerDown, { capture: true });
    return () =>
      document.removeEventListener("pointerdown", onPointerDown, {
        capture: true,
      });
  }, [playUiClickCue]);

  const updateListenerTransform = useCallback(
    (
      px: number,
      py: number,
      pz: number,
      fx: number,
      fy: number,
      fz: number,
      ux: number,
      uy: number,
      uz: number
    ) => {
      engineRef.current?.updateListenerTransform(
        px,
        py,
        pz,
        fx,
        fy,
        fz,
        ux,
        uy,
        uz
      );
    },
    []
  );

  const resetListenerToNeutral = useCallback(() => {
    engineRef.current?.resetListenerToNeutral();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === "m" || e.key === "M") {
        togglePlay();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [togglePlay]);

  useEffect(() => {
    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  const value = useMemo<AudioContextValue>(
    () => ({
      isPlaying,
      explicitlyMuted,
      spatialEnabled,
      volume,
      activeWeights,
      togglePlay,
      setVolume,
      setSpatialEnabled,
      playDiyaOfferingCue,
      playWaterDropletCue,
      playRemoteDiyaCue,
      playUiClickCue,
      updateListenerTransform,
      resetListenerToNeutral,
    }),
    [
      isPlaying,
      explicitlyMuted,
      spatialEnabled,
      volume,
      activeWeights,
      togglePlay,
      setVolume,
      setSpatialEnabled,
      playDiyaOfferingCue,
      playWaterDropletCue,
      playRemoteDiyaCue,
      playUiClickCue,
      updateListenerTransform,
      resetListenerToNeutral,
    ]
  );

  return (
    <AudioProviderContext.Provider value={value}>
      {children}
    </AudioProviderContext.Provider>
  );
}
