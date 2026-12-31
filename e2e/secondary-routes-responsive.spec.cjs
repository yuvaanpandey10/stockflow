const { expect, test } = require("@playwright/test");

const user = {
  id: "00000000-0000-4000-8000-000000000031",
  email: "responsive-workspace@stockflow.example",
  firstName: "Responsive",
  lastName: "Workspace Tester",
};

const organization = {
  id: "00000000-0000-4000-8000-000000000032",
  name: "Kathmandu Long Business Name Demonstration Shop",
  slug: "responsive-workspace-shop",
  currencyCode: "NPR",
  timezone: "Asia/Kathmandu",
  role: "owner",
  createdAt: "2026-01-01T00:00:00.000Z",
};

const product = {
  id: "product-responsive-detail",
  name: "Premium Himalayan Organic Whole-Grain Specialty Product With An Extremely Long Display Name For Responsive Testing",
  sku: "SKU-WITH-AN-EXTREMELY-LONG-IDENTIFIER-1234567890",
  description:
    "A long product description used to verify that detail content wraps without widening the page on phones and tablets.",
  imageUrl: null,
  categoryId: null,
  sellingPriceMinor: 123456789012345,
  costPriceMinor: null,
  unit: "specialty-units",
  onHandQuantity: 123456789,
  reorderLevel: 987654,
  isActive: true,
  createdAt: "2026-12-30T10:30:00.000Z",
};

const settingsShop = {
  id: organization.id,
  name: organization.name,
  slug: organization.slug,
  currencyCode: organization.currencyCode,
  timezone: organization.timezone,
  createdAt: organization.createdAt,
  businessEmail: "a.very.long.business.contact.address@example-stockflow.test",
  businessPhone: "+977-980000000000",
  website: "https://example-stockflow.test",
  logoUrl: null,
  addressLine1: "A long business address for responsive layout verification",
  addressLine2: null,
  city: "Kathmandu",
  region: "Bagmati",
  postalCode: "44600",
  countryCode: "NP",
  taxRegistrationNumber: "LONG-TAX-REGISTRATION-IDENTIFIER-123456789",
  taxRateBasisPoints: 1300,
  taxInclusive: false,
  invoicePrefix: "INV",
  receiptFooter: null,
  invoiceFooter: null,
};

const settingsMembers = [
  {
    id: "member-responsive-1",
    userId: "00000000-0000-4000-8000-000000000099",
    email: "avery.long.team.member.address.for.responsive.testing@example-stockflow.test",
    firstName: "Alexandria Extremely Long First Name",
    lastName: "Demonstration Member With A Long Surname",
    role: "staff",
    status: "active",
    createdAt: "2026-12-30T10:30:00.000Z",
  },
];

const activity = [
  {
    id: "activity-responsive-1",
    kind: "sale",
    action: "Sale completed",
    description:
      "A long sale description with a product name and details that must wrap instead of widening the activity page.",
    actor: "Alexandria Extremely Long First Name Demonstration Member",
    createdAt: "2026-12-30T10:30:00.000Z",
    amountMinor: 123456789012345,
    currencyCode: "NPR",
  },
  {
    id: "activity-responsive-2",
    kind: "inventory",
    action: "Stock adjusted",
    description:
      "A long inventory adjustment reason that should remain readable on a narrow device.",
    actor: "Responsive Workspace Tester",
    createdAt: "2026-12-29T08:15:00.000Z",
  },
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

async function fulfillJson(route, payload) {
  await route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify(payload),
  });
}

async function installWorkspace(page, theme, withOrganization = true) {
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
      organizations: withOrganization ? [organization] : [],
      selectedOrganizationId: withOrganization ? organization.id : null,
      organizationLoadComplete: true,
      pageData: withOrganization
        ? {
            demoMode: false,
            settingsShop,
            settingsMembers,
            productDetail: product,
          }
        : { demoMode: false },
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
      throw new Error("Could not install the responsive workspace bootstrap.");
    }
    await route.fulfill({ response, body: updatedHtml });
  });

  await page.route("**/api/v1/**", async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname === "/api/v1/activity") {
      await fulfillJson(route, { success: true, activities: activity });
      return;
    }
    if (pathname === "/api/v1/organizations/current/invitations") {
      await fulfillJson(route, { success: true, invitations: [] });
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
    `Main overflow at ${width}px: ${JSON.stringify(dimensions)}`,
  ).toBeLessThanOrEqual(dimensions.mainClientWidth);
}

