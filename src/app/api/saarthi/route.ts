import { NextRequest, NextResponse } from "next/server";
import {
  getAkhadasData,
  getGhatsData,
  getShahiSnanDatesData,
} from "@/lib/data/loaders";
import {
  SaarthiRequestSchema,
  SaarthiResponseSchema,
} from "@/lib/saarthi/actionSchema";
import { buildGroundedSaarthiResponse } from "@/lib/saarthi/groundedResponder";

export async function POST(request: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
  }
  const parsedReq = SaarthiRequestSchema.safeParse(rawBody);
    if (!parsedReq.success) {
      return NextResponse.json(
        { error: "Invalid request payload" },
        { status: 400 }
      );
    }

  const { query, locale } = parsedReq.data;
  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return NextResponse.json(buildGroundedSaarthiResponse(query, locale));
    }

    const ghats = getGhatsData().places.map((p) => ({
      id: p.id,
      name: p.name[locale],
      region: p.region,
      significance: p.significance[locale],
      status: p.status,
    }));
    const snanNotice = getShahiSnanDatesData().calendarNotice[locale];
    const akhadas = getAkhadasData().akhadas.map((a) => ({
      name: a.name[locale],
      center: a.primaryCenter,
      role: a.simhasthaRole[locale],
    }));

    const systemPrompt = `You are Kumbh Saarthi, an editorial trilingual voice & 3D concierge for the Nashik-Trimbakeshwar Simhastha Kumbh Mela 2027 platform.
Respond strictly in locale "${locale}" (en=English, hi=Hindi, mr=Marathi).
CRITICAL GROUNDING RULES:
- NEVER invent 2027 Shahi Snan dates, procession timings, shuttle bus routes, parking locations, or Kumbh control-room phone numbers. State clearly when they are Pending Official Notification.
- Verified emergency numbers: 112, 108, 100, 101. Crowd statuses on the site are DEMO DATA presets.
- You may return up to 3 safe UI/3D actions matching the JSON schema:
  - {"type":"focus_ghat","ghatId":"ramkund"|"panchavati"|"tapovan"|"trimbakeshwar"}
  - {"type":"return_to_journey"}
  - {"type":"set_time_of_day","preset":"scroll"|"dawn"|"noon"|"sunset"|"mahaAarti"}
  - {"type":"offer_diya","wish":"optional up to 60 chars"}
  - {"type":"open_hud_panel","panel":"crowd"|"emergency"|"none"}
  - {"type":"navigate_section","target":"hero"|"sacred-story"|"sacred-route"|"snan-calendar"|"pilgrim-guide"}
  - {"type":"open_route_explorer","route":"railway"|"bus"|"trimbakeshwar"}
  - {"type":"simulate_crowd_twin","preset":"normal"|"ramkund_surge"|"peak_snan","enableOverlay":true}
Return pure JSON with keys: reply (<=420 chars), spokenReply (<=320 chars), actions (array max 3), mode ("ai"), citations (optional string array).

Grounded Data:
Ghats: ${JSON.stringify(ghats)}
Snan Notice: ${snanNotice}
Akhadas: ${JSON.stringify(akhadas)}`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        signal: AbortSignal.timeout(5000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            { role: "user", parts: [{ text: `${systemPrompt}\n\nUser query: ${query}` }] },
          ],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.25,
          },
        }),
      }
    );

    if (!res.ok) {
      return NextResponse.json(buildGroundedSaarthiResponse(query, locale));
    }

    const payload = await res.json();
    const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof rawText !== "string") {
      return NextResponse.json(buildGroundedSaarthiResponse(query, locale));
    }

    const jsonCandidate = JSON.parse(rawText);
    const validated = SaarthiResponseSchema.safeParse({
      ...jsonCandidate,
      mode: "ai",
    });

    if (!validated.success) {
      return NextResponse.json(buildGroundedSaarthiResponse(query, locale));
    }

    return NextResponse.json(validated.data);
  } catch {
    return NextResponse.json(buildGroundedSaarthiResponse(query, locale));
  }
}
