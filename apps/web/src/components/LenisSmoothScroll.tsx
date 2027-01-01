import { useEffect } from "react";
import "lenis/dist/lenis.css";

const desktopPointerQuery =
  "(min-width: 768px) and (hover: hover) and (pointer: fine)";

const nativeScrollTargets = [
  "[data-lenis-prevent]",
  '[role="dialog"]',
  '[aria-modal="true"]',
  '[role="menu"]',
  '[role="listbox"]',
].join(", ");

function shouldKeepNativeScroll(node: HTMLElement) {
  if (node.closest(nativeScrollTargets)) return true;

  let current: HTMLElement | null = node;
  while (current && current !== document.body) {
    const { overflowY } = window.getComputedStyle(current);
    const canScroll =
      (overflowY === "auto" ||
        overflowY === "scroll" ||
        overflowY === "overlay") &&
      current.scrollHeight > current.clientHeight;

    if (canScroll) return true;
    current = current.parentElement;
  }

  return false;
}

export default function LenisSmoothScroll() {
  useEffect(() => {
    const desktopQuery = window.matchMedia(desktopPointerQuery);
    let disposed = false;
    let generation = 0;
    let destroyLenis: (() => void) | undefined;

    function syncLenis() {
      generation += 1;
      const currentGeneration = generation;

      destroyLenis?.();
      destroyLenis = undefined;

      if (!desktopQuery.matches) return;

      void import("lenis").then(({ default: Lenis }) => {
        if (
          disposed ||
          currentGeneration !== generation ||
          !desktopQuery.matches
        ) {
          return;
        }

        const lenis = new Lenis({
          autoRaf: true,
          anchors: true,
          smoothWheel: true,
          smoothKeyboard: false,
          syncTouch: false,
          respectReducedMotion: true,
          stopInertiaOnNavigate: true,
          lerp: 0.1,
          wheelMultiplier: 0.9,
          prevent: (node) => shouldKeepNativeScroll(node),
        });

        destroyLenis = () => lenis.destroy();
      });
    }

    syncLenis();
    desktopQuery.addEventListener("change", syncLenis);

    return () => {
      disposed = true;
      generation += 1;
      desktopQuery.removeEventListener("change", syncLenis);
      destroyLenis?.();
    };
  }, []);

  return null;
}
