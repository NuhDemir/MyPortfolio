import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { Suspense, useCallback, useEffect, useState } from "react";
import { QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { useTheme } from "@core";
import "@shared/editorial/editorial.css";
import AdminNavbar from "./AdminNavbar.jsx";
import AdminBottomNav from "./AdminBottomNav.jsx";
import AdminCommandPalette from "./AdminCommandPalette.jsx";
import NotificationDrawer from "./common/NotificationDrawer.jsx";
import PanelBoundary from "./common/PanelBoundary.jsx";
import ShortcutHelp from "./common/ShortcutHelp.jsx";
import SudoDialog from "./common/SudoDialog.jsx";
import { Skeleton, useOps } from "./common/QueryPanel.jsx";
import { onRemoteLogout } from "@core/auth/authChannel.js";
import { clearStoredUser } from "@core/auth/authStorage.js";
import { useOpsStream } from "../hooks/useOpsStream.js";
import { installLeaveGuard } from "../utils/dirtyState.js";
import { submitActiveForm } from "../utils/formBus.js";
import { queryClient } from "../utils/queryClient.js";
import { getCurrentUser, logout } from "../services/authService.js";
import { commentService } from "../services/commentService.js";
import { adminPath } from "../../../core/routing/adminPaths.js";
import { addAdminToastListener } from "../utils/adminToast.js";
import "../styles/layout.css";

const isEditable = (target) => /^(INPUT|TEXTAREA|SELECT)$/.test(target?.tagName) || target?.isContentEditable;

const AdminShell = () => {
  const location = useLocation();
  const client = useQueryClient();
  const isDemo = getCurrentUser()?.role === "viewer";
  const [helpOpen, setHelpOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const notifications = useOps("notifications", undefined, { enabled: !isDemo });
  const metrics = useOpsStream(!isDemo, ({ type, payload }) => {
    if (type === "job.progress") return;
    if (type.startsWith("job.")) client.invalidateQueries({ queryKey: ["ops", "jobs"] });
    if (type === "message.created") client.invalidateQueries({ queryKey: ["ops", "messages"] });
    if (type === "notification.created") {
      client.invalidateQueries({ queryKey: ["ops", "notifications"] });
      if (localStorage.getItem("admin-notify-browser") === "true" && window.Notification?.permission === "granted") new Notification(payload.title);
    }
  });
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [toast, setToast] = useState(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [pendingComments, setPendingComments] = useState(0);

  useEffect(() => {
    let alive = true;
    commentService
      .getStats()
      .then((res) => {
        if (alive) setPendingComments(Number(res?.data?.pending) || 0);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    let timeoutId;

    const unsubscribe = addAdminToastListener((detail) => {
      const nextToast = {
        id: Date.now(),
        message: detail?.message || "",
        type: detail?.type || "info",
        durationMs: detail?.durationMs ?? 2600,
      };

      setToast(nextToast);

      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(() => setToast(null), nextToast.durationMs);
    });

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      unsubscribe?.();
    };
  }, []);

  const handleLogout = useCallback(() => {
    setPaletteOpen(false);
    logout();
    navigate(adminPath("login"));
  }, [navigate]);

  useEffect(() => installLeaveGuard(), []);
  useEffect(() => onRemoteLogout(() => {
    clearStoredUser();
    window.location.href = adminPath("login");
  }), []);
  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        submitActiveForm();
      } else if (event.key === "?" && !isEditable(event.target)) setHelpOpen(true);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const openPalette = useCallback(() => setPaletteOpen(true), []);

  return (
    <div className={`admin-layout adm-tone-${theme}`}>
      {/* Quiet editorial paper + blueprint grid ambience matching the homepage */}
      <div className="adm-amb" aria-hidden="true">
        <div className="adm-amb__paper" />
        <div className="adm-amb__grid" />
        <div className="adm-amb__grain" />
      </div>

      <AdminNavbar
        onOpenPalette={openPalette}
        paletteOpen={paletteOpen}
        pendingComments={pendingComments}
        unread={notifications.data?.unread ?? 0}
        onOpenNotifications={() => setDrawerOpen(true)}
        onOpenHelp={() => setHelpOpen(true)}
      />

      <main className="admin-content-area" id="admin-main">
        {isDemo && <p className="ops-recovery" role="status">Demo görünümü: değişiklik yapılamaz, kişisel veriler gizlenir.</p>}
        <PanelBoundary label="Bu sayfa" resetKey={location.pathname}>
          <Suspense fallback={<Skeleton rows={6} />}>
            <Outlet />
          </Suspense>
        </PanelBoundary>
      </main>
      <footer className="ops-version">Panel sürümü {import.meta.env.VITE_COMMIT || "yerel"} · {import.meta.env.VITE_BUILT_AT || "geliştirme"}</footer>

      <AdminBottomNav
        onOpenPalette={openPalette}
        pendingComments={pendingComments}
      />

      <AdminCommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        theme={theme}
        onToggleTheme={toggleTheme}
        onLogout={handleLogout}
        onOpenHelp={() => setHelpOpen(true)}
        pendingComments={pendingComments}
      />

      <SudoDialog />
      <ShortcutHelp open={helpOpen} onClose={() => setHelpOpen(false)} />
      <NotificationDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} query={notifications} metrics={metrics} />

      {toast && (
        <div
          className={`admin-toast admin-toast--${toast.type}`}
          role={toast.type === "error" ? "alert" : "status"}
        >
          <span className="admin-toast__message">{toast.message}</span>
          <button
            type="button"
            className="admin-toast__close"
            aria-label="Bildirimi kapat"
            onClick={() => setToast(null)}
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
};

const AdminLayout = () => (
  <QueryClientProvider client={queryClient}>
    <AdminShell />
  </QueryClientProvider>
);

export default AdminLayout;
