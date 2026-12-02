"use client";

import React, { useEffect, useRef } from "react";

export interface ScrollSequenceCanvasProps {
  progressRef: React.MutableRefObject<number>;
  desktopFrames: string[];
  mobileFrames: string[];
  keyframeUrl: string | null;
  maxDpr?: number;
  particleCount?: number;
  reducedMotion?: boolean;
  onModeDetected?: (mode: "frames" | "procedural") => void;
  className?: string;
}

interface DiyaParticle {
  x: number;
  y: number;
  speedX: number;
  speedY: number;
  size: number;
  phase: number;
  type: "river" | "spark";
}

interface Rgb {
  r: number;
  g: number;
  b: number;
}

interface SkyStop {
  t: number;
  zenith: Rgb;
  mid: Rgb;
  horizon: Rgb;
  sunGlow: Rgb;
  sunAlpha: number;
  sunY: number;
  lampIntensity: number;
  starAlpha: number;
  waterTop: Rgb;
  waterBottom: Rgb;
}

const SKY_KEYFRAMES: SkyStop[] = [
  {
    // 0.00: Brahma Muhurta Dawn
    t: 0.0,
    zenith: { r: 7, g: 12, b: 24 },
    mid: { r: 17, g: 29, b: 50 },
    horizon: { r: 58, g: 68, b: 96 },
    sunGlow: { r: 185, g: 158, b: 145 },
    sunAlpha: 0.18,
    sunY: 0.64,
    lampIntensity: 0.45,
    starAlpha: 0.55,
    waterTop: { r: 21, g: 31, b: 52 },
    waterBottom: { r: 7, g: 11, b: 20 },
  },
  {
    // 0.28: Pratah Sunrise
    t: 0.28,
    zenith: { r: 16, g: 31, b: 56 },
    mid: { r: 49, g: 63, b: 90 },
    horizon: { r: 224, g: 145, b: 78 },
    sunGlow: { r: 245, g: 181, b: 68 },
    sunAlpha: 0.72,
    sunY: 0.53,
    lampIntensity: 0.16,
    starAlpha: 0.05,
    waterTop: { r: 76, g: 70, b: 78 },
    waterBottom: { r: 12, g: 20, b: 36 },
  },
  {
    // 0.52: Madhyahna Serene Daylight
    t: 0.52,
    zenith: { r: 18, g: 43, b: 74 },
    mid: { r: 44, g: 78, b: 112 },
    horizon: { r: 178, g: 158, b: 122 },
    sunGlow: { r: 243, g: 218, b: 164 },
    sunAlpha: 0.56,
    sunY: 0.34,
    lampIntensity: 0.05,
    starAlpha: 0.0,
    waterTop: { r: 42, g: 68, b: 96 },
    waterBottom: { r: 11, g: 18, b: 32 },
  },
  {
    // 0.76: Godhuli Dusk & Aarti Hour
    t: 0.76,
    zenith: { r: 12, g: 19, b: 38 },
    mid: { r: 46, g: 34, b: 58 },
    horizon: { r: 224, g: 114, b: 44 },
    sunGlow: { r: 255, g: 138, b: 43 },
    sunAlpha: 0.85,
    sunY: 0.59,
    lampIntensity: 0.82,
    starAlpha: 0.18,
    waterTop: { r: 78, g: 44, b: 40 },
    waterBottom: { r: 9, g: 14, b: 26 },
  },
  {
    // 1.00: Nisha Diya Night
    t: 1.0,
    zenith: { r: 7, g: 11, b: 20 },
    mid: { r: 11, g: 18, b: 32 },
    horizon: { r: 28, g: 34, b: 52 },
    sunGlow: { r: 245, g: 181, b: 68 },
    sunAlpha: 0.22,
    sunY: 0.66,
    lampIntensity: 1.0,
    starAlpha: 0.78,
    waterTop: { r: 14, g: 22, b: 38 },
    waterBottom: { r: 7, g: 11, b: 20 },
  },
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(a: Rgb, b: Rgb, t: number): Rgb {
  return {
    r: Math.round(lerp(a.r, b.r, t)),
    g: Math.round(lerp(a.g, b.g, t)),
    b: Math.round(lerp(a.b, b.b, t)),
  };
}

function rgbStr(c: Rgb, alpha = 1): string {
  return `rgba(${c.r}, ${c.g}, ${c.b}, ${alpha})`;
}

function sampleSkyState(progress: number): SkyStop {
  const clamped = Math.min(1, Math.max(0, progress));
  for (let i = 0; i < SKY_KEYFRAMES.length - 1; i++) {
    const start = SKY_KEYFRAMES[i];
    const end = SKY_KEYFRAMES[i + 1];
    if (clamped >= start.t && clamped <= end.t) {
      const localT = (clamped - start.t) / (end.t - start.t || 1);
      return {
        t: clamped,
        zenith: lerpRgb(start.zenith, end.zenith, localT),
        mid: lerpRgb(start.mid, end.mid, localT),
        horizon: lerpRgb(start.horizon, end.horizon, localT),
        sunGlow: lerpRgb(start.sunGlow, end.sunGlow, localT),
        sunAlpha: lerp(start.sunAlpha, end.sunAlpha, localT),
        sunY: lerp(start.sunY, end.sunY, localT),
        lampIntensity: lerp(start.lampIntensity, end.lampIntensity, localT),
        starAlpha: lerp(start.starAlpha, end.starAlpha, localT),
        waterTop: lerpRgb(start.waterTop, end.waterTop, localT),
        waterBottom: lerpRgb(start.waterBottom, end.waterBottom, localT),
      };
    }
  }
  return SKY_KEYFRAMES[SKY_KEYFRAMES.length - 1];
}

function createDiyaSprite(): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const sprite = document.createElement("canvas");
  sprite.width = 64;
  sprite.height = 64;
  const sctx = sprite.getContext("2d");
  if (!sctx) return null;

  const grad = sctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  grad.addColorStop(0, "rgba(255, 240, 198, 1)");
  grad.addColorStop(0.22, "rgba(245, 181, 68, 0.85)");
  grad.addColorStop(0.55, "rgba(255, 138, 43, 0.28)");
  grad.addColorStop(1, "rgba(255, 138, 43, 0)");

  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 64, 64);
  return sprite;
}

