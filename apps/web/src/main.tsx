import "@fontsource-variable/inter";
import React from "react";
import { hydrateRoot } from "react-dom/client";
import App, { type AppBootstrap } from "./App";
import "./index.css";

declare global {
  interface Window {
    __STOCKFLOW_SSR__?: AppBootstrap;
  }
}

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Root element was not found.");

// Route links deliberately make a document request. Cloudflare Pages renders
// the destination on the server; React hydrates that response afterwards.
document.addEventListener(
  "click",
  (event) => {
    if (!(event instanceof MouseEvent) || event.defaultPrevented) return;
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    const target = event.target;
    if (!(target instanceof Element)) return;
    const anchor = target.closest("a[href]");
    if (!(anchor instanceof HTMLAnchorElement)) return;
    if (anchor.target && anchor.target !== "_self") return;
    if (anchor.hasAttribute("download")) return;
    const destination = new URL(anchor.href, window.location.href);
    if (destination.origin !== window.location.origin) return;
    if (
      destination.pathname === window.location.pathname &&
      destination.search === window.location.search &&
      destination.hash
    )
      return;
    if (
      destination.pathname === window.location.pathname &&
      destination.search === window.location.search
    )
      return;
    if (
      window.matchMedia("(max-width: 1023px)").matches &&
      anchor.closest("#dashboard-sidebar")
    ) {
      window.sessionStorage.setItem(
        "stockflow-restore-mobile-menu-focus",
        "true",
      );
    }
    event.preventDefault();
    window.location.assign(destination.href);
  },
  true,
);

hydrateRoot(
  rootElement,
  <React.StrictMode>
    <App bootstrap={window.__STOCKFLOW_SSR__} />
  </React.StrictMode>,
);
