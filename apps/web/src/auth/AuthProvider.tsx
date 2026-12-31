import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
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
import { firebaseAuthApi, getFirebaseAuth } from "../lib/firebase";
import { useSSRData } from "../ssr/SSRDataContext";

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
function firebaseNames(displayName: string | null | undefined) {
  const parts = displayName?.trim().split(/\s+/).filter(Boolean) ?? [];
  return { firstName: parts[0] ?? "", lastName: parts.slice(1).join(" ") };
}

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
  const sessionSequence = useRef(0);
  const demoMode =
    useSSRData<boolean>("demoMode") ??
    import.meta.env?.VITE_DEMO_MODE === "true";

  const refreshSession = useCallback(async () => {
    const requestId = ++sessionSequence.current;
    setStatus("loading");
    setAuthError(null);
    try {
      const currentUser = await authApi.me();
      if (requestId !== sessionSequence.current) return;
      setUser(currentUser);
      setStatus("authenticated");
      return;
    } catch (error) {
      if (requestId !== sessionSequence.current) return;
      if (!(error instanceof ApiError) || error.status !== 401) {
        setUser(null);
        setStatus("error");
        setAuthError(
          error instanceof Error
            ? error.message
            : "Unable to restore your session.",
        );
        return;
      }
    }
    if (requestId !== sessionSequence.current) return;
    if (demoMode) {
      setUser(null);
      setStatus("unauthenticated");
      return;
    }
    try {
      const firebaseAuth = getFirebaseAuth();
      await firebaseAuth.authStateReady();
      const firebaseUser = firebaseAuth.currentUser;
      if (requestId !== sessionSequence.current) return;
      if (firebaseUser?.emailVerified) {
        const names = firebaseNames(firebaseUser.displayName);
        if (!names.firstName || !names.lastName)
          throw new Error(
            "Your Firebase profile is incomplete. Add your first and last name before continuing.",
          );
        await firebaseAuthApi.exchangeSession(names.firstName, names.lastName);
        if (requestId !== sessionSequence.current) return;
        const currentUser = await authApi.me();
        if (requestId !== sessionSequence.current) return;
        setUser(currentUser);
        setStatus("authenticated");
        return;
      }
      setUser(null);
      setStatus("unauthenticated");
    } catch (error) {
      if (requestId !== sessionSequence.current) return;
      setUser(null);
      setStatus("error");
      setAuthError(
        error instanceof Error
          ? error.message
          : "Unable to restore your session.",
      );
    }
  }, [demoMode]);

  useEffect(() => {
    // The server already verified this session and supplied the user. Avoid
    // repeating /auth/me during hydration; refresh only when SSR could not
    // establish an authenticated session.
    if (initialStatus === "authenticated") return;
    void refreshSession();
  }, [refreshSession, initialStatus]);

  const login = useCallback(
    async (input: LoginInput) => {
      const requestId = ++sessionSequence.current;
      if (demoMode) {
        const authenticatedUser = await authApi.login(input);
        if (requestId !== sessionSequence.current) return;
        setUser(authenticatedUser);
        setAuthError(null);
        setStatus("authenticated");
        return;
      }
      const credential = await firebaseAuthApi.login(
        input.email,
        input.password,
      );
      if (requestId !== sessionSequence.current) return;
      if (!credential.user.emailVerified) {
        throw new ApiError(
          "Please verify your email address before signing in. Check your inbox for the Firebase verification link.",
          403,
        );
      }
      const names = firebaseNames(credential.user.displayName);
      if (!names.firstName || !names.lastName)
        throw new ApiError(
          "Your account profile is incomplete. Contact support before continuing.",
          400,
        );
      await firebaseAuthApi.exchangeSession(names.firstName, names.lastName);
      if (requestId !== sessionSequence.current) return;
      const authenticatedUser = await authApi.me();
      if (requestId !== sessionSequence.current) return;
      setUser(authenticatedUser);
      setAuthError(null);
      setStatus("authenticated");
    },
    [demoMode],
  );

  const register = useCallback(async (input: RegisterInput) => {
    await firebaseAuthApi.register(input);
  }, []);

  const updateProfile = useCallback(
    async (input: { firstName: string; lastName: string }) => {
      const updatedUser = await authApi.updateProfile(input);
      setUser(updatedUser);
    },
    [],
  );

  const logout = useCallback(async () => {
    const requestId = ++sessionSequence.current;
    try {
      await authApi.logout();
    } finally {
      if (!demoMode) await firebaseAuthApi.signOut();
      if (requestId !== sessionSequence.current) return;
      setUser(null);
      setAuthError(null);
      setStatus("unauthenticated");
    }
  }, [demoMode]);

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
  if (!context) throw new Error("useAuth must be used inside AuthProvider.");
  return context;
}
