import { createElement } from "react";
import { renderToPipeableStream } from "react-dom/server";
import { createServer } from "vite";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PassThrough } from "node:stream";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outputDirectory = path.join(root, "dist");

const pages = [
  {
    path: "/",
    title: "StockFlow — Inventory, in control",
    description:
      "StockFlow helps small businesses keep products, inventory, and sales in sync.",
  },
  {
    path: "/features",
    title: "Features | StockFlow",
    description:
      "Explore StockFlow tools for product catalogues, inventory control, sales, reporting, and team workflows.",
  },
  {
    path: "/about",
    title: "About StockFlow",
    description:
      "Learn about StockFlow and its focus on clear, reliable inventory and business operations for small teams.",
  },
  {
    path: "/privacy",
    title: "Privacy Policy | StockFlow",
    description:
      "Learn what information StockFlow handles, how account and business data is used, and the choices available to you.",
  },
  {
    path: "/terms",
    title: "Terms of Service | StockFlow",
    description:
      "Read the terms that apply when using StockFlow inventory and business management services.",
  },
  {
    path: "/contact",
    title: "Contact StockFlow",
    description:
      "Get in touch with StockFlow for questions about the product, accounts, or support.",
  },
];

const emptyBootstrap = {
  user: null,
  authStatus: "unauthenticated",
  authError: null,
  organizations: [],
  selectedOrganizationId: null,
  organizationLoadComplete: true,
};

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function safeJson(value) {
  return JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, (character) => {
    const escapes = {
      "<": "\\u003c",
      ">": "\\u003e",
      "&": "\\u0026",
      "\\u2028": "\\u2028",
      "\\u2029": "\\u2029",
    };
    return escapes[character] ?? character;
  });
}

async function renderPage(App, template, page) {
  const markup = await new Promise((resolve, reject) => {
    const destination = new PassThrough();
    let html = "";
    destination.setEncoding("utf8");
    destination.on("data", (chunk) => {
      html += chunk;
    });
    destination.on("end", () => resolve(html));
    destination.on("error", reject);

    const stream = renderToPipeableStream(
      createElement(App, { url: page.path, bootstrap: emptyBootstrap }),
      {
        onAllReady() {
          stream.pipe(destination);
        },
        onShellError: reject,
      },
    );
  });

  const metadata = [
    `<title>${escapeHtml(page.title)}</title>`,
    `<meta name="description" content="${escapeHtml(page.description)}" />`,
    `<meta property="og:title" content="${escapeHtml(page.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(page.description)}" />`,
    `<meta name="stockflow-render" content="static" />`,
    `<link rel="canonical" href="${page.path}" />`,
  ].join("\n");
  const withMetadata = template
    .replace(/<title>[^<]*<\/title>/i, "")
    .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, "")
    .replace("</head>", `${metadata}\n</head>`);
  const withBootstrap = withMetadata.replace(
    "</head>",
    `<script>window.__STOCKFLOW_SSR__=${safeJson(emptyBootstrap)};</script></head>`,
  );
  const html = withBootstrap.replace(
    '<div id="root"></div>',
    `<div id="root">${markup}</div>`,
  );

  const relativePath =
    page.path === "/" ? "index.html" : `${page.path.slice(1)}.html`;
  const destination = path.join(outputDirectory, relativePath);
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, html, "utf8");
}

const vite = await createServer({
  root,
  configFile: path.join(root, "vite.config.ts"),
  server: { middlewareMode: true },
  appType: "custom",
});

try {
  const { default: App } = await vite.ssrLoadModule("/src/App.tsx");
  const template = await readFile(
    path.join(outputDirectory, "index.html"),
    "utf8",
  );
  await writeFile(
    path.join(outputDirectory, "ssr-template.html"),
    template,
    "utf8",
  );

  for (const page of pages) {
    await renderPage(App, template, page);
    process.stdout.write(`Prerendered ${page.path}\n`);
  }

  const routes = {
    version: 1,
    include: ["/*"],
    exclude: pages.map((page) => page.path),
  };
  await writeFile(
    path.join(outputDirectory, "_routes.json"),
    `${JSON.stringify(routes, null, 2)}\n`,
    "utf8",
  );

  const headers = pages
    .map((page) => `${page.path}\n  X-StockFlow-Render: static`)
    .join("\n");
  await writeFile(
    path.join(outputDirectory, "_headers"),
    `${headers}\n`,
    "utf8",
  );
} finally {
  await vite.close();
}
