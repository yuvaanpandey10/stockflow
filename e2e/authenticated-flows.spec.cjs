const { expect, test } = require("@playwright/test");

const user = {
  id: "00000000-0000-4000-8000-000000000011",
  email: "auth-flow@stockflow.example",
  firstName: "Auth",
  lastName: "Tester",
};

const organization = {
  id: "00000000-0000-4000-8000-000000000012",
  name: "Auth Flow Shop",
  slug: "auth-flow-shop",
  currencyCode: "NPR",
  timezone: "Asia/Kathmandu",
  role: "owner",
  createdAt: "2026-01-01T00:00:00.000Z",
};

async function fulfillJson(route, status, payload) {
  await route.fulfill({
    status,
    contentType: "application/json",
    body: JSON.stringify(payload),
  });
}

async function installAuthenticatedApp(page, apiState, theme = "light") {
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
      organizations: apiState.organizations,
      selectedOrganizationId: apiState.organizations[0]?.id ?? null,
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
      throw new Error("Could not install the authenticated test bootstrap.");
    }
    await route.fulfill({ response, body: updatedHtml });
  });

  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();

    if (
      url.pathname === "/api/v1/auth/invitations/accept" &&
      method === "POST"
    ) {
      const { token } = request.postDataJSON();
      const result = apiState.invitations[token];
      if (!result || result.status !== 200) {
        await fulfillJson(route, result?.status ?? 400, {
          success: false,
          message: result?.message ?? "This invitation is invalid or expired.",
        });
        return;
      }
      apiState.organizations = [result.organization ?? organization];
      await fulfillJson(route, 200, {
        success: true,
        organization: result.organization ?? organization,
      });
      return;
    }

    if (
      url.pathname.replace(/\/$/, "") === "/api/v1/organizations" &&
      method === "GET"
    ) {
      await fulfillJson(route, 200, {
        success: true,
        organizations: apiState.organizations,
      });
      return;
    }

    if (
      url.pathname.replace(/\/$/, "") === "/api/v1/organizations" &&
      method === "POST"
    ) {
      const input = request.postDataJSON();
      apiState.createAttempts = (apiState.createAttempts ?? 0) + 1;
      if (apiState.createAttempts === 1) {
        await fulfillJson(route, 400, {
          success: false,
          message: "Invalid shop details.",
          errors: { slug: ["This shop URL is already in use."] },
        });
        return;
      }
      apiState.createdOrganization = { ...organization, ...input };
      apiState.organizations = [apiState.createdOrganization];
      await fulfillJson(route, 201, {
        success: true,
        organization: apiState.createdOrganization,
      });
      return;
    }

    if (url.pathname === "/api/v1/products") {
      await fulfillJson(route, 200, {
        success: true,
        products: [],
        pagination: { page: 1, pageSize: 20, total: 0, totalPages: 0 },
      });
      return;
    }

    await fulfillJson(route, 200, { success: true, data: [] });
  });

  await page.goto("/");
}

async function openProtectedRoute(page, path) {
  await page.evaluate((target) => {
    window.history.pushState({}, "", target);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }, path);
}

async function interceptDashboardNavigation(page) {
  await page.route("**/dashboard", async (route) => {
    if (route.request().resourceType() !== "document") {
      await route.continue();
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "text/html",
      body:
        "<!doctype html><html><head>" +
        "<title>Dashboard navigation received</title>" +
        "</head><body>Dashboard navigation received</body></html>",
    });
  });
}

test("invitation acceptance activates the shop", async ({ page }) => {
  const apiState = {
    organizations: [],
    invitations: {
      ["a".repeat(64)]: { status: 200, organization },
    },
  };
  await installAuthenticatedApp(page, apiState);
  await interceptDashboardNavigation(page);
  await openProtectedRoute(page, `/accept-invitation?token=${"a".repeat(64)}`);

  await expect(page).toHaveURL(/\/dashboard$/);
  await expect
    .poll(() =>
      page.evaluate(() =>
        window.localStorage.getItem("stockflow.active-organization"),
      ),
    )
    .toBe(organization.id);
  await expect
    .poll(() => page.evaluate(() => document.cookie))
    .toContain(`stockflow.active-organization=${organization.id}`);
});

