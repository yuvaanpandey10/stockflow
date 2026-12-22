import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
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
}: {
  children: ReactNode;
}) {
  const { user, status } = useAuth();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(
    readStoredOrganizationId,
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshOrganizations = useCallback(async () => {
    if (!user) {
      setOrganizations([]);
      setSelectedId(null);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const result = await organizationApi.list();
      setOrganizations(result);
      setSelectedId((current) => {
        const next = result.some((organization) => organization.id === current)
          ? current
          : (result[0]?.id ?? null);
        if (next) storeOrganizationId(next);
        return next;
      });
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Unable to load your shops.",
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (status === "authenticated") {
      void refreshOrganizations();
    } else if (status === "unauthenticated") {
      setOrganizations([]);
      setSelectedId(null);
      setError(null);
    }
  }, [status, refreshOrganizations]);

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
