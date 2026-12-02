"use client";

import React from "react";
import type { ExpectedImageKey } from "@/lib/sequences/manifest";

interface ArtDirectedMediaProps {
  src: string | null;
  imageKey: ExpectedImageKey;
  expectedFilename: string;
  alt: string;
  className?: string;
  priority?: boolean;
}

const ART_PALETTES: Record<
  ExpectedImageKey,
  {
    bgGradient: string;
    glowPosition: string;
    glowColor: string;
    secondaryColor: string;
  }
> = {
  "samudra-manthan": {
    bgGradient:
      "radial-gradient(ellipse at 65% 32%, rgba(255,214,140,0.48) 0%, rgba(242,226,198,0.92) 52%, #E5D4B8 100%)",
    glowPosition: "64% 34%",
    glowColor: "#D97706",
    secondaryColor: "#C2410C",
  },
  "simhastha-cycle": {
    bgGradient:
      "radial-gradient(circle at 50% 44%, rgba(255,196,120,0.44) 0%, rgba(240,224,200,0.94) 55%, #E0CDAF 100%)",
    glowPosition: "50% 45%",
    glowColor: "#D97706",
    secondaryColor: "#B45309",
  },
  trimbakeshwar: {
    bgGradient:
      "radial-gradient(ellipse at 35% 38%, rgba(255,210,140,0.42) 0%, rgba(226,232,236,0.94) 52%, #CEDCE3 100%)",
    glowPosition: "36% 36%",
    glowColor: "#D97706",
    secondaryColor: "#4A5A6A",
  },
  ramkund: {
    bgGradient:
      "linear-gradient(155deg, #F5E7CE 0%, #E7D2B0 48%, #C7D7DF 100%)",
    glowPosition: "62% 28%",
    glowColor: "#C2410C",
    secondaryColor: "#D97706",
  },
  panchavati: {
    bgGradient:
      "linear-gradient(145deg, #F3E4CA 0%, #E2D5B8 50%, #CAD8C8 100%)",
    glowPosition: "38% 32%",
    glowColor: "#D97706",
    secondaryColor: "#B45309",
  },
  tapovan: {
    bgGradient:
      "linear-gradient(160deg, #E2EFE6 0%, #F1E5CE 52%, #D4E1D9 100%)",
    glowPosition: "52% 26%",
    glowColor: "#D97706",
    secondaryColor: "#2C7A7B",
  },
  sadhugram: {
    bgGradient:
      "linear-gradient(140deg, #F6E6CA 0%, #EDD5B2 50%, #E3C49A 100%)",
    glowPosition: "60% 35%",
    glowColor: "#C2410C",
    secondaryColor: "#D97706",
  },
  kushavarta: {
    bgGradient:
      "linear-gradient(150deg, #DFECEC 0%, #EFE2CA 48%, #D8CBB8 100%)",
    glowPosition: "45% 30%",
    glowColor: "#D97706",
    secondaryColor: "#2C7A7B",
  },
};

