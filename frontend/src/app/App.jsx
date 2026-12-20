import { Suspense, lazy, useEffect } from "react";
import {
  BrowserRouter as Router,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { NavbarV2 } from "@features/navbar/v2/NavbarV2.jsx";
import { FooterV2 } from "@features/footer/v2/FooterV2.jsx";
import { ScrollToTop, AppBackground } from "@shared";
import { DeveloperExperience } from "@features/developer";
import { RecruiterExperience } from "@features/recruiter";
import { useTheme } from "@core";
import { useUserRole } from "@core";
import { useBackendKeepAlive, PageSkeleton, SoundCloudProvider, FloatingPlayer } from "@shared";
import { PageTransitionWrapper } from "@core";
import HomePage from "../pages/HomePage.jsx";
import AboutPage from "../pages/AboutPage.jsx";
import ContactPage from "../pages/ContactPage.jsx";
import "../shared/design-system/tokens.css";
import "../shared/design-system/reset.css";
import "../shared/design-system/typography.css";
import "../shared/design-system/components/Button.css";
import { adminPath, ADMIN_BASE, LEGACY_ADMIN_BASES } from "../core/routing/adminPaths.js";
import { AnalyticsTracker } from "../core/analytics/useAnalyticsTracker.js";

const AdminRoutes = lazy(() => import("@features/admin").then((m) => ({ default: m.AdminRoutes })));
const BlogListPage = lazy(() => import("@features/blog").then((m) => ({ default: m.BlogListPage })));
const BlogDetailPage = lazy(() => import("@features/blog").then((m) => ({ default: m.BlogDetailPage })));
const ProjectsPage = lazy(() => import("@features/projects").then((m) => ({ default: m.ProjectsPage })));
const ProjectDetailsPage = lazy(() => import("@features/projects").then((m) => ({ default: m.ProjectDetailsPage })));
const ResourcesPage = lazy(() => import("@features/resources").then((m) => ({ default: m.ResourcesPage })));
const ResourceDetailPage = lazy(() => import("@features/resources").then((m) => ({ default: m.ResourceDetailPage })));
const NewsletterConfirmPage = lazy(() =>
  import("../features/newsletter/pages/NewsletterConfirmPage.jsx")
);

const AppContent = () => {
  const { role } = useUserRole();

  if (role === "developer") return <DeveloperExperience />;
  if (role === "recruiter") return <RecruiterExperience />;
  return <HomePage />;
};

/** Old admin bookmarks keep working: /dmr217cms/blog → /admin/blog. */
const LegacyAdminRedirect = ({ from }) => {
  const { pathname, search } = useLocation();
  return <Navigate to={`${ADMIN_BASE}${pathname.slice(from.length)}${search}`} replace />;
};

const AppLayout = () => {
  const { role } = useUserRole();
  const { theme } = useTheme();
  const location = useLocation();

  const isRoleHome =
    location.pathname === "/" &&
    (role === "developer" || role === "recruiter");

  const isHome = location.pathname === "/";
  // Editorial pages render their own EditorialNav.
  const isEditorial =
    isHome ||
    location.pathname === "/hakkimda" ||
    location.pathname === "/iletisim" ||
    location.pathname === "/blog" || location.pathname.startsWith("/blog/") ||
    location.pathname === "/projects" || location.pathname.startsWith("/projects/") ||
    location.pathname === "/kaynaklar" || location.pathname.startsWith("/kaynaklar/");

  return (
    <div className={`app-container show theme-${theme}`}>
      {!isRoleHome && !isEditorial && <NavbarV2 />}
      <PageTransitionWrapper>
        {isRoleHome ? <AppContent /> : <Outlet />}
      </PageTransitionWrapper>
      {!isRoleHome && !isHome && <FooterV2 />}
      {!isRoleHome && <ScrollToTop />}
      {/* Floating music player — visible on all non-home pages */}
      {!isHome && <FloatingPlayer />}
    </div>
  );
};

const App = () => {
  const isDev = import.meta.env.DEV;
  const isDebugLogsEnabled =
    import.meta.env.VITE_DEBUG_LOGS === "true" && isDev;

  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    const supportsFinePointer = window.matchMedia(
      "(hover: hover) and (pointer: fine)",
    ).matches;

    if (!supportsFinePointer) return undefined;

    const rootStyle = document.documentElement.style;
    let rafId = 0;

    const setMouseVars = (x, y) => {
      rootStyle.setProperty("--mouse-x", `${x}px`);
      rootStyle.setProperty("--mouse-y", `${y}px`);
    };

    const handlePointerMove = (event) => {
      const { clientX, clientY } = event;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => setMouseVars(clientX, clientY));
    };

    const handlePointerLeave = () => {
      setMouseVars(window.innerWidth * 0.5, window.innerHeight * 0.5);
    };

    handlePointerLeave();
    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerleave", handlePointerLeave, { passive: true });

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerleave", handlePointerLeave);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  const API_BASE_URL =
    import.meta.env.VITE_API_BASE_URL?.trim() || "http://localhost:5000/api";

  const isBackendKeepAliveEnabled =
    import.meta.env.PROD ||
    import.meta.env.VITE_API_BASE_URL?.includes("onrender.com");

  useBackendKeepAlive({
    apiUrl: API_BASE_URL,
    intervalMinutes: 10,
    enabled: isBackendKeepAliveEnabled,
    debug: isDebugLogsEnabled,
  });

  if (isDebugLogsEnabled) {
    console.debug("App config initialized", {
      keepAliveEnabled: isBackendKeepAliveEnabled,
      environment: import.meta.env.MODE,
      isProduction: import.meta.env.PROD,
    });
  }

  return (
    <Router>
      <AnalyticsTracker />
      <SoundCloudProvider>
        <AppBackground />
        <Routes>
          <Route
            path={adminPath("*")}
            element={
              <Suspense fallback={<PageSkeleton />}>
                <AdminRoutes />
              </Suspense>
            }
          />
          {LEGACY_ADMIN_BASES.map((base) => (
            <Route key={base} path={`${base}/*`} element={<LegacyAdminRedirect from={base} />} />
          ))}
          <Route element={<AppLayout />}>
            <Route index element={<HomePage />} />
            <Route path="hakkimda" element={<AboutPage />} />
            <Route
              path="projects"
              element={
                <Suspense fallback={<PageSkeleton />}>
                  <ProjectsPage />
                </Suspense>
              }
            />
            <Route
              path="projects/:slugOrId"
              element={
                <Suspense fallback={<PageSkeleton />}>
                  <ProjectDetailsPage />
                </Suspense>
              }
            />
            <Route
              path="blog"
              element={
                <Suspense fallback={<PageSkeleton />}>
                  <BlogListPage />
                </Suspense>
              }
            />
            <Route
              path="blog/:slug"
              element={
                <Suspense fallback={<PageSkeleton />}>
                  <BlogDetailPage />
                </Suspense>
              }
            />
            <Route
              path="kaynaklar"
              element={
                <Suspense fallback={<PageSkeleton />}>
                  <ResourcesPage />
                </Suspense>
              }
            />
            <Route
              path="kaynaklar/:slug"
              element={
                <Suspense fallback={<PageSkeleton />}>
                  <ResourceDetailPage />
                </Suspense>
              }
            />
            <Route path="iletisim" element={<ContactPage />} />
            {/* Bülten double opt-in onay / çıkış (e-posta bağlantı hedefi) */}
            <Route
              path="bulten-onay"
              element={
                <Suspense fallback={<PageSkeleton />}>
                  <NewsletterConfirmPage mode="confirm" />
                </Suspense>
              }
            />
            <Route
              path="bulten-cikis"
              element={
                <Suspense fallback={<PageSkeleton />}>
                  <NewsletterConfirmPage mode="unsubscribe" />
                </Suspense>
              }
            />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </SoundCloudProvider>
    </Router>
  );
};

export default App;