for (const [label, token, message] of [
  ["invalid", "b".repeat(64), "This invitation is invalid or expired."],
  ["expired", "c".repeat(64), "This invitation is invalid or expired."],
]) {
  test(`authenticated ${label} invitation error`, async ({ page }) => {
    const apiState = {
      organizations: [],
      invitations: {
        [token]: { status: 400, message },
      },
    };
    await installAuthenticatedApp(page, apiState);
    await openProtectedRoute(page, `/accept-invitation?token=${token}`);
    await expect(page.getByRole("alert")).toHaveText(message);
    await expect(
      page.getByRole("link", { name: "Go to StockFlow" }),
    ).toBeVisible();
  });
}

test("onboarding validates and creates a shop", async ({ page }) => {
  const apiState = { organizations: [], invitations: {} };
  await installAuthenticatedApp(page, apiState);
  await interceptDashboardNavigation(page);
  await openProtectedRoute(page, "/onboarding");

  await expect(
    page.getByRole("heading", { name: "Create your shop" }),
  ).toBeVisible();
  await page.getByLabel("Shop name").fill("Himalayan Goods");
  await page.getByLabel("Currency code").fill("NPR");
  await page.getByLabel("Timezone").fill("Asia/Kathmandu");

  await page.getByRole("button", { name: "Create shop" }).click();
  await expect(
    page.getByText("This shop URL is already in use."),
  ).toBeVisible();
  await page.getByLabel("Shop URL").fill("himalayan-goods-2");
  await page.getByRole("button", { name: "Create shop" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  expect(apiState.createdOrganization).toMatchObject({
    name: "Himalayan Goods",
    slug: "himalayan-goods-2",
    currencyCode: "NPR",
    timezone: "Asia/Kathmandu",
  });
});

async function installFirebaseMocks(page) {
  const state = {
    sessionCreated: false,
    email: "firebase-flow@stockflow.example",
    password: "CorrectHorseBattery12!",
    displayName: "Firebase Tester",
    emailVerified: false,
    resetCode: "valid-reset-code",
    resetPassword: null,
    verificationEmails: 0,
    passwordResetEmails: 0,
  };

  await page.route("**/api/v1/**", async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname === "/api/v1/auth/me") {
      await fulfillJson(
        route,
        state.sessionCreated ? 200 : 401,
        state.sessionCreated
          ? { success: true, user }
          : { success: false, message: "Sign in to continue." },
      );
      return;
    }
    if (pathname === "/api/v1/firebase-auth/session") {
      state.sessionCreated = true;
      await fulfillJson(route, 200, { success: true });
      return;
    }
    await fulfillJson(route, 200, { success: true, data: [] });
  });

  await page.route(
    "https://identitytoolkit.googleapis.com/**",
    async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      const action = url.pathname.split(":").at(-1);
      const body = request.postDataJSON?.() ?? {};

      if (action === "signInWithPassword") {
        if (body.password !== state.password) {
          await fulfillJson(route, 400, {
            error: { code: 400, message: "INVALID_LOGIN_CREDENTIALS" },
          });
          return;
        }
        await fulfillJson(route, 200, {
          localId: "firebase-user-001",
          email: state.email,
          emailVerified: state.emailVerified,
          displayName: state.displayName,
          idToken: "mock-firebase-id-token",
          refreshToken: "mock-firebase-refresh-token",
          expiresIn: "3600",
          registered: true,
        });
        return;
      }

      if (action === "signUp") {
        state.email = body.email;
        state.password = body.password;
        await fulfillJson(route, 200, {
          localId: "firebase-user-001",
          email: state.email,
          displayName: "",
          idToken: "mock-firebase-id-token",
          refreshToken: "mock-firebase-refresh-token",
          expiresIn: "3600",
          registered: true,
        });
        return;
      }

      if (action === "update") {
        state.displayName = body.displayName ?? state.displayName;
        await fulfillJson(route, 200, {
          localId: "firebase-user-001",
          email: state.email,
          displayName: state.displayName,
          idToken: "mock-firebase-id-token",
          refreshToken: "mock-firebase-refresh-token",
          expiresIn: "3600",
        });
        return;
      }

      if (action === "lookup") {
        await fulfillJson(route, 200, {
          users: [
            {
              localId: "firebase-user-001",
              email: state.email,
              emailVerified: state.emailVerified,
              displayName: state.displayName,
              providerUserInfo: [],
              lastLoginAt: "1767225600000",
              createdAt: "1767225600000",
              validSince: "1767225600",
            },
          ],
        });
        return;
      }

      if (action === "sendOobCode") {
        const type = body.requestType;
        if (type === "VERIFY_EMAIL") state.verificationEmails += 1;
        if (type === "PASSWORD_RESET") state.passwordResetEmails += 1;
        await fulfillJson(route, 200, { email: body.email ?? state.email });
        return;
      }

      if (action === "resetPassword") {
        if (body.oobCode !== state.resetCode) {
          await fulfillJson(route, 400, {
            error: { code: 400, message: "INVALID_OOB_CODE" },
          });
          return;
        }
        if (body.newPassword) state.resetPassword = body.newPassword;
        await fulfillJson(route, 200, {
          email: state.email,
          requestType: "PASSWORD_RESET",
        });
        return;
      }

      await fulfillJson(route, 200, {});
    },
  );

  await page.route("https://securetoken.googleapis.com/**", async (route) => {
    await fulfillJson(route, 200, {
      access_token: "mock-firebase-access-token",
      expires_in: "3600",
      token_type: "Bearer",
      refresh_token: "mock-firebase-refresh-token",
      id_token: "mock-firebase-id-token",
      user_id: "firebase-user-001",
      project_id: "stockflow-ci",
    });
  });

  return state;
}

