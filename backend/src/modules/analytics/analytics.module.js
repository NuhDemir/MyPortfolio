import initAuthModule from "../auth/auth.module.js";
import { createAnalyticsService } from "./application/services/AnalyticsService.js";
import { createAnalyticsRouter } from "./interfaces/http/routes/analytics.routes.js";

export const initAnalyticsModule = (dependencies = {}) => {
  const analyticsService = createAnalyticsService();
  const authModule = dependencies.authModule ?? initAuthModule();
  const router = createAnalyticsRouter({
    analyticsService,
    middleware: authModule.middleware,
  });

  return {
    router,
    services: {
      analyticsService,
    },
  };
};

export default initAnalyticsModule;
