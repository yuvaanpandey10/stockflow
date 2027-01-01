const { expect, test } = require("@playwright/test");

test("global progress stays pinned to the viewport and skips quick actions", async ({
  page,
}) => {
  await page.goto("/");

  await page.evaluate(() => {
    const slowButton = document.createElement("button");
    slowButton.id = "slow-progress-action";
    slowButton.type = "button";
    slowButton.textContent = "Run slow action";
    slowButton.addEventListener("click", () =>
      fetch("/progress-indicator-test"),
    );
    document.body.append(slowButton);

    const quickButton = document.createElement("button");
    quickButton.id = "quick-progress-action";
    quickButton.type = "button";
    quickButton.textContent = "Run quick action";
    document.body.append(quickButton);
  });

  await page.route("**/progress-indicator-test", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.fulfill({ status: 200, body: "ok" });
  });

  const progress = page.locator("#sf-global-page-progress");
  await page.locator("#slow-progress-action").click();
  await expect(progress).toHaveAttribute("data-state", "loading");
  await expect(progress).toHaveAttribute("aria-busy", "true");

  const bounds = await progress.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds.y).toBe(0);
  expect(bounds.height).toBe(3);
  await expect(
    page.getByRole("region", { name: "Page loading progress" }),
  ).toHaveCount(1);
  await expect(progress).toHaveAttribute("role", "progressbar");
  await expect(progress).toHaveAttribute("aria-valuemin", "0");
  await expect(progress).toHaveAttribute("aria-valuemax", "100");

  await expect(progress).toHaveAttribute("aria-busy", "false", {
    timeout: 5000,
  });
  await expect(progress).toHaveAttribute("data-state", "idle");

  await page.locator("#quick-progress-action").click();
  await page.waitForTimeout(300);
  await expect(progress).toHaveAttribute("data-state", "idle", {
    timeout: 1000,
  });
});
