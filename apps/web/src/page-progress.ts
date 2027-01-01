const PROGRESS_ID = "sf-global-page-progress";
const PROGRESS_REGION_ID = "sf-global-page-progress-region";
const NAVIGATION_KEY = "sf-page-navigation-pending";
const SHOW_DELAY_MS = 250;

let installed = false;
let active = false;
let progress = 0;
let inFlight = 0;
let animationFrame = 0;
let showTimer: number | undefined;
let finishTimer: number | undefined;
let fallbackTimer: number | undefined;
let region: HTMLDivElement | null = null;
let bar: HTMLDivElement | null = null;

function getBar() {
  if (bar?.isConnected) return bar;

  if (!region?.isConnected) {
    region = document.createElement("div");
    region.id = PROGRESS_REGION_ID;
    region.setAttribute("role", "region");
    region.setAttribute("aria-label", "Page loading progress");
    document.body.append(region);
  }

  bar = document.createElement("div");
  bar.id = PROGRESS_ID;
  bar.className = "sf-global-progress";
  bar.setAttribute("role", "progressbar");
  bar.setAttribute("aria-label", "Loading");
  bar.setAttribute("aria-valuemin", "0");
  bar.setAttribute("aria-valuemax", "100");
  bar.setAttribute("aria-valuenow", "0");
  bar.setAttribute("aria-hidden", "true");
  bar.setAttribute("aria-busy", "false");
  bar.dataset.state = "idle";

  const fill = document.createElement("span");
  fill.className = "sf-global-progress__fill";
  bar.append(fill);
  region.append(bar);
  return bar;
}

function paint(value: number) {
  progress = Math.min(100, Math.max(progress, value));
  const element = getBar();
  element.style.setProperty("--sf-progress", `${progress}%`);
  element.setAttribute("aria-valuenow", String(Math.round(progress)));
}

function stopAnimation() {
  if (animationFrame) window.clearTimeout(animationFrame);
  animationFrame = 0;
}

function animateProgress() {
  stopAnimation();
  const tick = () => {
    if (!active) return;
    // Move quickly at first, then ease toward 92% while the work is pending.
    const remaining = 92 - progress;
    const step = Math.max(0.12, remaining * 0.035);
    paint(progress + step);
    animationFrame = window.setTimeout(tick, 90);
  };
  animationFrame = window.setTimeout(tick, 90);
}

function clearFinishTimers() {
  if (finishTimer !== undefined) window.clearTimeout(finishTimer);
  if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer);
  finishTimer = undefined;
  fallbackTimer = undefined;
}

function clearShowTimer() {
  if (showTimer !== undefined) window.clearTimeout(showTimer);
  showTimer = undefined;
}

export function beginPageProgress() {
  clearFinishTimers();
  if (!active || getBar().dataset.state === "complete") {
    active = true;
    progress = 0;
    const element = getBar();
    element.dataset.state = "pending";
    element.setAttribute("aria-hidden", "true");
    element.setAttribute("aria-busy", "false");
    clearShowTimer();
    showTimer = window.setTimeout(() => {
      showTimer = undefined;
      if (!active) return;
      const current = getBar();
      current.dataset.state = "loading";
      current.removeAttribute("aria-hidden");
      current.setAttribute("aria-busy", "true");
      paint(7);
      animateProgress();
    }, SHOW_DELAY_MS);
  }
  fallbackTimer = window.setTimeout(() => {
    // A request that never settles must not leave the indicator running forever.
    inFlight = 0;
    finishPageProgress();
  }, 20000);
}

export function finishPageProgress() {
  if (!active || inFlight > 0) return;
  clearFinishTimers();
  clearShowTimer();
  stopAnimation();
  const element = getBar();

  // Complete quick operations without flashing the progress bar.
  if (element.dataset.state === "pending" || progress === 0) {
    element.dataset.state = "idle";
    element.setAttribute("aria-hidden", "true");
    element.setAttribute("aria-busy", "false");
    active = false;
    progress = 0;
    element.style.setProperty("--sf-progress", "0%");
    element.setAttribute("aria-valuenow", "0");
    return;
  }

  paint(100);
  element.dataset.state = "complete";
  element.setAttribute("aria-busy", "false");
  window.setTimeout(() => {
    if (!active || inFlight > 0) return;
    element.dataset.state = "idle";
    element.setAttribute("aria-hidden", "true");
    active = false;
    progress = 0;
    element.style.setProperty("--sf-progress", "0%");
    element.setAttribute("aria-valuenow", "0");
  }, 180);
}

function requestStarted() {
  if (!active) return;
  inFlight += 1;
  if (finishTimer !== undefined) window.clearTimeout(finishTimer);
  finishTimer = undefined;
}

function requestFinished() {
  if (!active) return;
  inFlight = Math.max(0, inFlight - 1);
  if (inFlight === 0) {
    finishTimer = window.setTimeout(() => finishPageProgress(), 140);
  }
}

export function installPageProgress() {
  if (installed || typeof window === "undefined") return;
  installed = true;

  // Continue the indicator across full document navigations.
  try {
    if (window.sessionStorage.getItem(NAVIGATION_KEY) === "1") {
      window.sessionStorage.removeItem(NAVIGATION_KEY);
      beginPageProgress();
      const finishAfterLoad = () => {
        if (inFlight === 0) {
          finishTimer = window.setTimeout(() => finishPageProgress(), 180);
        }
      };
      if (document.readyState === "complete") finishAfterLoad();
      else window.addEventListener("load", finishAfterLoad, { once: true });
    }
  } catch {
    // Storage may be unavailable in hardened/private browsing contexts.
  }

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
      if (anchor instanceof HTMLAnchorElement) {
        if (anchor.target && anchor.target !== "_self") return;
        if (anchor.hasAttribute("download")) return;
        const destination = new URL(anchor.href, window.location.href);
        if (destination.origin !== window.location.origin) return;
        if (
          destination.pathname === window.location.pathname &&
          destination.search === window.location.search
        ) {
          return;
        }
        try {
          window.sessionStorage.setItem(NAVIGATION_KEY, "1");
        } catch {
          // Navigation still works if session storage is unavailable.
        }
        beginPageProgress();
        return;
      }

      const control = target.closest(
        'button:not(:disabled), [role="button"], [role="tab"], [role="menuitem"], input[type="submit"]:not(:disabled)',
      );
      if (control) {
        beginPageProgress();
        // Requests keep the bar active; quick UI actions finish without a flash.
        finishTimer = window.setTimeout(() => finishPageProgress(), 200);
      }
    },
    true,
  );

  document.addEventListener(
    "submit",
    () => {
      beginPageProgress();
      finishTimer = window.setTimeout(() => finishPageProgress(), 200);
    },
    true,
  );

  const originalFetch = window.fetch.bind(window);
  window.fetch = ((...args: Parameters<typeof fetch>) => {
    requestStarted();
    return originalFetch(...args).finally(requestFinished);
  }) as typeof window.fetch;

  const originalSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function (
    ...args: Parameters<XMLHttpRequest["send"]>
  ) {
    requestStarted();
    this.addEventListener("loadend", requestFinished, { once: true });
    return originalSend.apply(this, args);
  };
}
