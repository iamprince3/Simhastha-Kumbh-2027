# Simhastha Kumbh 2027: culture and pilgrimage information

## Engineering goal

Combine a cultural narrative about the Godavari and Trimbakeshwar with a fast path to planning information. A visitor should not need to wait for a 3D scene or enable audio to reach the calendar and pilgrim guide.

## Architecture

~~~mermaid
flowchart LR
  A[Browser locale route] --> B[Next.js localized interface]
  B --> C[Calendar, heritage and pilgrim guide]
  B --> D[Capability and motion preferences]
  D --> E[Three.js backdrop and GSAP camera]
  D --> F[Lite presentation]
  B --> G[Optional audio, Saarthi and Diya integrations]
~~~

## Implementation walkthrough

1. Route English, Hindi and Marathi through the same information architecture. The content loaders validate the structured source data.
2. Use a shared Three.js environment for the riverfront and valley views, with scroll progress guiding camera position rather than changing the route for each movement.
3. Offer a Lite presentation and reduced-motion handling so access to the guide does not rely on heavier rendering.
4. Keep audio and optional remote features separate. The main experience can be opened without providing cloud API keys.
5. Use the desktop and mobile captures to review hierarchy, scene legibility and the separation between navigation and scenery.

## Inspect the evidence

| Source capture | What it shows |
| --- | --- |
| [Desktop arrival](images/desktop-hero.jpg) | Riverfront entry and primary hierarchy |
| [Temple story](images/desktop-story.jpg) | A captured section of the narrative |
| [Valley view](images/desktop-valley.jpg) | Terrain presentation and geographic context |
| [Calendar](images/desktop-calendar.jpg) | The planning interface as captured, not current event advice |
| [Mobile arrival](images/mobile-hero.jpg) | The narrower presentation of the same experience |

[Annotated screenshot tour](images/project-tour.gif) uses these preserved captures with original editorial titles. The motion comes from frame changes, not from a new runtime recording. This docs-only update does not make new performance, deployment or on-device assertions. Crowd views are illustrative, not live operational information.
