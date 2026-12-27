import { setRateLimitListener } from "../../shared/interfaces/http/rateLimiter.js";
import { createOpsRouter } from "./routes/ops.routes.js";
import { createSiteRouter } from "./routes/site.routes.js";
import { runCampaign } from "./services/audience.service.js";
import { recoverJobs, registerJob } from "./services/jobs.service.js";
import { findOrphans } from "./services/media.service.js";
import { startNotifier } from "./services/notifier.js";
import { recordRateLimit, startAlertEngine, startSlowQueryMonitor, startSpikeMonitor } from "./services/observability.service.js";
import { buildOpenApi } from "./services/openapi.service.js";
import { refreshSettings } from "./services/settings.service.js";

export const initOpsModule = ({ authModule, blogModule, projectModule, resourceModule, analyticsModule, getMounts }) => {
  registerJob("check-links", ({ ids }, { report }) => resourceModule.services.resourceAnalyticsService.checkLinks({ ids, report }));
  registerJob("media-orphans", (_payload, { report }) => findOrphans(report));
  registerJob("newsletter-send", (payload, context) => runCampaign(payload, context));
  registerJob("import-blog", (payload, { actorId }) => blogModule.services.blogTransferService.importBlogs(payload, { actorId }));
  registerJob("import-resource", (payload, { actorId }) => resourceModule.services.resourceTransferService.importResources(payload, { actorId }));
  registerJob("import-project", (payload, { actorId }) => projectModule.services.projectTransferService.importProjects(payload, { editorId: actorId }));
  setRateLimitListener(recordRateLimit);

  let openApi = null;
  return {
    siteRouter: createSiteRouter(),
    router: createOpsRouter({
      middleware: authModule.middleware,
      userRepository: authModule.repositories.userRepository,
      scheduler: analyticsModule.services.analyticsScheduler,
      getOpenApi: () => (openApi ??= buildOpenApi(getMounts())),
    }),
    /** Veritabanı bağlandıktan sonra bir kez çağrılır. */
    start: async () => {
      await refreshSettings(true);
      startNotifier();
      startSlowQueryMonitor();
      startSpikeMonitor();
      startAlertEngine();
      await recoverJobs();
    },
  };
};

export default initOpsModule;
