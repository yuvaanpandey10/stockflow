import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router";
import { useAuth } from "../../../auth/AuthProvider";
import { authApi } from "../../../lib/auth-api";
import { firebaseAuthApi } from "../../../lib/firebase";
import { useActiveOrganization } from "../../../auth/ActiveOrganizationProvider";
import { SuccessState, StateMessage } from "../../../components/PageStates";
import {
  organizationApi,
  type ShopSettings,
  type UpdateShopSettingsInput,
  type TeamMember,
  type TeamInvitation,
} from "../../../lib/organization-api";
import { useSSRData } from "../../../ssr/SSRDataContext";
import { invalidateApiQueries } from "../../../lib/useApiQuery";

type Tab = "profile" | "shop" | "team";

function shopFormFromSettings(
  shop?: ShopSettings | null,
): UpdateShopSettingsInput {
  return {
    name: shop?.name ?? "",
    currencyCode: shop?.currencyCode ?? "USD",
    timezone: shop?.timezone ?? "UTC",
    businessEmail: shop?.businessEmail ?? "",
    businessPhone: shop?.businessPhone ?? "",
    website: shop?.website ?? "",
    logoUrl: shop?.logoUrl ?? "",
    addressLine1: shop?.addressLine1 ?? "",
    addressLine2: shop?.addressLine2 ?? "",
    city: shop?.city ?? "",
    region: shop?.region ?? "",
    postalCode: shop?.postalCode ?? "",
    countryCode: shop?.countryCode ?? "",
    taxRegistrationNumber: shop?.taxRegistrationNumber ?? "",
    taxRateBasisPoints: shop?.taxRateBasisPoints ?? 0,
    taxInclusive: shop?.taxInclusive ?? false,
    invoicePrefix: shop?.invoicePrefix ?? "INV",
    receiptFooter: shop?.receiptFooter ?? "",
    invoiceFooter: shop?.invoiceFooter ?? "",
  };
}

