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
import { useLocale } from "next-intl";
import { useAudioSoundscape } from "@/lib/audio/AudioContextProvider";
import type { AppLocale } from "@/lib/i18n/routing";
import {
  sanitizeAndModerateWish,
  type DiyaGhatZone,
  type LiveDiyaEvent,
} from "@/lib/realtime/diyaModeration";
import {
  useMultiplayerDiyaStream,
  type StreamConnectionStatus,
} from "@/lib/realtime/useMultiplayerDiyaStream";
import { useGhatFocus } from "./GhatFocusContext";

export const MAX_OFFERED_DIYA_POOL = 12;
export const MAX_COMMUNITY_DIYA_POOL = 24;
export const MAX_COMMUNITY_WISH_LABELS = 3;

const PERSONAL_OFFERINGS_KEY = "simhastha2027_personal_diyas";
const SHOW_COMMUNITY_KEY = "simhastha2027_show_community_diyas";
const SHARE_WISH_KEY = "simhastha2027_share_wish_publicly";
const COOLDOWN_MS = 1500;
const MAX_STORED_OFFERINGS = 20;

export interface PersonalDiyaOffering {
  id: string;
  wish: string;
  createdAt: string;
}

type SpawnListener = (offering: PersonalDiyaOffering) => void;
type CommunitySpawnListener = (event: LiveDiyaEvent) => void;

interface OfferResult {
  accepted: boolean;
  reason?: "cooldown";
  offering?: PersonalDiyaOffering;
}

interface DiyaOfferingContextValue {
  offerings: PersonalDiyaOffering[];
  isModalOpen: boolean;
  cooldownActive: boolean;
  recentWhisper: PersonalDiyaOffering | null;
  liteRitualOffering: PersonalDiyaOffering | null;
  wishElementRefs: React.MutableRefObject<(HTMLDivElement | null)[]>;
  // Multiplayer community controls & state
  showCommunityDiyas: boolean;
  shareWishPublicly: boolean;
  connectionStatus: StreamConnectionStatus;
  liveStreamActive: boolean;
  rateLimitedNotice: boolean;
  communityToast: LiveDiyaEvent | null;
  liteCommunityDiyas: LiveDiyaEvent[];
  communityWishElementRefs: React.MutableRefObject<(HTMLDivElement | null)[]>;
  setShowCommunityDiyas: (value: boolean) => void;
  setShareWishPublicly: (value: boolean) => void;
  openModal: () => void;
  closeModal: () => void;
  offerDiya: (wish?: string) => OfferResult;
  clearOfferings: () => void;
  subscribeSpawn: (listener: SpawnListener) => () => void;
  subscribeCommunitySpawn: (listener: CommunitySpawnListener) => () => void;
}

const DiyaOfferingContext = createContext<DiyaOfferingContextValue | null>(
  null
);

export function useDiyaOffering(): DiyaOfferingContextValue {
  const ctx = useContext(DiyaOfferingContext);
  if (!ctx) {
    throw new Error("useDiyaOffering must be used inside DiyaOfferingProvider");
  }
  return ctx;
}

function parseStoredOfferings(raw: string | null): PersonalDiyaOffering[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is PersonalDiyaOffering =>
          typeof item === "object" &&
          item !== null &&
          typeof item.id === "string" &&
          typeof item.wish === "string" &&
          typeof item.createdAt === "string"
      )
      .slice(0, MAX_STORED_OFFERINGS);
  } catch {
    return [];
  }
}

