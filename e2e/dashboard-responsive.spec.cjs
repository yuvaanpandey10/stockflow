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

  // Protected routes are server-rendered on direct navigation. Preserve the
  // same authenticated bootstrap when the real Products link is exercised.
  await page.route("**/products", async (route) => {
    const response = await route.fetch({
      url: new URL("/", route.request().url()).toString(),
    });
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
      throw new Error(
        "Could not restore the authenticated Products bootstrap.",
      );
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
      await expect(page.locator('meta[name="viewport"]')).toHaveAttribute(
        "content",
        /viewport-fit=cover/,
      );
      await expectNoHorizontalOverflow(page, width);

      const headerGroups = page.locator("header > div > div");
      const leftHeaderBounds = await headerGroups.nth(0).boundingBox();
      const rightHeaderBounds = await headerGroups.nth(1).boundingBox();
      expect(
        leftHeaderBounds,
        "Dashboard header identity and menu group",
      ).not.toBeNull();
      expect(
        rightHeaderBounds,
        "Dashboard header account controls",
      ).not.toBeNull();
      const headerGroupsOverlap =
        leftHeaderBounds.x < rightHeaderBounds.x + rightHeaderBounds.width &&
        leftHeaderBounds.x + leftHeaderBounds.width > rightHeaderBounds.x &&
        leftHeaderBounds.y < rightHeaderBounds.y + rightHeaderBounds.height &&
        leftHeaderBounds.y + leftHeaderBounds.height > rightHeaderBounds.y;
      expect(
        headerGroupsOverlap,
        `Dashboard header groups overlap at ${width}px`,
      ).toBe(false);

      if (width < 1024) {
        const menuTrigger = page.getByRole("button", { name: "Open menu" });
        const triggerBox = await menuTrigger.boundingBox();
        expect(triggerBox?.width).toBeGreaterThanOrEqual(44);
        expect(triggerBox?.height).toBeGreaterThanOrEqual(44);

        await menuTrigger.click();
        const drawer = page.locator("#dashboard-sidebar");
        await expect(drawer).toBeVisible();
        await expectNoHorizontalOverflow(page, width);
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

        // Keep the entire drawer reachable in short landscape viewports.
        const drawerDimensions = await drawer.evaluate((element) => ({
          clientHeight: element.clientHeight,
          scrollHeight: element.scrollHeight,
        }));
        expect(drawerDimensions.clientHeight).toBeGreaterThan(0);
        if (height <= 400) {
          expect(drawerDimensions.scrollHeight).toBeGreaterThan(
            drawerDimensions.clientHeight,
          );
          await drawer.evaluate((element) => {
            element.scrollTop = element.scrollHeight;
          });
          expect(
            await drawer.evaluate((element) => element.scrollTop),
          ).toBeGreaterThan(0);
          await drawer.evaluate((element) => {
            element.scrollTop = 0;
          });
        }

        // The modal drawer traps keyboard focus at both ends.
        const focusable = drawer.locator(
          "a[href], button:not([disabled]), select:not([disabled])",
        );
        await focusable.first().focus();
        await page.keyboard.press("Shift+Tab");
        await expect(focusable.last()).toBeFocused();
        await page.keyboard.press("Tab");
        await expect(focusable.first()).toBeFocused();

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

        // Clicking the backdrop also closes the drawer and restores focus.
        await menuTrigger.click();
        await expect(drawer).toBeVisible();
        await page
          .locator("button[aria-label='Close navigation menu']")
          .first()
          .click({ position: { x: width - 4, y: 100 } });
        await expect(drawer).toBeHidden();
        await expect(menuTrigger).toBeFocused();
        await expect
          .poll(() => page.evaluate(() => document.body.style.overflow))
          .toBe("");

        await menuTrigger.click();
        await expect(drawer).toBeVisible();
        await expect(
          drawer.getByRole("link", { name: "Products" }),
        ).toBeVisible();

        // Exercise the real navigation link and its close-on-click behavior.
        await drawerLink.click();
        await expect(page).toHaveURL(/\/products$/);
        await expect(drawer).toBeHidden();
        await expect(menuTrigger).toBeFocused();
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
// Formatting diagnostic run.
