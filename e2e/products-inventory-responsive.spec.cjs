const { expect, test } = require("@playwright/test");

const user = {
  id: "00000000-0000-4000-8000-000000000031",
  email: "catalogue-responsive@stockflow.example",
  firstName: "Catalogue",
  lastName: "Tester",
};

const organization = {
  id: "00000000-0000-4000-8000-000000000032",
  name: "Kathmandu Responsive Shop",
  slug: "responsive-shop",
  currencyCode: "NPR",
  timezone: "Asia/Kathmandu",
  role: "owner",
  createdAt: "2026-01-01T00:00:00.000Z",
};

const longName =
  "Premium Himalayan Organic Whole-Grain Specialty Product With An Extremely Long Name That Must Wrap On Small Screens";
const product = {
  id: "00000000-0000-4000-8000-000000000033",
  organizationId: organization.id,
  name: longName,
  sku: "SKU-WITH-AN-EXTREMELY-LONG-IDENTIFIER-1234567890",
  categoryId: null,
  unit: "specialty-units",
  imageUrl: null,
  costPriceMinor: 123456789,
  sellingPriceMinor: 987654321,
  onHandQuantity: 123456,
  reorderLevel: 98765,
  isActive: true,
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-30T10:00:00.000Z",
};

const movement = {
  id: "00000000-0000-4000-8000-000000000034",
  productId: product.id,
  type: "adjustment",
  quantityDelta: 123456,
  quantityAfter: 234567,
  reason:
    "A long inventory adjustment reason that should wrap across narrow phone screens without causing horizontal scrolling",
  actorUserId: user.id,
  actorFirstName: "VeryLongFirstNameForResponsiveLayout",
  actorLastName: "VeryLongLastNameForResponsiveLayout",
  createdAt: "2026-12-30T10:30:00.000Z",
};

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

async function installAuthenticatedPage(page, theme, withData = true) {
  await page.addInitScript((preference) => {
    window.localStorage.setItem("stockflow-theme", preference);
  }, theme);

  await page.route("**/", async (route) => {
    const response = await route.fetch();
    const html = await response.text();
    const pageData = withData
      ? {
          demoMode: false,
          productsPage: {
            products: [product],
            pagination: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
          },
          categories: [],
          inventoryProducts: [product],
          inventoryHistory: {
            movements: [
              {
                ...movement,
                productName: longName,
                sku: product.sku,
                unit: product.unit,
              },
            ],
            pagination: { page: 1, pageSize: 25, total: 1, totalPages: 1 },
          },
          inventorySelected: {
            productId: product.id,
            movements: [movement],
          },
        }
      : {
          demoMode: false,
          productsPage: {
            products: [],
            pagination: { page: 1, pageSize: 20, total: 0, totalPages: 0 },
          },
          categories: [],
          inventoryProducts: [],
          inventoryHistory: {
            movements: [],
            pagination: { page: 1, pageSize: 25, total: 0, totalPages: 0 },
          },
          inventorySelected: null,
        };
    const bootstrap = {
      user,
      authStatus: "authenticated",
      authError: null,
      organizations: [organization],
      selectedOrganizationId: organization.id,
      organizationLoadComplete: true,
      pageData,
    };
    const script =
      "<script>window.__STOCKFLOW_SSR__=" +
      JSON.stringify(bootstrap) +
      ";</script>";
    const updatedHtml = html.replace(
      /<script>window\.__STOCKFLOW_SSR__=.*?<\/script>/,
      script,
    );
    if (updatedHtml === html) {
      throw new Error(
        "Could not install the products/inventory test bootstrap.",
      );
    }
    await route.fulfill({ response, body: updatedHtml });
  });

  await page.route("**/api/v1/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/v1/products") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          products: withData ? [product] : [],
          pagination: {
            page: 1,
            pageSize: 100,
            total: withData ? 1 : 0,
            totalPages: withData ? 1 : 0,
          },
        }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data: [] }),
    });
  });

  await page.goto("/");
}

