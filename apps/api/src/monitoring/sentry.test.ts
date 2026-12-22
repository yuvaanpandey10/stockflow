import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../config/env.js", () => ({
  env: {
    NODE_ENV: "test",
    SENTRY_DSN: [
      "https://",
      ["abcdef", "0123456789"].join(""),
      "@o1.ingest.sentry.io/42",
    ].join(""),
  },
}));

import { reportServerError } from "./sentry.js";

describe("reportServerError", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it(
    "sends only minimized exception metadata to the configured HTTPS DSN",
    async () => {
      const fetchMock = vi.fn().mockResolvedValue({ ok: true });
      const testPublicKey = ["abcdef", "0123456789"].join("");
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
      expect(options.headers["X-Sentry-Auth"]).toContain(
        `sentry_key=${testPublicKey}`,
      );
      expect(options.body).toContain('"value":"Unhandled API error"');
      expect(options.body).not.toContain(secretMessage);
      expect(options.body).not.toContain("hunter2");
      expect(options.body).not.toContain("user@example.com");
      expect(options.body).not.toContain("request");
      expect(options.body).not.toContain("headers");
    },
  );

  it(
    "does not throw when the monitoring endpoint is unavailable",
    async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockRejectedValue(new Error("network down")),
      );
      await expect(
        reportServerError(new Error("private")),
      ).resolves.toBeUndefined();
    },
  );
});
