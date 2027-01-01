import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router";
import { useAuth } from "../auth/AuthProvider";
import { useActiveOrganization } from "../auth/ActiveOrganizationProvider";

export default function AccountMenu() {
  const { user, status, logout, profilePhotoUrl } = useAuth();
  const {
    organizations,
    activeOrganization,
    selectOrganization,
    loading: organizationsLoading,
    error: organizationsError,
  } = useActiveOrganization();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const menuId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !rootRef.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const initials =
    `${user?.firstName?.[0] ?? ""}${user?.lastName?.[0] ?? ""}`.toUpperCase();
  const displayName =
    [user?.firstName, user?.lastName].filter(Boolean).join(" ") ||
    "Your account";

  async function handleSignOut() {
    setSigningOut(true);
    setLogoutError(null);
    try {
      await logout();
      setOpen(false);
    } catch (error) {
      setLogoutError(
        error instanceof Error
          ? error.message
          : "Unable to sign out. Please try again.",
      );
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="relative" ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        aria-label="Open account menu"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((current) => !current)}
        className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-brand-soft text-sm font-semibold text-link transition hover:ring-2 hover:ring-focus-ring/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
      >
        {profilePhotoUrl && user ? (
          <img
            alt=""
            className="size-full object-cover"
            referrerPolicy="no-referrer"
            src={profilePhotoUrl}
          />
        ) : user ? (
          initials || <span aria-hidden="true">◉</span>
        ) : (
          <span aria-hidden="true">◉</span>
        )}
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label="Account menu"
          className="absolute right-0 top-full z-50 mt-2 w-[min(20rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-line bg-surface-raised p-2 shadow-xl shadow-fg-subtle/20"
        >
          {user ? (
            <>
              <div className="flex items-center gap-3 rounded-xl px-3 py-3">
                <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-soft text-sm font-semibold text-link">
                  {profilePhotoUrl ? (
                    <img
                      alt=""
                      className="size-full object-cover"
                      referrerPolicy="no-referrer"
                      src={profilePhotoUrl}
                    />
                  ) : (
                    initials
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-fg">
                    {displayName}
                  </p>
                  <p className="truncate text-xs text-fg-muted">{user.email}</p>
                </div>
              </div>
              <div className="my-1 border-t border-line" />
              <div className="px-3 py-2">
                <p className="text-xs font-semibold tracking-wide text-fg-muted">
                  YOUR SHOPS
                </p>
                {organizationsLoading ? (
                  <p className="py-2 text-sm text-fg-muted">Loading shops…</p>
                ) : organizationsError ? (
                  <p className="py-2 text-sm text-danger-text" role="status">
                    Unable to load shops.
                  </p>
                ) : organizations.length ? (
                  <div className="mt-1 space-y-1">
                    {organizations.map((organization) => (
                      <button
                        key={organization.id}
                        type="button"
                        role="menuitem"
                        aria-current={
                          organization.id === activeOrganization?.id
                            ? "true"
                            : undefined
                        }
                        onClick={() => {
                          setOpen(false);
                          if (organization.id !== activeOrganization?.id) {
                            selectOrganization(organization.id);
                          }
                        }}
                        className="flex min-h-10 w-full items-center justify-between gap-2 rounded-lg px-2 text-left text-sm text-fg transition hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-focus-ring"
                      >
                        <span className="truncate">{organization.name}</span>
                        {organization.id === activeOrganization?.id && (
                          <span className="shrink-0 text-xs font-semibold text-link">
                            Active
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="py-2 text-sm text-fg-muted">No shops yet.</p>
                )}
              </div>
              <div className="my-1 border-t border-line" />
              <Link
                role="menuitem"
                className="flex min-h-10 items-center rounded-lg px-3 text-sm font-medium text-fg transition hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-focus-ring"
                onClick={() => setOpen(false)}
                to="/settings/profile"
              >
                Account settings
              </Link>
              {activeOrganization?.role === "owner" && (
                <Link
                  role="menuitem"
                  className="flex min-h-10 items-center rounded-lg px-3 text-sm font-medium text-fg transition hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-focus-ring"
                  onClick={() => setOpen(false)}
                  to="/settings/shop"
                >
                  Shop settings
                </Link>
              )}
              <div className="my-1 border-t border-line" />
              {logoutError && (
                <p className="px-3 py-2 text-xs text-danger-text" role="alert">
                  {logoutError}
                </p>
              )}
              <button
                type="button"
                role="menuitem"
                disabled={signingOut}
                onClick={() => void handleSignOut()}
                className="flex min-h-10 w-full items-center rounded-lg px-3 text-left text-sm font-semibold text-danger-text transition hover:bg-danger-soft focus-visible:outline-2 focus-visible:outline-focus-ring disabled:opacity-60"
              >
                {signingOut ? "Signing out…" : "Sign out"}
              </button>
            </>
          ) : (
            <>
              <p className="px-3 py-2 text-sm font-semibold text-fg">
                {status === "loading"
                  ? "Loading account…"
                  : "Welcome to StockFlow"}
              </p>
              <Link
                role="menuitem"
                className="flex min-h-10 items-center rounded-lg px-3 text-sm font-medium text-fg hover:bg-surface-muted"
                onClick={() => setOpen(false)}
                to="/login"
              >
                Sign in
              </Link>
              <Link
                role="menuitem"
                className="flex min-h-10 items-center rounded-lg px-3 text-sm font-medium text-fg hover:bg-surface-muted"
                onClick={() => setOpen(false)}
                to="/signup"
              >
                Create account
              </Link>
            </>
          )}
        </div>
      )}
    </div>
  );
}