test("login rejects bad credentials and signs in", async ({ page }) => {
  const firebase = await installFirebaseMocks(page);
  firebase.emailVerified = true;
  await interceptDashboardNavigation(page);
  await page.goto("/login");
  await page.getByLabel("Email address").fill(firebase.email);
  await page
    .locator('input[autocomplete="current-password"]')
    .fill("WrongPassword123!");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert")).toBeVisible();

  await page
    .locator('input[autocomplete="current-password"]')
    .fill(firebase.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("password reset covers invalid and valid codes", async ({ page }) => {
  const firebase = await installFirebaseMocks(page);
  await page.goto("/forgot-password");
  await page.getByLabel("Email address").fill(firebase.email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Firebase will send a secure password reset link",
  );
  expect(firebase.passwordResetEmails).toBe(1);

  await page.goto("/reset-password?mode=resetPassword&oobCode=expired-code");
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Reset password" }),
  ).toBeDisabled();

  await page.goto(
    `/reset-password?mode=resetPassword&oobCode=${firebase.resetCode}`,
  );
  await expect(
    page.getByText(`Set a new password for ${firebase.email}`),
  ).toBeVisible();
  await page
    .getByLabel("New password", { exact: true })
    .fill("NewSecurePassword123!");
  await page
    .getByLabel("Confirm new password", { exact: true })
    .fill("NewSecurePassword123!");
  await page.getByRole("button", { name: "Reset password" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Your password has been reset",
  );
  expect(firebase.resetPassword).toBe("NewSecurePassword123!");

  await page.goto(
    `/reset-password?mode=resetPassword&oobCode=${firebase.resetCode}`,
  );
  await page
    .getByLabel("New password", { exact: true })
    .fill("NewSecurePassword123!");
  await page
    .getByLabel("Confirm new password", { exact: true })
    .fill("DifferentPassword123!");
  await page.getByRole("button", { name: "Reset password" }).click();
  await expect(page.getByRole("alert")).toHaveText(
    "The passwords do not match.",
  );
});

test("registration and email verification flow", async ({ page }) => {
  const firebase = await installFirebaseMocks(page);
  await interceptDashboardNavigation(page);
  await page.goto("/signup");
  await page.getByLabel("First name").fill("Firebase");
  await page.getByLabel("Last name").fill("Tester");
  await page.getByLabel("Email address").fill(firebase.email);
  await page
    .locator('input[autocomplete="new-password"]')
    .fill(firebase.password);
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page).toHaveURL(/\/verify-email/);
  await expect(
    page.getByRole("heading", { name: "Verify your email" }),
  ).toBeVisible();
  await expect(page.getByRole("status")).toContainText(
    "Open the verification email sent by Firebase",
  );
  expect(firebase.verificationEmails).toBe(1);

  await page.getByRole("button", { name: "Resend verification email" }).click();
  await expect(page.getByRole("status")).toContainText(
    "A new verification email has been sent",
  );
  expect(firebase.verificationEmails).toBe(2);

  firebase.emailVerified = true;
  await page.reload();
  await expect(page.getByRole("status")).toContainText(
    "Your email is verified. You’re signed in to StockFlow.",
  );
  await expect(page).toHaveURL(/\/dashboard$/);
});

async function expectNoHorizontalOverflow(page, width) {
  const dimensions = await page.evaluate(() => ({
    documentWidth: document.documentElement.scrollWidth,
    viewportWidth: document.documentElement.clientWidth,
  }));
  expect(
    dimensions.documentWidth,
    `Horizontal overflow at ${width}px: ${JSON.stringify(dimensions)}`,
  ).toBeLessThanOrEqual(dimensions.viewportWidth);
}

for (const theme of ["light", "dark"]) {
  test(`onboarding and invitation layouts fit target viewports (${theme} theme)`, async ({
    page,
  }, testInfo) => {
    const apiState = {
      organizations: [],
      invitations: {
        ["d".repeat(64)]: {
          status: 400,
          message: "This invitation is invalid or expired.",
        },
      },
    };
    await installAuthenticatedApp(page, apiState, theme);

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

    for (const [path, heading, screenshot] of [
      ["/onboarding", "Create your shop", "onboarding"],
      [
        `/accept-invitation?token=${"d".repeat(64)}`,
        "Shop invitation",
        "invitation-error",
      ],
    ]) {
      await openProtectedRoute(page, path);
      await expect(page.getByRole("heading", { name: heading })).toBeVisible();

      for (const viewport of viewports) {
        await page.setViewportSize(viewport);
        await expectNoHorizontalOverflow(page, viewport.width);
      }

      await page.setViewportSize({ width: 390, height: 844 });
      if (screenshot === "onboarding") {
        const inputs = page.locator("main input");
        for (let index = 0; index < (await inputs.count()); index += 1) {
          const fontSize = await inputs
            .nth(index)
            .evaluate((element) =>
              Number.parseFloat(getComputedStyle(element).fontSize),
            );
          expect(fontSize, `Onboarding input ${index}`).toBeGreaterThanOrEqual(
            16,
          );
        }
        const submit = await page
          .getByRole("button", { name: "Create shop" })
          .boundingBox();
        expect(submit?.height).toBeGreaterThanOrEqual(44);
      }

      await page.screenshot({
        path: testInfo.outputPath(`${theme}-${screenshot}-390x844.png`),
        fullPage: true,
      });
    }
  });
}

for (const theme of ["light", "dark"]) {
  test(
    `authentication pages fit responsive viewports in the ${theme} theme`,
    async ({ page }, testInfo) => {
      await page.addInitScript((preference) => {
        window.localStorage.setItem("stockflow-theme", preference);
      }, theme);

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
        await page.goto(path);
        await expect(
          page.getByRole("heading", { name: heading }),
        ).toBeVisible();

        for (const viewport of viewports) {
          await page.setViewportSize(viewport);
          await expectNoHorizontalOverflow(page, viewport.width);
        }

        await page.setViewportSize({ width: 390, height: 844 });
        const inputs = page.locator("main input");
        for (let index = 0; index < (await inputs.count()); index += 1) {
          const fontSize = await inputs
            .nth(index)
            .evaluate((element) =>
              Number.parseFloat(getComputedStyle(element).fontSize),
            );
          expect(fontSize, `Auth input on ${path}`).toBeGreaterThanOrEqual(16);
        }

        await page.screenshot({
          path: testInfo.outputPath(
            `${theme}-${path.slice(1)}-390x844.png`,
          ),
          fullPage: true,
        });
      }
    },
  );
}
