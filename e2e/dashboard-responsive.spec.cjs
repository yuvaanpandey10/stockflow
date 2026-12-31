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

  await page.route("**/api/v1/auth/me", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, user: authenticatedUser }),
    }),
  );

  await page.route("**/api/v1/organizations/", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, organizations: [organization] }),
    }),
  );

  await page.route("**/api/v1/**", (route) => {
    if (route.request().url().includes("/auth/me")) return route.fallback();
    if (route.request().url().includes("/organizations/"))
      return route.fallback();
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data: [] }),
    });
  });

  // Start from a public document so the server-side auth guard does not
  // redirect before the mocked browser session has been restored.
}

async function openAuthenticatedDashboard(page) {
  const authResponse = page.waitForResponse(
    (response) =>
      response.url().includes("/api/v1/auth/me") && response.ok(),
  );
  const organizationResponse = page.waitForResponse(
    (response) =>
      response.url().includes("/api/v1/organizations/") && response.ok(),
  );

  await page.goto("/");
  await authResponse;
  await organizationResponse;

  // Navigate with the client router after AuthProvider has accepted the
  // mocked user and ActiveOrganizationProvider has loaded the mocked shop.
  await page.evaluate(() => {
    window.history.pushState({}, "", "/dashboard");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  await expect(
    page.getByRole("button", { name: "Open menu" }),
  ).toBeVisible();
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
      await expect(
        page.getByRole("navigation", { name: "Main navigation" }),
      ).toHaveCount(1);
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
        await page
          .getByRole("button", { name: "Close navigation menu" })
          .first()
          .click();
        await expect(drawer).toBeHidden();

        await menuTrigger.click();
        await expect(drawer).toBeVisible();
        await drawer.getByRole("link", { name: "Products" }).click();
        await expect(page).toHaveURL(/\/products$/);
        await expect(drawer).toBeHidden();
        await expect(menuTrigger).toBeFocused();
      } else {
        await expect(page.locator("#dashboard-sidebar")).toBeVisible();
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
