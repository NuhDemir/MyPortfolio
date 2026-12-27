import { Suspense, lazy, useEffect } from "react";
import {
  BrowserRouter as Router,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { ScrollToTop, AppBackground } from "@shared";
import { useTheme } from "@core";
import { useUserRole } from "@core";
import { useBackendKeepAlive, PageSkeleton, SoundCloudProvider } from "@shared";
import { PageTransitionWrapper } from "@core";
import "../shared/design-system/tokens.css";
import "../shared/design-system/reset.css";
import "../shared/design-system/typography.css";
import "../shared/design-system/components/Button.css";
import { adminPath, ADMIN_BASE, LEGACY_ADMIN_BASES } from "../core/routing/adminPaths.js";
import { AnalyticsTracker } from "../core/analytics/useAnalyticsTracker.js";

// Ana sayfa parçası, yönlendirici kurulmadan istenir: ek gidiş-dönüş beklenmez
const homeModule = window.location.pathname === "/" ? import("../pages/HomePage.jsx") : null;
const HomePage = lazy(() => homeModule ?? import("../pages/HomePage.jsx"));
const AboutPage = lazy(() => import("../pages/AboutPage.jsx"));
const ContactPage = lazy(() => import("../pages/ContactPage.jsx"));
const PreviewPage = lazy(() => import("../pages/PreviewPage.jsx"));
const NotFoundPage = lazy(() => import("../pages/NotFoundPage.jsx"));
const NavbarV2 = lazy(() => import("@features/navbar/v2/NavbarV2.jsx").then((m) => ({ default: m.NavbarV2 })));
const FooterV2 = lazy(() => import("@features/footer/v2/FooterV2.jsx").then((m) => ({ default: m.FooterV2 })));
const FloatingPlayer = lazy(() => import("../shared/ui/FloatingPlayer/FloatingPlayer.jsx"));
const DeveloperExperience = lazy(() => import("@features/developer/pages/DeveloperExperience.jsx"));
const RecruiterExperience = lazy(() => import("@features/recruiter/pages/RecruiterExperience.jsx"));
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

/** Proje ve kaynak ayrıntıları kendi canonical etiketini yazar. */
const PageCanonical = () => {
  const { pathname } = useLocation();
  if (/^\/(projects|kaynaklar)\/./.test(pathname)) return null;
  return <link rel="canonical" href={`https://nuhdemir.me${pathname}`} />;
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
      <PageCanonical />
      <Suspense fallback={null}>{!isRoleHome && !isEditorial && <NavbarV2 />}</Suspense>
      <PageTransitionWrapper>
        <Suspense fallback={isHome ? null : <PageSkeleton />}>{isRoleHome ? <AppContent /> : <Outlet />}</Suspense>
      </PageTransitionWrapper>
      <Suspense fallback={null}>
        {!isRoleHome && !isHome && <FooterV2 />}
        {!isHome && <FloatingPlayer />}
      </Suspense>
      {!isRoleHome && <ScrollToTop />}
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
              element={<ProjectsPage />}
            />
            <Route
              path="projects/:slugOrId"
              element={<ProjectDetailsPage />}
            />
            <Route
              path="blog"
              element={<BlogListPage />}
            />
            <Route
              path="blog/:slug"
              element={<BlogDetailPage />}
            />
            <Route
              path="kaynaklar"
              element={<ResourcesPage />}
            />
            <Route
              path="kaynaklar/:slug"
              element={<ResourceDetailPage />}
            />
            <Route path="iletisim" element={<ContactPage />} />
            {/* Bülten double opt-in onay / çıkış (e-posta bağlantı hedefi) */}
            <Route
              path="bulten-onay"
              element={<NewsletterConfirmPage mode="confirm" />}
            />
            <Route
              path="bulten-cikis"
              element={<NewsletterConfirmPage mode="unsubscribe" />}
            />
            <Route path="onizleme/:token" element={<PreviewPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </SoundCloudProvider>
    </Router>
  );
};

export default App;
