import { useEffect } from "react";
import { animate } from "motion";

const cardTargets = [
  ".sf-card",
  ".sf-workspace section.rounded-2xl",
  ".sf-workspace article.rounded-2xl",
].join(", ");

const interactiveTargets = ["button:not(:disabled)", '[role="tab"]'].join(", ");

const spring = {
  type: "spring" as const,
  stiffness: 520,
  damping: 32,
  mass: 0.35,
};

function getTargets(target: EventTarget | null) {
  if (!(target instanceof Element)) return [];

  const control = target.closest<HTMLElement>(interactiveTargets);
  const card = target.closest<HTMLElement>(cardTargets);

  return Array.from(
    new Set(
      [control, card].filter((item): item is HTMLElement => item !== null),
    ),
  );
}

function animateTarget(element: HTMLElement, scale: number, y = 0) {
  animate(element, { scale, y }, spring);
}

function getHoverScale(element: HTMLElement) {
  return element.matches(cardTargets) ? 1.008 : 1.015;
}

function getPressScale(element: HTMLElement) {
  return element.matches(cardTargets) ? 0.992 : 0.975;
}

export default function MotionInteractions() {
  useEffect(() => {
    const hoverMedia = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    function handlePointerOver(event: PointerEvent) {
      if (!hoverMedia.matches || reducedMotion.matches) return;

      for (const element of getTargets(event.target)) {
        if (!element.contains(event.relatedTarget as Node | null)) {
          animateTarget(element, getHoverScale(element), -1);
        }
      }
    }

    function handlePointerOut(event: PointerEvent) {
      if (!hoverMedia.matches || reducedMotion.matches) return;

      for (const element of getTargets(event.target)) {
        if (!element.contains(event.relatedTarget as Node | null)) {
          animateTarget(element, 1);
        }
      }
    }

    function handlePointerDown(event: PointerEvent) {
      if (reducedMotion.matches) return;

      for (const element of getTargets(event.target)) {
        animateTarget(element, getPressScale(element));
      }
    }

    function handlePointerUp(event: PointerEvent) {
      if (reducedMotion.matches) return;

      for (const element of getTargets(event.target)) {
        const isHovering = hoverMedia.matches && element.matches(":hover");
        animateTarget(
          element,
          isHovering ? getHoverScale(element) : 1,
          isHovering ? -1 : 0,
        );
      }
    }

    document.addEventListener("pointerover", handlePointerOver);
    document.addEventListener("pointerout", handlePointerOut);
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("pointerup", handlePointerUp);
    document.addEventListener("pointercancel", handlePointerUp);

    return () => {
      document.removeEventListener("pointerover", handlePointerOver);
      document.removeEventListener("pointerout", handlePointerOut);
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("pointerup", handlePointerUp);
      document.removeEventListener("pointercancel", handlePointerUp);
    };
  }, []);

  return null;
}