function ArchitecturalMotif({ imageKey }: { imageKey: ExpectedImageKey }) {
  const palette = ART_PALETTES[imageKey];

  if (imageKey === "samudra-manthan") {
    return (
      <svg
        viewBox="0 0 800 560"
        className="h-full w-full opacity-65"
        fill="none"
        aria-hidden="true"
      >
        <circle
          cx="510"
          cy="210"
          r="190"
          stroke={palette.glowColor}
          strokeOpacity="0.22"
          strokeDasharray="6 10"
        />
        <circle
          cx="510"
          cy="210"
          r="125"
          stroke={palette.secondaryColor}
          strokeOpacity="0.34"
        />
        <path
          d="M472 132h76l-12 28c32 22 48 54 42 94-7 38-34 68-68 74-34-6-61-36-68-74-6-40 10-72 42-94l-12-28Z"
          stroke={palette.glowColor}
          strokeOpacity="0.65"
          strokeWidth="1.6"
        />
        <path
          d="M0 430 C 180 380, 340 470, 520 420 C 660 385, 740 430, 800 410"
          stroke={palette.glowColor}
          strokeOpacity="0.35"
          strokeWidth="1.5"
        />
        <path
          d="M0 468 C 210 432, 390 505, 590 456 C 700 430, 760 462, 800 450"
          stroke="#F3EBDD"
          strokeOpacity="0.18"
          strokeWidth="1.2"
        />
      </svg>
    );
  }

  if (imageKey === "simhastha-cycle") {
    return (
      <svg
        viewBox="0 0 800 560"
        className="h-full w-full opacity-70"
        fill="none"
        aria-hidden="true"
      >
        <circle
          cx="400"
          cy="260"
          r="210"
          stroke="#F3EBDD"
          strokeOpacity="0.12"
        />
        <circle
          cx="400"
          cy="260"
          r="164"
          stroke={palette.glowColor}
          strokeOpacity="0.35"
          strokeDasharray="3 8"
        />
        <circle
          cx="400"
          cy="260"
          r="88"
          stroke={palette.secondaryColor}
          strokeOpacity="0.25"
        />
        {Array.from({ length: 12 }, (_, idx) => {
          const angle = (idx * Math.PI) / 6 - Math.PI / 2;
          const x1 = 400 + Math.cos(angle) * 170;
          const y1 = 260 + Math.sin(angle) * 170;
          const x2 = 400 + Math.cos(angle) * 210;
          const y2 = 260 + Math.sin(angle) * 210;
          const isSimha = idx === 4;
          return (
            <g key={idx}>
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={isSimha ? "#F5B544" : "#F3EBDD"}
                strokeOpacity={isSimha ? 0.95 : 0.24}
                strokeWidth={isSimha ? 3 : 1.2}
              />
              {isSimha && (
                <circle
                  cx={400 + Math.cos(angle) * 190}
                  cy={260 + Math.sin(angle) * 190}
                  r="11"
                  fill="#FF8A2B"
                  fillOpacity="0.85"
                />
              )}
            </g>
          );
        })}
        <circle cx="400" cy="260" r="14" fill="#F5B544" fillOpacity="0.85" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 800 560"
      className="h-full w-full opacity-60"
      fill="none"
      aria-hidden="true"
    >
      {/* Distant Brahmagiri & Temple Shikharas */}
      <path
        d="M0 365 L120 275 L235 315 L360 215 L485 305 L615 245 L725 295 L800 265 L800 560 L0 560 Z"
        fill="#7E6B56"
        fillOpacity="0.28"
      />
      {/* Ghat Steps & Pavilion Archways */}
      <path
        d="M70 390 h160 v-52 l28-54 l28 54 v52 h150 v-28 h140 v-44 l22-44 l22 44 v44 h110"
        stroke={palette.glowColor}
        strokeOpacity="0.45"
        strokeWidth="1.6"
      />
      <path
        d="M0 392 H800 M0 412 H800 M0 434 H800"
        stroke="#7E6B56"
        strokeOpacity="0.24"
        strokeWidth="1"
      />
      {/* Godavari Water Reflections */}
      <path
        d="M140 468 H340 M410 486 H660 M220 510 H540"
        stroke={palette.glowColor}
        strokeOpacity="0.32"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ArtDirectedMedia({
  src,
  imageKey,
  expectedFilename,
  alt,
  className = "",
  priority = false,
}: ArtDirectedMediaProps) {
  const palette = ART_PALETTES[imageKey];
  const isDev = process.env.NODE_ENV === "development";

  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        className={`h-full w-full object-cover ${className}`}
      />
    );
  }

  return (
    <div
      role="img"
      aria-label={alt}
      style={{ background: palette.bgGradient }}
      className={`relative h-full w-full overflow-hidden ${className}`}
    >
      {/* Atmospheric God-Ray Wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-75"
        style={{
          background: `conic-gradient(from 205deg at ${palette.glowPosition}, transparent 0deg, rgba(245,181,68,0.16) 24deg, transparent 54deg)`,
        }}
      />

      <div className="absolute inset-0">
        <ArchitecturalMotif imageKey={imageKey} />
      </div>

      {/* Dev-only Filename Badge for Easy Asset Drop-In */}
      {isDev && (
        <div className="pointer-events-none absolute top-3 right-3 z-20 rounded-md border border-diya-gold/45 bg-ink/85 px-2.5 py-1 font-mono text-[10px] tracking-wide text-diya-gold backdrop-blur-sm">
          public{expectedFilename}
        </div>
      )}
    </div>
  );
}
