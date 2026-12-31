import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "./AuthProvider";
import { organizationApi, type Organization } from "../lib/organization-api";

type ActiveOrganizationContextValue = {
  organizations: Organization[];
  activeOrganization: Organization | null;
  loading: boolean;
  error: string | null;
  selectOrganization: (organizationId: string) => void;
  refreshOrganizations: () => Promise<void>;
};

const STORAGE_KEY = "stockflow.active-organization";
const ActiveOrganizationContext =
  createContext<ActiveOrganizationContextValue | null>(null);

function readStoredOrganizationId(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function storeOrganizationId(organizationId: string) {
  try {
    window.localStorage.setItem(STORAGE_KEY, organizationId);
  } catch {
    // The active shop still works for this session when storage is unavailable.
  }
}

export function ActiveOrganizationProvider({
  children,
  initialOrganizations = [],
  initialSelectedId = null,
  initialLoadComplete = false,
}: {
  children: ReactNode;
  initialOrganizations?: Organization[];
  initialSelectedId?: string | null;
  initialLoadComplete?: boolean;
}) {
  const { user, status } = useAuth();
  const [organizations, setOrganizations] =
    useState<Organization[]>(initialOrganizations);
  const [selectedId, setSelectedId] = useState<string | null>(() =>
    initialLoadComplete
      ? initialSelectedId
      : (initialSelectedId ?? readStoredOrganizationId()),
  );
  const [loading, setLoading] = useState(!initialLoadComplete);
  const [error, setError] = useState<string | null>(null);
  const refreshSequence = useRef(0);

  const refreshOrganizations = useCallback(async () => {
    const requestId = ++refreshSequence.current;
    if (!user) {
      setOrganizations([]);
      setSelectedId(null);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const result = await organizationApi.list();
      if (requestId !== refreshSequence.current) return;
      setOrganizations(result);
      setSelectedId((current) => {
        if (requestId !== refreshSequence.current) return current;
        const next = result.some((organization) => organization.id === current)
          ? current
          : (result[0]?.id ?? null);
        if (next) storeOrganizationId(next);
        return next;
      });
    } catch (caught) {
      if (requestId !== refreshSequence.current) return;
      setError(
        caught instanceof Error ? caught.message : "Unable to load your shops.",
      );
    } finally {
      if (requestId === refreshSequence.current) setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (status === "authenticated" && !initialLoadComplete) {
      void refreshOrganizations();
    } else if (status === "unauthenticated") {
      refreshSequence.current += 1;
      setOrganizations([]);
      setSelectedId(null);
      setLoading(false);
      setError(null);
    }
  }, [status, refreshOrganizations, initialLoadComplete]);

  const selectOrganization = useCallback(
    (organizationId: string) => {
      if (
        !organizations.some(
          (organization) => organization.id === organizationId,
        )
      ) {
        return;
      }
      setSelectedId(organizationId);
      storeOrganizationId(organizationId);
      try {
        document.cookie = `${STORAGE_KEY}=${encodeURIComponent(organizationId)}; Path=/; Max-Age=31536000; SameSite=Lax${window.location.protocol === "https:" ? "; Secure" : ""}`;
        window.location.assign(window.location.href);
      } catch {
        // Server rendering uses the request cookie; local state remains active.
      }
    },
    [organizations],
  );

  const activeOrganization =
    organizations.find((organization) => organization.id === selectedId) ??
    null;

  const value = useMemo(
    () => ({
      organizations,
      activeOrganization,
      loading,
      error,
      selectOrganization,
      refreshOrganizations,
    }),
    [
      organizations,
      activeOrganization,
      loading,
      error,
      selectOrganization,
      refreshOrganizations,
    ],
  );

  return (
    <ActiveOrganizationContext.Provider value={value}>
      {children}
    </ActiveOrganizationContext.Provider>
  );
}

export function useActiveOrganization() {
  const context = useContext(ActiveOrganizationContext);
  if (!context) {
    throw new Error(
      "useActiveOrganization must be used inside ActiveOrganizationProvider.",
    );
  }
  return context;
}
