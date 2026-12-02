"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  LiveDiyaEventSchema,
  sanitizeAndModerateWish,
  type DiyaGhatZone,
  type LiveDiyaEvent,
} from "./diyaModeration";
import type { AppLocale } from "@/lib/i18n/routing";

export type StreamConnectionStatus = "connected" | "reconnecting" | "offline";

const BROADCAST_CHANNEL_NAME = "simhastha-live-diyas";

function generateTabUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function useMultiplayerDiyaStream(
  enabled: boolean,
  onRemoteDiya: (event: LiveDiyaEvent) => void
) {
  const [connectionStatus, setConnectionStatus] =
    useState<StreamConnectionStatus>("offline");
  const [rateLimitedNotice, setRateLimitedNotice] = useState(false);

  const clientIdRef = useRef<string>("");
  const seenIdsRef = useRef<Set<string>>(new Set());
  const channelRef = useRef<BroadcastChannel | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const onRemoteDiyaRef = useRef(onRemoteDiya);

  useEffect(() => {
    onRemoteDiyaRef.current = onRemoteDiya;
  }, [onRemoteDiya]);

  const handleIncoming = useCallback((raw: unknown) => {
    const parsed = LiveDiyaEventSchema.safeParse(raw);
    if (!parsed.success) return;
    const evt = parsed.data;

    // Filter out own tab's echo cleanly (already spawned immediately locally)
    if (evt.clientId === clientIdRef.current) return;
    if (seenIdsRef.current.has(evt.id)) return;

    seenIdsRef.current.add(evt.id);
    if (seenIdsRef.current.size > 100) {
      const first = seenIdsRef.current.values().next().value;
      if (first) seenIdsRef.current.delete(first);
    }

    onRemoteDiyaRef.current(evt);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    if (!clientIdRef.current) {
      const existing = window.sessionStorage.getItem("simhastha2027_tab_cid");
      const cid = existing || generateTabUuid();
      clientIdRef.current = cid;
      try {
        window.sessionStorage.setItem("simhastha2027_tab_cid", cid);
      } catch {
        // ignore storage error
      }
    }

    // 1. Instant local BroadcastChannel sync for side-by-side multi-tab experience
    let bc: BroadcastChannel | null = null;
    if ("BroadcastChannel" in window) {
      try {
        bc = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
        bc.onmessage = (msg) => {
          handleIncoming(msg.data);
        };
        channelRef.current = bc;
      } catch {
        bc = null;
      }
    }

    if (!enabled) {
      window.requestAnimationFrame(() => setConnectionStatus("offline"));
      return () => {
        bc?.close();
        channelRef.current = null;
      };
    }

    // 2. Resilient SSE subscription with exponential backoff (pauses while tab hidden)
    let cancelled = false;
    let backoffMs = 2000;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const closeSse = () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
    };

    const connectSse = () => {
      if (cancelled || document.hidden) return;
      closeSse();

      try {
        const es = new EventSource("/api/diya-stream");
        eventSourceRef.current = es;

        es.onopen = () => {
          if (cancelled) return;
          backoffMs = 2000;
          setConnectionStatus("connected");
        };

        es.addEventListener("diya", (e) => {
          try {
            handleIncoming(JSON.parse((e as MessageEvent).data));
          } catch {
            // Ignore malformed JSON chunk
          }
        });

        es.onerror = () => {
          closeSse();
          if (cancelled) return;
          setConnectionStatus("reconnecting");
          if (reconnectTimer) clearTimeout(reconnectTimer);
          const wait = backoffMs;
          backoffMs = backoffMs < 5000 ? 5000 : 15000;
          reconnectTimer = setTimeout(connectSse, wait);
        };
      } catch {
        setConnectionStatus("offline");
      }
    };

    const onVisibility = () => {
      if (document.hidden) {
        closeSse();
        if (reconnectTimer) clearTimeout(reconnectTimer);
      } else {
        connectSse();
      }
    };

    if (!document.hidden) {
      connectSse();
    }
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibility);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      closeSse();
      bc?.close();
      channelRef.current = null;
    };
  }, [enabled, handleIncoming]);

  const publishLiveDiya = useCallback(
    async (params: {
      wish?: string;
      ghatZone: DiyaGhatZone;
      locale: AppLocale;
    }) => {
      const clientId = clientIdRef.current || generateTabUuid();
      clientIdRef.current = clientId;

      const moderated = sanitizeAndModerateWish(params.wish);
      const localBroadcastEvent: LiveDiyaEvent = {
        id: `bc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        clientId,
        wish: moderated.wish,
        ghatZone: params.ghatZone,
        locale: params.locale,
        createdAt: new Date().toISOString(),
      };

      // Broadcast instantaneously to sibling browser tabs via BroadcastChannel
      try {
        channelRef.current?.postMessage(localBroadcastEvent);
      } catch {
        // ignore closed channel
      }

      // Publish cleanly to server SSE stream & validate rate limits
      try {
        const res = await fetch("/api/diya-stream", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clientId,
            wish: params.wish,
            ghatZone: params.ghatZone,
            locale: params.locale,
          }),
        });
        if (res.status === 429) {
          setRateLimitedNotice(true);
          window.setTimeout(() => setRateLimitedNotice(false), 3200);
        }
      } catch {
        // Offline / static graceful degradation
      }
    },
    []
  );

  return {
    connectionStatus,
    liveStreamActive: enabled && connectionStatus === "connected",
    rateLimitedNotice,
    publishLiveDiya,
  };
}
