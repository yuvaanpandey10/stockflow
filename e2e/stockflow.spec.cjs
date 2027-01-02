const { createHash, randomBytes } = require("node:crypto");
const postgresModule = require("../apps/api/node_modules/postgres");
const postgres = postgresModule.default ?? postgresModule;
const { expect, test } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;

async function clickAndExpectServerRenderedRoute(
  page,
  locator,
  pathname,
  marker,
) {
  await locator.click();
  await expect.poll(() => new URL(page.url()).pathname).toBe(pathname);

  const response = await page.request.get(
    new URL(pathname, page.url()).toString(),
  );
  expect(response.status()).toBe(200);
  expect(response.headers()["x-stockflow-render"]).toBe("server");
  expect(await response.text()).toContain(marker);
  return response;
}

async function clickAndExpectStaticRoute(page, locator, pathname, marker) {
  // Public marketing and policy routes are prerendered at build time. Verify
  // client-side navigation and independently verify the static HTTP response.
  await locator.click();
  await expect.poll(() => new URL(page.url()).pathname).toBe(pathname);

  const response = await page.request.get(
    new URL(pathname, page.url()).toString(),
  );
  expect(response.status()).toBe(200);
  expect(response.headers()["x-stockflow-render"]).toBe("static");

  const html = await response.text();
  expect(html).toContain(marker);
  expect(html).toContain('name="stockflow-render" content="static"');
  return response;
}

test("privacy page metadata and policy content are present in the initial HTML response", async ({
  page,
}) => {
  await page.goto("/");
  const response = await page.request.get(
    new URL("/privacy", page.url()).toString(),
  );

  expect(response.status()).toBe(200);
  expect(response.headers()["x-stockflow-render"]).toBe("static");

  const html = await response.text();
  expect(html).toContain('name="stockflow-render" content="static"');
  expect(html).toContain("<title>Privacy Policy | StockFlow</title>");
  expect(html).toContain(
    'name="description" content="Learn what information StockFlow handles, how account and business data is used, and the choices available to you."',
  );
  expect(html).toContain("<h1");
  expect(html).toContain(">Privacy Policy</h1>");
  expect(html).toContain("About this policy");
  expect(html).toContain("Information stored in your account");
});

async function expectAccessiblePage(page, name) {
  // Lazy route chunks can briefly leave the Suspense loading screen mounted
  // after navigation. Run axe only against the settled page, not the fallback.
  await expect(page.locator('main[aria-busy="true"]')).toHaveCount(0);
  await expect(page.locator("main#main-content")).toBeVisible();
  await page.waitForFunction(
    () =>
      document.querySelector(".sf-page-loading") === null &&
      document.querySelector('main[aria-busy="true"]') === null,
  );
  // Route transitions fade the page in. Wait until the visual transition has
  // finished so axe evaluates the final rendered colors, not mid-fade colors.
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every((animation) => animation.playState !== "running"),
  );
  // Firefox can report a transient, empty document if axe starts while the
  // client-side route transition is still replacing the page subtree. Confirm
  // the route's landmarks remain mounted across two rendering frames.
  await page.waitForFunction(
    () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => {
          const isPageReady = () => {
            const main = document.querySelector("main#main-content");
            const heading = main?.querySelector("h1");
            const skipTarget = document.getElementById("main-content");
            return Boolean(
              main?.isConnected &&
                heading?.isConnected &&
                skipTarget === main &&
                document.querySelector('a[href="#main-content"]'),
            );
          };
          const firstFrameReady = isPageReady();
          requestAnimationFrame(() =>
            resolve(firstFrameReady && isPageReady()),
          );
        });
      }),
  );
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations, `Accessibility violations on ${name}`).toEqual([]);
}

async function expectMobileWidths(page) {
  await expect(
    page.getByRole("link", { name: "Skip to main content" }),
  ).toHaveAttribute("href", "#main-content");
  await expect(page.locator("#main-content")).toHaveCount(1);

  const originalViewport = page.viewportSize();
  for (const width of [320, 360, 390, 430, 768, 820, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 844 });
    await expectNoHorizontalOverflow(page, width);
  }
  if (originalViewport) await page.setViewportSize(originalViewport);
}

