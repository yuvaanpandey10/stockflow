import "@fontsource-variable/inter";
import React from "react";
import { hydrateRoot } from "react-dom/client";
import App, { type AppBootstrap } from "./App";
import "./index.css";
import { installPageProgress } from "./page-progress";

declare global {
  interface Window {
    __STOCKFLOW_SSR__?: AppBootstrap;
    __STOCKFLOW_NAVIGATION_LOAD__?: boolean;
    __STOCKFLOW_APP_READY__?: boolean;
  }
}

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Root element was not found.");

// A clicked in-app link starts a document navigation. Keep that navigation
// on the top progress bar instead of showing the first-visit spinner again.
try {
  window.__STOCKFLOW_NAVIGATION_LOAD__ =
    window.sessionStorage.getItem("sf-page-navigation-pending") === "1";
} catch {
  window.__STOCKFLOW_NAVIGATION_LOAD__ = false;
}

installPageProgress();

// Route links deliberately make a document request. Cloudflare Pages serves
// build-time HTML for public pages and renders authenticated routes on demand.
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
