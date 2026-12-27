import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  ApiError,
  authApi,
  type AuthUser,
  type LoginInput,
  type RegisterInput,
} from "../lib/auth-api";

type AuthStatus = "loading" | "authenticated" | "unauthenticated" | "error";

type AuthContextValue = {
  user: AuthUser | null;
  status: AuthStatus;
  authError: string | null;
  login: (input: LoginInput) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  updateProfile: (input: {
    firstName: string;
    lastName: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({
  children,
  initialUser = null,
  initialStatus = "loading",
  initialError = null,
}: {
  children: ReactNode;
  initialUser?: AuthUser | null;
  initialStatus?: AuthStatus;
  initialError?: string | null;
}) {
  const [user, setUser] = useState<AuthUser | null>(initialUser);
  const [status, setStatus] = useState<AuthStatus>(initialStatus);
  const [authError, setAuthError] = useState<string | null>(initialError);

  const refreshSession = useCallback(async () => {
    setStatus("loading");
    setAuthError(null);

    try {
      const currentUser = await authApi.me();
      setUser(currentUser);
      setStatus("authenticated");
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setUser(null);
        setStatus("unauthenticated");
        return;
      }

      setUser(null);
      setStatus("error");
      setAuthError(
        error instanceof Error
          ? error.message
          : "Unable to restore your session.",
      );
    }
  }, []);

  useEffect(() => {
    if (initialStatus !== "loading") return;
    void refreshSession();
  }, [initialStatus, refreshSession]);

  const login = useCallback(async (input: LoginInput) => {
    const authenticatedUser = await authApi.login(input);
    setUser(authenticatedUser);
    setAuthError(null);
    setStatus("authenticated");
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const authenticatedUser = await authApi.register(input);
    setUser(authenticatedUser);
    setAuthError(null);
    setStatus("authenticated");
  }, []);

  const updateProfile = useCallback(
    async (input: { firstName: string; lastName: string }) => {
      const updatedUser = await authApi.updateProfile(input);
      setUser(updatedUser);
    },
    [],
  );

  const logout = useCallback(async () => {
    await authApi.logout();
    setUser(null);
    setAuthError(null);
    setStatus("unauthenticated");
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        status,
        authError,
        login,
        register,
        updateProfile,
        logout,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }

  return context;
}
