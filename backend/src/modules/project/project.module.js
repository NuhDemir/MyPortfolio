import initAuthModule from "../auth/auth.module.js";
import { createProjectService } from "./application/services/ProjectService.js";
import { createProjectTransferService } from "./application/services/ProjectTransferService.js";
import { createProjectAnalyticsService } from "./application/services/ProjectAnalyticsService.js";
import { validateProjectContent } from "./interfaces/http/validators/project.schemas.js";
import { MongooseProjectRepository } from "./infrastructure/persistence/mongoose/MongooseProjectRepository.js";
import { createProjectRouter } from "./interfaces/http/routes/project.routes.js";

export const initProjectModule = (dependencies = {}) => {
  const projectRepository = new MongooseProjectRepository();
  const projectService = createProjectService({ projectRepository });
  const projectTransferService = createProjectTransferService({
    projectRepository,
    validateContent: validateProjectContent,
  });
  const projectAnalyticsService = createProjectAnalyticsService({ projectRepository });

  const authModule = dependencies.authModule ?? initAuthModule();

  const router = createProjectRouter({
    projectService,
    projectTransferService,
    projectAnalyticsService,
    middleware: authModule.middleware,
  });

  return {
    router,
    services: {
      projectService,
      projectTransferService,
      projectAnalyticsService,
    },
    repositories: {
      projectRepository,
    },
    dependencies: {
      authModule,
    },
  };
};

export default initProjectModule;
