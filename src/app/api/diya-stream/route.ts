import { NextRequest, NextResponse } from "next/server";
import {
  LiveDiyaEventSchema,
  PublishDiyaPayloadSchema,
  sanitizeAndModerateWish,
  type LiveDiyaEvent,
} from "@/lib/realtime/diyaModeration";

export const dynamic = "force-dynamic";

const RING_MAX = 20;
const TTL_MS = 60_000;
const RATE_LIMIT_MS = 4_000;
const HEARTBEAT_MS = 20_000;

interface StoredDiyaEntry {
  event: LiveDiyaEvent;
  timestampMs: number;
}

const ringBuffer: StoredDiyaEntry[] = [];
const clientLastPostMs = new Map<string, number>();
const subscribers = new Set<ReadableStreamDefaultController<Uint8Array>>();
const encoder = new TextEncoder();

function pruneExpired(nowMs: number) {
  while (ringBuffer.length > 0 && nowMs - ringBuffer[0].timestampMs > TTL_MS) {
    ringBuffer.shift();
  }
  if (ringBuffer.length > RING_MAX) {
    ringBuffer.splice(0, ringBuffer.length - RING_MAX);
  }
  if (clientLastPostMs.size > 500) {
    for (const [cid, ts] of clientLastPostMs.entries()) {
      if (nowMs - ts > TTL_MS) {
        clientLastPostMs.delete(cid);
      }
    }
  }
}

function encodeSseEvent(data: LiveDiyaEvent): Uint8Array {
  return encoder.encode(`event: diya\ndata: ${JSON.stringify(data)}\n\n`);
}

function broadcastEvent(event: LiveDiyaEvent) {
  const chunk = encodeSseEvent(event);
  for (const ctrl of subscribers) {
    try {
      ctrl.enqueue(chunk);
    } catch {
      subscribers.delete(ctrl);
    }
  }
}

async function forwardToOptionalSupabase(event: LiveDiyaEvent) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return;

  try {
    await fetch(`${url.replace(/\/$/, "")}/realtime/v1/api/broadcast`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
      },
      body: JSON.stringify({
        messages: [
          {
            topic: "realtime:simhastha-diyas",
            event: "diya",
            payload: event,
          },
        ],
      }),
    });
  } catch {
    // Non-blocking optional bridge
  }
}

export async function GET(request: NextRequest) {
  const nowMs = Date.now();
  pruneExpired(nowMs);

  let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  let ctrlRef: ReadableStreamDefaultController<Uint8Array> | null = null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      ctrlRef = controller;
      subscribers.add(controller);

      // Replay unexpired recent offerings cleanly
      for (const item of ringBuffer) {
        try {
          controller.enqueue(
            encodeSseEvent({
              ...item.event,
              replay: true,
            })
          );
        } catch {
          break;
        }
      }

      heartbeatTimer = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": ping\n\n"));
        } catch {
          if (heartbeatTimer) clearInterval(heartbeatTimer);
          subscribers.delete(controller);
        }
      }, HEARTBEAT_MS);
    },
    cancel() {
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      if (ctrlRef) subscribers.delete(ctrlRef);
    },
  });

  request.signal.addEventListener("abort", () => {
    if (heartbeatTimer) clearInterval(heartbeatTimer);
    if (ctrlRef) subscribers.delete(ctrlRef);
    try {
      ctrlRef?.close();
    } catch {
      // Ignore already closed stream
    }
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

export async function POST(request: NextRequest) {
  try {
    const raw = await request.json();
    const parsed = PublishDiyaPayloadSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid diya offering payload" },
        { status: 400 }
      );
    }

    const { clientId, wish, ghatZone, locale } = parsed.data;
    const nowMs = Date.now();
    pruneExpired(nowMs);

    const prevPost = clientLastPostMs.get(clientId);
    if (prevPost !== undefined && nowMs - prevPost < RATE_LIMIT_MS) {
      return NextResponse.json(
        {
          error: "Rate limited: please wait before floating another diya",
          retryAfterMs: RATE_LIMIT_MS - (nowMs - prevPost),
        },
        { status: 429 }
      );
    }
    clientLastPostMs.set(clientId, nowMs);

    const moderation = sanitizeAndModerateWish(wish);

    const event = LiveDiyaEventSchema.parse({
      id: `live-${nowMs}-${Math.random().toString(36).slice(2, 8)}`,
      clientId,
      wish: moderation.wish,
      ghatZone,
      locale,
      createdAt: new Date(nowMs).toISOString(),
      replay: false,
    });

    ringBuffer.push({ event, timestampMs: nowMs });
    if (ringBuffer.length > RING_MAX) {
      ringBuffer.shift();
    }

    broadcastEvent(event);
    void forwardToOptionalSupabase(event);

    return NextResponse.json({
      ok: true,
      id: event.id,
      sanitizedWish: event.wish ?? null,
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to publish diya offering" },
      { status: 400 }
    );
  }
}
