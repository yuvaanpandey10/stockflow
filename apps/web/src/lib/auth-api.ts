import { apiUrl } from "./api-url";
import type {
  AuthUserDto,
  LoginRequest,
  RegisterRequest,
} from "@stockflow/contracts";
export type AuthUser = AuthUserDto;
export type RegisterInput = RegisterRequest;
export type LoginInput = LoginRequest;
type ApiErrorPayload = {
  message?: unknown;
  errors?: unknown;
};
export class ApiError extends Error {
  readonly status: number;
  readonly fieldErrors: Record<string, string[]>;
  constructor(
    message: string,
    status: number,
    fieldErrors: Record<string, string[]> = {},
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}
const transientRetryDelays = [1500, 3000, 6000, 10000, 15000, 15000];

async function fetchWithTransientRetry(
  url: string,
  init: RequestInit,
): Promise<Response> {
  const retryableMethod = (init.method ?? "GET").toUpperCase() === "GET";
  for (let attempt = 0; ; attempt += 1) {
    try {
      const response = await fetch(url, init);
      if (
        !retryableMethod ||
        ![502, 503, 504].includes(response.status) ||
        attempt >= transientRetryDelays.length
      ) {
        return response;
      }
    } catch (error) {
      if (!retryableMethod || attempt >= transientRetryDelays.length) {
        throw error;
      }
    }
    await new Promise((resolve) =>
      setTimeout(resolve, transientRetryDelays[attempt]),
    );
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  let response: Response;
  try {
    response = await fetchWithTransientRetry(apiUrl(`/api/v1${path}`), {
      ...init,
      headers,
      credentials: "include",
    });
  } catch {
    throw new ApiError(
      "Unable to reach StockFlow. Check your connection and try again.",
      0,
    );
  }
  const payload = (await response.json().catch(() => null)) as
    | (ApiErrorPayload & { user?: AuthUser })
    | null;
  if (!response.ok) {
    const fieldErrors =
      payload?.errors &&
      typeof payload.errors === "object" &&
      !Array.isArray(payload.errors)
        ? (payload.errors as Record<string, string[]>)
        : {};
    throw new ApiError(
      typeof payload?.message === "string"
        ? payload.message
        : "Something went wrong. Please try again.",
      response.status,
      fieldErrors,
    );
  }
  return payload as T;
}
export const authApi = {
  async me(): Promise<AuthUser> {
    const result = await request<{ success: boolean; user: AuthUser }>(
      "/auth/me",
    );
    return result.user;
  },
  async login(input: LoginInput): Promise<AuthUser> {
    const result = await request<{ success: boolean; user: AuthUser }>(
      "/auth/login",
      { method: "POST", body: JSON.stringify(input) },
    );
    return result.user;
  },
  async acceptInvitation(token: string): Promise<{ id: string; name: string }> {
    return (
      await request<{
        success: boolean;
        organization: { id: string; name: string };
      }>("/auth/invitations/accept", {
        method: "POST",
        body: JSON.stringify({ token }),
      })
    ).organization;
  },
  async deleteAccount(idToken: string): Promise<string> {
    return (
      await request<{ success: boolean; message: string }>("/profile", {
        method: "DELETE",
        headers: { Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({ confirmation: "DELETE" }),
      })
    ).message;
  },
  async updateProfile(input: {
    firstName: string;
    lastName: string;
  }): Promise<AuthUser> {
    return (
      await request<{ success: boolean; user: AuthUser }>("/profile", {
        method: "PATCH",
        body: JSON.stringify(input),
      })
    ).user;
  },
  async logout(): Promise<void> {
    await request<{ success: boolean }>("/auth/logout", { method: "POST" });
  },
};
