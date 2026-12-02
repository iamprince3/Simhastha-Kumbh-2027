import {
  getAkhadasData,
  getGhatsData,
  getShahiSnanDatesData,
} from "@/lib/data/loaders";
import type { AppLocale } from "@/lib/i18n/routing";
import {
  SaarthiResponseSchema,
  type SaarthiAction,
  type SaarthiResponse,
} from "./actionSchema";

function matchAny(text: string, patterns: string[]): boolean {
  return patterns.some((p) => text.includes(p));
}

function clampReply(str: string, maxLen: number): string {
  const normalized = str.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLen) return normalized;
  return `${normalized.slice(0, maxLen - 1).trimEnd()}…`;
}

export function buildGroundedSaarthiResponse(
  rawQuery: string,
  locale: AppLocale
): SaarthiResponse {
  const q = rawQuery.toLowerCase();
  const ghats = getGhatsData().places;
  const snan = getShahiSnanDatesData();
  const akhadas = getAkhadasData().akhadas;

  const actions: SaarthiAction[] = [];
  const citations: string[] = [];
  const replyParts: string[] = [];
  const spokenParts: string[] = [];

  const wantsRouteView = matchAny(q, [
    "route",
    "fly",
    "corridor",
    "train",
    "rail",
    "railway",
    "nashik road",
    "station",
    "bus",
    "highway",
    "nh-160",
    "nh160",
    "nh-60",
    "मार्ग",
    "रेल",
    "रेल्वे",
    "बस",
    "रस्ता",
  ]);

  // 1a. Check 3D Visual Transit & Route Explorer intents
  if (
    matchAny(q, [
      "train",
      "rail",
      "railway",
      "nashik road",
      "station",
      "रेल",
      "रेल्वे",
      "ट्रेन",
      "स्थानक",
    ])
  ) {
    actions.push({ type: "open_route_explorer", route: "railway" });
    citations.push("pilgrimGuide#nashik-road");
    const msg =
      locale === "hi"
        ? "नाशिक रोड रेलवे स्टेशन (NK) से रामकुंड क्षेत्र तक 3D रेल मार्ग दर्शक खोल रहे हैं। 2027 परिवहन व्यवस्था आधिकारिक अधिसूचना प्रतीक्षित है।"
        : locale === "mr"
          ? "नाशिक रोड रेल्वे स्थानक (NK) ते रामकुंड परिसरासाठी 3D रेल्वे मार्ग दर्शक उघडत आहोत. २०२७ वाहतूक व्यवस्था अधिकृत अधिसूचनेच्या प्रतीक्षेत आहे."
          : "Opening the 3D All-India Railway arcs into Nashik Road (NK) and the riverfront corridor. Official 2027 transit schedules remain pending official notice.";
    replyParts.push(msg);
    spokenParts.push(msg);
  } else if (
    matchAny(q, [
      "bus",
      "cbs",
      "highway",
      "nh-160",
      "nh160",
      "nh-60",
      "बस",
      "महामार्ग",
    ])
  ) {
    actions.push({ type: "open_route_explorer", route: "bus" });
    citations.push("pilgrimGuide#cbs");
    const msg =
      locale === "hi"
        ? "NH-160, NH-60 और क्षेत्रीय राजमार्गों के 3D कॉरिडोर खोल रहे हैं। 2027 पार्किंग व यातायात योजनाएँ प्रशासनिक सूचना पर निर्भर हैं।"
        : locale === "mr"
          ? "NH-160, NH-60 आणि प्रादेशिक महामार्गांचे 3D कॉरिडॉर उघडत आहोत. २०२७ वाहनतळ व वाहतूक अधिसूचना प्रतीक्षित आहे."
          : "Opening 3D Regional Highway corridors (NH-160, NH-60, and eastern/western approaches). Official 2027 bus terminal and traffic notices remain pending.";
    replyParts.push(msg);
    spokenParts.push(msg);
  } else if (
    wantsRouteView &&
    matchAny(q, ["trimbak", "kushavarta", "fly", "त्र्यंबक", "कुशावर्त", "उड़ान"])
  ) {
    actions.push({ type: "open_route_explorer", route: "trimbakeshwar" });
    citations.push("pilgrimGuide#trimbak-road");
    const msg =
      locale === "hi"
        ? "रामकुंड से अंजनेरी होते हुए कुशावर्त कुंड तक त्र्यंबकेश्वर 3D घाटी मार्ग खोल रहे हैं।"
        : locale === "mr"
          ? "रामकुंडपासून अंजनेरी मार्गे कुशावर्त कुंडापर्यंत त्र्यंबकेश्वर 3D खोरे मार्ग उघडत आहोत."
          : "Launching the 3D Trimbakeshwar sacred corridor (Ramkund -> Anjaneri foothills -> Kushavarta Kund).";
    replyParts.push(msg);
    spokenParts.push(msg);
  }

  // 1b. Check 3D Crowd Flow Digital Twin & Diversion intents
  if (
    matchAny(q, [
      "twin",
      "flow",
      "diver",
      "surge",
      "tapovan diversion",
      "प्रवाह",
      "डायवर्जन",
      "वळवा",
      "भीड़ अनुकरण",
    ])
  ) {
    const preset: "normal" | "ramkund_surge" | "peak_snan" = matchAny(q, [
      "peak",
      "shahi",
      "शाही",
    ])
      ? "peak_snan"
      : matchAny(q, ["surge", "diver", "ramkund", "भीड़", "गर्दी", "वळवा"])
        ? "ramkund_surge"
        : "normal";
    actions.push({
      type: "simulate_crowd_twin",
      preset,
      enableOverlay: true,
    });
    citations.push("crowd.mock.json#SIMULATED");
    const msg =
      locale === "hi"
        ? "3D भीड़ प्रवाह डिजिटल ट्विन (SIMULATED DEMO DATA) सक्रिय कर रहे हैं — तपोवन डायवर्जन मार्ग देखें।"
        : locale === "mr"
          ? "3D गर्दी प्रवाह डिजिटल ट्विन (SIMULATED DEMO DATA) सुरू करत आहोत — तपोवन वळण मार्ग पहा."
          : "Activating 3D Crowd Flow Digital Twin (SIMULATED DEMO DATA — NOT LIVE TRACKING) with Panchavati-Tapovan diversion corridors.";
    replyParts.push(msg);
    spokenParts.push(msg);
  }

  // 1c. Check 3D Ghat Focus intents
  if (actions.length === 0 && matchAny(q, ["ramkund", "रामकुंड"])) {
    actions.push({ type: "focus_ghat", ghatId: "ramkund" });
    citations.push("ghats.json#ramkund");
    const place = ghats.find((p) => p.id === "ramkund");
    if (place) {
      replyParts.push(`${place.name[locale]}: ${place.significance[locale]}`);
      spokenParts.push(place.name[locale]);
    }
  } else if (
    actions.length === 0 &&
    matchAny(q, ["panchavati", "पंचवटी", "kalaram", "sita gufa"])
  ) {
    actions.push({ type: "focus_ghat", ghatId: "panchavati" });
    citations.push("ghats.json#panchavati");
    const place = ghats.find((p) => p.id === "panchavati");
    if (place) {
      replyParts.push(`${place.name[locale]}: ${place.significance[locale]}`);
      spokenParts.push(place.name[locale]);
    }
  } else if (actions.length === 0 && matchAny(q, ["tapovan", "तपोवन", "kapila"])) {
    actions.push({ type: "focus_ghat", ghatId: "tapovan" });
    citations.push("ghats.json#tapovan");
    const place = ghats.find((p) => p.id === "tapovan");
    if (place) {
      replyParts.push(`${place.name[locale]}: ${place.significance[locale]}`);
      spokenParts.push(place.name[locale]);
    }
  } else if (
    actions.length === 0 &&
    matchAny(q, [
      "trimbak",
      "kushavarta",
      "brahmagiri",
      "jyotirlinga",
      "त्र्यंबक",
      "कुशावर्त",
      "ज्योतिर्लिंग",
    ])
  ) {
    actions.push({ type: "focus_ghat", ghatId: "trimbakeshwar" });
    citations.push("ghats.json#kushavarta-kund");
    const place = ghats.find((p) => p.id === "kushavarta-kund");
    if (place) {
      replyParts.push(`${place.name[locale]}: ${place.significance[locale]}`);
      spokenParts.push(place.name[locale]);
    }
  } else if (
    matchAny(q, [
      "return to journey",
      "exit focus",
      "overview",
      "यात्रा पर लौटें",
      "प्रवासाकडे परत",
    ])
  ) {
    actions.push({ type: "return_to_journey" });
    const msg =
      locale === "hi"
        ? "गोदावरी यात्रा के मुख्य 3D दृश्य पर लौट रहे हैं।"
        : locale === "mr"
          ? "गोदावरी प्रवासाच्या मुख्य 3D दृश्याकडे परत जात आहोत."
          : "Returning the 3D camera smoothly to the Godavari riverfront journey.";
    replyParts.push(msg);
    spokenParts.push(msg);
  }

  // 2. Check Time-of-Day atmosphere intents
  if (matchAny(q, ["maha aarti", "aarti", "night", "महाआरती", "आरती", "रात", "रात्र"])) {
    actions.push({ type: "set_time_of_day", preset: "mahaAarti" });
    const msg =
      locale === "hi"
        ? "महाआरती संध्या प्रकाश और दीप-ज्योति सक्रिय कर रहे हैं।"
        : locale === "mr"
          ? "महाआरती प्रकाश आणि दिव्यांची आरास सुरू करत आहोत."
          : "Transitioning the sky, water, and lamps to Maha Aarti twilight glow.";
    replyParts.push(msg);
    spokenParts.push(msg);
  } else if (matchAny(q, ["sunset", "sandhya", "dusk", "संध्या", "सायं", "संध्याकाळ"])) {
    actions.push({ type: "set_time_of_day", preset: "sunset" });
    const msg =
      locale === "hi"
        ? "संध्या के स्वर्णिम गोधूलि प्रकाश में परिवर्तित कर रहे हैं।"
        : locale === "mr"
          ? "संध्याकाळच्या सुवर्ण प्रकाशात रूपांतर करत आहोत."
          : "Shifting atmospheric lighting to golden Sandhya Sunset across the Godavari.";
    replyParts.push(msg);
    spokenParts.push(msg);
  } else if (matchAny(q, ["dawn", "sunrise", "morning", "brahma", "प्रातः", "भोर", "पहाट"])) {
    actions.push({ type: "set_time_of_day", preset: "dawn" });
    const msg =
      locale === "hi"
        ? "प्रातःकाल के शांत ब्रह्ममुहूर्त प्रकाश में ले जा रहे हैं।"
        : locale === "mr"
          ? "पहाटेच्या शांत ब्रह्ममुहूर्ताच्या प्रकाशात नेत आहोत."
          : "Transitioning smoothly to calm Brahmamuhurta Dawn light over the river.";
    replyParts.push(msg);
    spokenParts.push(msg);
  } else if (matchAny(q, ["noon", "daylight", "दोपहर", "दुपार"])) {
    actions.push({ type: "set_time_of_day", preset: "noon" });
    const msg =
      locale === "hi"
        ? "दोपहर के स्पष्ट आकाशीय प्रकाश में परिवर्तित कर रहे हैं।"
        : locale === "mr"
          ? "दुपारच्या स्वच्छ प्रकाशात रूपांतर करत आहोत."
          : "Switching to sunlit Noon light across the Godavari valley.";
    replyParts.push(msg);
    spokenParts.push(msg);
  } else if (matchAny(q, ["scroll sync", "auto time", "स्क्रॉल सिंक", "स्क्रोल सिंक"])) {
    actions.push({ type: "set_time_of_day", preset: "scroll" });
    const msg =
      locale === "hi"
        ? "प्रकाश को पुनः स्क्रॉल सिंक से जोड़ दिया गया है।"
        : locale === "mr"
          ? "प्रकाश पुन्हा स्क्रोल सिंकशी जोडला आहे."
          : "Atmospheric lighting synced once again with page scroll.";
    replyParts.push(msg);
    spokenParts.push(msg);
  }

  // 3. Offer a Diya ritual intent
  if (matchAny(q, ["offer", "float diya", "diya", "lamp", "दीप", "दिवा", "संकल्प"])) {
    const wishMatch = rawQuery.match(/["“]([^"”]{2,55})["”]/);
    const defaultWish =
      locale === "hi"
        ? "शांति और कल्याण"
        : locale === "mr"
          ? "शांती आणि कल्याण"
          : "Peace & Well-being";
    actions.push({
      type: "offer_diya",
      wish: wishMatch ? wishMatch[1].trim() : defaultWish,
    });
    const msg =
      locale === "hi"
        ? "गोदावरी में आपका पावन दीप प्रवाहित कर रहे हैं।"
        : locale === "mr"
          ? "गोदावरीत तुमचा पवित्र दिवा प्रवाहित करत आहोत."
          : "Gently releasing your glowing diya onto the waters of the Godavari.";
    replyParts.push(msg);
    spokenParts.push(msg);
  }

  // 4. Verified Data & HUD Information Intents (with zero fabricated 2027 facts)
  if (
    actions.length === 0 ||
    matchAny(q, ["snan", "date", "shahi", "amrit", "स्नान", "शाही", "तिथि", "तारीख"])
  ) {
    if (
      matchAny(q, ["snan", "date", "shahi", "amrit", "स्नान", "शाही", "तिथि", "तारीख"])
    ) {
      actions.push({ type: "navigate_section", target: "snan-calendar" });
      citations.push("shahiSnanDates.json");
      const amritDates = snan.occasions
        .filter((o) => o.category === "amrit_snan")
        .map((o) => `${o.title[locale]}: ${o.dateDisplay[locale]}`)
        .join(" · ");
      const msg =
        amritDates.length > 0 ? amritDates : snan.calendarNotice[locale];
      replyParts.push(msg);
      spokenParts.push(msg);
    }
  }

  if (matchAny(q, ["akhada", "sadhu", "shaiva", "vaishnava", "अखाड़ा", "अखाडा", "आखाडा"])) {
    citations.push("akhadas.json");
    const first = akhadas[0];
    const second = akhadas[1];
    const summary =
      locale === "hi"
        ? `${first?.name.hi} त्र्यंबकेश्वर तथा ${second?.name.hi} नासिक क्षेत्र से जुड़े हैं। 2027 समय-सारिणी आधिकारिक घोषणा की प्रतीक्षा में है।`
        : locale === "mr"
          ? `${first?.name.mr} त्र्यंबकेश्वरशी आणि ${second?.name.mr} नाशिक परिक्षेत्राशी संबंधित आहेत. २०२७ चे वेळापत्रक अधिकृत घोषणेच्या प्रतीक्षेत आहे.`
          : `${first?.name.en} gather at Trimbakeshwar while ${second?.name.en} center at Nashik. Official 2027 procession timings remain pending administration notice.`;
    replyParts.push(summary);
    spokenParts.push(summary);
    actions.push({ type: "navigate_section", target: "snan-calendar" });
  }

  if (matchAny(q, ["emergency", "help", "ambulance", "police", "112", "108", "आपात", "मदत", "हेल्पलाइन"])) {
    actions.push({ type: "open_hud_panel", panel: "emergency" });
    citations.push("emergency-helplines");
    const msg =
      locale === "hi"
        ? "राष्ट्रीय आपातकालीन नंबर: 112 (ERSS), 108 (एम्बुलेंस), 100 (पुलिस), 101 (अग्निशमन)। 2027 कुंभ नियंत्रण कक्ष नंबर अभी प्रतीक्षित हैं।"
        : locale === "mr"
          ? "राष्ट्रीय आपत्कालीन क्रमांक: 112 (ERSS), 108 (रुग्णवाहिका), 100 (पोलीस), 101 (अग्निशमन). २०२७ कुंभ नियंत्रण कक्ष क्रमांक अद्याप प्रतीक्षित आहेत."
          : "Verified Indian helplines: 112 (National Emergency), 108 (Ambulance), 100 (Police), 101 (Fire). Dedicated 2027 Kumbh control numbers remain pending official announcement.";
    replyParts.push(msg);
    spokenParts.push(msg);
  }

  const hasTwinAction = actions.some((a) => a.type === "simulate_crowd_twin");
  const hasRouteAction = actions.some((a) => a.type === "open_route_explorer");

  if (
    !hasTwinAction &&
    matchAny(q, ["crowd", "busy", "status", "rush", "भीड़", "गर्दी"])
  ) {
    actions.push({ type: "open_hud_panel", panel: "crowd" });
    citations.push("crowd.mock.json#DEMO");
    const msg =
      locale === "hi"
        ? "घाट भीड़ स्थिति (केवल DEMO DATA पूर्वावलोकन, लाइव सेंसर नहीं) पैनल खोला जा रहा है।"
        : locale === "mr"
          ? "घाट गर्दी स्थिती (फक्त DEMO DATA नमुना, थेट सेन्सर नाहीत) पटल उघडत आहे."
          : "Opening Ghat Status preview. Note: displayed crowd figures are static DEMO DATA presets, not live sensors.";
    replyParts.push(msg);
    spokenParts.push(msg);
  }

  if (matchAny(q, ["story", "samudra", "manthan", "history", "कथा", "इतिहास"])) {
    actions.push({ type: "navigate_section", target: "sacred-story" });
    const msg =
      locale === "hi"
        ? "समुद्र मंथन और सिंहस्थ चक्र की पावन कथा अनुभाग पर चल रहे हैं।"
        : locale === "mr"
          ? "समुद्र मंथन आणि सिंहस्थ चक्राच्या पवित्र कथेच्या भागाकडे जात आहोत."
          : "Scrolling to the Sacred Story: Samudra Manthan and the 12-year Simhastha cycle.";
    replyParts.push(msg);
    spokenParts.push(msg);
  }

  if (
    !hasRouteAction &&
    matchAny(q, ["guide", "bus", "train", "station", "shuttle", "parking", "यात्री", "मार्ग", "पार्किंग"])
  ) {
    actions.push({ type: "navigate_section", target: "pilgrim-guide" });
    const msg =
      locale === "hi"
        ? "यात्री मार्गदर्शिका खोल रहे हैं। 2027 शटल मार्ग और पार्किंग योजनाएँ अभी प्रशासनिक घोषणा की प्रतीक्षा में हैं।"
        : locale === "mr"
          ? "भाविक मार्गदर्शिका उघडत आहोत. २०२७ शटल मार्ग व वाहनतळ योजना अद्याप अधिकृत प्रशासकीय अधिसूचनेच्या प्रतीक्षेत आहेत."
          : "Opening Pilgrim Guide orientation. Note: 2027 shuttle routes, road diversions, and parking sectors remain Pending Official Administration Advisories.";
    replyParts.push(msg);
    spokenParts.push(msg);
  }

  // Fallback grounded guidance if no specific keyword matched
  if (replyParts.length === 0) {
    const fallback =
      locale === "hi"
        ? "नमस्ते, मैं कुंभ सारथी हूँ। आप रामकुंड, पंचवटी, तपोवन या त्र्यंबकेश्वर देखने, महाआरती/संध्या प्रकाश बदलने, दीप अर्पित करने या 2027 स्नान व आपातकाल जानकारी पूछ सकते हैं।"
        : locale === "mr"
          ? "नमस्कार, मी कुंभ सारथी आहे. तुम्ही रामकुंड, पंचवटी, तपोवन किंवा त्र्यंबकेश्वर पाहण्यासाठी, महाआरती/संध्याकाळ प्रकाश बदलण्यासाठी, दिवा अर्पण करण्यासाठी किंवा स्नान व मदत माहितीसाठी विचारू शकता."
          : "Namaste, I am Kumbh Saarthi. Ask me to fly the 3D camera to Ramkund, Panchavati, Tapovan, or Trimbakeshwar, shift to Dawn/Sunset/Maha Aarti lighting, offer a diya, or review grounded 2027 Simhastha advisories.";
    replyParts.push(fallback);
    spokenParts.push(fallback);
  }

  const dedupedActions = actions.slice(0, 3);
  const fullReply = clampReply(replyParts.join(" "), 420);
  const fullSpoken = clampReply(
    spokenParts.join(" ") || fullReply,
    320
  );

  return SaarthiResponseSchema.parse({
    reply: fullReply,
    spokenReply: fullSpoken,
    actions: dedupedActions,
    mode: "grounded-local",
    citations: citations.length > 0 ? citations : undefined,
  });
}
