const { createHash, randomBytes } = require("node:crypto");
const postgresModule = require("../apps/api/node_modules/postgres");
const postgres = postgresModule.default ?? postgresModule;
const { expect, test } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;

async function clickAndExpectServerNavigation(page, locator, pathname, marker) {
  const responsePromise = page.waitForResponse((response) => {
    const request = response.request();
    return (
      request.isNavigationRequest() &&
      new URL(response.url()).pathname === pathname
    );
  });
  await locator.click();
  const response = await responsePromise;
  expect(response.headers()["x-stockflow-render"]).toBe("server");
  expect(await response.text()).toContain(marker);
  return response;
}

test(
  "privacy page metadata and policy content are present in the initial HTML response",
  async ({ page }) => {
    await page.goto("/");
    const response = await page.request.get(
      new URL("/privacy", page.url()).toString(),
    );

    expect(response.status()).toBe(200);
    expect(response.headers()["x-stockflow-render"]).toBe("server");

    const html = await response.text();
    expect(html).toContain("<title>Privacy Policy | StockFlow</title>");
    expect(html).toContain(
      'name="description" content="Learn what information StockFlow handles, how account and business data is used, and the choices available to you."',
    );
    expect(html).toContain("<h1");
    expect(html).toContain(">Privacy Policy</h1>");
    expect(html).toContain("About this policy");
    expect(html).toContain("Information stored in your account");
  },
);

