import { ApiClientError, apiRequest } from "../../../lib/api-client";
import type {
  AuthUserDto,
  LoginRequest,
  RegisterRequest,
} from "@stockflow/contracts";
export type AuthUser = AuthUserDto;
export type RegisterInput = RegisterRequest;
export type LoginInput = LoginRequest;
type ApiErrorPayload = { message?: unknown; errors?: unknown };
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
  try {
    return await apiRequest<T>(`/api/v1${path}`, init);
  } catch (error) {
    if (error instanceof ApiClientError) {
      throw new ApiError(error.message, error.status, error.fieldErrors);
    }
    throw error;
  }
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
