import initAuthModule from "../auth/auth.module.js";
import { createBlogService } from "./application/services/BlogService.js";
import { createBlogTransferService } from "./application/services/BlogTransferService.js";
import { createBlogAnalyticsService } from "./application/services/BlogAnalyticsService.js";
import { MongooseBlogRepository } from "./infrastructure/persistence/mongoose/MongooseBlogRepository.js";
import { createBlogRouter } from "./interfaces/http/routes/blog.routes.js";

export const initBlogModule = (dependencies = {}) => {
  const blogRepository = new MongooseBlogRepository();
  const blogService = createBlogService({ blogRepository });
  const blogTransferService = createBlogTransferService({
    blogRepository,
    blogService,
  });
  const blogAnalyticsService = createBlogAnalyticsService({
    blogRepository,
    blogService,
    blogTransferService,
  });

  const authModule = dependencies.authModule ?? initAuthModule();

  const router = createBlogRouter({
    blogRepository,
    blogService,
    blogTransferService,
    blogAnalyticsService,
    middleware: authModule.middleware,
  });

  return {
    router,
    services: {
      blogService,
      blogTransferService,
      blogAnalyticsService,
    },
    repositories: {
      blogRepository,
    },
    dependencies: {
      authModule,
    },
  };
};

export default initBlogModule;