async function expectNoHorizontalOverflow(page, viewportWidth) {
  const dimensions = await page.evaluate(() => {
    const overflowingElements = Array.from(document.querySelectorAll("body *"))
      .filter(
        (element) =>
          element.getBoundingClientRect().right > window.innerWidth + 1,
      )
      .slice(0, 8)
      .map((element) => {
        const rect = element.getBoundingClientRect();
        return {
          tag: element.tagName,
          id: element.id,
          className: element.getAttribute("class"),
          right: Math.round(rect.right),
          width: Math.round(rect.width),
        };
      });
    return {
      documentWidth: document.documentElement.scrollWidth,
      viewportWidth: document.documentElement.clientWidth,
      overflowingElements,
    };
  });
  expect(
    dimensions.documentWidth,
    `Horizontal overflow at ${viewportWidth}px viewport: ${JSON.stringify(dimensions)}`,
  ).toBeLessThanOrEqual(dimensions.viewportWidth);
}

test("public landing page is accessible and responsive", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "A clearer way to run your business." }),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Footer navigation" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", {
      name: "Everything you need to stay in control.",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Keep your catalogue clear" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Stay ahead of stock" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Make checkout simpler" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", {
      name: "Understand the bigger picture",
    }),
  ).toBeVisible();
  await expect(page.getByRole("contentinfo")).toBeVisible();
  await expectAccessiblePage(page, "public landing page");
  await expectMobileWidths(page);
  await clickAndExpectServerRenderedRoute(
    page,
    page.getByRole("link", { name: "Sign in", exact: true }).first(),
    "/login",
    "Sign in to StockFlow",
  );
  await expect(page).toHaveURL(/\/login$/);
  await expect(
    page.getByRole("heading", { name: "Sign in to StockFlow" }),
  ).toBeVisible();
});

test("public-page links navigate client-side and their routes are prerendered", async ({
  page,
}) => {
  await page.goto("/");
  const footer = page.getByRole("navigation", { name: "Footer navigation" });
  await expect(
    footer.getByRole("link", { name: "Privacy Policy" }),
  ).toBeVisible();
  await expect(footer.getByRole("link", { name: "Terms" })).toBeVisible();
  await expect(footer.getByRole("link", { name: "Contact" })).toBeVisible();

  await clickAndExpectStaticRoute(
    page,
    page
      .getByRole("navigation", { name: "Main navigation" })
      .getByRole("link", { name: "Features" }),
    "/features",
    "StockFlow features",
  );
  await expect(
    page.getByRole("heading", { name: "StockFlow features" }),
  ).toBeVisible();
  await expectAccessiblePage(page, "features");

  await page.goto("/");
  await clickAndExpectStaticRoute(
    page,
    page
      .getByRole("navigation", { name: "Main navigation" })
      .getByRole("link", { name: "About" }),
    "/about",
    "About StockFlow",
  );
  await expect(
    page.getByRole("heading", { name: "About StockFlow" }),
  ).toBeVisible();
  await expectAccessiblePage(page, "about");

  await page.goto("/");
  const landingFooter = page.getByRole("navigation", {
    name: "Footer navigation",
  });
  await clickAndExpectStaticRoute(
    page,
    landingFooter.getByRole("link", { name: "Privacy Policy" }),
    "/privacy",
    "Privacy Policy",
  );
  await expect(
    page.getByRole("heading", { name: "Privacy Policy" }),
  ).toBeVisible();
  await expectAccessiblePage(page, "privacy policy");
  await expectMobileWidths(page);

  await page.goto("/");
  await clickAndExpectStaticRoute(
    page,
    page
      .getByRole("navigation", { name: "Footer navigation" })
      .getByRole("link", { name: "Terms" }),
    "/terms",
    "Terms of Use",
  );
  await expect(
    page.getByRole("heading", { name: "Terms of Use" }),
  ).toBeVisible();
  await expectAccessiblePage(page, "terms");
  await expectMobileWidths(page);

  await page.goto("/");
  await clickAndExpectStaticRoute(
    page,
    page
      .getByRole("navigation", { name: "Footer navigation" })
      .getByRole("link", { name: "Contact" }),
    "/contact",
    "Contact",
  );
  await expect(page.getByRole("heading", { name: "Contact" })).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Open GitHub issues" }),
  ).toHaveAttribute(
    "href",
    "https://github.com/yuvaanpandey10/stockflow/issues",
  );
  await expect(page.getByRole("form")).toHaveCount(0);
  await expectAccessiblePage(page, "contact");
  await expectMobileWidths(page);
});

