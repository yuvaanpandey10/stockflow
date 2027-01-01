const { expect, test } = require("@playwright/test");

const authenticatedUser = {
  id: "00000000-0000-4000-8000-000000000001",
  email: "responsive-test@stockflow.example",
  firstName: "Responsive",
  lastName: "Tester",
};

const organization = {
  id: "00000000-0000-4000-8000-000000000002",
  name: "Responsive Test Shop",
  slug: "responsive-test-shop",
  currencyCode: "USD",
  timezone: "Asia/Kathmandu",
  role: "owner",
  createdAt: "2026-01-01T00:00:00.000Z",
};

async function installAuthenticatedSession(page, theme) {
  await page.addInitScript((preference) => {
    window.localStorage.setItem("stockflow-theme", preference);
  }, theme);

  // Inject the authenticated bootstrap into the public document so React can
  // hydrate the matching server-rendered route before client-side navigation.
  await page.route("**/", async (route) => {
    const response = await route.fetch();
    const html = await response.text();
    const bootstrap = {
      user: authenticatedUser,
      authStatus: "authenticated",
      authError: null,
      organizations: [organization],
      selectedOrganizationId: organization.id,
      organizationLoadComplete: true,
      pageData: { demoMode: false },
    };
    const bootstrapScript =
      "<script>window.__STOCKFLOW_SSR__=" +
      JSON.stringify(bootstrap) +
      ";</script>";
    const updatedHtml = html.replace(
      /<script>window\.__STOCKFLOW_SSR__=.*?<\/script>/,
      bootstrapScript,
    );

    if (updatedHtml === html) {
      throw new Error("Could not replace the server-rendered auth bootstrap.");
    }

    await route.fulfill({ response, body: updatedHtml });
  });

  await page.route("**/api/v1/**", (route) => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;

    if (request.method() === "GET" && pathname === "/api/v1/products") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          products: [],
          pagination: { page: 1, pageSize: 20, total: 0, totalPages: 0 },
        }),
      });
    }

    if (request.method() === "GET" && pathname === "/api/v1/categories") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, categories: [] }),
      });
    }

    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data: [] }),
    });
  });
}

async function openAuthenticatedDashboard(page) {
  // Hydrate the public document at its real URL first, then use the router
  // history event to enter the protected route with the mocked SSR session.
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => {
    window.history.pushState({}, "", "/dashboard");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });

  if ((page.viewportSize()?.width ?? 1280) < 1024) {
    await expect(page.getByRole("button", { name: "Open menu" })).toBeVisible();
  } else {
    await expect(page.locator("#dashboard-sidebar")).toBeVisible();
    await expect(page.getByRole("button", { name: "Open menu" })).toBeHidden();
  }
}

async function expectNoHorizontalOverflow(page, width) {
  const dimensions = await page.evaluate(() => ({
    documentWidth: document.documentElement.scrollWidth,
    viewportWidth: document.documentElement.clientWidth,
  }));
  expect(
    dimensions.documentWidth,
    `Horizontal page overflow at ${width}px: ${JSON.stringify(dimensions)}`,
  ).toBeLessThanOrEqual(dimensions.viewportWidth);
}