function SettingsPage() {
  const { user, updateProfile } = useAuth();
  const navigate = useNavigate();
  const { section } = useParams<{ section?: string }>();
  const tab: Tab =
    section === "shop" || section === "team" ? section : "profile";
  const initialShop = useSSRData<ShopSettings>("settingsShop");
  const initialMembers = useSSRData<TeamMember[]>("settingsMembers");
  const skipInitialLoad = useRef(Boolean(initialShop && initialMembers));
  const {
    activeOrganization,
    organizations,
    loading: organizationsLoading,
    selectOrganization,
    refreshOrganizations,
  } = useActiveOrganization();
  const [profile, setProfile] = useState({
    firstName: user?.firstName ?? "",
    lastName: user?.lastName ?? "",
  });
  const [shop, setShop] = useState<UpdateShopSettingsInput>(
    shopFormFromSettings(initialShop),
  );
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
        setShop(shopFormFromSettings(currentShop));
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
      const savedShop = await organizationApi.updateSettings(
        activeOrganization.id,
        shop,
      );
      invalidateApiQueries(`dashboard:${activeOrganization.id}`);
      invalidateApiQueries(`activity:${activeOrganization.id}`);
      invalidateApiQueries(`report:${activeOrganization.id}:`);
      invalidateApiQueries(`product:${activeOrganization.id}:`);
      invalidateApiQueries(`products:${activeOrganization.id}`);
      invalidateApiQueries(`inventory:${activeOrganization.id}`);
      setShop(shopFormFromSettings(savedShop));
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
              onClick={() => navigate(`/settings/${item.id}`)}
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
              <div className="border-b border-slate-100 pb-5">
                <h2 className="text-lg font-semibold text-slate-950">
                  Shop settings
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Manage business identity, contact details, tax defaults, and
                  customer-facing documents.
                </p>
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
                <form className="mt-6 space-y-8" onSubmit={submitShop}>
                  {organizations.length > 1 && (
                    <label className="block max-w-xl text-sm font-medium text-slate-700">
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

                  <section className="space-y-4">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        Business identity
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        The details used to identify your shop in StockFlow and
                        on documents.
                      </p>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="block text-sm font-medium text-slate-700">
                        Shop / legal business name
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
                      <label className="block text-sm font-medium text-slate-700">
                        Logo image URL
                        <input
                          type="url"
                          maxLength={2048}
                          disabled={!isOwner}
                          value={shop.logoUrl ?? ""}
                          onChange={(event) =>
                            setShop((value) => ({
                              ...value,
                              logoUrl: event.target.value,
                            }))
                          }
                          placeholder="https://example.com/logo.png"
                          className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm disabled:bg-slate-50"
                        />
                        <span className="mt-1 block text-xs font-normal text-slate-500">
                          Or upload a PNG, JPEG, or WebP image (maximum 5 MB).
                        </span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          disabled={!isOwner || saving}
                          aria-label="Upload shop logo"
                          className="mt-3 block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:font-semibold file:text-indigo-700 disabled:opacity-50"
                          onChange={async (event) => {
                            const file = event.target.files?.[0];
                            if (!file || !activeOrganization) return;
                            setSaving(true);
                            setError(null);
                            setNotice(null);
                            try {
                              const logoUrl = await organizationApi.uploadLogo(
                                activeOrganization.id,
                                file,
                              );
                              const savedShop =
                                await organizationApi.updateSettings(
                                  activeOrganization.id,
                                  { ...shop, logoUrl },
                                );
                              setShop(shopFormFromSettings(savedShop));
                              invalidateApiQueries(
                                `dashboard:${activeOrganization.id}`,
                              );
                              invalidateApiQueries(
                                `activity:${activeOrganization.id}`,
                              );
                              invalidateApiQueries(
                                `report:${activeOrganization.id}:`,
                              );
                              invalidateApiQueries(
                                `product:${activeOrganization.id}:`,
                              );
                              invalidateApiQueries(
                                `products:${activeOrganization.id}`,
                              );
                              invalidateApiQueries(
                                `inventory:${activeOrganization.id}`,
                              );
                              setNotice("Shop logo uploaded and saved.");
                            } catch (caught) {
                              setError(
                                caught instanceof Error
                                  ? caught.message
                                  : "Unable to upload the shop logo.",
                              );
                            } finally {
                              setSaving(false);
                              event.target.value = "";
                            }
                          }}
                        />
                      </label>
                    </div>
                    {shop.logoUrl && (
                      <div className="flex items-center gap-3 rounded-lg border border-slate-200 p-3">
                        <img
                          src={shop.logoUrl}
                          alt="Shop logo preview"
                          className="size-14 rounded-md object-contain"
                        />
                        <span className="text-xs text-slate-500">
                          Logo preview
                        </span>
                      </div>
                    )}
                  </section>

                  <section className="space-y-4 border-t border-slate-100 pt-6">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        Contact and address
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        Saved as your shop's business contact details for
                        document layouts.
                      </p>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="block text-sm font-medium text-slate-700">
                        Business email
                        <input
                          type="email"
                          maxLength={320}
                          disabled={!isOwner}
                          value={shop.businessEmail ?? ""}
                          onChange={(event) =>
                            setShop((value) => ({
                              ...value,
                              businessEmail: event.target.value,
                            }))
                          }
                          className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm disabled:bg-slate-50"
                        />
                      </label>
                      <label className="block text-sm font-medium text-slate-700">
                        Business phone
                        <input
                          type="tel"
                          maxLength={40}
                          disabled={!isOwner}
                          value={shop.businessPhone ?? ""}
                          onChange={(event) =>
                            setShop((value) => ({
                              ...value,
                              businessPhone: event.target.value,
                            }))
                          }
                          className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm disabled:bg-slate-50"
                        />
                      </label>
                      <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
                        Website
                        <input
                          type="url"
                          maxLength={2048}
                          disabled={!isOwner}
                          value={shop.website ?? ""}
                          onChange={(event) =>
                            setShop((value) => ({
                              ...value,
                              website: event.target.value,
                            }))
                          }
                          placeholder="https://yourshop.example"
                          className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm disabled:bg-slate-50"
                        />
                      </label>
                      <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
                        Address line 1
                        <input
                          maxLength={200}
                          disabled={!isOwner}
                          value={shop.addressLine1 ?? ""}
                          onChange={(event) =>
                            setShop((value) => ({
                              ...value,
                              addressLine1: event.target.value,
                            }))
                          }
                          className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm disabled:bg-slate-50"
                        />
                      </label>
                      <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
                        Address line 2
                        <input
                          maxLength={200}
                          disabled={!isOwner}
                          value={shop.addressLine2 ?? ""}
                          onChange={(event) =>
                            setShop((value) => ({
                              ...value,
                              addressLine2: event.target.value,
                            }))
                          }
                          className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm disabled:bg-slate-50"
                        />
                      </label>
                      <label className="block text-sm font-medium text-slate-700">
                        City / town
                        <input
                          maxLength={120}
                          disabled={!isOwner}
                          value={shop.city ?? ""}
                          onChange={(event) =>
                            setShop((value) => ({
                              ...value,
                              city: event.target.value,
                            }))
                          }
                          className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm disabled:bg-slate-50"
                        />
                      </label>
                      <label className="block text-sm font-medium text-slate-700">
                        State / province
                        <input
                          maxLength={120}
                          disabled={!isOwner}
                          value={shop.region ?? ""}
                          onChange={(event) =>
                            setShop((value) => ({
                              ...value,
                              region: event.target.value,
                            }))
                          }
                          className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm disabled:bg-slate-50"
                        />
                      </label>
                      <label className="block text-sm font-medium text-slate-700">
                        Postal code
                        <input
                          maxLength={24}
                          disabled={!isOwner}
                          value={shop.postalCode ?? ""}
                          onChange={(event) =>
                            setShop((value) => ({
                              ...value,
                              postalCode: event.target.value,
                            }))
                          }
                          className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm disabled:bg-slate-50"
                        />
                      </label>
                      <label className="block text-sm font-medium text-slate-700">
                        Country code (2 letters)
                        <input
                          maxLength={2}
                          disabled={!isOwner}
                          value={shop.countryCode ?? ""}
                          onChange={(event) =>
                            setShop((value) => ({
                              ...value,
                              countryCode: event.target.value.toUpperCase(),
                            }))
                          }
                          placeholder="NP"
                          className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm uppercase disabled:bg-slate-50"
                        />
                      </label>
                    </div>
                  </section>

                  <section className="space-y-4 border-t border-slate-100 pt-6">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        Regional and tax settings
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        These defaults describe how prices and tax should be
                        represented. Confirm tax rules with your local tax
                        authority.
                      </p>
                    </div>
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
                        Reporting timezone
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
                      <label className="block text-sm font-medium text-slate-700">
                        Tax registration number
                        <input
                          maxLength={80}
                          disabled={!isOwner}
                          value={shop.taxRegistrationNumber ?? ""}
                          onChange={(event) =>
                            setShop((value) => ({
                              ...value,
                              taxRegistrationNumber: event.target.value,
                            }))
                          }
                          className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm disabled:bg-slate-50"
                        />
                      </label>
                      <label className="block text-sm font-medium text-slate-700">
                        Default tax rate (%)
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.01"
                          disabled={!isOwner}
                          value={(shop.taxRateBasisPoints / 100).toFixed(2)}
                          onChange={(event) =>
                            setShop((value) => ({
                              ...value,
                              taxRateBasisPoints: Math.round(
                                Number(event.target.value || 0) * 100,
                              ),
                            }))
                          }
                          className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm disabled:bg-slate-50"
                        />
                      </label>
                    </div>
                    <label className="flex items-start gap-3 text-sm text-slate-700">
                      <input
                        type="checkbox"
                        disabled={!isOwner}
                        checked={shop.taxInclusive}
                        onChange={(event) =>
                          setShop((value) => ({
                            ...value,
                            taxInclusive: event.target.checked,
                          }))
                        }
                        className="mt-0.5 size-4 rounded border-slate-300"
                      />
                      <span>
                        <span className="font-medium">Prices include tax</span>
                        <span className="mt-1 block text-xs text-slate-500">
                          A display preference for tax-inclusive pricing. This
                          setting does not yet change sale calculations.
                        </span>
                      </span>
                    </label>
                  </section>

                  <section className="space-y-4 border-t border-slate-100 pt-6">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        Invoice and receipt defaults
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        Save numbering and footer defaults for future invoice
                        and receipt layouts.
                      </p>
                    </div>
                    <label className="block max-w-sm text-sm font-medium text-slate-700">
                      Invoice number prefix
                      <input
                        required
                        maxLength={12}
                        disabled={!isOwner}
                        value={shop.invoicePrefix}
                        onChange={(event) =>
                          setShop((value) => ({
                            ...value,
                            invoicePrefix: event.target.value,
                          }))
                        }
                        placeholder="INV"
                        className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm uppercase disabled:bg-slate-50"
                      />
                    </label>
                    <label className="block text-sm font-medium text-slate-700">
                      Receipt footer
                      <textarea
                        rows={3}
                        maxLength={500}
                        disabled={!isOwner}
                        value={shop.receiptFooter ?? ""}
                        onChange={(event) =>
                          setShop((value) => ({
                            ...value,
                            receiptFooter: event.target.value,
                          }))
                        }
                        placeholder="Thank you for shopping with us."
                        className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                      />
                    </label>
                    <label className="block text-sm font-medium text-slate-700">
                      Invoice footer / terms
                      <textarea
                        rows={3}
                        maxLength={1000}
                        disabled={!isOwner}
                        value={shop.invoiceFooter ?? ""}
                        onChange={(event) =>
                          setShop((value) => ({
                            ...value,
                            invoiceFooter: event.target.value,
                          }))
                        }
                        placeholder="Payment terms, returns policy, or other notes."
                        className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                      />
                    </label>
                  </section>

                  {isOwner ? (
                    <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-6">
                      <button
                        disabled={saving}
                        className="min-h-11 rounded-lg bg-indigo-600 px-5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                      >
                        {saving ? "Saving…" : "Save shop settings"}
                      </button>
                    </div>
                  ) : (
                    <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-500">
                      Only shop owners can edit shop settings.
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
  const { activeOrganization, refreshOrganizations } = useActiveOrganization();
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
      await refreshOrganizations();
      window.location.assign("/dashboard");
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
      const idToken = await firebaseAuthApi.reauthenticate(password);
      await authApi.deleteAccount(idToken);
      try {
        await firebaseAuthApi.deleteFirebaseAccount();
      } catch {
        /* Server-side cleanup may already have removed the Firebase user. */
      }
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
        Deleting a shop permanently removes that shop’s inventory, sales
        history, and team access, but keeps your StockFlow account and any other
        shops. Deleting your account is separate. You must delete or transfer
        every shop you own first; personal details are anonymized only when
        required to preserve existing shop records.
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
