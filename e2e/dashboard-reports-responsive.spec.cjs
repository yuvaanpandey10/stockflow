const { expect, test } = require("@playwright/test");

const user = {
  id: "00000000-0000-4000-8000-000000000021",
  email: "dashboard-responsive@stockflow.example",
  firstName: "Dashboard",
  lastName: "Tester",
};

const organization = {
  id: "00000000-0000-4000-8000-000000000022",
  name: "Kathmandu Long Business Name Demonstration Shop",
  slug: "dashboard-responsive-shop",
  currencyCode: "NPR",
  timezone: "Asia/Kathmandu",
  role: "owner",
  createdAt: "2026-01-01T00:00:00.000Z",
};

const longProductName =
  "Premium Himalayan Organic Whole-Grain Specialty Product With An Extremely Long Display Name For Responsive Testing";

const dashboard = {
  summary: {
    productCount: 123456,
    lowStockCount: 2,
    todaySalesMinor: 1234567890123,
    todaySaleCount: 98765,
    stockValueMinor: 9876543210987,
    productsWithoutCost: 12,
  },
  salesTrend: Array.from({ length: 7 }, (_, index) => ({
    date: `2026-12-${String(index + 20).padStart(2, "0")}`,
    totalMinor: 98765432100 - index * 100000,
    saleCount: 12345,
  })),
  recentSales: [
    {
      id: "sale-responsive-1",
      totalMinor: 123456789012,
      currencyCode: "NPR",
      createdAt: "2026-12-30T10:30:00.000Z",
      createdByFirstName: "VeryLongFirstNameForResponsiveLayout",
      createdByLastName: "VeryLongLastNameForResponsiveLayout",
    },
  ],
  lowStockProducts: [
    {
      id: "product-responsive-1",
      name: longProductName,
      sku: "SKU-WITH-AN-EXTREMELY-LONG-IDENTIFIER-1234567890",
      onHandQuantity: 123456789,
      reorderLevel: 987654,
      unit: "specialty-units",
    },
  ],
  recentActivity: [
    {
      id: "activity-responsive-1",
      type: "adjustment",
      quantityDelta: 123456789,
      quantityAfter: 123456789,
      reason:
        "A long inventory adjustment reason that should wrap without widening the dashboard",
      createdAt: "2026-12-30T10:30:00.000Z",
      productName: longProductName,
      productUnit: "specialty-units",
      actorFirstName: "VeryLongFirstNameForResponsiveLayout",
      actorLastName: "VeryLongLastNameForResponsiveLayout",
    },
  ],
  currencyCode: "NPR",
  timezone: "Asia/Kathmandu",
  range: { start: "2026-12-24", end: "2026-12-30" },
};

const report = {
  range: { startDate: "2026-12-01", endDate: "2026-12-31" },
  summary: {
    salesMinor: 1234567890123,
    saleCount: 123456,
    averageSaleMinor: 987654321,
  },
  dailySales: Array.from({ length: 14 }, (_, index) => ({
    date: `2026-12-${String(index + 1).padStart(2, "0")}`,
    totalMinor: 98765432100 - index * 100000,
    saleCount: 12345,
  })),
  lowStockProducts: [
    {
      id: "report-product-responsive-1",
      name: longProductName,
      sku: "SKU-WITH-AN-EXTREMELY-LONG-IDENTIFIER-1234567890",
      onHandQuantity: 123456789,
      reorderLevel: 987654,
      unit: "specialty-units",
    },
  ],
};

async function fulfillJson(route, payload) {
  await route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify(payload),
  });
}