for (const theme of ["light", "dark"]) {
  test(`authenticated dashboard shell and mobile drawer work at target widths (${theme} theme)`, async ({
    page,
  }, testInfo) => {
    await installAuthenticatedSession(page, theme);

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

    for (const { width, height } of viewports) {
      await page.setViewportSize({ width, height });
      await openAuthenticatedDashboard(page);
      await expectNoHorizontalOverflow(page, width);

      if (width < 1024) {
        const menuTrigger = page.getByRole("button", { name: "Open menu" });
        const triggerBox = await menuTrigger.boundingBox();
        expect(triggerBox?.width).toBeGreaterThanOrEqual(44);
        expect(triggerBox?.height).toBeGreaterThanOrEqual(44);

        await menuTrigger.click();
        const drawer = page.locator("#dashboard-sidebar");
        await expect(drawer).toBeVisible();
        await expect(drawer).toHaveAttribute("aria-modal", "true");
        await expect(
          drawer.getByRole("navigation", { name: "Main navigation" }),
        ).toBeVisible();
        await expect
          .poll(() => page.evaluate(() => document.body.style.overflow))
          .toBe("hidden");

        const drawerLink = drawer.getByRole("link", { name: "Products" });
        const linkBox = await drawerLink.boundingBox();
        expect(linkBox?.height).toBeGreaterThanOrEqual(44);

        await page.screenshot({
          path: testInfo.outputPath(`dashboard-${theme}-${width}-drawer.png`),
          fullPage: true,
        });

        await page.keyboard.press("Escape");
        await expect(drawer).toBeHidden();
        await expect(menuTrigger).toBeFocused();
        await expect
          .poll(() => page.evaluate(() => document.body.style.overflow))
          .toBe("");

        await menuTrigger.click();
        await expect(drawer).toBeVisible();
        await drawer
          .getByRole("button", { name: "Close navigation menu" })
          .click();
        await expect(drawer).toBeHidden();
        await expect(menuTrigger).toBeFocused();

        await menuTrigger.click();
        await expect(drawer).toBeVisible();
        await expect(
          drawer.getByRole("link", { name: "Products" }),
        ).toBeVisible();

        // Production links perform a full document navigation so Cloudflare
        // Pages can SSR the destination. Keep this shell test in the mocked
        // client session by applying the equivalent router location change.
        await page.evaluate(() => {
          window.history.pushState({}, "", "/products");
          window.dispatchEvent(new PopStateEvent("popstate"));
        });
        await expect(page).toHaveURL(/\/products$/);
        await expect(drawer).toBeHidden();
        await expect
          .poll(() => page.evaluate(() => document.body.style.overflow))
          .toBe("");
      } else {
        await expect(page.locator("#dashboard-sidebar")).toBeVisible();
        await expect(
          page.getByRole("navigation", { name: "Main navigation" }),
        ).toBeVisible();
        await expect(
          page.getByRole("button", { name: "Open menu" }),
        ).toBeHidden();
      }

      await page.screenshot({
        path: testInfo.outputPath(`dashboard-${theme}-${width}.png`),
        fullPage: true,
      });
    }
  });
}

test("account menu shows profile, shop selection, and sign out on mobile and desktop", async ({
  page,
}) => {
  await installAuthenticatedSession(page, "light");

  for (const width of [390, 768, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await openAuthenticatedDashboard(page);

    const trigger = page.getByRole("button", { name: "Open account menu" });
    await expect(trigger).toBeVisible();
    const bounds = await trigger.boundingBox();
    expect(bounds?.width).toBeGreaterThanOrEqual(44);
    expect(bounds?.height).toBeGreaterThanOrEqual(44);

    await trigger.click();
    const menu = page.getByRole("menu", { name: "Account menu" });
    await expect(menu).toBeVisible();
    await expect(menu.getByText("Responsive Tester")).toBeVisible();
    await expect(
      menu.getByText("responsive-test@stockflow.example"),
    ).toBeVisible();
    await expect(
      menu.getByRole("menuitem", { name: "Responsive Test Shop" }),
    ).toBeVisible();
    await expect(
      menu.getByRole("menuitem", { name: "Sign out" }),
    ).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();
  }
});


test(
  "public landing and authentication pages keep the public account links without an account menu",
  async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });

    await page.goto("/");
    const landingHeader = page.locator("header");
    await expect(
      landingHeader.getByRole("link", { name: "Sign in", exact: true }),
    ).toBeVisible();
    await expect(
      landingHeader.getByRole("link", { name: "Get started", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Open account menu" }),
    ).toHaveCount(0);

    for (const path of ["/login", "/signup"]) {
      await page.goto(path);
      await expect(
        page.getByRole("button", { name: "Open account menu" }),
      ).toHaveCount(0);
    }
  },
);
