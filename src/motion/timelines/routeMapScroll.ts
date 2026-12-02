"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

export interface RouteMapScrollOptions {
  triggerEl: HTMLElement;
  corridorPathEl: SVGPathElement | null;
  nashikPathEl: SVGPathElement | null;
  nodeEls: HTMLElement[];
  reducedMotion: boolean;
}

export function createRouteMapTimeline({
  triggerEl,
  corridorPathEl,
  nashikPathEl,
  nodeEls,
  reducedMotion,
}: RouteMapScrollOptions): gsap.Context {
  gsap.registerPlugin(ScrollTrigger);

  return gsap.context(() => {
    const paths = [corridorPathEl, nashikPathEl].filter(
      (p): p is SVGPathElement => p !== null
    );

    if (reducedMotion) {
      paths.forEach((path) => {
        const len = path.getTotalLength();
        gsap.set(path, {
          strokeDasharray: len,
          strokeDashoffset: 0,
        });
      });
      if (nodeEls.length > 0) {
        gsap.set(nodeEls, { opacity: 1, y: 0, clearProps: "transform" });
      }
      return;
    }

    paths.forEach((path) => {
      const len = path.getTotalLength();
      gsap.set(path, {
        strokeDasharray: len,
        strokeDashoffset: len,
      });
    });

    if (nodeEls.length > 0) {
      gsap.set(nodeEls, { opacity: 0, y: 14 });
    }

    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: triggerEl,
        start: "top 80%",
        end: "center 40%",
        scrub: 0.65,
        invalidateOnRefresh: true,
      },
    });

    if (corridorPathEl) {
      tl.to(corridorPathEl, {
        strokeDashoffset: 0,
        duration: 0.45,
        ease: "none",
      });
    }

    if (nashikPathEl) {
      tl.to(
        nashikPathEl,
        {
          strokeDashoffset: 0,
          duration: 0.75,
          ease: "none",
        },
        corridorPathEl ? "-=0.15" : 0
      );
    }

    if (nodeEls.length > 0) {
      tl.to(
        nodeEls,
        {
          opacity: 1,
          y: 0,
          duration: 0.35,
          stagger: 0.12,
          ease: "power2.out",
        },
        0.12
      );
    }
  }, triggerEl);
}

export interface PlacesGalleryMotionOptions {
  galleryEl: HTMLElement;
  cardEls: HTMLElement[];
  reducedMotion: boolean;
  skipReveal?: boolean;
}

export function createPlacesGalleryMotion({
  galleryEl,
  cardEls,
  reducedMotion,
  skipReveal = false,
}: PlacesGalleryMotionOptions): gsap.Context {
  gsap.registerPlugin(ScrollTrigger);

  return gsap.context(() => {
    if (reducedMotion || skipReveal || cardEls.length === 0) {
      gsap.set(cardEls, { clearProps: "transform,opacity" });
      return;
    }

    gsap.fromTo(
      cardEls,
      {
        y: 50,
        opacity: 0,
      },
      {
        y: 0,
        opacity: 1,
        duration: 0.8,
        stagger: 0.11,
        ease: "power3.out",
        clearProps: "transform,opacity",
        scrollTrigger: {
          trigger: galleryEl,
          start: "top 84%",
          once: true,
        },
      }
    );
  }, galleryEl);
}
