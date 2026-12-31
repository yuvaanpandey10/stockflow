const { expect, test } = require("@playwright/test");

const user = {
  id: "00000000-0000-4000-8000-000000000041",
  email: "sales-responsive@stockflow.example",
  firstName: "Sales",
  lastName: "Tester",
};

const organization = {
  id: "00000000-0000-4000-8000-000000000042",
  name: "Kathmandu Sales Shop",
  slug: "kathmandu-sales-shop",
  currencyCode: "NPR",
  timezone: "Asia/Kathmandu",
  role: "owner",
  createdAt: "2026-01-01T00:00:00.000Z",
};

const product = {
  id: "00000000-0000-4000-8000-000000000043",
  organizationId: organization.id,
  name: "Premium Himalayan Organic Whole-Grain Specialty Product With A Very Long Display Name",
  sku: "SALES-SKU-12345678901234567890",
  categoryId: null,
  unit: "packs",
  imageUrl: null,
  costPriceMinor: 12500,
  sellingPriceMinor: 25000,
  onHandQuantity: 28,
  reorderLevel: 3,
  isActive: true,
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-30T10:00:00.000Z",
};

const shop = {
  ...organization,
  name: "Kathmandu Himalayan Wholesale and Retail Operations Center",
  businessEmail:
    "billing.department.operations.kathmandu@example.stockflow.test",
  businessPhone: "+977 9800000000",
  website: "https://example.test",
  logoUrl: null,
  addressLine1: "A very long business address for responsive invoice layout",
  addressLine2: null,
  city: "Kathmandu",
  region: "Bagmati",
  postalCode: "44600",
  countryCode: "NP",
  taxRegistrationNumber: "PAN-123456789",
  taxRateBasisPoints: 1300,
  taxInclusive: false,
  invoicePrefix: "INV",
  receiptFooter: "Thank you for shopping with our Kathmandu store.",
  invoiceFooter: "Please contact our shop for invoice questions.",
};

function createSale(index = 0) {
  return {
    id: "00000000-0000-4000-8000-" + String(44 + index).padStart(12, "0"),
    organizationId: organization.id,
    status: "completed",
    subtotalMinor: 25000,
    taxRateBasisPoints: 1300,
    taxInclusive: false,
    taxMinor: 3250,
    totalMinor: 28250,
    currencyCode: "NPR",
    createdByUserId: user.id,
    createdByFirstName: "VeryLongSalesOperatorFirstName",
    createdByLastName: "VeryLongSalesOperatorLastName",
    createdAt: "2026-12-30T10:30:00.000Z",
    items: [
      {
        id: "00000000-0000-4000-8000-" + String(145 + index).padStart(12, "0"),
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        quantity: 1,
        unit: product.unit,
        unitPriceMinor: product.sellingPriceMinor,
        lineTotalMinor: product.sellingPriceMinor,
      },
    ],
  };
}

