import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../config/env.js", () => ({
  env: {
    NODE_ENV: "test",
    SENTRY_DSN: "https://test@o1.ingest.sentry.io/42",
  },
}));

import { reportServerError } from "./sentry.js";

describe("reportServerError", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends minimized exception metadata to the configured HTTPS DSN", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);

    const secretMessage = "password=hunter2 user@example.com";
    const error = new Error(secretMessage);
    await reportServerError(error);

    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, options] = fetchMock.mock.calls[0] as [
      URL,
      { headers: Record<string, string>; body: string },
    ];
    expect(url.toString()).toBe("https://o1.ingest.sentry.io/42/envelope/");
    expect(options.headers["X-Sentry-Auth"]).toContain("sentry_key=test");
    expect(options.body).toContain('"value":"Unhandled API error"');
    expect(options.body).not.toContain(secretMessage);
    expect(options.body).not.toContain("hunter2");
    expect(options.body).not.toContain("user@example.com");
    expect(options.body).not.toContain("request");
    expect(options.body).not.toContain("headers");
  });

  it("does not throw when monitoring is unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    await expect(
      reportServerError(new Error("x")),
    ).resolves.toBeUndefined();
  });
});
