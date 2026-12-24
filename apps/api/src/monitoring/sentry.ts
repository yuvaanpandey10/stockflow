import { randomUUID } from "node:crypto";
import { env } from "../config/env.js";

type StackFrame = {
  filename: string;
  function?: string;
  lineno: number;
  colno: number;
  in_app: boolean;
};

function parseStack(stack: string | undefined): StackFrame[] {
  if (!stack) return [];

  return stack
    .split("\n")
    .slice(1)
    .map((line) => {
      const match = line.trim().match(/^at (?:(.*?) \()?(.+?):(\d+):(\d+)\)?$/);
      if (!match) return null;

      return {
        filename: match[2].split(/[\\/]/).pop() ?? "unknown",
        ...(match[1] && /^[A-Za-z0-9_.$<> -]{1,100}$/.test(match[1])
          ? { function: match[1] }
          : {}),
        lineno: Number(match[3]),
        colno: Number(match[4]),
        in_app: match[2].includes("/src/"),
      };
    })
    .filter((frame): frame is StackFrame => frame !== null)
    .slice(0, 50);
}

/**
 * Sends a deliberately minimized Sentry event. No request, user, IP, headers,
 * cookies, query strings, body, or exception message is included.
 * Monitoring is optional: reporting must never affect an API response.
 */
export async function reportServerError(error: unknown): Promise<void> {
  if (!env.SENTRY_DSN) return;

  try {
    const dsn = new URL(env.SENTRY_DSN);
    const projectId = dsn.pathname.split("/").filter(Boolean).at(-1);
    const publicKey = dsn.username;

    if (
      dsn.protocol !== "https:" ||
      !/^[a-f0-9]+$/i.test(publicKey) ||
      !projectId ||
      !/^\d+$/.test(projectId) ||
      dsn.search ||
      dsn.hash
    ) {
      return;
    }

    const eventId = randomUUID().replaceAll("-", "");
    const candidateName = error instanceof Error ? error.name : "";
    const errorName = /^[A-Za-z][A-Za-z0-9_]{0,79}$/.test(candidateName)
      ? candidateName
      : "Error";
    const frames = parseStack(error instanceof Error ? error.stack : undefined);
    const event = {
      event_id: eventId,
      timestamp: Date.now() / 1000,
      platform: "node",
      level: "error",
      environment: env.SENTRY_ENVIRONMENT ?? env.NODE_ENV,
      tags: { component: "stockflow-api" },
      exception: {
        values: [
          {
            type: errorName,
            value: "Unhandled API error",
            ...(frames.length > 0
              ? { stacktrace: { frames: frames.reverse() } }
              : {}),
          },
        ],
      },
    };

    const endpoint = new URL(dsn.origin);
    const prefix = dsn.pathname.split("/").filter(Boolean).slice(0, -1);
    endpoint.pathname = `/${[...prefix, projectId, "envelope"].join("/")}/`;

    const envelope = [
      JSON.stringify({ event_id: eventId, sent_at: new Date().toISOString() }),
      JSON.stringify({ type: "event" }),
      JSON.stringify(event),
      "",
    ].join("\n");

    await fetch(endpoint, {
      method: "POST",
      redirect: "error",
      headers: {
        "Content-Type": "application/x-sentry-envelope",
        "X-Sentry-Auth": `Sentry sentry_version=7, sentry_client=stockflow-api/1.0, sentry_key=${publicKey}`,
      },
      body: envelope,
      signal: AbortSignal.timeout(2_000),
    });
  } catch {
    // Monitoring is best-effort and must never mask the original API error.
  }
}