async function installSalesApp(page, theme) {
  const state = { sales: [] };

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
      pageData: {
        demoMode: false,
        salesProducts: [product],
        sales: [],
      },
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
      throw new Error("Could not install sales responsive bootstrap.");
    }

    await route.fulfill({ response, body: updatedHtml });
  });

  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();

    if (url.pathname === "/api/v1/organizations/current" && method === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, shop }),
      });
      return;
    }

    if (url.pathname === "/api/v1/sales" && method === "POST") {
      state.sales = Array.from({ length: 8 }, (_, index) => createSale(index));
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({ success: true, sale: state.sales[0] }),
      });
      return;
    }

    if (url.pathname === "/api/v1/sales" && method === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, sales: state.sales }),
      });
      return;
    }

    if (url.pathname === "/api/v1/products" && method === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          products: [product],
          pagination: { page: 1, pageSize: 100, total: 1, totalPages: 1 },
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
  await page.evaluate(() => {
    window.history.pushState({}, "", "/sales");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  await expect(
    page.getByRole("heading", { name: "Sales & checkout" }),
  ).toBeVisible();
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
  test(
    "sales checkout and invoice remain responsive (" + theme + " theme)",
    async ({ page }, testInfo) => {
      await installSalesApp(page, theme);
      await page.setViewportSize({ width: 390, height: 844 });
      const searchInput = page.getByRole("textbox", {
        name: "Search products",
      });
      const searchFontSize = await searchInput.evaluate(
        (element) => getComputedStyle(element).fontSize,
      );
      expect(
        Number.parseFloat(searchFontSize),
        "Mobile search font size",
      ).toBeGreaterThanOrEqual(16);
      await expect(page.getByText("Your sales history is ready")).toBeVisible();

      const addButton = page.getByRole("button", {
        name: "Add",
        exact: true,
      });
      await expect(addButton).toBeVisible();
      const addBounds = await addButton.boundingBox();
      expect(
        addBounds?.height,
        "Add button touch target",
      ).toBeGreaterThanOrEqual(44);

      await addButton.click();
      await expect(
        page.getByRole("heading", { name: "Current sale" }),
      ).toBeVisible();

      const decrease = page.getByRole("button", {
        name: /Decrease .* quantity/,
      });
      const increase = page.getByRole("button", {
        name: /Increase .* quantity/,
      });
      for (const control of [decrease, increase]) {
        const bounds = await control.boundingBox();
        expect(
          bounds?.height,
          "Cart quantity control touch target",
        ).toBeGreaterThanOrEqual(44);
      }
      const removeButton = page.getByRole("button", {
        name: "Remove",
        exact: true,
      });
      const removeBounds = await removeButton.boundingBox();
      expect(
        removeBounds?.height,
        "Cart remove touch target",
      ).toBeGreaterThanOrEqual(44);

      for (const viewport of [
        { width: 320, height: 568 },
        { width: 390, height: 844 },
      ]) {
        await page.setViewportSize(viewport);
        await expectNoHorizontalOverflow(page, viewport.width);
        await page.screenshot({
          path: testInfo.outputPath(
            theme + "-cart-" + viewport.width + "x" + viewport.height + ".png",
          ),
          fullPage: true,
        });
      }

      const checkoutButton = page.getByRole("button", {
        name: "Complete sale",
      });
      await expect(checkoutButton).toBeEnabled();
      const checkoutBounds = await checkoutButton.boundingBox();
      expect(
        checkoutBounds?.height,
        "Complete sale touch target",
      ).toBeGreaterThanOrEqual(44);
      await checkoutButton.click();

      await expect(
        page.getByRole("region", { name: "Invoice line items" }),
      ).toBeVisible();
      await expect(page.getByText("INV-00000000")).toBeVisible();
      await expect(page.getByText(shop.name, { exact: true })).toBeVisible();
      await expect(
        page.getByText(shop.businessEmail, { exact: true }),
      ).toBeVisible();
      await page.setViewportSize({ width: 390, height: 844 });
      const saleCards = page.locator(
        '[aria-label="Recent sales history"] article',
      );
      await expect(saleCards).toHaveCount(8);
      const firstSaleCard = saleCards.first();
      await expect(firstSaleCard).toBeVisible();
      const saleToggle = firstSaleCard.getByRole("button").first();
      const saleToggleBounds = await saleToggle.boundingBox();
      expect(
        saleToggleBounds?.height,
        "Sale details touch target",
      ).toBeGreaterThanOrEqual(44);
      await saleToggle.click();
      await expect(
        firstSaleCard.getByText("Sale item breakdown"),
      ).toBeVisible();
      for (const actionName of ["Invoice", "Cancel sale"]) {
        const action = firstSaleCard.getByRole("button", {
          name: actionName,
          exact: true,
        });
        const bounds = await action.boundingBox();
        expect(
          bounds?.height,
          actionName + " touch target",
        ).toBeGreaterThanOrEqual(44);
      }

      for (const viewport of viewports) {
        await page.setViewportSize(viewport);
        await expectNoHorizontalOverflow(page, viewport.width);

        if (viewport.width < 1280) {
          await expect(
            page.locator('[aria-label="Recent sales history"] table:visible'),
          ).toHaveCount(0);
          await expect(
            page.locator('[aria-label="Recent sales history"] article').first(),
          ).toBeVisible();
        } else {
          await expect(
            page.locator('[aria-label="Recent sales history"] table:visible'),
          ).toBeVisible();
          const saleToggle = page
            .locator(
              '[aria-label="Recent sales history"] table:visible tbody button',
            )
            .first();
          const bounds = await saleToggle.boundingBox();
          expect(
            bounds?.height,
            "Desktop sale details touch target",
          ).toBeGreaterThanOrEqual(44);
        }

        await page.screenshot({
          path: testInfo.outputPath(
            theme + "-sales-" + viewport.width + "x" + viewport.height + ".png",
          ),
          fullPage: true,
        });
      }

      await page.setViewportSize({ width: 390, height: 844 });
      for (const actionName of [
        "Switch to receipt",
        "Print invoice",
        "Close",
      ]) {
        const action = page.getByRole("button", {
          name: actionName,
          exact: true,
        });
        await expect(action).toBeVisible();
        const bounds = await action.boundingBox();
        expect(
          bounds?.height,
          actionName + " touch target",
        ).toBeGreaterThanOrEqual(44);
      }
      await page.getByRole("button", { name: "Switch to receipt" }).click();
      await expect(
        page.getByRole("button", { name: "Print receipt" }),
      ).toBeVisible();

      await page.emulateMedia({ media: "print" });
      await expect(page.locator(".sf-invoice-print")).toBeVisible();
      await expect(page.locator(".sf-invoice-print .sf-no-print")).toBeHidden();
    },
  );
}
