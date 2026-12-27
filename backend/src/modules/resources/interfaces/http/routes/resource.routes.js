import ResourceModel from "../../../infrastructure/persistence/mongoose/ResourceModel.js";
import { publicCache, requireFresh } from "../../../../../shared/interfaces/http/middleware/freshness.middleware.js";
import express from "express";
import { validateRequest } from "../../../../../shared/interfaces/http/middleware/validation.middleware.js";
import { createActionGuard } from "../../../../../shared/interfaces/http/middleware/actionGuard.middleware.js";
import { createImageUpload } from "../../../../../shared/infrastructure/storage/imageUpload.js";
import createResourceController from "../controllers/resource.controller.js";
import createResourceAdminController from "../controllers/resourceAdmin.controller.js";
import {
  createResourceSchema,
  updateResourceSchema,
} from "../validators/resource.schemas.js";

export const createResourceRouter = ({ middleware, ...dependencies }) => {
  const router = express.Router();
  const controller = createResourceController(dependencies);
  const adminController = createResourceAdminController(dependencies);
  const upload = createImageUpload("portfolio/resources");
  const admin = [middleware.protect, middleware.authorizeAdmin];

  // ── Admin: list all, analytics, ops, JSON transfer, revisions (must stay before "/:slug") ──
  router.get("/admin/list", ...admin, adminController.listAll);
  router.get("/admin/stats", ...admin, adminController.stats);
  router.get("/admin/export/csv", ...admin, adminController.exportCsv);
  router.get("/admin/export", ...admin, adminController.exportAll);
  router.get("/admin/export/:idOrSlug", ...admin, adminController.exportOne);
  router.get("/admin/template", ...admin, adminController.template);
  router.post("/admin/import", ...admin, adminController.importJson);
  router.post("/admin/bulk", ...admin, adminController.bulkAction);
  router.post("/admin/check-links", ...admin, adminController.checkLinks);
  router.post("/admin/fetch-metadata", ...admin, adminController.fetchMetadata);
  router.post("/admin/:id/duplicate", ...admin, adminController.duplicate);
  router.get("/admin/revisions", ...admin, adminController.listRevisions);
  router.get("/admin/revisions/:id", ...admin, adminController.getRevision);
  router.post("/admin/revisions/:id/restore", ...admin, adminController.restoreRevision);

  // ── Public ──────────────────────────────────────────────────────────────────
  router.get("/", publicCache(), controller.list);
  // View: increment-only → limit + kısa dedupe; Upvote/Click: toggle veya serbest tekrar → yalnız limit
  router.post(
    "/:id/view",
    ...createActionGuard({ windowMs: 10 * 60 * 1000, max: 120, dedupeWindowMs: 60 * 1000 }),
    controller.trackView,
  );
  router.post(
    "/:id/upvote",
    ...createActionGuard({ windowMs: 60 * 60 * 1000, max: 30 }),
    controller.toggleUpvote,
  );
  router.post(
    "/:id/click",
    ...createActionGuard({ windowMs: 60 * 60 * 1000, max: 60 }),
    controller.trackClick,
  );
  router.get("/:slug", publicCache(), controller.get);

  router.post(
    "/",
    middleware.protect,
    middleware.authorizeAdmin,
    upload.single("coverImage"),
    validateRequest(createResourceSchema),
    controller.create,
  );

  router.put(
    "/:id",
    middleware.protect,
    middleware.authorizeAdmin,
    requireFresh(ResourceModel),
    upload.single("coverImage"),
    validateRequest(updateResourceSchema),
    controller.update,
  );

  router.delete(
    "/:id",
    middleware.protect,
    middleware.authorizeAdmin,
    controller.remove,
  );

  return router;
};

export default createResourceRouter;
