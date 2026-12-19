/**
 * Single source of truth for the admin panel's URL. Change it here and every
 * link, guard and redirect follows. Legacy prefixes redirect to it.
 */
export const ADMIN_BASE = "/admin";
export const LEGACY_ADMIN_BASES = ["/dmr217cms"];
export const adminPath = (path = "") => `${ADMIN_BASE}/${String(path).replace(/^\/+/, "")}`;
export const isAdminPath = (pathname = "") => pathname === ADMIN_BASE || pathname.startsWith(`${ADMIN_BASE}/`);