export function ScrollSequenceCanvas({
  progressRef,
  desktopFrames,
  mobileFrames,
  keyframeUrl,
  maxDpr = 1.5,
  particleCount = 28,
  reducedMotion = false,
  onModeDetected,
  className = "",
}: ScrollSequenceCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const inViewRef = useRef(true);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    const isMobileViewport = window.matchMedia("(max-width: 767px)").matches;
    const frameUrls =
      isMobileViewport && mobileFrames.length > 0
        ? mobileFrames
        : desktopFrames.length > 0
          ? desktopFrames
          : mobileFrames;

    const hasFrameSequence = frameUrls.length > 0;
    onModeDetected?.(hasFrameSequence ? "frames" : "procedural");

    let width = 0;
    let height = 0;
    let dpr = 1;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const observer = new IntersectionObserver(
      (entries) => {
        inViewRef.current = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.01 }
    );
    observer.observe(canvas);

    // Progressive image frame cache when real frames exist in public/sequences/
    const loadedImages: (HTMLImageElement | null)[] = new Array(
      frameUrls.length
    ).fill(null);
    let keyframeImg: HTMLImageElement | null = null;
    let disposed = false;

    if (hasFrameSequence) {
      if (keyframeUrl) {
        const kf = new Image();
        kf.decoding = "async";
        kf.onload = () => {
          if (!disposed) keyframeImg = kf;
        };
        kf.src = keyframeUrl;
      }

      // Progressive priority loading: key stride first, then remaining frames
      const orderedIndices: number[] = [];
      const stride = Math.max(1, Math.floor(frameUrls.length / 12));
      for (let i = 0; i < frameUrls.length; i += stride) orderedIndices.push(i);
      for (let i = 0; i < frameUrls.length; i++) {
        if (i % stride !== 0) orderedIndices.push(i);
      }

      let cursor = 0;
      const loadBatch = () => {
        if (disposed || cursor >= orderedIndices.length) return;
        const batchEnd = Math.min(orderedIndices.length, cursor + 4);
        for (let b = cursor; b < batchEnd; b++) {
          const idx = orderedIndices[b];
          const img = new Image();
          img.decoding = "async";
          img.onload = () => {
            if (!disposed) {
              loadedImages[idx] = img;
            }
          };
          img.src = frameUrls[idx];
        }
        cursor = batchEnd;
        if (cursor < orderedIndices.length) {
          window.setTimeout(loadBatch, 60);
        }
      };
      loadBatch();
    }

    // Procedural particles & stars (deterministic seeded distribution)
    const stars = Array.from({ length: 48 }, (_, i) => ({
      x: ((i * 73 + 19) % 100) / 100,
      y: ((i * 41 + 11) % 44) / 100,
      radius: i % 5 === 0 ? 1.4 : 0.9,
      phase: i * 0.7,
    }));

    const particles: DiyaParticle[] = Array.from(
      { length: particleCount },
      (_, i) => ({
        x: ((i * 37 + 13) % 100) / 100,
        y:
          i % 3 === 0
            ? 0.48 + ((i * 19) % 24) / 100
            : 0.65 + ((i * 29) % 30) / 100,
        speedX: 0.004 + (i % 5) * 0.0016,
        speedY: i % 3 === 0 ? -0.009 - (i % 4) * 0.0025 : 0,
        size: i % 3 === 0 ? 16 + (i % 4) * 4 : 20 + (i % 5) * 5,
        phase: i * 1.13,
        type: i % 3 === 0 ? "spark" : "river",
      })
    );

    const diyaSprite = createDiyaSprite();

    const drawImageCover = (img: HTMLImageElement) => {
      const imgAspect = img.naturalWidth / (img.naturalHeight || 1);
      const canvasAspect = width / (height || 1);
      let drawW = width;
      let drawH = height;
      let offsetX = 0;
      let offsetY = 0;

      if (canvasAspect > imgAspect) {
        drawW = width;
        drawH = width / imgAspect;
        offsetY = (height - drawH) * 0.5;
      } else {
        drawH = height;
        drawW = height * imgAspect;
        offsetX = (width - drawW) * 0.5;
      }

      ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
    };

    const drawProceduralGodavari = (progress: number, timeSec: number) => {
      const sky = sampleSkyState(progress);
      const horizonY = height * 0.62;

      // 1. Sky vertical gradient
      const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
      skyGrad.addColorStop(0, rgbStr(sky.zenith));
      skyGrad.addColorStop(0.56, rgbStr(sky.mid));
      skyGrad.addColorStop(1, rgbStr(sky.horizon));
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, horizonY + 2);

      // 2. Stars during Brahma Muhurta & Nisha night
      if (sky.starAlpha > 0.02) {
        for (const s of stars) {
          const twinkle =
            0.65 + 0.35 * Math.sin(timeSec * 1.1 + s.phase);
          ctx.fillStyle = `rgba(243, 235, 221, ${sky.starAlpha * twinkle})`;
          ctx.beginPath();
          ctx.arc(s.x * width, s.y * height, s.radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 3. Solar / horizon luminance orb + Volumetric God-Rays
      const sunX = width * lerp(0.68, 0.44, progress);
      const sunY = height * sky.sunY;
      const sunRadius = Math.max(width, height) * 0.42;
      const sunGrad = ctx.createRadialGradient(
        sunX,
        sunY,
        4,
        sunX,
        sunY,
        sunRadius
      );
      sunGrad.addColorStop(0, rgbStr(sky.sunGlow, Math.min(1, sky.sunAlpha * 0.95)));
      sunGrad.addColorStop(0.32, rgbStr(sky.sunGlow, sky.sunAlpha * 0.4));
      sunGrad.addColorStop(1, rgbStr(sky.sunGlow, 0));
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, width, horizonY + 36);

      // Diagonal golden god-rays sweeping down across the river mist
      const rayStrength = 0.06 + sky.sunAlpha * 0.14;
      for (let rayIdx = 0; rayIdx < 5; rayIdx++) {
        const sway = reducedMotion ? 0 : Math.sin(timeSec * 0.35 + rayIdx * 1.4) * width * 0.018;
        const spread = (rayIdx - 2) * width * 0.12 + sway;
        const topW = width * 0.04;
        const bottomW = width * 0.18;
        const rayGrad = ctx.createLinearGradient(sunX, 0, sunX + spread, horizonY);
        rayGrad.addColorStop(0, rgbStr(sky.sunGlow, rayStrength));
        rayGrad.addColorStop(0.65, rgbStr(sky.sunGlow, rayStrength * 0.42));
        rayGrad.addColorStop(1, rgbStr(sky.sunGlow, 0));
        ctx.fillStyle = rayGrad;
        ctx.beginPath();
        ctx.moveTo(sunX - topW, 0);
        ctx.lineTo(sunX + topW, 0);
        ctx.lineTo(sunX + spread + bottomW, horizonY);
        ctx.lineTo(sunX + spread - bottomW, horizonY);
        ctx.closePath();
        ctx.fill();
      }

      // 4. Distant Brahmagiri ridge silhouette
      ctx.fillStyle =
        progress > 0.72 ? "rgba(9, 14, 26, 0.92)" : "rgba(18, 28, 46, 0.62)";
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      ctx.lineTo(width * 0.08, horizonY - height * 0.06);
      ctx.lineTo(width * 0.22, horizonY - height * 0.11);
      ctx.lineTo(width * 0.36, horizonY - height * 0.055);
      ctx.lineTo(width * 0.52, horizonY - height * 0.085);
      ctx.lineTo(width * 0.69, horizonY - height * 0.04);
      ctx.lineTo(width * 0.86, horizonY - height * 0.095);
      ctx.lineTo(width, horizonY - height * 0.05);
      ctx.lineTo(width, horizonY + 2);
      ctx.closePath();
      ctx.fill();

      // 5. Architectural Godavari Ghat & Temple Shikhara silhouette
      const ghatBaseY = horizonY;
      ctx.fillStyle = "#080E1A";
      ctx.beginPath();
      ctx.moveTo(0, ghatBaseY + 2);
      ctx.lineTo(0, ghatBaseY - height * 0.045);

      // Left temple shikhara & mandapa cluster
      ctx.lineTo(width * 0.09, ghatBaseY - height * 0.045);
      ctx.lineTo(width * 0.11, ghatBaseY - height * 0.095);
      ctx.lineTo(width * 0.125, ghatBaseY - height * 0.15);
      ctx.lineTo(width * 0.14, ghatBaseY - height * 0.095);
      ctx.lineTo(width * 0.16, ghatBaseY - height * 0.045);

      // Stepped Ramkund ghat terrace
      ctx.lineTo(width * 0.28, ghatBaseY - height * 0.045);
      ctx.lineTo(width * 0.295, ghatBaseY - height * 0.07);
      ctx.lineTo(width * 0.36, ghatBaseY - height * 0.07);
      ctx.lineTo(width * 0.375, ghatBaseY - height * 0.032);
      ctx.lineTo(width * 0.54, ghatBaseY - height * 0.032);

      // Right Panchavati pavilion & spire
      ctx.lineTo(width * 0.56, ghatBaseY - height * 0.068);
      ctx.lineTo(width * 0.68, ghatBaseY - height * 0.068);
      ctx.lineTo(width * 0.71, ghatBaseY - height * 0.13);
      ctx.lineTo(width * 0.73, ghatBaseY - height * 0.185);
      ctx.lineTo(width * 0.75, ghatBaseY - height * 0.13);
      ctx.lineTo(width * 0.78, ghatBaseY - height * 0.068);
      ctx.lineTo(width * 0.88, ghatBaseY - height * 0.05);
      ctx.lineTo(width, ghatBaseY - height * 0.038);
      ctx.lineTo(width, ghatBaseY + 2);
      ctx.closePath();
      ctx.fill();

      // Subtle warm stone rim divider along the ghat steps
      ctx.fillStyle = rgbStr(sky.sunGlow, 0.18 + sky.lampIntensity * 0.12);
      ctx.fillRect(0, ghatBaseY - 1.5, width, 2);

      // 6. Godavari River water plane
      const waterGrad = ctx.createLinearGradient(0, horizonY, 0, height);
      waterGrad.addColorStop(0, rgbStr(sky.waterTop));
      waterGrad.addColorStop(0.55, rgbStr(sky.waterBottom));
      waterGrad.addColorStop(1, rgbStr(sky.waterBottom, 0.92));
      ctx.fillStyle = waterGrad;
      ctx.fillRect(0, horizonY, width, height - horizonY);

      // 7. Specular sun / diya column shimmer across water ripples
      const reflectionColumnX = sunX;
      const rows = 32;
      for (let r = 0; r < rows; r++) {
        const frac = r / rows;
        const y = horizonY + 6 + Math.pow(frac, 1.32) * (height - horizonY - 10);
        const wave = Math.sin((reducedMotion ? 0 : timeSec * 1.45) + r * 0.9) * (8 + frac * 16);
        const bandW =
          (28 + frac * 135) *
          (0.65 + 0.35 * Math.sin(r * 1.7 + (reducedMotion ? 0 : timeSec)));
        const alpha = (0.34 - frac * 0.22) * (0.4 + sky.sunAlpha * 0.65);

        ctx.fillStyle = rgbStr(sky.sunGlow, Math.max(0.04, alpha));
        ctx.fillRect(
          reflectionColumnX - bandW * 0.5 + wave,
          y,
          bandW,
          2 + frac * 1.6
        );
      }

      // Soft warm horizon mist band
      const mistGrad = ctx.createLinearGradient(0, horizonY - height * 0.05, 0, horizonY + height * 0.08);
      mistGrad.addColorStop(0, rgbStr(sky.sunGlow, 0));
      mistGrad.addColorStop(0.5, rgbStr(sky.sunGlow, 0.1 + sky.sunAlpha * 0.08));
      mistGrad.addColorStop(1, rgbStr(sky.sunGlow, 0));
      ctx.fillStyle = mistGrad;
      ctx.fillRect(0, horizonY - height * 0.05, width, height * 0.13);

      // 8. Architectural Ghat Stone Lamps (lit softly at dawn & bright at dusk/night)
      if (diyaSprite && sky.lampIntensity > 0.06) {
        const ghatLampPositions = [
          0.125, 0.19, 0.24, 0.32, 0.36, 0.44, 0.51, 0.59, 0.65, 0.73, 0.81, 0.89,
        ];
        for (let i = 0; i < ghatLampPositions.length; i++) {
          const lx = ghatLampPositions[i] * width;
          const ly = horizonY - (i % 3 === 0 ? 12 : 6);
          const flicker = 0.88 + 0.12 * Math.sin(timeSec * 3.1 + i * 2.1);
          const radius = (16 + (i % 2) * 8) * sky.lampIntensity * flicker;

          ctx.globalAlpha = Math.min(1, sky.lampIntensity * 0.9);
          ctx.drawImage(
            diyaSprite,
            lx - radius,
            ly - radius,
            radius * 2,
            radius * 2
          );

          // Water reflection of each ghat lamp
          ctx.globalAlpha = Math.min(0.45, sky.lampIntensity * 0.36);
          ctx.drawImage(
            diyaSprite,
            lx - radius * 0.85,
            horizonY + 8 + (i % 3) * 7,
            radius * 1.7,
            radius * 2.3
          );
        }
        ctx.globalAlpha = 1;
      }

      // 9. Drifting Diya Particles on the Godavari & warm evening sparks
      if (diyaSprite) {
        const riverVisibility = 0.22 + sky.lampIntensity * 0.78;
        const sparkVisibility = Math.max(0, (progress - 0.42) / 0.58);

        for (const p of particles) {
          if (p.type === "spark" && sparkVisibility <= 0.02) continue;

          const driftT = reducedMotion ? 0 : timeSec;
          const px = ((p.x + driftT * p.speedX) % 1.08 - 0.04) * width;
          const pyRaw =
            p.type === "spark"
              ? ((p.y + driftT * p.speedY + 1) % 0.64)
              : p.y + Math.sin(driftT * 1.2 + p.phase) * 0.004;
          const py = pyRaw * height;

          const pulse = 0.8 + 0.2 * Math.sin(timeSec * 2.6 + p.phase);
          const alpha =
            p.type === "spark"
              ? sparkVisibility * 0.65 * pulse
              : riverVisibility * 0.85 * pulse;

          const drawSize = p.size * (p.type === "river" ? 1 : 0.75);
          ctx.globalAlpha = Math.min(1, Math.max(0, alpha));
          ctx.drawImage(
            diyaSprite,
            px - drawSize * 0.5,
            py - drawSize * 0.5,
            drawSize,
            drawSize
          );
        }
        ctx.globalAlpha = 1;
      }
    };

    let rafId = 0;
    const startTime = performance.now();

    const renderFrame = (now: number) => {
      if (disposed) return;

      if (inViewRef.current) {
        const progress = progressRef.current;
        const timeSec = (now - startTime) * 0.001;

        if (hasFrameSequence) {
          const targetIndex = Math.min(
            frameUrls.length - 1,
            Math.max(0, Math.round(progress * (frameUrls.length - 1)))
          );

          let imgToDraw = loadedImages[targetIndex];
          if (!imgToDraw) {
            // Find nearest already-loaded frame
            for (let offset = 1; offset < frameUrls.length; offset++) {
              const prev = loadedImages[targetIndex - offset];
              const next = loadedImages[targetIndex + offset];
              if (prev) {
                imgToDraw = prev;
                break;
              }
              if (next) {
                imgToDraw = next;
                break;
              }
            }
          }

          if (imgToDraw) {
            drawImageCover(imgToDraw);
          } else if (keyframeImg) {
            drawImageCover(keyframeImg);
          } else {
            drawProceduralGodavari(progress, timeSec);
          }
        } else {
          drawProceduralGodavari(progress, timeSec);
        }
      }

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    rafId = window.requestAnimationFrame(renderFrame);

    let lastObservedProgress = -1;
    let reducedSyncTimer = 0;
    if (reducedMotion) {
      reducedSyncTimer = window.setInterval(() => {
        if (!disposed && progressRef.current !== lastObservedProgress) {
          lastObservedProgress = progressRef.current;
          renderFrame(performance.now());
        }
      }, 120);
    }

    const handleResize = () => {
      resize();
      if (reducedMotion) {
        renderFrame(performance.now());
      }
    };
    window.addEventListener("resize", handleResize);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      if (reducedSyncTimer) {
        window.clearInterval(reducedSyncTimer);
      }
      window.removeEventListener("resize", handleResize);
      observer.disconnect();
    };
  }, [
    desktopFrames,
    mobileFrames,
    keyframeUrl,
    maxDpr,
    particleCount,
    reducedMotion,
    progressRef,
    onModeDetected,
  ]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`block h-full w-full ${className}`}
    />
  );
}
