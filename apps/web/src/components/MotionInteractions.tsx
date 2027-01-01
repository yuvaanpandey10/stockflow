import { useEffect } from "react";
import { animate } from "motion";

const interactiveTargets = [
  "button:not(:disabled)",
  '[role="tab"]',
  ".sf-card",
  ".sf-workspace section.rounded-2xl",
  ".sf-workspace article.rounded-2xl",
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

export default function MotionInteractions() {
  useEffect(() => {
    const hoverMedia = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    function handlePointerOver(event: PointerEvent) {
      if (!hoverMedia.matches || reducedMotion.matches) return;
      const element = getTarget(event.target);
      if (!element || element.contains(event.relatedTarget as Node | null)) return;
      if (element.matches("button:disabled")) return;
      animateTarget(element, element.matches(".sf-card, section.rounded-2xl, article.rounded-2xl") ? 1.008 : 1.015, -1);
    }

    function handlePointerOut(event: PointerEvent) {
      if (!hoverMedia.matches) return;
      const element = getTarget(event.target);
      if (!element || element.contains(event.relatedTarget as Node | null)) return;
      animateTarget(element, 1, 0);
    }

    function handlePointerDown(event: PointerEvent) {
      if (reducedMotion.matches) return;
      const element = getTarget(event.target);
      if (!element || element.matches("button:disabled")) return;
      animateTarget(element, 0.975, 0);
    }

    function handlePointerUp(event: PointerEvent) {
      if (reducedMotion.matches) return;
      const element = getTarget(event.target);
      if (!element) return;
      const isHovering = hoverMedia.matches && element.matches(":hover");
      const isCard = element.matches(".sf-card, section.rounded-2xl, article.rounded-2xl");
      animateTarget(element, isHovering ? (isCard ? 1.008 : 1.015) : 1, isHovering ? -1 : 0);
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
