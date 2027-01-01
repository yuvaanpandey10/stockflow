import { useEffect } from "react";
import { animate } from "motion";

const cardTargets = [
  ".sf-card",
  ".sf-workspace section.rounded-2xl",
  ".sf-workspace article.rounded-2xl",
].join(", ");

const interactiveTargets = [
  "button:not(:disabled)",
  '[role="tab"]',
  cardTargets,
].join(", ");

const spring = {
  type: "spring" as const,
  stiffness: 520,
  damping: 32,
  mass: 0.35,
};

function getTarget(target: EventTarget | null) {
  if (!(target instanceof Element)) return null;
  return target.closest<HTMLElement>(interactiveTargets);
}

function animateTarget(element: HTMLElement, scale: number, y = 0) {
  animate(element, { scale, y }, spring);
}

function getHoverScale(element: HTMLElement) {
  return element.matches(cardTargets) ? 1.008 : 1.015;
}

export default function MotionInteractions() {
  useEffect(() => {
    const hoverMedia = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    function handlePointerOver(event: PointerEvent) {
      if (!hoverMedia.matches || reducedMotion.matches) return;

      const element = getTarget(event.target);
      if (!element || element.contains(event.relatedTarget as Node | null)) {
        return;
      }

      animateTarget(element, getHoverScale(element), -1);
    }

    function handlePointerOut(event: PointerEvent) {
      if (!hoverMedia.matches || reducedMotion.matches) return;

      const element = getTarget(event.target);
      if (!element || element.contains(event.relatedTarget as Node | null)) {
        return;
      }

      animateTarget(element, 1);
    }

    function handlePointerDown(event: PointerEvent) {
      if (reducedMotion.matches) return;

      const element = getTarget(event.target);
      if (!element) return;

      animateTarget(element, 0.975);
    }

    function handlePointerUp(event: PointerEvent) {
      if (reducedMotion.matches) return;

      const element = getTarget(event.target);
      if (!element) return;

      const isHovering = hoverMedia.matches && element.matches(":hover");
      animateTarget(
        element,
        isHovering ? getHoverScale(element) : 1,
        isHovering ? -1 : 0,
      );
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