async function installDashboardMocks(page, theme, withData = true) {
  await page.addInitScript((preference) => {
    window.localStorage.setItem("stockflow-theme", preference);
  }, theme);

  await page.route("**/", async (route) => {
    const response = await route.fetch();
    const html = await response.text();
    const bootstrap = {
      user,
      authStatus: "authenticated",
      authError: null,
      organizations: [organization],
      selectedOrganizationId: organization.id,
      organizationLoadComplete: true,
      pageData: { demoMode: false },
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
      throw new Error("Could not install the dashboard test bootstrap.");
    }
    await route.fulfill({ response, body: updatedHtml });
  });

  await page.route("**/api/v1/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/v1/dashboard") {
      await fulfillJson(route, {
        success: true,
        dashboard: withData
          ? dashboard
          : {
              ...dashboard,
              summary: {
                productCount: 0,
                lowStockCount: 0,
                todaySalesMinor: 0,
                todaySaleCount: 0,
                stockValueMinor: 0,
                productsWithoutCost: 0,
              },
              salesTrend: dashboard.salesTrend.map((day) => ({
                ...day,
                totalMinor: 0,
                saleCount: 0,
              })),
              recentSales: [],
              lowStockProducts: [],
              recentActivity: [],
            },
      });
      return;
    }
    if (url.pathname === "/api/v1/reports") {
      await fulfillJson(route, {
        success: true,
        report: withData
          ? report
          : {
              ...report,
              summary: {
                salesMinor: 0,
                saleCount: 0,
                averageSaleMinor: 0,
              },
              dailySales: [],
              lowStockProducts: [],
            },
      });
      return;
    }
    await fulfillJson(route, { success: true, data: [] });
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
    `Page overflow at ${width}px: ${JSON.stringify(dimensions)}`,
  ).toBeLessThanOrEqual(dimensions.viewportWidth);
  expect(
    dimensions.mainWidth,
    `Main content overflow at ${width}px: ${JSON.stringify(dimensions)}`,
  ).toBeLessThanOrEqual(dimensions.mainClientWidth);
}

async function expectVisibleButtonsReachable(page) {
  const buttonHeights = await page.getByRole("button").evaluateAll((buttons) =>
    buttons
      .filter((button) => {
        const style = window.getComputedStyle(button);
        const rect = button.getBoundingClientRect();
        return (
          style.display !== "none" &&
          style.visibility !== "hidden" &&
          rect.width > 0 &&
          rect.height > 0
        );
      })
      .map((button) => button.getBoundingClientRect().height),
  );

  for (const [index, height] of buttonHeights.entries()) {
    expect(height, `Button ${index} height`).toBeGreaterThanOrEqual(44);
  }
}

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

for (const theme of ["light", "dark"]) {
  test(`dashboard and reports fit all target viewports with populated data (${theme} theme)`, async ({
    page,
  }, testInfo) => {
    await installDashboardMocks(page, theme);

    await openRoute(page, "/dashboard");
    await expect(
      page.getByRole("heading", { name: "Business overview" }),
    ).toBeVisible();
    await expect(
      page.getByText(longProductName, { exact: true }),
    ).toBeVisible();

    for (const viewport of viewports) {
      await page.setViewportSize(viewport);
      await expectNoHorizontalOverflow(page, viewport.width);
      await expectVisibleButtonsReachable(page);
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({
      path: testInfo.outputPath(`${theme}-dashboard-390x844.png`),
      fullPage: true,
    });

    await openRoute(page, "/reports");
    await expect(page.getByRole("heading", { name: "Reports" })).toBeVisible();
    await expect(
      page.getByText(longProductName, { exact: true }),
    ).toBeVisible();

    for (const viewport of viewports) {
      await page.setViewportSize(viewport);
      await expectNoHorizontalOverflow(page, viewport.width);
      await expectVisibleButtonsReachable(page);
      for (const label of ["Report start date", "Report end date"]) {
        const input = page.getByLabel(label);
        const box = await input.boundingBox();
        expect(box?.height, label).toBeGreaterThanOrEqual(44);
        const fontSize = await input.evaluate((element) =>
          Number.parseFloat(getComputedStyle(element).fontSize),
        );
        expect(fontSize, label).toBeGreaterThanOrEqual(16);
      }
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({
      path: testInfo.outputPath(`${theme}-reports-390x844.png`),
      fullPage: true,
    });
  });
}

test("dashboard and reports retain their empty states on narrow screens", async ({
  page,
}) => {
  await installDashboardMocks(page, "light", false);
  await openRoute(page, "/dashboard");
  await expect(
    page.getByText("No sales recorded in this period."),
  ).toBeVisible();
  await expect(page.getByText("No sales recorded yet.")).toBeVisible();
  await expect(
    page.getByText("No low-stock products. You're all caught up."),
  ).toBeVisible();
  await expect(
    page.getByText("No inventory activity recorded yet."),
  ).toBeVisible();

  await openRoute(page, "/reports");
  await expect(page.getByText("No sales in this date range.")).toBeVisible();
  await expect(
    page.getByText("No products are below their reorder level."),
  ).toBeVisible();
  await page.setViewportSize({ width: 320, height: 568 });
  await expectNoHorizontalOverflow(page, 320);
});