export function DiyaOfferingProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = useLocale() as AppLocale;
  const { focusedGhatId } = useGhatFocus();
  const { playDiyaOfferingCue, playRemoteDiyaCue } = useAudioSoundscape();

  const [offerings, setOfferings] = useState<PersonalDiyaOffering[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [cooldownActive, setCooldownActive] = useState(false);
  const [recentWhisper, setRecentWhisper] =
    useState<PersonalDiyaOffering | null>(null);
  const [liteRitualOffering, setLiteRitualOffering] =
    useState<LiveDiyaEvent | null>(null);

  const [showCommunityDiyas, setShowCommunityDiyasState] = useState(true);
  const [shareWishPublicly, setShareWishPubliclyState] = useState(true);
  const [communityToast, setCommunityToast] = useState<LiveDiyaEvent | null>(
    null
  );
  const [liteCommunityDiyas, setLiteCommunityDiyas] = useState<LiveDiyaEvent[]>(
    []
  );

  const lastOfferAtRef = useRef<number>(0);
  const lastToastAtRef = useRef<number>(0);
  const listenersRef = useRef<Set<SpawnListener>>(new Set());
  const communityListenersRef = useRef<Set<CommunitySpawnListener>>(new Set());
  const wishElementRefs = useRef<(HTMLDivElement | null)[]>(
    Array.from({ length: MAX_OFFERED_DIYA_POOL }, () => null)
  );
  const communityWishElementRefs = useRef<(HTMLDivElement | null)[]>(
    Array.from({ length: MAX_COMMUNITY_WISH_LABELS }, () => null)
  );

  const whisperTimerRef = useRef<number | null>(null);
  const cooldownTimerRef = useRef<number | null>(null);
  const liteRitualTimerRef = useRef<number | null>(null);
  const communityToastTimerRef = useRef<number | null>(null);

  const showCommunityRef = useRef(true);

  useEffect(() => {
    showCommunityRef.current = showCommunityDiyas;
  }, [showCommunityDiyas]);

  // Hydrate personal offerings & multiplayer toggles safely on client
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const stored = window.localStorage.getItem(PERSONAL_OFFERINGS_KEY);
      const list = parseStoredOfferings(stored);
      const savedShow = window.localStorage.getItem(SHOW_COMMUNITY_KEY);
      const savedShare = window.localStorage.getItem(SHARE_WISH_KEY);
      window.requestAnimationFrame(() => {
        if (list.length > 0) setOfferings(list);
        if (savedShow === "false" || savedShow === "true") {
          const v = savedShow === "true";
          showCommunityRef.current = v;
          setShowCommunityDiyasState(v);
        }
        if (savedShare === "false" || savedShare === "true") {
          setShareWishPubliclyState(savedShare === "true");
        }
      });
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const handleRemoteDiya = useCallback(
    (evt: LiveDiyaEvent) => {
      if (!showCommunityRef.current) return;

      communityListenersRef.current.forEach((cb) => cb(evt));
      playRemoteDiyaCue();

      // Skip toast spam for replayed initial history on connect
      if (!evt.replay) {
        const now = performance.now();
        if (now - lastToastAtRef.current > 4500) {
          lastToastAtRef.current = now;
          setCommunityToast(evt);
          if (communityToastTimerRef.current !== null) {
            window.clearTimeout(communityToastTimerRef.current);
          }
          communityToastTimerRef.current = window.setTimeout(() => {
            setCommunityToast(null);
          }, 3500);
        }
      }

      setLiteCommunityDiyas((prev) => [...prev.slice(-3), evt]);
      window.setTimeout(() => {
        setLiteCommunityDiyas((prev) => prev.filter((item) => item.id !== evt.id));
      }, 6500);
    },
    [playRemoteDiyaCue]
  );

  const {
    connectionStatus,
    liveStreamActive,
    rateLimitedNotice,
    publishLiveDiya,
  } = useMultiplayerDiyaStream(showCommunityDiyas, handleRemoteDiya);

  useEffect(() => {
    return () => {
      if (whisperTimerRef.current !== null) {
        window.clearTimeout(whisperTimerRef.current);
      }
      if (cooldownTimerRef.current !== null) {
        window.clearTimeout(cooldownTimerRef.current);
      }
      if (liteRitualTimerRef.current !== null) {
        window.clearTimeout(liteRitualTimerRef.current);
      }
      if (communityToastTimerRef.current !== null) {
        window.clearTimeout(communityToastTimerRef.current);
      }
    };
  }, []);

  const setShowCommunityDiyas = useCallback((value: boolean) => {
    showCommunityRef.current = value;
    setShowCommunityDiyasState(value);
    if (!value) {
      setLiteCommunityDiyas([]);
      setCommunityToast(null);
    }
    try {
      window.localStorage.setItem(SHOW_COMMUNITY_KEY, String(value));
    } catch {
      // Ignore
    }
  }, []);

  const setShareWishPublicly = useCallback((value: boolean) => {
    setShareWishPubliclyState(value);
    try {
      window.localStorage.setItem(SHARE_WISH_KEY, String(value));
    } catch {
      // Ignore
    }
  }, []);

  const openModal = useCallback(() => {
    setIsModalOpen(true);
  }, []);

  const closeModal = useCallback(() => {
    setIsModalOpen(false);
  }, []);

  const subscribeSpawn = useCallback((listener: SpawnListener) => {
    listenersRef.current.add(listener);
    return () => {
      listenersRef.current.delete(listener);
    };
  }, []);

  const subscribeCommunitySpawn = useCallback(
    (listener: CommunitySpawnListener) => {
      communityListenersRef.current.add(listener);
      return () => {
        communityListenersRef.current.delete(listener);
      };
    },
    []
  );

  const offerDiya = useCallback(
    (rawWish?: string): OfferResult => {
      const now = performance.now();
      if (now - lastOfferAtRef.current < COOLDOWN_MS) {
        return { accepted: false, reason: "cooldown" };
      }

      lastOfferAtRef.current = now;
      setCooldownActive(true);
      if (cooldownTimerRef.current !== null) {
        window.clearTimeout(cooldownTimerRef.current);
      }
      cooldownTimerRef.current = window.setTimeout(() => {
        setCooldownActive(false);
      }, COOLDOWN_MS);

      const cleanLocal = sanitizeAndModerateWish(rawWish).wish ?? "";
      const entry: PersonalDiyaOffering = {
        id: `diya-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        wish: cleanLocal,
        createdAt: new Date().toISOString(),
      };

      setOfferings((prev) => {
        const next = [entry, ...prev].slice(0, MAX_STORED_OFFERINGS);
        try {
          window.localStorage.setItem(
            PERSONAL_OFFERINGS_KEY,
            JSON.stringify(next)
          );
        } catch {
          // Ignore storage errors
        }
        return next;
      });

      // Spawn locally right away for zero-latency personal immersion
      listenersRef.current.forEach((cb) => cb(entry));
      playDiyaOfferingCue();

      // Publish respectfully to live river SSE + BroadcastChannel stream
      const ghatZone: DiyaGhatZone =
        focusedGhatId === "kushavarta-kund"
          ? "trimbakeshwar"
          : focusedGhatId
            ? focusedGhatId
            : "river";

      void publishLiveDiya({
        wish: shareWishPublicly ? cleanLocal : undefined,
        ghatZone,
        locale,
      });

      setRecentWhisper(entry);
      if (whisperTimerRef.current !== null) {
        window.clearTimeout(whisperTimerRef.current);
      }
      whisperTimerRef.current = window.setTimeout(() => {
        setRecentWhisper(null);
      }, 4200);

      setLiteRitualOffering({
        id: entry.id,
        clientId: "00000000-0000-4000-8000-000000000000",
        wish: entry.wish || undefined,
        ghatZone,
        locale,
        createdAt: entry.createdAt,
      });
      if (liteRitualTimerRef.current !== null) {
        window.clearTimeout(liteRitualTimerRef.current);
      }
      liteRitualTimerRef.current = window.setTimeout(() => {
        setLiteRitualOffering(null);
      }, 6500);

      return { accepted: true, offering: entry };
    },
    [
      playDiyaOfferingCue,
      focusedGhatId,
      publishLiveDiya,
      shareWishPublicly,
      locale,
    ]
  );

  const clearOfferings = useCallback(() => {
    setOfferings([]);
    try {
      window.localStorage.removeItem(PERSONAL_OFFERINGS_KEY);
    } catch {
      // Ignore storage failures
    }
  }, []);

  const value = useMemo<DiyaOfferingContextValue>(
    () => ({
      offerings,
      isModalOpen,
      cooldownActive,
      recentWhisper,
      liteRitualOffering: liteRitualOffering
        ? {
            id: liteRitualOffering.id,
            wish: liteRitualOffering.wish ?? "",
            createdAt: liteRitualOffering.createdAt,
          }
        : null,
      wishElementRefs,
      showCommunityDiyas,
      shareWishPublicly,
      connectionStatus,
      liveStreamActive,
      rateLimitedNotice,
      communityToast,
      liteCommunityDiyas,
      communityWishElementRefs,
      setShowCommunityDiyas,
      setShareWishPublicly,
      openModal,
      closeModal,
      offerDiya,
      clearOfferings,
      subscribeSpawn,
      subscribeCommunitySpawn,
    }),
    [
      offerings,
      isModalOpen,
      cooldownActive,
      recentWhisper,
      liteRitualOffering,
      showCommunityDiyas,
      shareWishPublicly,
      connectionStatus,
      liveStreamActive,
      rateLimitedNotice,
      communityToast,
      liteCommunityDiyas,
      setShowCommunityDiyas,
      setShareWishPublicly,
      openModal,
      closeModal,
      offerDiya,
      clearOfferings,
      subscribeSpawn,
      subscribeCommunitySpawn,
    ]
  );

  return (
    <DiyaOfferingContext.Provider value={value}>
      {children}
    </DiyaOfferingContext.Provider>
  );
}
