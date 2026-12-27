import BlogModel from "../../../infrastructure/persistence/mongoose/BlogModel.js";
import { publicCache, requireFresh } from "../../../../../shared/interfaces/http/middleware/freshness.middleware.js";
import express from "express";
import { validateRequest } from "../../../../../shared/interfaces/http/middleware/validation.middleware.js";
import { createActionGuard } from "../../../../../shared/interfaces/http/middleware/actionGuard.middleware.js";
import { createImageUpload } from "../../../../../shared/infrastructure/storage/imageUpload.js";
import createBlogController from "../controllers/blog.controller.js";
import createBlogAdminController from "../controllers/blogAdmin.controller.js";
import {
  createBlogSchema,
  updateBlogSchema,
} from "../validators/blog.schemas.js";

export const createBlogRouter = ({ middleware, ...dependencies }) => {
  const router = express.Router();
  const controller = createBlogController(dependencies);
  const adminController = createBlogAdminController(dependencies);
  const upload = createImageUpload("portfolio");
  const admin = [middleware.protect, middleware.authorizeAdmin];

  // ── Admin: analytics, bulk ops, CSV, JSON transfer & revisions (must stay before "/:slug") ──
  router.get("/admin/stats", ...admin, adminController.stats);
  router.get("/admin/export/csv", ...admin, adminController.exportCsv);
  router.post("/admin/media", ...admin, upload.single("image"), adminController.uploadMedia);
  router.get("/admin/export", ...admin, adminController.exportAll);
  router.get("/admin/export/:idOrSlug", ...admin, adminController.exportOne);
  router.get("/admin/template", ...admin, adminController.template);
  router.post("/admin/import", ...admin, adminController.importJson);
  router.post("/admin/bulk", ...admin, adminController.bulkAction);
  router.post("/admin/:id/duplicate", ...admin, adminController.duplicate);
  router.get("/admin/revisions", ...admin, adminController.listRevisions);
  router.get("/admin/revisions/:id", ...admin, adminController.getRevision);
  router.post("/admin/revisions/:id/restore", ...admin, adminController.restoreRevision);

  // ── Public & CRUD ────────────────────────────────────────────────────────
  router.get("/", middleware.optionalAuth, publicCache(), controller.list);
  router.get(
    "/export/json",
    middleware.protect,
    middleware.authorizeAdmin,
    controller.exportJson,
  );
  router.get("/:slug", middleware.optionalAuth, publicCache(), controller.get);

  router.post(
    "/",
    middleware.protect,
    middleware.authorizeAdmin,
    upload.single("thumbnail"),
    validateRequest(createBlogSchema),
    controller.create,
  );

  router.put(
    "/:id",
    middleware.protect,
    middleware.authorizeAdmin,
    requireFresh(BlogModel),
    upload.single("thumbnail"),
    validateRequest(updateBlogSchema),
    controller.update,
  );

  router.delete(
    "/:id",
    middleware.protect,
    middleware.authorizeAdmin,
    controller.remove,
  );

  // Like: increment-only sayaç → IP bazlı limit + kaynak bazlı tekilleştirme
  router.post(
    "/:id/like",
    ...createActionGuard({ windowMs: 60 * 60 * 1000, max: 20, dedupeWindowMs: 60 * 60 * 1000 }),
    controller.like,
  );

  return router;
};

export default createBlogRouter;
