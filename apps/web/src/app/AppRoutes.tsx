import {
  lazy,
  Suspense,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { Outlet, Route, Routes, useLocation, useParams } from "react-router";
import AppErrorBoundary from "../components/AppErrorBoundary";
import {
  GuestRoute,
  OrganizationRoleRoute,
  ProtectedRoute,
} from "../components/AuthStatus";
import OrganizationGate from "../components/OrganizationGate";
import ServerRedirect from "../components/ServerRedirect";
import { PageLoading, StateMessage } from "../components/PageStates";
import { motion, useReducedMotion } from "motion/react";
import MotionInteractions from "../components/MotionInteractions";

const AuthPage = lazy(() => import("../features/auth/pages/AuthPage"));
const NotFoundPage = lazy(() => import("../pages/NotFoundPage"));
const OverviewPage = lazy(
  () => import("../features/dashboard/pages/OverviewPage"),
);
const ActivityPage = lazy(
  () => import("../features/activity/pages/ActivityPage"),
);
const ShopOnboardingPage = lazy(
  () => import("../features/organizations/pages/ShopOnboardingPage"),
);
const ProductPage = lazy(
  () => import("../features/products/pages/ProductPage"),
);
const ProductDetailPage = lazy(
  () => import("../features/products/pages/ProductDetailPage"),
);
const InventoryPage = lazy(
  () => import("../features/inventory/pages/InventoryPage"),
);
const SalesPage = lazy(() => import("../features/sales/pages/SalesPage"));
const LandingPage = lazy(() => import("../pages/LandingPage"));
const PrivacyPolicyPage = lazy(() => import("../pages/PrivacyPolicyPage"));
const TermsPage = lazy(() => import("../pages/TermsPage"));
const ContactPage = lazy(() => import("../pages/ContactPage"));
const FeaturesPage = lazy(() => import("../pages/FeaturesPage"));
const AboutPage = lazy(() => import("../pages/AboutPage"));
const ReportsPage = lazy(() => import("../features/reports/pages/ReportsPage"));
const SettingsPage = lazy(
  () => import("../features/settings/pages/SettingsPage"),
);
const ForgotPasswordPage = lazy(
  () => import("../features/auth/pages/ForgotPasswordPage"),
);
const ResetPasswordPage = lazy(
  () => import("../features/auth/pages/ResetPasswordPage"),
);
const VerifyEmailPage = lazy(
  () => import("../features/auth/pages/VerifyEmailPage"),
);
const AcceptInvitationPage = lazy(
  () => import("../features/organizations/pages/AcceptInvitationPage"),
);

function RouteErrorBoundary({ children }: { children: ReactNode }) {
  const location = useLocation();

  return (
    <AppErrorBoundary resetKey={location.pathname}>{children}</AppErrorBoundary>
  );
}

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

  return (
    <section className="mx-auto max-w-3xl">
      <StateMessage
        title="Settings section not found"
        description="Choose profile, shop, or team settings."
        tone="error"
      />
    </section>
  );
}

function withThemeSwitcher(page: ReactNode, themeSwitcher: ReactNode) {
  return (
    <>
      <div className="flex justify-end px-4 pt-3 sm:px-8">{themeSwitcher}</div>
      {page}
    </>
  );
}

type AppRoutesProps = {
  themeSwitcher: ReactNode;
  dashboardLayout: ReactNode;
  dashboardRouteLayout: ReactNode;
};

export default function AppRoutes({
  themeSwitcher,
  dashboardLayout,
  dashboardRouteLayout,
}: AppRoutesProps) {
  const location = useLocation();
  const shouldReduceMotion = useReducedMotion();
  const [hasHydrated, setHasHydrated] = useState(false);

  useEffect(() => {
    setHasHydrated(true);
  }, []);

  return (
    <>
      <MotionInteractions />
      <nav aria-label="Skip navigation">
        <a className="sf-skip-link" href="#main-content">
          Skip to main content
        </a>
      </nav>
      <div>
        <RouteErrorBoundary>
          <Suspense
            fallback={
              <PageLoading
                title="Loading page"
                description="Preparing the next part of your workspace."
              />
            }
          >
            <motion.div
              key={location.pathname}
              initial={
                shouldReduceMotion || !hasHydrated
                  ? false
                  : { opacity: 0, y: 7 }
              }
              animate={{ opacity: 1, y: 0 }}
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : { duration: 0.2, ease: [0.22, 1, 0.36, 1] }
              }
            >
              <Routes>
                <Route
                  element={<LandingPage themeSwitcher={themeSwitcher} />}
                  path="/"
                />
                <Route
                  element={withThemeSwitcher(<FeaturesPage />, themeSwitcher)}
                  path="/features"
                />
                <Route
                  element={withThemeSwitcher(<AboutPage />, themeSwitcher)}
                  path="/about"
                />
                <Route
                  element={withThemeSwitcher(
                    <PrivacyPolicyPage />,
                    themeSwitcher,
                  )}
                  path="/privacy"
                />
                <Route
                  element={withThemeSwitcher(<TermsPage />, themeSwitcher)}
                  path="/terms"
                />
                <Route
                  element={withThemeSwitcher(<ContactPage />, themeSwitcher)}
                  path="/contact"
                />
                <Route element={<ServerRedirect to="/" />} path="/welcome" />
                <Route
                  element={
                    <GuestRoute>
                      {withThemeSwitcher(
                        <AuthPage mode="login" />,
                        themeSwitcher,
                      )}
                    </GuestRoute>
                  }
                  path="/login"
                />
                <Route
                  element={
                    <GuestRoute>
                      {withThemeSwitcher(
                        <AuthPage mode="register" />,
                        themeSwitcher,
                      )}
                    </GuestRoute>
                  }
                  path="/signup"
                />
                <Route
                  element={<ServerRedirect to="/signup" />}
                  path="/register"
                />
                <Route
                  element={withThemeSwitcher(
                    <ForgotPasswordPage />,
                    themeSwitcher,
                  )}
                  path="/forgot-password"
                />
                <Route
                  element={withThemeSwitcher(
                    <ResetPasswordPage />,
                    themeSwitcher,
                  )}
                  path="/reset-password"
                />
                <Route
                  element={withThemeSwitcher(<VerifyEmailPage />, themeSwitcher)}
                  path="/verify-email"
                />
  
                <Route element={<ProtectedOutlet />}>
                  <Route
                    path="/accept-invitation"
                    element={withThemeSwitcher(
                      <AcceptInvitationPage />,
                      themeSwitcher,
                    )}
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
                        {withThemeSwitcher(<ShopOnboardingPage />, themeSwitcher)}
                      </OrganizationGate>
                    }
                  />
                </Route>
                <Route
                  path="*"
                  element={withThemeSwitcher(<NotFoundPage />, themeSwitcher)}
                />
              </Routes>
            </motion.div>
          </Suspense>
        </RouteErrorBoundary>
      </div>
    </>
  );
}
