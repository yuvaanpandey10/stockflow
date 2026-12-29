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

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);

  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;

  try {
    response = await fetch(apiUrl(`/api/v1${path}`), {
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
    (ApiErrorPayload & { user?: AuthUser }) | null;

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
      {
        method: "POST",
        body: JSON.stringify(input),
      },
    );
    return result.user;
  },

  async register(input: RegisterInput): Promise<AuthUser> {
    const result = await request<{ success: boolean; user: AuthUser }>(
      "/auth/register",
      {
        method: "POST",
        body: JSON.stringify(input),
      },
    );
    return result.user;
  },

  async verifyEmail(token: string): Promise<string> {
    const result = await request<{ success: boolean; message: string }>(
      "/auth/verify-email",
      {
        method: "POST",
        body: JSON.stringify({ token }),
      },
    );
    return result.message;
  },

  async resendVerification(email: string): Promise<string> {
    const result = await request<{ success: boolean; message: string }>(
      "/auth/verify-email/resend",
      {
        method: "POST",
        body: JSON.stringify({ email }),
      },
    );
    return result.message;
  },

  async acceptInvitation(token: string): Promise<{ id: string; name: string }> {
    const result = await request<{
      success: boolean;
      organization: { id: string; name: string };
    }>("/auth/invitations/accept", {
      method: "POST",
      body: JSON.stringify({ token }),
    });
    return result.organization;
  },

  async deleteAccount(password: string): Promise<string> {
    const result = await request<{ success: boolean; message: string }>(
      "/profile",
      {
        method: "DELETE",
        body: JSON.stringify({ password, confirmation: "DELETE" }),
      },
    );
    return result.message;
  },

  async requestPasswordReset(email: string): Promise<string> {
    const result = await request<{ success: boolean; message: string }>(
      "/auth/password-reset/request",
      { method: "POST", body: JSON.stringify({ email }) },
    );
    return result.message;
  },

  async resetPassword(token: string, password: string): Promise<string> {
    const result = await request<{ success: boolean; message: string }>(
      "/auth/password-reset/confirm",
      { method: "POST", body: JSON.stringify({ token, password }) },
    );
    return result.message;
  },

  async updateProfile(input: {
    firstName: string;
    lastName: string;
  }): Promise<AuthUser> {
    const result = await request<{ success: boolean; user: AuthUser }>(
      "/profile",
      {
        method: "PATCH",
        body: JSON.stringify(input),
      },
    );
    return result.user;
  },

  async logout(): Promise<void> {
    await request<{ success: boolean }>("/auth/logout", {
      method: "POST",
    });
  },
};
