import { createElement } from "react";
import { renderToString } from "react-dom/server";
import App from "../src/App";

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

interface PagesContext {
  request: Request;
  env: Env;
}

const knownRoutes = new Set([
  "/",
  "/features",
  "/about",
  "/privacy",
  "/terms",
  "/contact",
  "/welcome",
  "/login",
  "/signup",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/dashboard",
  "/products",
  "/inventory",
  "/sales",
  "/reports",
  "/settings",
  "/onboarding",
]);

export async function onRequest(context: PagesContext): Promise<Response> {
  const { request, env } = context;
  const url = new URL(request.url);

  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method not allowed", {
      status: 405,
      headers: { Allow: "GET, HEAD" },
    });
  }

  const assetResponse = await env.ASSETS.fetch(
    new Request(new URL("/index.html", url.origin), {
      headers: request.headers,
    }),
  );

  if (!assetResponse.ok) return assetResponse;

  const template = await assetResponse.text();
  const routeLocation = url.pathname + url.search + url.hash;
  let markup: string;

  try {
    markup = renderToString(createElement(App, { url: routeLocation }));
  } catch (error) {
    console.error("StockFlow SSR render failed", {
      pathname: url.pathname,
      error: error instanceof Error ? error.message : "Unknown render error",
    });
    return new Response("Unable to render this page.", {
      status: 500,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  if (!template.includes('<div id="root"></div>')) {
    return new Response("SSR root element is missing from the app template.", {
      status: 500,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  const html = template.replace(
    '<div id="root"></div>',
    `<div id="root">${markup}</div>`,
  );
  const headers = new Headers(assetResponse.headers);
  headers.set("Content-Type", "text/html; charset=utf-8");
  // Until authenticated route data is serialized per request, do not cache HTML
  // that may contain request-dependent UI.
  headers.set("Cache-Control", "private, no-store");
  headers.set("X-StockFlow-Render", "server");

  return new Response(request.method === "HEAD" ? null : html, {
    status: knownRoutes.has(url.pathname) ? 200 : 404,
    headers,
  });
}
