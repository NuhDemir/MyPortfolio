import initAuthModule from "../auth/auth.module.js";
import { createAnalyticsService } from "./application/services/AnalyticsService.js";
import { createAnalyticsScheduler } from "./application/services/AnalyticsScheduler.js";
import { createAnalyticsRouter } from "./interfaces/http/routes/analytics.routes.js";

export const initAnalyticsModule = (dependencies = {}) => {
  const analyticsService = createAnalyticsService();
  const analyticsScheduler = createAnalyticsScheduler({ analyticsService });
  const authModule = dependencies.authModule ?? initAuthModule();
  const router = createAnalyticsRouter({
    analyticsService,
    analyticsScheduler,
    middleware: authModule.middleware,
  });

  return {
    router,
    services: {
      analyticsService,
      analyticsScheduler,
    },
  };
};

export default initAnalyticsModule;
