![Simhastha Kumbh 2027 Banner](docs/images/banner.png)

# Simhastha Kumbh 2027 — Nashik & Trimbakeshwar

A multilingual, scroll-driven 3D cultural web portal for **Simhastha Kumbh 2027** across Nashik and Trimbakeshwar, Maharashtra, India. Built with Next.js App Router, strict TypeScript, Vanilla Three.js, GSAP `ScrollTrigger`, `next-intl` (English, Hindi, Marathi), and procedural Web Audio synthesis.

---

## See the project

![Five original project captures showing the riverfront, temple story, valley, calendar and mobile layout](docs/images/project-tour.gif)

[Download the MP4 preview](docs/images/project-tour.mp4)

The 12-second preview uses genuine repository screenshots. It is an annotated stills tour, not a live screen recording.

[Engineering case study](docs/CASE-STUDY.md) · [Original screenshot gallery](#screenshots) · [Local setup](#installation--local-development)

This project is an independent cultural and information portal, not an official organizer or a source of live safety instructions. Check organizers for current dates, traffic restrictions and emergency instructions.

---

## Project Overview

Simhastha Kumbh 2027 brings together a real-time 3D Godavari riverfront and Sahyadri valley scene with practical pilgrim planning tools—including the official 2026–2028 Snan dates, ghat & heritage exploration, accessibility-first **Lite Mode**, and multilingual support across `en`, `hi`, and `mr`.

---

## Problem Statement & Objectives

Large cultural and pilgrimage portals often suffer from fragmented static pages, heavy unoptimized media, poor mobile ergonomics, or unverified schedules presented as live facts.

This project addresses those gaps with four core objectives:
1. **Unified Spatial Experience:** Render a single continuous WebGL canvas (`Godavari3DScene`) synchronized with native page scrolling rather than duplicating heavyweight 3D contexts or hijacking scroll physics.
2. **Cultural & Linguistic Accessibility:** Provide first-class localization in **English (`en`)**, **Hindi (`hi`)**, and **Marathi (`mr`)** with locally bundled Devanagari and serif typography.
3. **Graceful Hardware Scaling:** Automatically adapt rendering quality (`High`, `Balanced`, `Lite`) and fall back cleanly to a WebGL-free experience when `prefers-reduced-motion` is enabled or hardware capabilities are constrained.
4. **Strict Data Transparency:** Distinguish verified 2026–2028 Snan calendar dates from tentative spatial metadata, unannounced 2027 schedules, and clearly badged simulated demo crowd telemetry.

---

## Implemented Features

- **Scroll-Choreographed 3D Godavari & Sahyadri Scene:**
  - Single persistent Three.js WebGL `<canvas>` (`src/components/scenes/Godavari3DScene.tsx`) with procedural PBR textures (`pbrMaterialFactory.ts`), custom GLSL water shader, Sahyadri mountain strata (`nashikTerrain.ts`), instanced urban context (`nashikCityAndRoads.ts`), and sculpted heritage landmarks (`ancientStructures.ts`, `architecturalLandmarks.ts`) spanning Ramkund, Panchavati, Tapovan, Kalaram Temple, and Kushavarta Kund.
  - Time-of-Day lighting presets (`Golden Morning`, `Midday`, `Sunset`, `Maha Aarti`) driven by procedural equirectangular PMREM HDRI maps (`hdriEnvironment.ts`).
- **Interactive Sacred Nodes & Guided Darshan:**
  - 3D floating pins (`GhatPinsOverlay.tsx`) with focus cards (`GhatFocusPanel.tsx`), road-corridor tour (`GuidedDarshanOverlay.tsx`), and interactive transit simulation stage (`TransitRouteStage.ts`).
- **Official 2026–2028 Snan Calendar & Timeline:**
  - Dedicated `/[locale]/snan-calendar` route and homepage timeline (`SnanTimeline.tsx`, `SnanCalendarInteractive.tsx`) backed by Zod-validated JSON (`src/data/shahiSnanDates.json`) covering **31 October 2026 – 24 July 2028**.
- **Pilgrim Guide & HUD Dock (`src/components/hud/`):**
  - Floating `PilgrimHudDock` with Time-of-Day selector, Soundscape toggle & volume control, Crowd Status drawer (`SIMULATED DEMO DATA`), Emergency Contacts drawer, Virtual Diya offering (`OfferDiyaControl.tsx` + `OfferedDiyaOverlay.tsx` + optional Supabase Realtime `/api/diya-stream`), and **Kumbh Saarthi** assistant (`KumbhSaarthiControl.tsx` + `/api/saarthi` with deterministic grounded fallback and optional Gemini API integration).
- **Procedural Web Audio Soundscape & Tactile Click Feedback:**
  - Zero external audio file dependencies: `SoundscapeEngine.ts` synthesizes multi-band Godavari river flow, cast-bronze (*kansa*) temple bells with strike transients, Minnaert water-bubble droplet cues, evening *shankh* resonance, and dampened sandstone/wood UI click feedback (`AudioContextProvider.tsx`).
- **Multilingual & Offline Resilience:**
  - Full `en`, `hi`, and `mr` localization parity via `next-intl`, locally hosted WOFF2 fonts (`src/lib/i18n/local-fonts/`), offline emergency contact card, and service worker registration (`ServiceWorkerRegistrar.tsx`).

---

## Screenshots

### Desktop (`1440×900`)

| Hero & Sunlit Godavari Riverfront | Scroll-Driven Temple Narrative |
| :---: | :---: |
| ![Desktop Hero](docs/images/desktop-hero.jpg) | ![Desktop Sacred Story](docs/images/desktop-story.jpg) |

| Nashik to Brahmagiri 3D Valley View | Official 2026–2028 Snan Calendar |
| :---: | :---: |
| ![Desktop 3D Valley](docs/images/desktop-valley.jpg) | ![Desktop Snan Calendar](docs/images/desktop-calendar.jpg) |

### Mobile (`390×844`)

![Mobile Hero](docs/images/mobile-hero.jpg)

> A `1280×640` GitHub social preview asset is also included at [`docs/images/social-preview.png`](docs/images/social-preview.png).

---

## Technical Architecture

```text
Browser Request (/[locale])
   ├── Next.js Middleware (src/proxy.ts) ──▶ Locale detection & routing (en | hi | mr)
   ├── CapabilityProvider ──▶ Hardware / prefers-reduced-motion tiering (High | Balanced | Lite)
   ├── ScrollProvider ──▶ Native scroll + GSAP ScrollTrigger timelines (src/motion/timelines/)
   ├── Single WebGL Backdrop (Godavari3DScene)
   │     ├── Procedural PBR Material Factory (Sobel normal/roughness maps)
   │     ├── Custom GLSL Godavari Water + Post-processing Bloom/Tone-mapping
   │     └── 9-point spline camera choreography driven by scroll progress
   ├── AudioContextProvider ──▶ Procedural Web Audio API graph + global UI click cues
   └── API Routes
         ├── /api/saarthi ──▶ Grounded Q&A responder (optional GEMINI_API_KEY)
         └── /api/diya-stream ──▶ Shared Diya offering stream (optional Supabase Realtime)
```

---

## Technology Stack

| Layer | Technology (Verified from `package.json`) |
| :--- | :--- |
| Framework | Next.js `16.4.6` (App Router, Turbopack), React `19.3.0` |
| Language & Validation | TypeScript `^5` (`strict: true`), Zod `^4.6.7` |
| Styling | Tailwind CSS `4.3.3` (`@tailwindcss/turbopack`) |
| 3D & Shaders | Three.js `^0.187.0` (Vanilla WebGL, custom GLSL, `EffectComposer`) |
| Animation | GSAP `^3.15.1` (`ScrollTrigger`, `@gsap/react`) |
| Internationalization | `next-intl` `^4.16.2` (`en`, `hi`, `mr`) |
| Audio | Native Web Audio API (`SoundscapeEngine`) |
| Linting | ESLint `^9` (`eslint-config-next`) |

---

## Installation & Local Development

### Prerequisites

- Node.js `20+`
- `npm`

### Setup

1. **Clone the repository:**
   ```bash
   git clone https://github.com/<your-username>/Simhastha-Kumbh-2027.git
   cd Simhastha-Kumbh-2027
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables (optional):**
   Copy `.env.example` to `.env.local` if you want to enable optional AI/realtime enhancements or custom canonical metadata URLs. The application works out of the box without any keys set.
   ```bash
   cp .env.example .env.local
   ```
   Supported optional variables:
   - `NEXT_PUBLIC_SITE_URL` — Canonical site base URL
   - `GEMINI_API_KEY` — Enables LLM responses in `/api/saarthi` (falls back to grounded local responses when unset)
   - `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Enables multiplayer Diya realtime broadcast in `/api/diya-stream`

4. **Run the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

5. **Run checks and production build:**
   ```bash
   npx tsc --noEmit
   npm run lint
   npm run build
   npm run start
   ```

---

## Project Directory Structure

```text
.
├── docs/
│   └── images/                  # Optimized README screenshots, banner & social preview
├── public/                      # Static assets, Draco decoder, PWA manifest & service worker
├── src/
│   ├── app/
│   │   ├── [locale]/            # Localized routes: /, /snan-calendar, /pilgrim-guide
│   │   ├── api/                 # /api/saarthi and /api/diya-stream route handlers
│   │   └── globals.css          # Theme tokens and glassmorphic UI styles
│   ├── components/
│   │   ├── hud/                 # Floating Pilgrim HUD dock, drawers, audio & Saarthi controls
│   │   ├── pwa/                 # Service worker registration
│   │   ├── scenes/              # Three.js riverfront, terrain, PBR factory, shaders & overlays
│   │   ├── sections/            # Page sections (Hero, Story, Route Map, Snan Timeline, Guides)
│   │   └── ui/                  # Header, footer, language switcher, verification badges
│   ├── data/                    # Zod-validated JSON (shahiSnanDates, ghats, akhadas, crowd.mock)
│   ├── lib/
│   │   ├── audio/               # SoundscapeEngine & AudioContextProvider
│   │   ├── capability/          # Device tier detection & quality presets
│   │   ├── data/                # Typed loaders & Zod schemas
│   │   ├── i18n/                # Local WOFF2 fonts, routing & metadata helpers
│   │   ├── realtime/            # Diya stream moderation & realtime hook
│   │   ├── saarthi/             # Grounded Saarthi responder, action schema & voice hook
│   │   ├── scene/               # Lighting presets, HDRI generator, shared scene contexts
│   │   └── sim/                 # Deterministic crowd twin simulation state
│   ├── messages/                # en.json, hi.json, mr.json translation dictionaries
│   ├── motion/                  # GSAP ScrollTrigger setup & section scroll timelines
│   └── proxy.ts                 # next-intl locale middleware
├── .env.example                 # Safe template of optional environment variables
├── .gitignore                   # Excludes dependencies, build outputs, secrets & logs
├── next.config.ts               # Next.js + next-intl configuration
└── package.json                 # Dependencies and npm scripts
```

---

## Performance & Accessibility Features

- **Single WebGL Context:** One shared `<canvas>` renders the entire riverfront and valley tour, avoiding multi-canvas memory overhead.
- **Controlled GPU Budget:** Mobile device pixel ratio (`DPR`) is capped, urban districts/trees/pillars use `THREE.InstancedMesh` batching, and zero per-frame React `setState` calls occur inside the WebGL animation loop.
- **Native Scroll Physics:** Uses native browser scrolling paired with GSAP `ScrollTrigger` (`ScrollProvider.tsx`), avoiding scroll-hijacking friction.
- **Reduced Motion & Lite Mode:** Automatically disables WebGL and heavy animations when `prefers-reduced-motion: reduce` is active or when the user toggles Lite Mode, rendering lightweight semantic cards and art-directed fallbacks.
- **Keyboard & Screen-Reader Friendly:** Semantic header/main/footer landmarks, skip/focusable interactive controls, and keyboard shortcut (`M`) for soundscape muting.

---

## Data Sources & Verification Limitations

Transparency is prioritized across all cultural and logistical data bundled in `src/data/`:

| Dataset | Status | Notes |
| :--- | :--- | :--- |
| `shahiSnanDates.json` | **Official Dates (2026–2028)** | Flag hoisting (`31 Oct 2026`) through Maha Parva Snan (`24 Jul 2028`), aligned with published Simhastha Kumbh announcements. |
| `ghats.json` | **Tentative / Partially Verified** | Ghats include heritage context; exact latitude/longitude fields (`lat`, `lng`) are intentionally `null` pending official municipal GIS verification. |
| `akhadas.json` | **Official Akhada Directory (Timings Unannounced)** | Lists traditional Akhada details; 2027 procession timings remain marked unannounced until official release. |
| `crowd.mock.json` | **Simulated Demo Data** | Explicitly badged as `SIMULATED DEMO DATA` in the UI; does **not** represent live crowd density or police/traffic feeds. |

---

## Future Roadmap

- Replace tentative `null` ghat coordinates with verified municipal GIS coordinates and official Nashik/Trimbakeshwar Kumbh Mela Authority boundaries.
- Integrate official 2027 Akhada procession schedules, shuttle corridors, and verified emergency helplines once formally published.
- Optionally bundle pre-baked `.hdr` skyboxes and compressed Draco `.glb` temple models inside `public/hdri/` and `public/models/` to complement procedural fallbacks.
- Add automated end-to-end Playwright regression checks in CI for `en`, `hi`, and `mr` routes.

---

## Disclaimer

This is an **independent cultural and software engineering showcase** created for informational and educational exploration of the Nashik–Trimbakeshwar Simhastha Kumbh 2027. It is **not** an official portal of the Government of Maharashtra, Nashik Municipal Corporation, or any Kumbh Mela regulatory authority. Always consult official government advisories for verified travel, security, and Snan schedules.

---

## License

**Pending Maintainer Approval:** No open-source software license has been selected for this repository yet. All rights remain reserved by the author until a license is explicitly chosen and added.


## Corporate technical portfolio

New professional portfolio report and editable animated presentation. Original implementation and earlier evidence remain unchanged.

- [PDF report (7 pages)](Documentation/Corporate_Portfolio/Simhastha-Kumbh-2027_Corporate_Engineering_Report.pdf)
- [PowerPoint (8 slides, native Fade)](Documentation/Corporate_Portfolio/Simhastha-Kumbh-2027_Corporate_Engineering_Presentation.pptx)
- [Portfolio evidence index and checksums](Documentation/Corporate_Portfolio/README.md)


## Reproduction reference index

Node build candidate; verify authoritative data independently.

- Project-specific technical documentation: [Documentation/Industrial_SOP/Simhastha_Kumbh_2027_README_SOP.md](https://github.com/iamprince3/Simhastha-Kumbh-2027/blob/e18b901229f431b3ea455902fc5c26fbc292e2e1/Documentation/Industrial_SOP/Simhastha_Kumbh_2027_README_SOP.md)
- Dependency/installation manifest: [package-lock.json](https://github.com/iamprince3/Simhastha-Kumbh-2027/blob/e18b901229f431b3ea455902fc5c26fbc292e2e1/package-lock.json)