test("login and not-found pages fit common viewport widths", async ({
  page,
}) => {
  await page.goto("/login");
  await expect(
    page.getByRole("heading", { name: "Sign in to StockFlow" }),
  ).toBeVisible();
  await expectAccessiblePage(page, "login");
  await expectMobileWidths(page);

  await page.getByRole("link", { name: "Forgot your password?" }).click();
  await expect(page).toHaveURL(/\/forgot-password$/);
  await expect(
    page.getByRole("heading", { name: "Forgot your password?" }),
  ).toBeVisible();
  await expect(page.getByLabel("Email address")).toBeVisible();
  await expectAccessiblePage(page, "forgot password");
  await expectMobileWidths(page);

  await page.goto("/reset-password");
  await expect(
    page.getByRole("heading", { name: "Choose a new password" }),
  ).toBeVisible();
  await expect(
    page.getByText("This reset link is missing or invalid. Request a new one."),
  ).toBeVisible();
  await expectAccessiblePage(page, "reset password");
  await expectMobileWidths(page);

  await page.goto("/signup");
  await expect(
    page.getByRole("heading", { name: "Create your account" }),
  ).toBeVisible();
  await page.goto("/missing-page");
  await expect(
    page.getByRole("heading", { name: "Oops! Page not found" }),
  ).toBeVisible();
  await expectAccessiblePage(page, "not-found page");
  await expectMobileWidths(page);
});

test("Firebase sign-up page exposes the expected account fields", async ({
  page,
}) => {
  await page.goto("/signup");
  await expect(
    page.getByRole("heading", { name: "Create your account" }),
  ).toBeVisible();
  await expect(page.getByLabel("First name")).toBeVisible();
  await expect(page.getByLabel("Last name")).toBeVisible();
  await expect(page.getByLabel("Email address")).toHaveAttribute(
    "autocomplete",
    "email",
  );
  const password = page.locator('input[autocomplete="new-password"]');
  await expect(password).toBeVisible();
  await expect(password).toHaveAttribute("minlength", "12");
  await expect(
    page.getByRole("button", { name: "Create account" }),
  ).toBeEnabled();
  await expectAccessiblePage(page, "Firebase registration");
  await expectMobileWidths(page);
});

test("dynamic product and nested settings routes are protected on the server", async ({
  page,
}) => {
  await page.goto("/");
  const paths = [
    "/products/00000000-0000-4000-8000-000000000001",
    "/settings/team?tab=members",
  ];

  for (const path of paths) {
    const response = await page.request.get(
      new URL(path, page.url()).toString(),
      { maxRedirects: 0 },
    );

    expect(response.status()).toBe(302);
    expect(response.headers()["x-stockflow-render"]).toBe("server");
    expect(response.headers().location).toBe(
      `/login?returnTo=${encodeURIComponent(path)}`,
    );
  }
});

test("all public pages remain usable at the required responsive viewports", async ({
  page,
}, testInfo) => {
  const routes = [
    ["/", "A clearer way to run your business."],
    ["/features", "StockFlow features"],
    ["/about", "About StockFlow"],
    ["/contact", "Contact"],
    ["/privacy", "Privacy Policy"],
    ["/terms", "Terms of Use"],
    ["/this-route-does-not-exist", "Oops! Page not found"],
  ];
  const viewports = [
    { width: 320, height: 568 },
    { width: 360, height: 800 },
    { width: 390, height: 844 },
    { width: 430, height: 932 },
    { width: 768, height: 1024 },
    { width: 1024, height: 768 },
    { width: 1280, height: 800 },
    { width: 1440, height: 900 },
    { width: 844, height: 390 },
  ];

  for (const [path, heading] of routes) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(path);
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
    await expectAccessiblePage(page, `public route ${path}`);

    for (const viewport of viewports) {
      await page.setViewportSize(viewport);
      await expectNoHorizontalOverflow(page, viewport.width);
    }

    const screenshotName =
      path === "/"
        ? "public-landing"
        : `public-${path.slice(1).replaceAll("/", "-")}`;
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({
      path: testInfo.outputPath(`${screenshotName}.png`),
      fullPage: true,
    });
  }
});

