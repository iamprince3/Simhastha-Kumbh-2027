<div align="center">

<img src="docs/images/banner.png" width="100%" alt="Simhastha 2027 Banner">

# SIMHASTHA KUMBH 2027

### Immersive Cultural & Pilgrim Intelligence Platform

Nashik - Trimbakeshwar, Maharashtra, India

![Next.js](https://img.shields.io/badge/Next.js-Black?style=for-the-badge&logo=nextdotjs)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-000000?style=for-the-badge&logo=threedotjs)
![GSAP](https://img.shields.io/badge/GSAP-88CE02?style=for-the-badge)
![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react)

</div>

---

## About the Project

Simhastha Kumbh 2027 is an independent digital engineering project designed to combine cultural heritage, immersive 3D visualization, interactive storytelling and accessible pilgrim information.

The platform explores how modern web technologies can transform traditional event information into an engaging digital experience.

## Project Objectives

- Preserve and communicate cultural heritage through technology.
- Create immersive digital experiences of sacred locations.
- Improve access to pilgrimage information.
- Explore interactive 3D rendering and crowd simulation.
- Provide multilingual digital experiences.
- Develop a scalable architecture for future verified data integration.

---

## Visual Showcase

### 01 - Cinematic Homepage

<img src="docs/images/desktop-hero.jpg" width="100%" alt="Cinematic Homepage">

### 02 - Immersive Sacred Environment

<img src="docs/images/desktop-valley.jpg" width="100%" alt="Sacred Environment">

### 03 - Interactive Cultural Storytelling

<img src="docs/images/desktop-story.jpg" width="100%" alt="Cultural Storytelling">

### 04 - Snan Calendar

<img src="docs/images/desktop-calendar.jpg" width="100%" alt="Snan Calendar">

### 05 - Mobile Experience

<div align="center">
<img src="docs/images/mobile-hero.jpg" width="340" alt="Mobile Interface">
</div>

---

## Core Engineering Modules

| Module | Description |
|---|---|
| Cinematic Rendering | Immersive visual environment |
| Sacred Landscape | Procedural 3D scene architecture |
| Sacred Story | Scroll-driven cultural storytelling |
| Sacred Route Map | Interactive spatial exploration |
| Snan Calendar | Pilgrimage schedule interface |
| Pilgrim Guide | Structured visitor information |
| Saarthi | Context-aware information assistant |
| Crowd Twin | Demonstrative crowd simulation |
| Diya Offering | Interactive virtual diya experience |
| Soundscape | Ambient audio architecture |
| Localization | English, Hindi and Marathi |
| Quality Presets | Device capability-based rendering settings |

## System Architecture

```mermaid
flowchart TD
    A[Visitor] --> B[Next.js Application]
    B --> C[Language Selection]
    C --> D[Localized Interface]
    D --> E[Immersive Experience]
    D --> F[Pilgrim Information]
    E --> G[3D Scene Engine]
    E --> H[Scroll Animation]
    E --> I[Soundscape Engine]
    F --> J[Structured Data]
    F --> K[Snan Calendar]
    F --> L[Saarthi Assistant]
    F --> M[Crowd Simulation]
    L --> N[Saarthi API]
    E --> O[Diya Stream API]
```

## Application Workflow

```mermaid
flowchart LR
    A[Open Website] --> B[Select Language]
    B --> C[Explore Sacred Environment]
    C --> D[Discover Cultural Stories]
    D --> E[Explore Calendar and Guide]
    E --> F[Interactive Information Modules]
```

## Technical Architecture

### Rendering Layer

The scene architecture includes procedural textures, lighting presets, physically based material utilities and custom shaders.

Shader modules include:

- Filmic rendering
- God rays
- Sky dome
- Crowd flow visualization
- Transit route visualization
- Procedural backdrop rendering

### Animation Layer

GSAP and Lenis provide the foundation for scroll-driven experiences.

Dedicated timeline modules organize:

- Hero transitions
- Sacred storytelling
- Route map interactions
- Snan timeline animations

### Information Layer

Structured data and validation modules separate pilgrimage information from presentation components.

### Saarthi Assistant

The Saarthi module includes a grounded response component, action schemas and voice interaction utilities.

### Crowd Twin

The crowd simulation module explores demonstrative crowd conditions. It does not represent an authorized live crowd-monitoring system.

---

## Technology Stack

| Technology | Application |
|---|---|
| Next.js | Application framework and API routes |
| TypeScript | Type-safe application development |
| React | Interactive user interfaces |
| Three.js | 3D visualization |
| GSAP | Animation timelines |
| Lenis | Smooth scrolling |
| next-intl | Multilingual routing |
| Zod | Structured data validation |
| WebGL | Graphics rendering |
| Git and GitHub | Version control |

## Development Process

```mermaid
flowchart TD
    A[Problem Identification] --> B[Research and Planning]
    B --> C[Application Architecture]
    C --> D[Visual Design System]
    D --> E[3D Scene Development]
    E --> F[Interactive Modules]
    F --> G[Multilingual Integration]
    G --> H[Build Validation]
    H --> I[GitHub Publication]
```

## Project Structure

```text
Simhastha-Kumbh-2027/
|
|-- docs/
|   |-- images/
|
|-- public/
|
|-- src/
|   |-- app/
|   |-- components/
|   |   |-- scenes/
|   |   |-- sections/
|   |   |-- ui/
|   |
|   |-- data/
|   |-- lib/
|   |   |-- audio/
|   |   |-- capability/
|   |   |-- data/
|   |   |-- i18n/
|   |   |-- realtime/
|   |   |-- saarthi/
|   |   |-- scene/
|   |   |-- sim/
|   |
|   |-- motion/
|
|-- .env.example
|-- package.json
|-- README.md
```

## Installation

### Prerequisites

- Node.js
- npm
- Git

### Clone Repository

```bash
git clone https://github.com/iamprince3/Simhastha-Kumbh-2027.git
cd Simhastha-Kumbh-2027
```

### Install Dependencies

```bash
npm ci
```

### Environment Configuration

Review `.env.example` and configure required environment variables locally.

Never commit private credentials.

### Start Development Server

```bash
npm run dev
```

Open http://localhost:3000

### Production Build

```bash
npm run build
npm start
```

## Application Routes

| Route | Purpose |
|---|---|
| /en | English homepage |
| /hi | Hindi homepage |
| /mr | Marathi homepage |
| /en/pilgrim-guide | Pilgrim guide |
| /en/snan-calendar | Snan calendar |
| /api/saarthi | Assistant endpoint |
| /api/diya-stream | Diya stream endpoint |

## Build Validation

- Production compilation: Passed
- TypeScript compilation: Passed
- Static page generation: 13 pages
- Production server startup: Passed
- GitHub publication: Completed

These results reflect the recorded local build. Comprehensive runtime, accessibility and load testing remain separate validation tasks.

## Future Roadmap

- [x] Application foundation
- [x] Multilingual routing
- [x] Production build
- [x] Public GitHub repository
- [ ] Official information integration
- [ ] Comprehensive accessibility testing
- [ ] Mobile performance benchmarking
- [ ] Production deployment validation

## Disclaimer

This is an independent engineering project. It is not an official government or Kumbh Mela authority platform.

Crowd information is demonstrative. Event dates, transportation routes and pilgrimage information must be independently verified against official announcements.

## Developer

**Prince Kumar**

Electrical Engineering | Emerging Technologies | Engineering Innovation

[GitHub Profile](https://github.com/iamprince3)

---

<div align="center">

### Engineering Technology for Cultural Heritage

**SIMHASTHA KUMBH 2027**

</div>
