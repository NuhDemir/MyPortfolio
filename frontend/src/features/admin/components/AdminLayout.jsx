import { Outlet, useNavigate } from "react-router-dom";
import { useCallback, useEffect, useState } from "react";
import { useTheme } from "@core";
import "@shared/editorial/editorial.css";
import AdminNavbar from "./AdminNavbar.jsx";
import AdminBottomNav from "./AdminBottomNav.jsx";
import AdminCommandPalette from "./AdminCommandPalette.jsx";
import { logout } from "../services/authService.js";
import { commentService } from "../services/commentService.js";
import { adminPath } from "../../../core/routing/adminPaths.js";
import { addAdminToastListener } from "../utils/adminToast.js";
import "../styles/layout.css";

const AdminLayout = () => {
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
      />

      <main className="admin-content-area">
        <Outlet />
      </main>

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
        pendingComments={pendingComments}
      />

      {toast && (
        <div
          className={`admin-toast admin-toast--${toast.type}`}
          role="status"
          aria-live="polite"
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

export default AdminLayout;