test("skip navigation is the first keyboard stop and focuses main content", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "A clearer way to run your business." }),
  ).toBeVisible();
  await expect(page.locator('main[aria-busy="true"]')).toHaveCount(0);
  const skipLink = page.getByRole("link", { name: "Skip to main content" });

  await page.keyboard.press("Tab");
  await expect(skipLink).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main-content")).toBeFocused();
});

test("authentication and account recovery pages remain responsive at required viewports", async ({
  page,
}, testInfo) => {
  const routes = [
    ["/login", "Sign in to StockFlow"],
    ["/signup", "Create your account"],
    ["/forgot-password", "Forgot your password?"],
    ["/reset-password", "Choose a new password"],
    ["/verify-email", "Verify your email"],
  ];
  const viewports = [
    { width: 320, height: 568 },
    { width: 360, height: 800 },
    { width: 390, height: 844 },
    { width: 430, height: 932 },
    { width: 768, height: 1024 },
    { width: 1024, height: 768 },
    { width: 1280, height: 800 },
    { width: 1440, height: 900 },
    { width: 844, height: 390 },
  ];

  for (const [path, heading] of routes) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(path);
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();

    for (const viewport of viewports) {
      await page.setViewportSize(viewport);
      await expectNoHorizontalOverflow(page, viewport.width);
    }

    await page.setViewportSize({ width: 390, height: 844 });
    const formInputs = page.locator("main input");
    for (let index = 0; index < (await formInputs.count()); index += 1) {
      const fontSize = await formInputs
        .nth(index)
        .evaluate((element) =>
          Number.parseFloat(getComputedStyle(element).fontSize),
        );
      expect(fontSize, `Input font size on ${path}`).toBeGreaterThanOrEqual(16);
    }

    const screenshotName = path.slice(1).replaceAll("/", "-");
    await page.screenshot({
      path: testInfo.outputPath(`auth-${screenshotName}.png`),
      fullPage: true,
    });
  }
});

test("invitation and onboarding routes remain protected", async ({ page }) => {
  await page.goto("/");
  for (const path of [
    "/accept-invitation?token=responsive-test",
    "/onboarding",
  ]) {
    const response = await page.request.get(
      new URL(path, page.url()).toString(),
      { maxRedirects: 0 },
    );
    expect(response.status()).toBe(302);
    expect(response.headers()["x-stockflow-render"]).toBe("server");
    expect(response.headers().location).toBe(
      `/login?returnTo=${encodeURIComponent(path)}`,
    );
  }
});

test("global progress indicator covers button actions and full-page navigation", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => {
    const button = document.createElement("button");
    button.type = "button";
    button.id = "progress-test-button";
    button.textContent = "Trigger loading indicator";
    button.addEventListener("click", () => fetch("/progress-test"));
    document.body.append(button);
  });

  await page.route("**/progress-test", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1200));
    await route.fulfill({ status: 200, body: "ok" });
  });

  const progress = page.locator("#sf-global-page-progress");
  await page.locator("#progress-test-button").click();
  await expect(progress).toHaveAttribute("data-state", "loading");
  await expect(progress).toHaveAttribute("aria-busy", "true");
  await expect(progress).toHaveAttribute("aria-busy", "false", {
    timeout: 5000,
  });
  await expect(progress).toHaveAttribute("data-state", "idle");

  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "Features" })
    .click();
  await expect(page).toHaveURL(/\/features$/);
  await expect(
    page.getByRole("heading", { name: "StockFlow features" }),
  ).toBeVisible();
  await expect(page.locator("#sf-global-page-progress")).toHaveAttribute(
    "data-state",
    "idle",
    { timeout: 5000 },
  );
});