async function expectAccessiblePage(page, name) {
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
  await clickAndExpectServerNavigation(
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

test("every public-page navigation link requests a server-rendered route", async ({
  page,
}) => {
  await page.goto("/");
  const footer = page.getByRole("navigation", { name: "Footer navigation" });
  await expect(
    footer.getByRole("link", { name: "Privacy Policy" }),
  ).toBeVisible();
  await expect(footer.getByRole("link", { name: "Terms" })).toBeVisible();
  await expect(footer.getByRole("link", { name: "Contact" })).toBeVisible();

  await clickAndExpectServerNavigation(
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
  await clickAndExpectServerNavigation(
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
  await clickAndExpectServerNavigation(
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
  await clickAndExpectServerNavigation(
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
  await clickAndExpectServerNavigation(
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
    page.getByRole("heading", { name: "This page is off the map." }),
  ).toBeVisible();
  await expectAccessiblePage(page, "not-found page");
  await expectMobileWidths(page);
});

test("an owner can onboard, create a product, receive stock, and complete a sale", async ({
  page,
  request,
}) => {
  const suffix = `${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
  const email = `stockflow-e2e-${suffix}@example.test`;
  const shopName = `E2E Shop ${suffix}`;
  const productName = `E2E Product ${suffix}`;
  const sku = `E2E-${suffix.slice(-8).toUpperCase()}`;

  await page.goto("/signup");
  await expect(
    page.getByRole("heading", { name: "Create your account" }),
  ).toBeVisible();
  await expectAccessiblePage(page, "registration");
  await expectMobileWidths(page);

  const firstNameInput = page.getByLabel("First name");
  const lastNameInput = page.getByLabel("Last name");
  await firstNameInput.focus();
  await expect(firstNameInput).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(lastNameInput).toBeFocused();
  const registrationFocusRing = await lastNameInput.evaluate(
    (element) => window.getComputedStyle(element).boxShadow,
  );
  expect(registrationFocusRing).not.toBe("none");

  await firstNameInput.fill("StockFlow");
  await lastNameInput.fill("E2E");
  await page.getByLabel("Email address").fill(email);
  await page
    .locator('input[autocomplete="new-password"]')
    .fill("StockFlow-E2E-Password-42!");
  await clickAndExpectServerNavigation(
    page,
    page.getByRole("button", { name: "Create account" }),
    "/verify-email",
    "Verify your email",
  );

  await expect(
    page.getByRole("heading", { name: "Verify your email" }),
  ).toBeVisible();

  const sql = postgres(process.env.DATABASE_URL, { max: 1 });
  const verificationToken = randomBytes(32).toString("hex");
  try {
    const [registeredUser] = await sql`
      SELECT id FROM users WHERE email_normalized = ${email} LIMIT 1
    `;
    expect(registeredUser?.id).toBeTruthy();

    const tokenHash = createHash("sha256")
      .update(verificationToken)
      .digest("hex");
    await sql`
      INSERT INTO email_verification_tokens (user_id, token_hash, expires_at)
      VALUES (
        ${registeredUser.id},
        ${tokenHash},
        ${new Date(Date.now() + 60 * 60 * 1000)}
      )
    `;
  } finally {
    await sql.end();
  }

  const apiOrigin = process.env.API_ORIGIN ?? "http://localhost:4000";
  const verificationResponse = await request.post(
    new URL("/api/v1/auth/verify-email", apiOrigin).toString(),
    {
      headers: { Origin: process.env.CLIENT_URL ?? "http://localhost:5173" },
      data: { token: verificationToken },
    },
  );
  expect(verificationResponse.status()).toBe(200);
  expect((await verificationResponse.json()).success).toBe(true);

  await page.goto("/login");
  await page.getByLabel("Email address").fill(email);
  await page
    .locator('input[autocomplete="current-password"]')
    .fill("StockFlow-E2E-Password-42!");
  await clickAndExpectServerNavigation(
    page,
    page.getByRole("button", { name: "Sign in" }),
    "/onboarding",
    "Create your shop",
  );

  await expect(
    page.getByRole("heading", { name: "Create your shop" }),
  ).toBeVisible();
  await expectAccessiblePage(page, "shop onboarding");
  await expectMobileWidths(page);

  const shopNameInput = page.getByLabel("Shop name");
  const shopUrlInput = page.getByLabel("Shop URL");
  await shopNameInput.focus();
  await expect(shopNameInput).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(shopUrlInput).toBeFocused();
  const onboardingFocusRing = await shopUrlInput.evaluate(
    (element) => window.getComputedStyle(element.parentElement).boxShadow,
  );
  expect(onboardingFocusRing).not.toBe("none");

  await shopNameInput.fill(shopName);
  await page.getByLabel("Shop URL").fill(`e2e-${suffix}`);
  await page.getByLabel("Currency code").fill("NPR");
  await page.getByLabel("Timezone").fill("Asia/Kathmandu");
  await clickAndExpectServerNavigation(
    page,
    page.getByRole("button", { name: "Create shop" }),
    "/dashboard",
    shopName,
  );
  const selectedShopCookie = (await page.context().cookies()).find(
    (cookie) => cookie.name === "stockflow.active-organization",
  );
  expect(selectedShopCookie?.value).toBeTruthy();
  await expect(page.getByRole("link", { name: "Products" })).toBeVisible();
  await expectAccessiblePage(page, "business overview");
  const salesTrendTable = page.getByRole("table", {
    name: "Daily sales totals for the last seven days",
  });
  await expect(salesTrendTable).toHaveCount(1);
  await expect(salesTrendTable.locator("tbody tr")).toHaveCount(7);
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await expectNoHorizontalOverflow(page, width);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  const openMobileMenu = page.getByRole("button", { name: "Open menu" });
  await openMobileMenu.click();
  const mobileNavigation = page.getByRole("navigation", {
    name: "Main navigation",
  });
  await expect(mobileNavigation).toBeVisible();
  const productsLink = mobileNavigation.getByRole("link", { name: "Products" });
  await expect(productsLink).toBeVisible();
  const accessibilityScan = await new AxeBuilder({ page })
    .include('nav[aria-label="Main navigation"]')
    .analyze();
  expect(accessibilityScan.violations).toEqual([]);

  await page.keyboard.press("Escape");
  await expect(mobileNavigation).toBeHidden();
  await expect(openMobileMenu).toBeFocused();
  await openMobileMenu.click();
  await expect(mobileNavigation).toBeVisible();

  await productsLink.focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(productsLink).toBeFocused();
  const focusOutline = await productsLink.evaluate(
    (element) => window.getComputedStyle(element).outlineStyle,
  );
  expect(focusOutline).not.toBe("none");
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Products", level: 1 }),
  ).toBeVisible();
  await expect(page.locator("main h1")).toHaveText("Products");
  await expectAccessiblePage(page, "products");
  await expectMobileWidths(page);
  await page.getByLabel("Product name").fill(productName);
  await page
    .getByPlaceholder("Describe the product, its size, or other useful details")
    .fill("A test product with a recorded description.");
  await page.getByLabel(/SKU/).fill(sku);
  await page.getByLabel("Unit").fill("each");
  await page.getByLabel(/Selling price/).fill("125.50");
  await page.getByLabel(/Cost price/).fill("75.00");
  await page.getByLabel("Opening stock").fill("10");
  await page.getByLabel("Low-stock alert at").fill("2");
  await page.getByRole("button", { name: "Add product" }).click();

  const productRow = page.getByRole("row").filter({ hasText: productName });
  await expect(productRow).toBeVisible();
  await expect(productRow).toContainText(sku);
  await expect(productRow).toContainText("10");
  await productRow.getByRole("button", { name: "View" }).click();
  await expect(
    page.getByRole("heading", { name: productName, level: 2 }),
  ).toBeVisible();
  await expect(
    page.getByText("A test product with a recorded description."),
  ).toBeVisible();
  await expect(page.getByText("Stock movement history")).toBeVisible();
  await expect(
    page.getByText("Opening stock when product was created"),
  ).toBeVisible();
  await expectAccessiblePage(page, "product details");
  await page.getByRole("button", { name: "Close details" }).click();

  await page.getByRole("button", { name: "Open menu" }).click();
  await clickAndExpectServerNavigation(
    page,
    page
      .getByRole("navigation", { name: "Main navigation" })
      .getByRole("link", { name: "Inventory" }),
    "/inventory",
    productName,
  );
  await expect(page.getByRole("heading", { name: "Inventory" })).toBeVisible();
  await expect(page.locator("main h1")).toHaveText("Inventory");
  await expectAccessiblePage(page, "inventory");
  await expectMobileWidths(page);
  await page.getByRole("button", { name: new RegExp(productName) }).click();
  const productHistory = page.getByRole("region", {
    name: `Stock movement history for ${productName}`,
  });
  await page
    .locator("form")
    .getByLabel("Movement type")
    .selectOption("receipt");
  await page.getByLabel("Quantity received").fill("5");
  await page.getByLabel("Reason").fill("E2E supplier delivery");
  await page.getByRole("button", { name: "Record receipt" }).click();
  await expect(page.getByText(/Current balance: 15/)).toBeVisible();
  await expect(productHistory.getByText("E2E supplier delivery")).toBeVisible();
  await expect(
    productHistory.getByText("receipt", { exact: true }),
  ).toBeVisible();
  await expectAccessiblePage(page, "inventory after stock receipt");

  await page.getByRole("button", { name: "Open menu" }).click();
  await clickAndExpectServerNavigation(
    page,
    page
      .getByRole("navigation", { name: "Main navigation" })
      .getByRole("link", { name: "Sales" }),
    "/sales",
    productName,
  );
  await expect(
    page.getByRole("heading", { name: "Sales & checkout" }),
  ).toBeVisible();
  await expect(page.locator("main h1")).toHaveText("Sales & checkout");
  await expectAccessiblePage(page, "sales and checkout");
  await expectMobileWidths(page);
  const productCard = page.locator("article").filter({ hasText: productName });
  await expect(productCard).toBeVisible();
  await productCard.getByRole("button", { name: "Add" }).click();
  await page.getByRole("button", { name: "Complete sale" }).click();
  await expect(page.getByRole("status")).toContainText("Sale recorded");
  await expect(productCard).toContainText("14 each available");
  const invoice = page.getByRole("region", { name: "Invoice", exact: true });
  await expect(invoice).toBeVisible();
  await expect(invoice).toContainText(shopName);
  await expect(invoice).toContainText(productName);
  await expect(invoice).toContainText("INV-");
  await expect(
    invoice.getByRole("button", { name: "Print invoice" }),
  ).toBeVisible();
  await expectAccessiblePage(page, "sales with generated invoice");

  await page.getByRole("button", { name: "Open menu" }).click();
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "Inventory" })
    .click();
  await page.getByRole("button", { name: new RegExp(productName) }).click();
  await expect(page.getByText(/Current balance: 14/)).toBeVisible();

  await page
    .locator("form")
    .getByLabel("Movement type")
    .selectOption("stock_out");
  await page.getByLabel("Quantity issued").fill("2");
  await page.getByLabel("Reason").fill("E2E stock out");
  await page.getByRole("button", { name: "Record stock out" }).click();
  await expect(page.getByText(/Current balance: 12/)).toBeVisible();
  const allHistory = page.locator("section").filter({
    has: page.getByRole("heading", { name: "All stock movement history" }),
  });
  const stockOutRow = allHistory
    .getByRole("row")
    .filter({ hasText: productName })
    .filter({ hasText: "stock out" });
  await expect(stockOutRow).toContainText("-2");
  await expect(stockOutRow).toContainText("E2E stock out");

  await page
    .locator("form")
    .getByLabel("Movement type")
    .selectOption("adjustment");
  await page.getByLabel(/Quantity change/).fill("-1");
  await page.getByLabel("Reason").fill("E2E count correction");
  await page.getByRole("button", { name: "Record adjustment" }).click();
  await expect(page.getByText(/Current balance: 11/)).toBeVisible();
  await expect(
    allHistory.getByRole("row").filter({ hasText: "E2E count correction" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Open menu" }).click();
  await clickAndExpectServerNavigation(
    page,
    page
      .getByRole("navigation", { name: "Main navigation" })
      .getByRole("link", { name: "Reports" }),
    "/reports",
    "Reports",
  );
  await expect(page.getByRole("heading", { name: "Reports" })).toBeVisible();
  await expectAccessiblePage(page, "reports");
  await expectMobileWidths(page);

  await page.getByRole("button", { name: "Open menu" }).click();
  await clickAndExpectServerNavigation(
    page,
    page
      .getByRole("navigation", { name: "Main navigation" })
      .getByRole("link", { name: "Settings" }),
    "/settings",
    shopName,
  );
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  await expectAccessiblePage(page, "settings profile");
  await expectMobileWidths(page);

  const settingsTabs = page.getByRole("tablist", { name: "Settings sections" });
  const profileTab = settingsTabs.getByRole("tab", { name: "Profile" });
  const shopTab = settingsTabs.getByRole("tab", { name: "Shop details" });
  await profileTab.focus();
  await page.keyboard.press("ArrowRight");
  await expect(shopTab).toBeFocused();
  await expect(shopTab).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tabpanel")).toBeVisible();
  await expectAccessiblePage(page, "settings shop details");
  await page.keyboard.press("ArrowRight");
  await expect(
    settingsTabs.getByRole("tab", { name: "Team members" }),
  ).toBeFocused();
  await expectAccessiblePage(page, "settings team members");
  await expectMobileWidths(page);
});
