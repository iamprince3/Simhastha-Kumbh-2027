"use client";

import React, { useEffect, useRef } from "react";
import { useCapability } from "@/lib/capability/CapabilityProvider";
import { useScrollController } from "@/motion/ScrollProvider";

const MAX_EMBERS = 40;

interface EmberParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
}

function createEmberSprite(): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const sprite = document.createElement("canvas");
  sprite.width = 48;
  sprite.height = 48;
  const ctx = sprite.getContext("2d");
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(24, 24, 1, 24, 24, 23);
  grad.addColorStop(0, "rgba(255, 238, 188, 1)");
  grad.addColorStop(0.28, "rgba(245, 181, 68, 0.85)");
  grad.addColorStop(0.6, "rgba(255, 138, 43, 0.25)");
  grad.addColorStop(1, "rgba(255, 138, 43, 0)");

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 48, 48);
  return sprite;
}

export function EmberParticles() {
  const { effectiveReducedMotion, capability } = useCapability();
  const { getScrollVelocity } = useScrollController();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (effectiveReducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const count = Math.min(MAX_EMBERS, capability.tier === "low" ? 20 : 40);
    const maxDpr = Math.min(capability.maxDpr, 1.5);

    let width = 0;
    let height = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const sprite = createEmberSprite();
    if (!sprite) return;

    const embers: EmberParticle[] = Array.from({ length: count }, (_, i) => ({
      x: ((i * 67 + 23) % 100) / 100,
      y: ((i * 43 + 17) % 100) / 100,
      vx: ((i % 7) - 3) * 0.0035,
      vy: -(0.012 + (i % 5) * 0.0045),
      size: 10 + (i % 5) * 4,
      alpha: 0.22 + (i % 4) * 0.12,
      phase: i * 0.9,
    }));

    let rafId = 0;
    let lastTime = performance.now();
    let smoothedVelocity = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) * 0.001);
      lastTime = now;

      if (!document.hidden) {
        const rawVelocity = getScrollVelocity();
        smoothedVelocity += (rawVelocity - smoothedVelocity) * 0.14;

        ctx.clearRect(0, 0, width, height);

        const speedFactor = Math.min(2.8, Math.abs(smoothedVelocity) * 0.045);
        const directionalBias = Math.max(-1.6, Math.min(1.6, smoothedVelocity * 0.03));

        for (const p of embers) {
          const sway = Math.sin(now * 0.0012 + p.phase) * 0.006;
          p.x = (p.x + (p.vx + sway) * dt + 1) % 1;
          p.y =
            (p.y + (p.vy * (1 + speedFactor) - directionalBias * 0.035) * dt + 1) %
            1;

          const flicker = 0.72 + 0.28 * Math.sin(now * 0.0032 + p.phase);
          const px = p.x * width;
          const py = p.y * height;
          const streakY = 1 + speedFactor * 0.55;

          ctx.globalAlpha = Math.min(0.85, p.alpha * flicker + speedFactor * 0.08);
          ctx.drawImage(
            sprite,
            px - p.size * 0.5,
            py - (p.size * streakY) * 0.5,
            p.size,
            p.size * streakY
          );
        }
        ctx.globalAlpha = 1;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    window.addEventListener("resize", resize);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [effectiveReducedMotion, capability.maxDpr, capability.tier, getScrollVelocity]);

  if (effectiveReducedMotion) {
    return null;
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30 h-full w-full"
    />
  );
}
