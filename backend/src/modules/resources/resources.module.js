import initAuthModule from "../auth/auth.module.js";
import { createResourceService } from "./application/services/ResourceService.js";
import { createResourceTransferService } from "./application/services/ResourceTransferService.js";
import { createResourceAnalyticsService } from "./application/services/ResourceAnalyticsService.js";
import { MongooseResourceRepository } from "./infrastructure/persistence/mongoose/MongooseResourceRepository.js";
import { createResourceRouter } from "./interfaces/http/routes/resource.routes.js";

export const initResourceModule = (dependencies = {}) => {
  const resourceRepository = new MongooseResourceRepository();
  const resourceService = createResourceService({ resourceRepository });
  const resourceTransferService = createResourceTransferService({
    resourceRepository,
    resourceService,
  });
  const resourceAnalyticsService = createResourceAnalyticsService({
    resourceRepository,
    resourceService,
    resourceTransferService,
  });

  const authModule = dependencies.authModule ?? initAuthModule();

  const router = createResourceRouter({
    resourceRepository,
    resourceService,
    resourceTransferService,
    resourceAnalyticsService,
    middleware: authModule.middleware,
  });

  return {
    router,
    services: {
      resourceService,
      resourceTransferService,
      resourceAnalyticsService,
    },
    repositories: {
      resourceRepository,
    },
    dependencies: {
      authModule,
    },
  };
};

export default initResourceModule;