async function openRoute(page, path) {
  await page.evaluate((target) => {
    window.history.pushState({}, "", target);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }, path);
}

async function expectNoHorizontalOverflow(page, width) {
  const dimensions = await page.evaluate(() => ({
    documentWidth: document.documentElement.scrollWidth,
    viewportWidth: document.documentElement.clientWidth,
    mainWidth: document.querySelector("main")?.scrollWidth ?? 0,
    mainClientWidth: document.querySelector("main")?.clientWidth ?? 0,
  }));
  expect(
    dimensions.documentWidth,
    "Page overflow at " + width + "px: " + JSON.stringify(dimensions),
  ).toBeLessThanOrEqual(dimensions.viewportWidth);
  expect(
    dimensions.mainWidth,
    "Main overflow at " + width + "px: " + JSON.stringify(dimensions),
  ).toBeLessThanOrEqual(dimensions.mainClientWidth);
}

async function expectResponsiveRoute(
  page,
  path,
  heading,
  theme,
  testInfo,
  hasTable = true,
) {
  await openRoute(page, path);
  await expect(
    page.getByRole("heading", { name: heading, exact: true }),
  ).toBeVisible();

  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    await expectNoHorizontalOverflow(page, viewport.width);
    if (viewport.width < 768) {
      await expect(page.locator("table:visible")).toHaveCount(0);
    } else if (hasTable) {
      await expect(page.locator("table:visible").first()).toBeVisible();
    }
    await page.screenshot({
      path: testInfo.outputPath(
        theme +
          "-" +
          path.slice(1) +
          "-" +
          viewport.width +
          "x" +
          viewport.height +
          ".png",
      ),
      fullPage: true,
    });
  }
}

for (const theme of ["light", "dark"]) {
  test(
    "products and inventory populated layouts are responsive (" +
      theme +
      " theme)",
    async ({ page }, testInfo) => {
      await installAuthenticatedPage(page, theme, true);

      await expectResponsiveRoute(
        page,
        "/products",
        "Products",
        theme,
        testInfo,
      );
      await expect(
        page.locator("p:visible").filter({ hasText: longName }).first(),
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: "View" }).first(),
      ).toBeVisible();
      await page.setViewportSize({ width: 390, height: 844 });
      const productCard = page
        .locator("article")
        .filter({ hasText: longName })
        .first();
      for (const actionName of ["View", "Edit", "Archive"]) {
        const action = productCard.getByRole("button", {
          name: actionName,
          exact: true,
        });
        await expect(action).toBeVisible();
        const bounds = await action.boundingBox();
        expect(
          bounds?.height,
          actionName + " touch target height",
        ).toBeGreaterThanOrEqual(44);
      }

      await expectResponsiveRoute(
        page,
        "/inventory",
        "Inventory",
        theme,
        testInfo,
      );
      await expect(
        page.locator("p:visible").filter({ hasText: longName }).first(),
      ).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "All stock movement history" }),
      ).toBeVisible();
      await expect(
        page
          .getByText(movement.reason, { exact: true })
          .filter({ visible: true })
          .first(),
      ).toBeVisible();
      await expect(
        page.getByText("Recorded by").filter({ visible: true }).first(),
      ).toBeVisible();
      await expect(
        page.getByRole("button", {
          name: /Record (receipt|adjustment|stock out)/,
        }),
      ).toBeVisible();
    },
  );
}

test("products and inventory empty states remain usable on narrow screens", async ({
  page,
}, testInfo) => {
  await installAuthenticatedPage(page, "light", false);
  await expectResponsiveRoute(
    page,
    "/products",
    "Products",
    "light",
    testInfo,
    false,
  );
  await expect(
    page.getByText("Your catalogue is ready for its first product"),
  ).toBeVisible();

  await expectResponsiveRoute(
    page,
    "/inventory",
    "Inventory",
    "light",
    testInfo,
    false,
  );
  await expect(
    page.getByText("Your inventory starts with a product"),
  ).toBeVisible();
});
