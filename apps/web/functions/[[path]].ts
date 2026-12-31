import { createElement } from "react";
import { renderToReadableStream } from "react-dom/server";
import App, { type AppBootstrap } from "../src/App";

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  API_ORIGIN?: string;
  ALLOW_INSECURE_LOCAL_API?: string;
  DEMO_MODE?: string;
  VITE_DEMO_MODE?: string;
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
  "/activity",
  "/sales",
  "/reports",
  "/settings",
  "/accept-invitation",
  "/onboarding",
]);

function isProductDetailPath(pathname: string): boolean {
  return /^\/products\/[0-9a-f-]{36}$/i.test(pathname);
}

function isSettingsSectionPath(pathname: string): boolean {
  return /^\/settings\/(profile|shop|team)$/.test(pathname);
}

const publicPageMetadata: Record<
  string,
  { title: string; description: string }
> = {
  "/privacy": {
    title: "Privacy Policy | StockFlow",
    description:
      "Learn what information StockFlow handles, how account and business data is used, and the choices available to you.",
  },
};

function applyPageMetadata(template: string, pathname: string): string {
  const metadata = publicPageMetadata[pathname];
  if (!metadata) return template;

  const escapedDescription = metadata.description
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return template
    .replace(/<title>[^<]*<\/title>/i, `<title>${metadata.title}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="description" content="${escapedDescription}" />`,
    );
}

const protectedRoutes = new Set([
  "/dashboard",
  "/products",
  "/inventory",
  "/sales",
  "/activity",
  "/reports",
  "/settings",
  "/accept-invitation",
  "/onboarding",
]);

function cookieValue(header: string, name: string): string | null {
  const entry = header
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  if (!entry) return null;
  try {
    return decodeURIComponent(entry.slice(name.length + 1));
  } catch {
    return null;
  }
}

function safeJson(value: unknown): string {
  return JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, (character) => {
    switch (character) {
      case "<":
        return "\\u003c";
      case ">":
        return "\\u003e";
      case "&":
        return "\\u0026";
      case "\u2028":
        return "\\u2028";
      case "\u2029":
        return "\\u2029";
      default:
        return character;
    }
  });
}

