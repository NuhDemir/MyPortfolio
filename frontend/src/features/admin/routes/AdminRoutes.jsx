import { lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { ProtectedRoute } from "@core";
import AdminLayout from "../components/AdminLayout.jsx";
import AdminLoginPage from "../pages/AdminLoginPage.jsx";
import { adminPath } from "../../../core/routing/adminPaths.js";

const AdminDashboardPage = lazy(() =>
  import("../pages/AdminDashboardPage.jsx")
);
const AdminProjectManagementPage = lazy(() =>
  import("../pages/AdminProjectManagementPage.jsx")
);
const AdminBlogManagementPage = lazy(() =>
  import("../pages/AdminBlogManagementPage.jsx")
);
const AdminCommentManagementPage = lazy(() =>
  import("../pages/AdminCommentManagementPage.jsx")
);
const AdminAboutManagementPage = lazy(() =>
  import("../pages/AdminAboutManagementPage.jsx")
);
const AdminResourceManagementPage = lazy(() =>
  import("../pages/AdminResourceManagementPage.jsx")
);
const AdminAnalyticsPage = lazy(() =>
  import("../pages/AdminAnalyticsPage.jsx")
);
const AdminSecurityPage = lazy(() =>
  import("../pages/AdminSecurityPage.jsx")
);

const MessagesPage = lazy(() => import("../pages/ops/MessagesPage.jsx"));
const NewsletterPage = lazy(() => import("../pages/ops/NewsletterPage.jsx"));
const MediaPage = lazy(() => import("../pages/ops/MediaPage.jsx"));
const ContentToolsPage = lazy(() => import("../pages/ops/ContentToolsPage.jsx"));
const CatalogPage = lazy(() => import("../pages/ops/CatalogPage.jsx"));
const SystemPage = lazy(() => import("../pages/ops/SystemPage.jsx"));

const AdminRoutes = () => (
  <Routes>
    <Route index element={<Navigate to="login" replace />} />
    <Route path="login" element={<AdminLoginPage />} />
    <Route
      element={
        <ProtectedRoute allowedRoles={["admin", "viewer"]} redirectTo={adminPath("login")} />
      }
    >
      <Route element={<AdminLayout />}>
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<AdminDashboardPage />} />
        <Route path="analytics" element={<AdminAnalyticsPage />} />
        <Route path="projects" element={<AdminProjectManagementPage />} />
        <Route path="blog" element={<AdminBlogManagementPage />} />
        <Route path="comments" element={<AdminCommentManagementPage />} />
        <Route path="about" element={<AdminAboutManagementPage />} />
        <Route path="resources" element={<AdminResourceManagementPage />} />
        <Route path="security" element={<AdminSecurityPage />} />
        <Route path="messages" element={<MessagesPage />} />
        <Route path="newsletter" element={<NewsletterPage />} />
        <Route path="media" element={<MediaPage />} />
        <Route path="tools" element={<ContentToolsPage />} />
        <Route path="catalog" element={<CatalogPage />} />
        <Route path="ops" element={<SystemPage />} />
        <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
      </Route>
    </Route>
  </Routes>
);

export default AdminRoutes;
