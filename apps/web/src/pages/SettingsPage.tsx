import { useEffect, useRef, useState, type FormEvent } from "react";
import { useAuth } from "../auth/AuthProvider";
import { authApi } from "../lib/auth-api";
import { useActiveOrganization } from "../auth/ActiveOrganizationProvider";
import { SuccessState, StateMessage } from "../components/PageStates";
import {
  organizationApi,
  type Organization,
  type TeamMember,
  type TeamInvitation,
} from "../lib/organization-api";
import { useSSRData } from "../ssr/SSRDataContext";

type Tab = "profile" | "shop" | "team";

function SettingsPage() {
  const { user, updateProfile } = useAuth();
  const initialShop = useSSRData<Organization>("settingsShop");
  const initialMembers = useSSRData<TeamMember[]>("settingsMembers");
  const skipInitialLoad = useRef(Boolean(initialShop && initialMembers));
  const {
    activeOrganization,
    organizations,
    loading: organizationsLoading,
    selectOrganization,
    refreshOrganizations,
  } = useActiveOrganization();
  const [tab, setTab] = useState<Tab>("profile");
  const [profile, setProfile] = useState({
    firstName: user?.firstName ?? "",
    lastName: user?.lastName ?? "",
  });
  const [shop, setShop] = useState<
    Pick<Organization, "name" | "currencyCode" | "timezone">
  >({
    name: initialShop?.name ?? "",
    currencyCode: initialShop?.currencyCode ?? "USD",
    timezone: initialShop?.timezone ?? "UTC",
  });
  const [members, setMembers] = useState<TeamMember[]>(initialMembers ?? []);
  const [memberEmail, setMemberEmail] = useState("");
  const [invitations, setInvitations] = useState<TeamInvitation[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const isOwner = activeOrganization?.role === "owner";

  useEffect(() => {
    setProfile({
      firstName: user?.firstName ?? "",
      lastName: user?.lastName ?? "",
    });
  }, [user?.firstName, user?.lastName]);

  useEffect(() => {
    if (skipInitialLoad.current) {
      skipInitialLoad.current = false;
      return;
    }
    if (!activeOrganization) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    Promise.all([
      organizationApi.getSettings(activeOrganization.id),
      organizationApi.listMembers(activeOrganization.id),
    ])
      .then(([currentShop, team]) => {
        if (cancelled) return;
        setShop({
          name: currentShop.name,
          currencyCode: currentShop.currencyCode,
          timezone: currentShop.timezone,
        });
        setMembers(team);
      })
      .catch((caught: unknown) => {
        if (!cancelled)
          setError(
            caught instanceof Error
              ? caught.message
              : "Unable to load settings.",
          );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeOrganization?.id]);

  useEffect(() => {
    if (!activeOrganization || !isOwner) {
      setInvitations([]);
      return;
    }

    let cancelled = false;
    organizationApi
      .listInvitations(activeOrganization.id)
      .then((pending) => {
        if (!cancelled) setInvitations(pending);
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setError(
            caught instanceof Error
              ? caught.message
              : "Unable to load invitations.",
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeOrganization?.id, isOwner]);

  async function submitProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await updateProfile(profile);
      setNotice("Your profile has been updated.");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to update your profile.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function submitShop(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeOrganization) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await organizationApi.updateSettings(activeOrganization.id, shop);
      await refreshOrganizations();
      setNotice("Shop details have been saved.");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to save shop details.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function refreshTeam() {
    if (activeOrganization) {
      setMembers(await organizationApi.listMembers(activeOrganization.id));
      if (isOwner) {
        setInvitations(
          await organizationApi.listInvitations(activeOrganization.id),
        );
      }
    }
  }

  async function addMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeOrganization) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await organizationApi.inviteMember(activeOrganization.id, memberEmail);
      setMemberEmail("");
      await refreshTeam();
      setNotice("Invitation email sent. The link expires in 7 days.");
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Unable to add team member.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function changeRole(member: TeamMember, role: "owner" | "staff") {
    if (!activeOrganization) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await organizationApi.updateMemberRole(
        activeOrganization.id,
        member.id,
        role,
      );
      await refreshTeam();
      setNotice("Team role updated.");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to update team role.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function removeMember(member: TeamMember) {
    if (
      !activeOrganization ||
      !window.confirm(
        `Remove ${member.firstName} ${member.lastName} from this shop?`,
      )
    )
      return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await organizationApi.removeMember(activeOrganization.id, member.id);
      await refreshTeam();
      setNotice("Team access has been removed.");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to remove team member.",
      );
    } finally {
      setSaving(false);
    }
  }

  const tabs: { id: Tab; label: string; description: string }[] = [
    {
      id: "profile",
      label: "Profile",
      description: "Your personal account details",
    },
    {
      id: "shop",
      label: "Shop details",
      description: "Business information and defaults",
    },
    {
      id: "team",
      label: "Team members",
      description: "People who can access this shop",
    },
  ];

  return (
    <div className="min-w-0 space-y-8">
      <header>
        <p className="text-sm font-medium text-indigo-700">WORKSPACE</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
          Settings
        </h1>
        <p className="mt-3 text-sm text-slate-500">
          Manage your account, shop information, and team access.
        </p>
      </header>

      <DangerZone />

      {error && (
        <StateMessage
          title="We couldn’t save or load these settings"
          description={error}
          tone="error"
        />
      )}
      {notice && <SuccessState title={notice} />}

      <div className="grid gap-6 lg:grid-cols-[230px_minmax(0,1fr)]">
        <div
          aria-label="Settings sections"
          className="flex gap-2 overflow-x-auto lg:flex-col lg:gap-1"
          role="tablist"
        >
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              id={`settings-tab-${item.id}`}
              role="tab"
              aria-selected={tab === item.id}
              aria-controls="settings-panel"
              tabIndex={tab === item.id ? 0 : -1}
              onClick={() => setTab(item.id)}
              onKeyDown={(event) => {
                if (
                  !["ArrowRight", "ArrowLeft", "Home", "End"].includes(
                    event.key,
                  )
                ) {
                  return;
                }
                event.preventDefault();
                const tabs = Array.from(
                  event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
                    '[role="tab"]',
                  ) ?? [],
                );
                const currentIndex = tabs.indexOf(event.currentTarget);
                const nextIndex =
                  event.key === "Home"
                    ? 0
                    : event.key === "End"
                      ? tabs.length - 1
                      : (currentIndex +
                          (event.key === "ArrowRight" ? 1 : -1) +
                          tabs.length) %
                        tabs.length;
                tabs[nextIndex]?.focus();
                tabs[nextIndex]?.click();
              }}
              className={`min-w-36 rounded-xl px-4 py-3 text-left transition lg:min-w-0 ${tab === item.id ? "bg-indigo-50 text-indigo-800 ring-1 ring-indigo-100" : "text-slate-600 hover:bg-white"}`}
            >
              <span className="block text-sm font-semibold">{item.label}</span>
              <span className="mt-1 hidden text-xs text-slate-500 lg:block">
                {item.description}
              </span>
            </button>
          ))}
        </div>

        <section
          id="settings-panel"
          role="tabpanel"
          aria-labelledby={`settings-tab-${tab}`}
          tabIndex={0}
          className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
        >
          {tab === "profile" && (
            <>
              <div className="border-b border-slate-100 pb-5">
                <h2 className="text-lg font-semibold text-slate-950">
                  Personal profile
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Update the name shown across your StockFlow workspace.
                </p>
              </div>
              <form
                className="mt-6 max-w-xl space-y-5"
                onSubmit={submitProfile}
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-sm font-medium text-slate-700">
                    First name
                    <input
                      required
                      maxLength={80}
                      value={profile.firstName}
                      onChange={(event) =>
                        setProfile((value) => ({
                          ...value,
                          firstName: event.target.value,
                        }))
                      }
                      className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                    />
                  </label>
                  <label className="block text-sm font-medium text-slate-700">
                    Last name
                    <input
                      required
                      maxLength={80}
                      value={profile.lastName}
                      onChange={(event) =>
                        setProfile((value) => ({
                          ...value,
                          lastName: event.target.value,
                        }))
                      }
                      className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                    />
                  </label>
                </div>
                <label className="block text-sm font-medium text-slate-700">
                  Email address
                  <input
                    disabled
                    value={user?.email ?? ""}
                    className="mt-2 min-h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-500"
                  />
                  <span className="mt-1 block text-xs font-normal text-slate-500">
                    Email changes are not available yet.
                  </span>
                </label>
                <button
                  disabled={saving}
                  className="min-h-11 rounded-lg bg-indigo-600 px-5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {saving ? "Saving…" : "Save profile"}
                </button>
              </form>
            </>
          )}

          {tab === "shop" && (
            <>
              <div className="flex flex-col gap-3 border-b border-slate-100 pb-5 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-slate-950">
                    Shop details
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Set the business name, currency, and reporting timezone.
                  </p>
                </div>
                <span className="w-fit rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                  {activeOrganization?.role === "owner"
                    ? "Owner access"
                    : "Staff access"}
                </span>
              </div>
              {organizationsLoading || loading ? (
                <p className="py-8 text-sm text-slate-500">
                  Loading shop settings…
                </p>
              ) : !activeOrganization ? (
                <p className="py-8 text-sm text-slate-500">
                  No shop is connected to this account.
                </p>
              ) : (
                <form className="mt-6 max-w-xl space-y-5" onSubmit={submitShop}>
                  {organizations.length > 1 && (
                    <label className="block text-sm font-medium text-slate-700">
                      Active shop
                      <select
                        value={activeOrganization.id}
                        onChange={(event) =>
                          selectOrganization(event.target.value)
                        }
                        className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                      >
                        {organizations.map((org) => (
                          <option key={org.id} value={org.id}>
                            {org.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label className="block text-sm font-medium text-slate-700">
                    Shop name
                    <input
                      required
                      minLength={2}
                      maxLength={160}
                      disabled={!isOwner}
                      value={shop.name}
                      onChange={(event) =>
                        setShop((value) => ({
                          ...value,
                          name: event.target.value,
                        }))
                      }
                      className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm disabled:bg-slate-50"
                    />
                  </label>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block text-sm font-medium text-slate-700">
                      Currency code
                      <input
                        required
                        minLength={3}
                        maxLength={3}
                        disabled={!isOwner}
                        value={shop.currencyCode}
                        onChange={(event) =>
                          setShop((value) => ({
                            ...value,
                            currencyCode: event.target.value.toUpperCase(),
                          }))
                        }
                        className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm uppercase disabled:bg-slate-50"
                      />
                    </label>
                    <label className="block text-sm font-medium text-slate-700">
                      Timezone
                      <input
                        required
                        disabled={!isOwner}
                        value={shop.timezone}
                        onChange={(event) =>
                          setShop((value) => ({
                            ...value,
                            timezone: event.target.value,
                          }))
                        }
                        placeholder="Asia/Kathmandu"
                        className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm disabled:bg-slate-50"
                      />
                    </label>
                  </div>
                  {isOwner ? (
                    <button
                      disabled={saving}
                      className="min-h-11 rounded-lg bg-indigo-600 px-5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                    >
                      {saving ? "Saving…" : "Save shop details"}
                    </button>
                  ) : (
                    <p className="text-sm text-slate-500">
                      Only shop owners can edit shop details.
                    </p>
                  )}
                </form>
              )}
            </>
          )}

          {tab === "team" && (
            <>
              <div className="border-b border-slate-100 pb-5">
                <h2 className="text-lg font-semibold text-slate-950">
                  Team members
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Manage who has access to{" "}
                  {activeOrganization?.name ?? "this shop"}.
                </p>
              </div>
              {loading ? (
                <p className="py-8 text-sm text-slate-500">Loading team…</p>
              ) : (
                <>
                  {isOwner && (
                    <form
                      onSubmit={addMember}
                      className="mt-6 flex flex-col gap-3 sm:flex-row"
                    >
                      <label className="min-w-0 flex-1 text-sm font-medium text-slate-700">
                        Invite by email (new or existing account)
                        <input
                          type="email"
                          required
                          value={memberEmail}
                          onChange={(event) =>
                            setMemberEmail(event.target.value)
                          }
                          placeholder="teammate@example.com"
                          className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
                        />
                      </label>
                      <button
                        disabled={saving}
                        className="min-h-11 self-end rounded-lg bg-indigo-600 px-5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                      >
                        {saving ? "Sending…" : "Send invitation"}
                      </button>
                    </form>
                  )}
                  {isOwner && (
                    <div className="mt-7">
                      <h3 className="text-sm font-semibold text-slate-900">
                        Pending invitations
                      </h3>
                      {invitations.length === 0 ? (
                        <p className="mt-2 text-sm text-slate-500">
                          No pending invitations.
                        </p>
                      ) : (
                        <div className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200">
                          {invitations.map((invitation) => (
                            <div
                              key={invitation.id}
                              className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium text-slate-800">
                                  {invitation.email}
                                </p>
                                <p className="text-xs text-slate-500">
                                  Expires{" "}
                                  {new Date(
                                    invitation.expiresAt,
                                  ).toLocaleDateString()}
                                </p>
                              </div>
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={async () => {
                                    if (!activeOrganization) return;
                                    setSaving(true);
                                    setError(null);
                                    try {
                                      await organizationApi.resendInvitation(
                                        activeOrganization.id,
                                        invitation.id,
                                      );
                                      await refreshTeam();
                                      setNotice("Invitation email resent.");
                                    } catch (caught) {
                                      setError(
                                        caught instanceof Error
                                          ? caught.message
                                          : "Unable to resend invitation.",
                                      );
                                    } finally {
                                      setSaving(false);
                                    }
                                  }}
                                  className="min-h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 disabled:opacity-50"
                                >
                                  Resend
                                </button>
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={async () => {
                                    if (
                                      !activeOrganization ||
                                      !window.confirm(
                                        `Revoke the invitation for ${invitation.email}?`,
                                      )
                                    ) {
                                      return;
                                    }
                                    setSaving(true);
                                    setError(null);
                                    try {
                                      await organizationApi.revokeInvitation(
                                        activeOrganization.id,
                                        invitation.id,
                                      );
                                      await refreshTeam();
                                      setNotice("Invitation revoked.");
                                    } catch (caught) {
                                      setError(
                                        caught instanceof Error
                                          ? caught.message
                                          : "Unable to revoke invitation.",
                                      );
                                    } finally {
                                      setSaving(false);
                                    }
                                  }}
                                  className="min-h-9 rounded-lg px-3 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                                >
                                  Revoke
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                  <div className="mt-6 divide-y divide-slate-100">
                    {members.map((member) => (
                      <div
                        key={member.id}
                        className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-sm font-semibold text-indigo-700">
                            {(member.firstName[0] ?? "") +
                              (member.lastName[0] ?? "")}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900">
                              {member.firstName} {member.lastName}
                              {member.userId === user?.id ? " (you)" : ""}
                            </p>
                            <p className="truncate text-xs text-slate-500">
                              {member.email}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-medium ${member.status === "active" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}
                          >
                            {member.status}
                          </span>
                          {isOwner &&
                          member.userId !== user?.id &&
                          member.status === "active" ? (
                            <>
                              <select
                                aria-label={`Role for ${member.email}`}
                                disabled={saving}
                                value={member.role}
                                onChange={(event) =>
                                  void changeRole(
                                    member,
                                    event.target.value as "owner" | "staff",
                                  )
                                }
                                className="min-h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs"
                              >
                                <option value="staff">Staff</option>
                                <option value="owner">Owner</option>
                              </select>
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => void removeMember(member)}
                                className="min-h-9 rounded-lg px-3 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                              >
                                Remove
                              </button>
                            </>
                          ) : (
                            <span className="text-xs font-medium text-slate-500">
                              {member.role}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                    {members.length === 0 && (
                      <p className="py-8 text-center text-sm text-slate-500">
                        No team members yet.
                      </p>
                    )}
                  </div>
                  <p className="mt-4 rounded-lg bg-slate-50 p-3 text-xs leading-5 text-slate-500">
                    Invitation links are single-use and expire after 7 days.
                    Recipients can create an account or sign in with the invited
                    email address. Owners can manage roles and remove access;
                    each shop must retain at least one owner.
                  </p>
                </>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function DangerZone() {
  const { activeOrganization } = useActiveOrganization();
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function deleteShop() {
    if (!activeOrganization || activeOrganization.role !== "owner") return;

    const accepted = window.confirm(
      `Permanently delete "${activeOrganization.name}"? This removes every product, category, stock movement, sale, sale item, and team membership for this shop. This cannot be undone.`,
    );
    if (!accepted) return;

    const typedName = window.prompt(
      `Type the exact shop name "${activeOrganization.name}" to continue.`,
    );
    if (typedName !== activeOrganization.name) {
      setError("Shop name did not match. Nothing was deleted.");
      return;
    }

    setWorking(true);
    setError(null);
    try {
      await organizationApi.deleteShop(activeOrganization.id, typedName);
      window.location.assign("/settings");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to delete this shop.",
      );
    } finally {
      setWorking(false);
    }
  }

  async function deleteAccount() {
    const password = window.prompt(
      "Enter your current password to permanently delete your account.",
    );
    if (!password) return;

    const confirmation = window.prompt(
      "Type DELETE to confirm permanent account deletion.",
    );
    if (confirmation !== "DELETE") {
      setError("Confirmation did not match. Nothing was deleted.");
      return;
    }

    setWorking(true);
    setError(null);
    try {
      await authApi.deleteAccount(password);
      window.location.assign("/");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to delete your account.",
      );
    } finally {
      setWorking(false);
    }
  }

  return (
    <section
      aria-labelledby="danger-zone-title"
      className="rounded-2xl border border-rose-200 bg-white p-5 shadow-sm sm:p-7"
    >
      <p className="text-xs font-bold tracking-[0.16em] text-rose-700">
        DANGER ZONE
      </p>
      <h2
        id="danger-zone-title"
        className="mt-2 text-xl font-semibold text-slate-950"
      >
        Permanent deletion
      </h2>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
        Shop deletion permanently removes its inventory and sales history.
        Account deletion removes your account, or anonymizes personal details
        when needed to preserve business history.
      </p>
      {error && (
        <p
          role="alert"
          className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800"
        >
          {error}
        </p>
      )}
      <div className="mt-5 flex flex-wrap gap-3">
        {activeOrganization?.role === "owner" && (
          <button
            type="button"
            disabled={working}
            onClick={() => void deleteShop()}
            className="min-h-11 rounded-xl border border-rose-300 px-4 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
          >
            {working ? "Working…" : "Permanently delete this shop"}
          </button>
        )}
        <button
          type="button"
          disabled={working}
          onClick={() => void deleteAccount()}
          className="min-h-11 rounded-xl bg-rose-700 px-4 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-50"
        >
          {working ? "Working…" : "Delete my account"}
        </button>
      </div>
    </section>
  );
}

export default SettingsPage;