async function expectVisibleButtonsReachable(page) {
  const buttons = page.getByRole("button");
  for (let index = 0; index < (await buttons.count()); index += 1) {
    const button = buttons.nth(index);
    if (!(await button.isVisible())) continue;
    const bounds = await button.boundingBox();
    expect(
      bounds?.height,
      `Visible button ${index} height`,
    ).toBeGreaterThanOrEqual(44);
  }
}

for (const theme of ["light", "dark"]) {
  test(
    `activity, settings, and product detail remain responsive with long content (${theme} theme)`,
    async ({ page }, testInfo) => {
      await installWorkspace(page, theme, true);

      const routes = [
        ["/activity", "Activity log"],
        ["/settings", "Settings"],
        ["/settings/shop", "Settings"],
        ["/settings/team", "Settings"],
        ["/products/product-responsive-detail", product.name],
      ];

      for (const [path, heading] of routes) {
        await openRoute(page, path);
        await expect(
          page.getByRole("heading", { name: heading }),
        ).toBeVisible();

        if (path === "/activity") {
          await expect(page.getByText(activity[0].description)).toBeVisible();
        }
        if (path === "/settings/team") {
          await expect(
            page.getByText(settingsMembers[0].email, { exact: true }),
          ).toBeVisible();
        }
        if (path === "/products/product-responsive-detail") {
          await expect(page.getByText(product.description)).toBeVisible();
        }

        for (const viewport of viewports) {
          await page.setViewportSize(viewport);
          await expectNoHorizontalOverflow(page, viewport.width);
          await expectVisibleButtonsReachable(page);

          if (viewport.width < 768) {
            const inputs = page.locator(
              "main input:visible, main select:visible, main textarea:visible",
            );
            for (let index = 0; index < (await inputs.count()); index += 1) {
              const fontSize = await inputs
                .nth(index)
                .evaluate((element) =>
                  Number.parseFloat(getComputedStyle(element).fontSize),
                );
              expect(
                fontSize,
                `Input font size on ${path}`,
              ).toBeGreaterThanOrEqual(16);
            }
          }
        }

        await page.setViewportSize({ width: 390, height: 844 });
        await page.screenshot({
          path: testInfo.outputPath(
            `${theme}-${path.slice(1).replaceAll("/", "-")}-390x844.png`,
          ),
          fullPage: true,
        });
      }
    },
  );

  test(
    `onboarding and invitation empty/error states remain responsive (${theme} theme)`,
    async ({ page }) => {
      await installWorkspace(page, theme, false);

      for (const [path, heading] of [
        ["/onboarding", "Create your shop"],
        ["/accept-invitation", "Shop invitation"],
      ]) {
        await openRoute(page, path);
        await expect(
          page.getByRole("heading", { name: heading }),
        ).toBeVisible();

        for (const viewport of viewports) {
          await page.setViewportSize(viewport);
          await expectNoHorizontalOverflow(page, viewport.width);
          await expectVisibleButtonsReachable(page);
        }
      }
    },
  );
}

for (const theme of ["light", "dark"]) {
  test(
    `public pages fit the responsive viewport matrix (${theme} theme)`,
    async ({ page }, testInfo) => {
      await page.addInitScript((preference) => {
        window.localStorage.setItem("stockflow-theme", preference);
      }, theme);

      const routes = [
        ["/", "A clearer way to run your business."],
        ["/features", "StockFlow features"],
        ["/about", "About StockFlow"],
        ["/contact", "Contact"],
        ["/privacy", "Privacy Policy"],
        ["/terms", "Terms of Use"],
        ["/this-route-does-not-exist", "This page is off the map."],
      ];

      for (const [path, heading] of routes) {
        await page.goto(path);
        await expect(
          page.getByRole("heading", { name: heading }),
        ).toBeVisible();

        for (const viewport of viewports) {
          await page.setViewportSize(viewport);
          await expectNoHorizontalOverflow(page, viewport.width);
        }

        await page.setViewportSize({ width: 390, height: 844 });
        const screenshotName =
          path === "/"
            ? "landing"
            : path.slice(1).replaceAll("/", "-");
        await page.screenshot({
          path: testInfo.outputPath(
            `${theme}-public-${screenshotName}-390x844.png`,
          ),
          fullPage: true,
        });
      }
    },
  );
}
