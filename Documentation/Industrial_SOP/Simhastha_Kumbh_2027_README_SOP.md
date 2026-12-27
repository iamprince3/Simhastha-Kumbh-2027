# Simhastha Kumbh 2027 — Cultural Information Portal

**Prince Kumar | Sandip University | v1.0 | 27 December 2026**

Source: https://github.com/iamprince3/Simhastha-Kumbh-2027 — commit `55f945f158fe22b03dc8c02681a52c0404c24274`

## 1. Project metadata
Target: Next.js App Router, TypeScript, Three.js, GSAP, next-intl, Node 20+

## 2. Executive summary
Present cultural context and practical planning without requiring heavy 3D rendering or presenting unverified crowd readings as facts.

One persistent WebGL scene, English/Hindi/Marathi locale routing, light modes, calendar, guide, procedural soundscape, optional grounded assistant and Diya services.

> **Recorded evidence:** Genuine preserved desktop and mobile screenshots; 12-second annotated stills preview, not continuous recording. Public docs do not assert new performance/deployment or physical-device verification.

> **Scope:** Independent academic concept, not official organizer or live safety source. Crowd data explicitly simulated; ghat coordinates tentative/null; current dates and safety advice must be checked with official organizers.

## 3. Software & PC environment
| Dependency | Requirement |
| --- | --- |
| Runtime | Node.js 20+ / npm |
| Frontend | Next.js TypeScript, next-intl, Three.js, GSAP |
| Data | Bundled structured content with status labels |
| Optional | Gemini and Supabase env variables; no keys required for base experience |
| Local | Development server printed by npm |

## 4. System architecture and BOM

```mermaid
flowchart LR
  N0["Localized route"] --> N1
  N1["Validated content"] --> N2
  N2["Three.js / Lite rendering"] --> N3
  N3["Guide and optional integrations"]
```

| Component | Specification | Qty |
| --- | --- | --- |
| Local PC | Modern browser | 1 |
| Locale catalogs | English, Hindi, Marathi | 3 |
| Scene | Procedural heritage/geography | 1 |
| Physical system | Not connected | 0 |

Local Next.js server; optional HTTPS provider integrations only if explicitly configured and authorized. No operational crowd feed or physical device.

## 5. I/O and tags
| Address | Tag | Type | Meaning |
| --- | --- | --- | --- |
| UI | locale | en/hi/mr | Language |
| Visual | scroll progress | fraction | Camera |
| Dataset | shahiSnanDates | JSON | Published calendar snapshot; verify current |
| Dataset | crowd.mock.json | demo | Not actual crowd |
| Mode | quality / preference | enum | High/Balanced/Lite or reduced motion |

## 6. Sequence
1. Restore local project and select locale.
2. Inspect hero, heritage, valley and calendar UI.
3. Adjust quality and reduced motion; use Lite presentation when needed.
4. Review planning information with status labels; verify any live travel dates separately.
5. Leave optional remote integrations unconfigured unless explicitly authorized.

High/Balanced/Lite, multilingual, audio optional; no safety/control system.

## 7. Program structure
| Layer | Responsibility |
| --- | --- |
| src/components/scenes/Godavari3DScene.tsx | Persistent WebGL environment |
| src/data/shahiSnanDates.json | Calendar data snapshot |
| src/data/crowd.mock.json | Simulated crowd fixture |
| src/components/hud/ | Guide / optional controls |
| docs/CASE-STUDY.md | Evidence scope |

## 8. Key logic
### Rendering
One canvas synchronized with native page scroll; Lite fallback separates accessible content from scenery.

### Data transparency
Documented historical calendar, tentative coordinates, unannounced schedules and crowd mock fields distinguished. No real-time operations claims.

### Optional providers
Core UI runs without keys; assistant fallback and optional Diya realtime separate. Do not insert private credentials into public package.

## 9. Safety / alarms
| Condition | Cause | Action |
| --- | --- | --- |
| Missing WebGL | Hardware capability or preference | Use Lite presentation |
| Crowd/route data | Simulated or tentative | Consult current official authority, not prototype |
| Provider API | Optional not configured | Use deterministic fallback or disable feature |

## 10. Commissioning
1. Clone project and use Node 20+.
2. npm install
3. Optional .env.local from example; keep keys blank for base app.
4. npm run dev
5. Open local URL, navigate en/hi/mr and calendar; compare genuine screenshots.

## 11. Troubleshooting
| Issue | Response |
| --- | --- |
| Stale date | Recheck organizers before relying on schedules. |
| Low device performance | Select Lite and reduced motion. |
| Optional provider absent | Expected base workflow; no keys needed. |
| Physical device unverified | Do not label emulator/desktop capture as actual mobile test. |

## 12. HMI / evidence and conclusion
Cultural and software-engineering demonstration with preserved visual evidence; authoritative logistics, safety and real crowd feeds remain outside scope.

![Original desktop arrival](https://github.com/iamprince3/Simhastha-Kumbh-2027/blob/55f945f158fe22b03dc8c02681a52c0404c24274/docs/images/desktop-hero.jpg?raw=true)

![Original valley view](https://github.com/iamprince3/Simhastha-Kumbh-2027/blob/55f945f158fe22b03dc8c02681a52c0404c24274/docs/images/desktop-valley.jpg?raw=true)

![Captured calendar, not current advice](https://github.com/iamprince3/Simhastha-Kumbh-2027/blob/55f945f158fe22b03dc8c02681a52c0404c24274/docs/images/desktop-calendar.jpg?raw=true)

![Original mobile presentation](https://github.com/iamprince3/Simhastha-Kumbh-2027/blob/55f945f158fe22b03dc8c02681a52c0404c24274/docs/images/mobile-hero.jpg?raw=true)

Sources:
- https://github.com/iamprince3/Simhastha-Kumbh-2027/blob/55f945f158fe22b03dc8c02681a52c0404c24274/README.md
- https://github.com/iamprince3/Simhastha-Kumbh-2027/blob/55f945f158fe22b03dc8c02681a52c0404c24274/docs/CASE-STUDY.md
- https://github.com/iamprince3/Simhastha-Kumbh-2027/blob/55f945f158fe22b03dc8c02681a52c0404c24274/docs/images/
- https://github.com/iamprince3/Simhastha-Kumbh-2027/blob/55f945f158fe22b03dc8c02681a52c0404c24274/src/data/shahiSnanDates.json