import initAuthModule from "../../modules/auth/auth.module.js";
import initBlogModule from "../../modules/blog/blog.module.js";
import initProjectModule from "../../modules/project/project.module.js";
import initCommentModule from "../../modules/comment/comment.module.js";
import initAboutModule from "../../modules/about/about.module.js";
import initResourceModule from "../../modules/resources/resources.module.js";
import initNewsletterModule from "../../modules/newsletter/newsletter.module.js";
import initAnalyticsModule from "../../modules/analytics/analytics.module.js";
import initOpsModule from "../../modules/ops/ops.module.js";
import { readiness, VERSION } from "../../modules/ops/services/observability.service.js";
import { createAdminDashboardRouter } from "./routes/admin-dashboard.routes.js";

const modules = {};

export const registerRoutes = (app) => {
  const auth = initAuthModule();
  const shared = { authModule: auth };
  Object.assign(modules, {
    auth,
    blog: initBlogModule(shared),
    project: initProjectModule(shared),
    comment: initCommentModule(shared),
    about: initAboutModule(shared),
    resource: initResourceModule(shared),
    newsletter: initNewsletterModule(),
    analytics: initAnalyticsModule(shared),
  });

  const mounts = [];
  modules.ops = initOpsModule({
    authModule: auth,
    blogModule: modules.blog,
    projectModule: modules.project,
    resourceModule: modules.resource,
    analyticsModule: modules.analytics,
    getMounts: () => mounts,
  });
  mounts.push(
    { prefix: "/auth", router: auth.router },
    { prefix: "/blog", router: modules.blog.router },
    { prefix: "/projects", router: modules.project.router },
    { prefix: "/comments", router: modules.comment.router },
    { prefix: "/about", router: modules.about.router },
    { prefix: "/resources", router: modules.resource.router },
    { prefix: "/newsletter", router: modules.newsletter.router },
    { prefix: "/analytics", router: modules.analytics.router },
    { prefix: "/admin/dashboard", router: createAdminDashboardRouter({ middleware: auth.middleware }) },
    { prefix: "/site", router: modules.ops.siteRouter },
    { prefix: "/ops", router: modules.ops.router },
  );

  // live: süreç ayakta mı (yeniden başlatma kararı) · ready: trafik alabilir mi (veritabanı)
  const live = (_req, res) => res.json({ status: "ok", uptime: Math.round(process.uptime()), version: VERSION.commit });
  app.get("/api/health", live);
  app.get("/api/health/live", live);
  app.get("/api/health/ready", async (_req, res) => {
    const { ready } = await readiness();
    res.status(ready ? 200 : 503).json({ status: ready ? "ready" : "unavailable" });
  });

  for (const { prefix, router } of mounts) app.use(`/api${prefix}`, router);
};

export const getModules = () => modules;

export default registerRoutes;
