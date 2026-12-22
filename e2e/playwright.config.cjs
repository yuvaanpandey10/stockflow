module.exports = {
  testDir: ".",
  testMatch: "**/*.spec.cjs",
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: {
    timeout: 10_000,
  },
  reporter: "list",
  use: {
    baseURL: "http://localhost:5173",
    browserName: "chromium",
    headless: true,
    trace: "retain-on-failure",
  },
};
