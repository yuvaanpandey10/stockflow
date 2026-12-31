import { lazy, Suspense, type ReactNode } from "react";
import { Outlet, Route, Routes, useParams } from "react-router";
import {
  GuestRoute,
  OrganizationRoleRoute,
  ProtectedRoute,
} from "../components/AuthStatus";
import OrganizationGate from "../components/OrganizationGate";
import ServerRedirect from "../components/ServerRedirect";
import { PageLoading } from "../components/PageStates";

const AuthPage = lazy(() => import("../pages/AuthPage"));
const NotFoundPage = lazy(() => import("../pages/NotFoundPage"));
const OverviewPage = lazy(() => import("../pages/OverviewPage"));
const ActivityPage = lazy(() => import("../pages/ActivityPage"));
const ShopOnboardingPage = lazy(() => import("../pages/ShopOnboardingPage"));
const ProductPage = lazy(() => import("../pages/ProductPage"));
const ProductDetailPage = lazy(() => import("../pages/ProductDetailPage"));
const InventoryPage = lazy(() => import("../pages/InventoryPage"));
const SalesPage = lazy(() => import("../pages/SalesPage"));
const LandingPage = lazy(() => import("../pages/LandingPage"));
const PrivacyPolicyPage = lazy(() => import("../pages/PrivacyPolicyPage"));
const TermsPage = lazy(() => import("../pages/TermsPage"));
const ContactPage = lazy(() => import("../pages/ContactPage"));
const FeaturesPage = lazy(() => import("../pages/FeaturesPage"));
const AboutPage = lazy(() => import("../pages/AboutPage"));
const ReportsPage = lazy(() => import("../pages/ReportsPage"));
const SettingsPage = lazy(() => import("../pages/SettingsPage"));
const ForgotPasswordPage = lazy(() => import("../pages/ForgotPasswordPage"));
const ResetPasswordPage = lazy(() => import("../pages/ResetPasswordPage"));
const VerifyEmailPage = lazy(() => import("../pages/VerifyEmailPage"));
const AcceptInvitationPage = lazy(
  () => import("../pages/AcceptInvitationPage"),
);

function ProtectedOutlet() {
  return (
    <ProtectedRoute>
      <Outlet />
    </ProtectedRoute>
  );
}

function SettingsSectionRoute() {
  const { section } = useParams<{ section: string }>();

  if (section === "profile") return <SettingsPage />;
  if (section === "shop" || section === "team") {
    return (
      <OrganizationRoleRoute allowedRoles={["owner"]}>
        <SettingsPage />
      </OrganizationRoleRoute>
    );
  }

  return <NotFoundPage />;
}

type AppRoutesProps = {
  themeControl: ReactNode;
  dashboardLayout: ReactNode;
  dashboardRouteLayout: ReactNode;
};

export default function AppRoutes({
  themeControl,
  dashboardLayout,
  dashboardRouteLayout,
}: AppRoutesProps) {
  return (
    <>
      <nav aria-label="Skip navigation">
        <a className="sf-skip-link" href="#main-content">
          Skip to main content
        </a>
      </nav>
      {themeControl}
      <div>
        <Suspense
          fallback={
            <PageLoading
              title="Loading page"
              description="Preparing the next part of your workspace."
            />
          }
        >
          <Routes>
            <Route element={<LandingPage />} path="/" />
            <Route element={<FeaturesPage />} path="/features" />
            <Route element={<AboutPage />} path="/about" />
            <Route element={<PrivacyPolicyPage />} path="/privacy" />
            <Route element={<TermsPage />} path="/terms" />
            <Route element={<ContactPage />} path="/contact" />
            <Route element={<ServerRedirect to="/" />} path="/welcome" />
            <Route
              element={
                <GuestRoute>
                  <AuthPage mode="login" />
                </GuestRoute>
              }
              path="/login"
            />
            <Route
              element={
                <GuestRoute>
                  <AuthPage mode="register" />
                </GuestRoute>
              }
              path="/signup"
            />
            <Route element={<ServerRedirect to="/signup" />} path="/register" />
            <Route element={<ForgotPasswordPage />} path="/forgot-password" />
            <Route element={<ResetPasswordPage />} path="/reset-password" />
            <Route element={<VerifyEmailPage />} path="/verify-email" />

            <Route element={<ProtectedOutlet />}>
              <Route
                path="/accept-invitation"
                element={<AcceptInvitationPage />}
              />

              <Route element={dashboardRouteLayout}>
                <Route path="/dashboard" element={<OverviewPage />} />
                <Route path="/products" element={<ProductPage />} />
                <Route
                  path="/products/:productId"
                  element={<ProductDetailPage />}
                />
                <Route path="/inventory" element={<InventoryPage />} />
                <Route path="/sales" element={<SalesPage />} />
                <Route path="/reports" element={<ReportsPage />} />
                <Route path="/activity" element={<ActivityPage />} />
              </Route>

              <Route element={dashboardLayout}>
                <Route path="/settings" element={<SettingsPage />} />
                <Route
                  path="/settings/:section"
                  element={<SettingsSectionRoute />}
                />
              </Route>

              <Route
                path="/onboarding"
                element={
                  <OrganizationGate mode="onboarding">
                    <ShopOnboardingPage />
                  </OrganizationGate>
                }
              />
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </div>
    </>
  );
}
