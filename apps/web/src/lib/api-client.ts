import { apiUrl } from "./api-url";

export class ApiClientError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly fieldErrors: Record<string, string[]> = {},
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

type ApiRequestOptions = RequestInit & {
  organizationId?: string;
  retryTransient?: boolean;
};

const transientRetryDelays = [1500, 3000, 6000, 10000, 15000, 15000];

async function fetchResponse(path: string, options: ApiRequestOptions = {}) {
  const {
    organizationId,
    retryTransient = true,
    headers: suppliedHeaders,
    ...init
  } = options;
  const headers = new Headers(suppliedHeaders);

  if (organizationId) headers.set("X-Organization-Id", organizationId);
  if (
    init.body &&
    (typeof FormData === "undefined" || !(init.body instanceof FormData)) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  const method = (init.method ?? "GET").toUpperCase();
  const canRetry = retryTransient && method === "GET";

  for (let attempt = 0; ; attempt += 1) {
    try {
      const response = await fetch(apiUrl(path), {
        ...init,
        headers,
        credentials: "include",
      });

      if (
        !canRetry ||
        ![502, 503, 504].includes(response.status) ||
        attempt >= transientRetryDelays.length
      ) {
        return response;
      }

      await response.body?.cancel();
    } catch {
      if (!canRetry || attempt >= transientRetryDelays.length) {
        throw new ApiClientError(
          "Unable to reach StockFlow. Check your connection and try again.",
          0,
        );
      }
    }

    await new Promise((resolve) =>
      setTimeout(resolve, transientRetryDelays[attempt]),
    );
  }
}

async function parseError(response: Response): Promise<ApiClientError> {
  const payload = (await response.json().catch(() => null)) as {
    message?: unknown;
    errors?: unknown;
  } | null;
  const fieldErrors =
    payload?.errors &&
    typeof payload.errors === "object" &&
    !Array.isArray(payload.errors)
      ? (payload.errors as Record<string, string[]>)
      : {};

  return new ApiClientError(
    typeof payload?.message === "string"
      ? payload.message
      : "Something went wrong. Please try again.",
    response.status,
    fieldErrors,
  );
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const response = await fetchResponse(path, options);
  if (!response.ok) throw await parseError(response);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export async function apiRequestResponse(
  path: string,
  options: ApiRequestOptions = {},
): Promise<Response> {
  const response = await fetchResponse(path, options);
  if (!response.ok) throw await parseError(response);
  return response;
}
