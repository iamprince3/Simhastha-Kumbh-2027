"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";

export interface LiquidPillOption<T extends string> {
  id: T;
  label: React.ReactNode;
  ariaLabel?: string;
}

interface LiquidGlassPillBarProps<T extends string> {
  options: readonly LiquidPillOption<T>[];
  activeId: T;
  onSelect: (id: T) => void;
  ariaLabel: string;
  className?: string;
  compact?: boolean;
}

/**
 * Floating iOS Liquid Glass pill tab bar with spring-physics sliding indicator
 * (`cubic-bezier(0.32, 1.18, 0.36, 1)`) and tactile press scale.
 */
export function LiquidGlassPillBar<T extends string>({
  options,
  activeId,
  onSelect,
  ariaLabel,
  className = "",
  compact = false,
}: LiquidGlassPillBarProps<T>) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState<{
    left: number;
    width: number;
    ready: boolean;
  }>({ left: 0, width: 0, ready: false });

  const syncIndicator = useCallback(() => {
    const activeBtn = btnRefs.current[activeId];
    if (!activeBtn) return;
    setIndicator({
      left: activeBtn.offsetLeft,
      width: activeBtn.offsetWidth,
      ready: true,
    });
  }, [activeId]);

  useEffect(() => {
    const raf = window.requestAnimationFrame(syncIndicator);
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === "undefined") {
      return () => window.cancelAnimationFrame(raf);
    }
    const ro = new ResizeObserver(syncIndicator);
    ro.observe(container);
    window.addEventListener("resize", syncIndicator);
    return () => {
      window.cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("resize", syncIndicator);
    };
  }, [syncIndicator, options]);

  return (
    <div
      ref={containerRef}
      role="tablist"
      aria-label={ariaLabel}
      className={`liquid-glass-surface relative inline-flex max-w-full flex-nowrap items-center gap-0.5 overflow-x-auto [scrollbar-width:none] rounded-full p-1 ${className}`}
    >
      <span
        aria-hidden="true"
        className="liquid-glass-pill-active pointer-events-none absolute top-1 bottom-1 left-0 rounded-full shadow-md"
        style={{
          opacity: indicator.ready ? 1 : 0,
          width: `${indicator.width}px`,
          transform: `translate3d(${indicator.left}px, 0, 0)`,
          transition:
            "transform 420ms var(--spring-ease), width 420ms var(--spring-ease), opacity 180ms ease",
        }}
      />

      {options.map((opt) => {
        const selected = opt.id === activeId;
        return (
          <button
            key={opt.id}
            ref={(el) => {
              btnRefs.current[opt.id] = el;
            }}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-label={opt.ariaLabel}
            onClick={() => onSelect(opt.id)}
            className={`relative z-10 inline-flex shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-full font-medium transition-[color,transform] duration-200 active:scale-95 ${
              compact
                ? "min-h-[34px] px-2.5 py-1 text-[11px] sm:px-3 sm:text-xs"
                : "min-h-[38px] px-3 py-1.5 text-xs sm:px-4"
            } ${
              selected
                ? "font-semibold text-[var(--glass-pill-active-fg)]"
                : "text-muted-ash hover:text-sacred-ivory"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

interface LiquidGlassSheetProps {
  open: boolean;
  onClose: () => void;
  ariaLabelledBy?: string;
  ariaLabel?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}

/**
 * Spatial Liquid Glass modal/bottom-sheet with rubber-band swipe-down dismissal,
 * Escape support, and frosted spring morphing.
 */
export function LiquidGlassSheet({
  open,
  onClose,
  ariaLabelledBy,
  ariaLabel,
  maxWidthClass = "max-w-xl",
  children,
}: LiquidGlassSheetProps) {
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const draggingRef = useRef<{ active: boolean; startY: number }>({
    active: false,
    startY: 0,
  });

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = { active: true, startY: e.clientY };
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current.active) return;
    const dy = e.clientY - draggingRef.current.startY;
    if (dy > 0) {
      setDragY(dy * 0.72);
    } else {
      setDragY(Math.max(-18, dy * 0.18));
    }
  };

  const handleDragEnd = () => {
    if (!draggingRef.current.active) return;
    draggingRef.current.active = false;
    setIsDragging(false);
    if (dragY > 84) {
      setDragY(0);
      onClose();
    } else {
      setDragY(0);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[var(--hero-scrim-color)] p-3 backdrop-blur-sm transition-opacity duration-300 sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={ariaLabelledBy}
        aria-label={ariaLabel}
        data-lenis-prevent
        onClick={(e) => e.stopPropagation()}
        style={{
          transform: `translate3d(0, ${dragY.toFixed(1)}px, 0) scale(${
            dragY > 0 ? Math.max(0.94, 1 - dragY * 0.0005).toFixed(3) : "1"
          })`,
          transition: isDragging
            ? "none"
            : "transform 440ms var(--spring-ease), opacity 280ms ease",
        }}
        className={`liquid-glass-strong max-h-[84dvh] w-full ${maxWidthClass} overflow-y-auto rounded-3xl p-5 sm:p-6`}
      >
        <div
          role="presentation"
          onPointerDown={handleDragStart}
          onPointerMove={handleDragMove}
          onPointerUp={handleDragEnd}
          onPointerCancel={handleDragEnd}
          className="mx-auto mb-3 flex w-full cursor-grab touch-none justify-center py-1 active:cursor-grabbing"
        >
          <span className="h-1.5 w-11 rounded-full bg-[var(--hairline)]" />
        </div>
        {children}
      </div>
    </div>
  );
}