async function fetchJson(
  apiOrigin: URL,
  cookie: string,
  path: string,
  organizationId?: string,
): Promise<Record<string, unknown> | null> {
  const headers = new Headers();
  if (cookie) headers.set("Cookie", cookie);
  if (organizationId) headers.set("X-Organization-Id", organizationId);
  try {
    const response = await fetch(new URL(path, apiOrigin), {
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return null;
    return (await response.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}

async function fetchAllProducts(
  apiOrigin: URL,
  cookie: string,
  organizationId: string,
): Promise<Array<{ id: string } & Record<string, unknown>> | null> {
  const firstPage = await fetchJson(
    apiOrigin,
    cookie,
    "/api/v1/products?page=1&pageSize=100&sortBy=name",
    organizationId,
  );
  if (!firstPage || !Array.isArray(firstPage.products)) return null;
  const firstProducts = firstPage.products as Array<
    { id: string } & Record<string, unknown>
  >;
  const pagination = firstPage.pagination as
    { totalPages?: number } | undefined;
  const products = [...firstProducts];
  const reportedTotalPages = pagination?.totalPages ?? 1;
  if (
    !Number.isInteger(reportedTotalPages) ||
    reportedTotalPages < 0 ||
    reportedTotalPages > 100
  ) {
    return null;
  }
  const totalPages = reportedTotalPages;

  for (
    let firstPageNumber = 2;
    firstPageNumber <= totalPages;
    firstPageNumber += 10
  ) {
    const pageNumbers = Array.from(
      { length: Math.min(10, totalPages - firstPageNumber + 1) },
      (_, index) => firstPageNumber + index,
    );
    const pageResults = await Promise.all(
      pageNumbers.map((page) =>
        fetchJson(
          apiOrigin,
          cookie,
          `/api/v1/products?page=${page}&pageSize=100&sortBy=name`,
          organizationId,
        ),
      ),
    );

    for (const result of pageResults) {
      if (!Array.isArray(result?.products)) return null;
      products.push(
        ...(result.products as Array<{ id: string } & Record<string, unknown>>),
      );
    }
  }

  return products;
}

async function loadPageData(
  pathname: string,
  apiOrigin: URL,
  cookie: string,
  organizationId: string,
): Promise<Record<string, unknown>> {
  const pageData: Record<string, unknown> = {};
  if (pathname === "/dashboard") {
    const result = await fetchJson(
      apiOrigin,
      cookie,
      "/api/v1/dashboard",
      organizationId,
    );
    if (result?.dashboard) pageData.dashboard = result.dashboard;
  } else if (pathname === "/products") {
    const [products, categories] = await Promise.all([
      fetchJson(
        apiOrigin,
        cookie,
        "/api/v1/products?page=1&pageSize=20&sortBy=name",
        organizationId,
      ),
      fetchJson(apiOrigin, cookie, "/api/v1/categories", organizationId),
    ]);
    if (products?.products) {
      pageData.productsPage = {
        products: products.products,
        pagination: products.pagination,
      };
    }
    if (categories?.categories) {
      pageData.categories = categories.categories;
    }
  } else if (isProductDetailPath(pathname)) {
    const productId = pathname.slice("/products/".length);
    const result = await fetchJson(
      apiOrigin,
      cookie,
      `/api/v1/products/${encodeURIComponent(productId)}`,
      organizationId,
    );
    if (result?.product) pageData.productDetail = result.product;
  } else if (pathname === "/inventory") {
    const [products, history] = await Promise.all([
      fetchAllProducts(apiOrigin, cookie, organizationId),
      fetchJson(
        apiOrigin,
        cookie,
        "/api/v1/products/movements?page=1&pageSize=25",
        organizationId,
      ),
    ]);
    if (products !== null) pageData.inventoryProducts = products;
    if (history?.movements) {
      pageData.inventoryHistory = {
        movements: history.movements,
        pagination: history.pagination,
      };
    }
    // Product-specific movement details load after the inventory shell renders.
    // They are not needed to show the initial product list or movement history.
  } else if (pathname === "/sales") {
    const [products, sales] = await Promise.all([
      fetchAllProducts(apiOrigin, cookie, organizationId),
      fetchJson(apiOrigin, cookie, "/api/v1/sales", organizationId),
    ]);
    if (products !== null) pageData.salesProducts = products;
    if (sales?.sales) pageData.sales = sales.sales;
  } else if (pathname === "/reports") {
    const endDate = new Date().toISOString().slice(0, 10);
    const startDate = new Date(Date.now() - 29 * 86400000)
      .toISOString()
      .slice(0, 10);
    const query = new URLSearchParams({ startDate, endDate });
    const result = await fetchJson(
      apiOrigin,
      cookie,
      `/api/v1/reports?${query.toString()}`,
      organizationId,
    );
    if (result?.report) pageData.report = result.report;
  } else if (pathname === "/settings" || isSettingsSectionPath(pathname)) {
    const [shop, members] = await Promise.all([
      fetchJson(
        apiOrigin,
        cookie,
        "/api/v1/organizations/current",
        organizationId,
      ),
      fetchJson(
        apiOrigin,
        cookie,
        "/api/v1/organizations/current/members",
        organizationId,
      ),
    ]);
    if (shop?.shop) pageData.settingsShop = shop.shop;
    if (members?.members) {
      pageData.settingsMembers = members.members;
    }
  }

  return pageData;
}

async function loadRequestState(
  request: Request,
  apiOriginValue: string | undefined,
  pathname: string,
  allowInsecureLocalApi: boolean,
): Promise<{ bootstrap: AppBootstrap; selectedCookie: string | null }> {
  const empty: AppBootstrap = {
    user: null,
    authStatus: "unauthenticated",
    authError: null,
    organizations: [],
    selectedOrganizationId: null,
    organizationLoadComplete: true,
  };

  if (!apiOriginValue) {
    return {
      bootstrap: {
        ...empty,
        authStatus: "error",
        authError: "The server authentication API is not configured.",
      },
      selectedCookie: null,
    };
  }

  let apiOrigin: URL;
  try {
    apiOrigin = new URL(apiOriginValue);
  } catch {
    return {
      bootstrap: {
        ...empty,
        authStatus: "error",
        authError: "The server authentication API configuration is invalid.",
      },
      selectedCookie: null,
    };
  }

  const isValidApiOrigin =
    apiOrigin.protocol === "https:" ||
    (allowInsecureLocalApi &&
      apiOrigin.protocol === "http:" &&
      ["localhost", "127.0.0.1"].includes(apiOrigin.hostname));
  if (!isValidApiOrigin || apiOrigin.username || apiOrigin.password) {
    return {
      bootstrap: {
        ...empty,
        authStatus: "error",
        authError: "The server authentication API configuration is invalid.",
      },
      selectedCookie: null,
    };
  }

  const cookie = request.headers.get("Cookie") ?? "";
  if (!cookie) {
    return { bootstrap: empty, selectedCookie: null };
  }

  const headers = new Headers();
  if (cookie) headers.set("Cookie", cookie);

  try {
    // Both endpoints authenticate from the same session cookie, so start
    // them together rather than making the shop lookup wait for /auth/me.
    const [authResponse, organizationResponse] = await Promise.all([
      fetch(new URL("/api/v1/auth/me", apiOrigin), {
        headers,
        redirect: "manual",
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      }),
      fetch(new URL("/api/v1/organizations/", apiOrigin), {
        headers,
        redirect: "manual",
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      }),
    ]);

    if (authResponse.status === 401) {
      return { bootstrap: empty, selectedCookie: null };
    }

    if (!authResponse.ok) {
      throw new Error(`Authentication API returned ${authResponse.status}.`);
    }

    const authPayload = (await authResponse.json()) as {
      user?: AppBootstrap["user"];
    };
    if (!authPayload.user) {
      throw new Error("Authentication response was invalid.");
    }
    if (!organizationResponse.ok) {
      throw new Error(`Shop API returned ${organizationResponse.status}.`);
    }

    const organizationPayload = (await organizationResponse.json()) as {
      organizations?: AppBootstrap["organizations"];
    };
    const organizations = organizationPayload.organizations ?? [];
    const requestedId = cookieValue(cookie, "stockflow.active-organization");
    const selectedOrganizationId = organizations.some(
      (organization) => organization.id === requestedId,
    )
      ? requestedId
      : (organizations[0]?.id ?? null);
    const pageData = selectedOrganizationId
      ? await loadPageData(pathname, apiOrigin, cookie, selectedOrganizationId)
      : {};

    return {
      bootstrap: {
        user: authPayload.user,
        authStatus: "authenticated",
        authError: null,
        organizations,
        selectedOrganizationId,
        organizationLoadComplete: true,
        pageData,
      },
      selectedCookie:
        selectedOrganizationId && selectedOrganizationId !== requestedId
          ? selectedOrganizationId
          : null,
    };
  } catch (error) {
    return {
      bootstrap: {
        ...empty,
        authStatus: "error",
        authError:
          error instanceof Error &&
          (error.name === "TimeoutError" || error.name === "AbortError")
            ? "StockFlow is taking longer to start. We’re reconnecting to the server now."
            : "Unable to verify your session with the server.",
        organizationLoadComplete: false,
      },
      selectedCookie: null,
    };
  }
}

function redirect(location: string): Response {
  return new Response(null, {
    status: 302,
    headers: {
      Location: location,
      "Cache-Control": "private, no-store",
      "X-StockFlow-Render": "server",
    },
  });
}

export async function onRequest(context: PagesContext): Promise<Response> {
  const { request, env } = context;
  const url = new URL(request.url);

  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method not allowed", {
      status: 405,
      headers: { Allow: "GET, HEAD" },
    });
  }

  if (url.pathname !== "/" && url.pathname.endsWith("/")) {
    return redirect(url.pathname.slice(0, -1) + url.search);
  }

  // Static files are served by the Pages asset binding. All other paths,
  // including unknown application routes, pass through SSR so React Router's
  // not-found page is rendered on the server with an HTTP 404.
  if (
    url.pathname.startsWith("/assets/") ||
    /\.[a-zA-Z0-9]{1,12}$/.test(url.pathname)
  ) {
    return env.ASSETS.fetch(request);
  }

  if (url.pathname === "/welcome") return redirect("/");
  if (url.pathname === "/register") return redirect("/signup");

  const { bootstrap, selectedCookie } = await loadRequestState(
    request,
    env.API_ORIGIN,
    url.pathname,
    env.ALLOW_INSECURE_LOCAL_API === "true",
  );
  bootstrap.pageData = {
    ...(bootstrap.pageData ?? {}),
    demoMode:
      env.DEMO_MODE === "true" ||
      env.VITE_DEMO_MODE === "true" ||
      import.meta.env?.VITE_DEMO_MODE === "true",
  };

  if (
    (protectedRoutes.has(url.pathname) ||
      isProductDetailPath(url.pathname) ||
      isSettingsSectionPath(url.pathname)) &&
    bootstrap.authStatus === "unauthenticated"
  ) {
    const returnTo = encodeURIComponent(url.pathname + url.search);
    return redirect(`/login?returnTo=${returnTo}`);
  }

  if (url.pathname === "/signup" && bootstrap.pageData?.demoMode === true) {
    return redirect("/login");
  }

  if (
    (url.pathname === "/login" || url.pathname === "/signup") &&
    bootstrap.authStatus === "authenticated"
  ) {
    return redirect("/dashboard");
  }

  // Accounts without a shop can use the dashboard and account settings.
  // Shop creation remains an explicit, opt-in action from the dashboard.
  if (
    url.pathname === "/onboarding" &&
    bootstrap.authStatus === "authenticated" &&
    bootstrap.organizations.length > 0
  ) {
    return redirect("/dashboard");
  }

  const assetResponse = await env.ASSETS.fetch(
    new Request(new URL("/index.html", url.origin)),
  );
  if (!assetResponse.ok) return assetResponse;

  const template = await assetResponse.text();
  let markup: string;

  try {
    const stream = await renderToReadableStream(
      createElement(App, {
        url: url.pathname + url.search,
        bootstrap,
      }),
    );
    await stream.allReady;
    markup = await new Response(stream).text();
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

  if (
    !template.includes('<div id="root"></div>') ||
    !template.includes("</head>")
  ) {
    return new Response("SSR app template is missing required elements.", {
      status: 500,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  const bootstrapScript = `<script>window.__STOCKFLOW_SSR__=${safeJson(bootstrap)};</script>`;
  const pageTemplate = applyPageMetadata(template, url.pathname);
  const withBootstrap = pageTemplate.replace(
    "</head>",
    `${bootstrapScript}</head>`,
  );
  const html = withBootstrap.replace(
    '<div id="root"></div>',
    `<div id="root">${markup}</div>`,
  );

  const headers = new Headers(assetResponse.headers);
  headers.delete("Content-Length");
  headers.delete("Content-Encoding");
  headers.delete("ETag");
  headers.delete("Accept-Ranges");
  headers.set("Content-Type", "text/html; charset=utf-8");
  headers.set("Cache-Control", "private, no-store");
  headers.set("Vary", "Cookie");
  headers.set("X-StockFlow-Render", "server");
  if (selectedCookie) {
    headers.append(
      "Set-Cookie",
      `stockflow.active-organization=${encodeURIComponent(selectedCookie)}; Path=/; Max-Age=31536000; SameSite=Lax${url.protocol === "https:" ? "; Secure" : ""}`,
    );
  }

  return new Response(request.method === "HEAD" ? null : html, {
    status:
      knownRoutes.has(url.pathname) ||
      isProductDetailPath(url.pathname) ||
      isSettingsSectionPath(url.pathname)
        ? 200
        : 404,
    headers,
  });
}
