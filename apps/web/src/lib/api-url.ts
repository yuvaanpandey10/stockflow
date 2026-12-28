const configuredOrigin = import.meta.env?.VITE_API_ORIGIN?.trim() ?? "";

function resolveApiOrigin(): string {
  if (!configuredOrigin) return "";

  let parsed: URL;
  try {
    parsed = new URL(configuredOrigin);
  } catch {
    throw new Error("VITE_API_ORIGIN must be a valid URL.");
  }

  const allowedProtocol =
    parsed.protocol === "https:" ||
    (import.meta.env?.DEV && parsed.protocol === "http:");
  if (
    !allowedProtocol ||
    parsed.username ||
    parsed.password ||
    parsed.pathname !== "/" ||
    parsed.search ||
    parsed.hash
  ) {
    throw new Error(
      "VITE_API_ORIGIN must be an HTTPS origin without credentials or a path.",
    );
  }

  return parsed.origin;
}

const apiOrigin = resolveApiOrigin();

export function apiUrl(path: string): string {
  if (!path.startsWith("/")) {
    throw new Error("API paths must start with '/'.");
  }
  return `${apiOrigin}${path}`;
}
