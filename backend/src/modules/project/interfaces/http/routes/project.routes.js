import ProjectModel from "../../../infrastructure/persistence/mongoose/ProjectModel.js";
import { publicCache, requireFresh } from "../../../../../shared/interfaces/http/middleware/freshness.middleware.js";
import express from "express";
import { validateRequest } from "../../../../../shared/interfaces/http/middleware/validation.middleware.js";
import { createActionGuard } from "../../../../../shared/interfaces/http/middleware/actionGuard.middleware.js";
import { createImageUpload } from "../../../../../shared/infrastructure/storage/imageUpload.js";
import createProjectController from "../controllers/project.controller.js";
import createProjectAdminController from "../controllers/projectAdmin.controller.js";
import { importProjectsSchema, likeProjectSchema, restoreProjectRevisionSchema } from "../validators/projectContent.schemas.js";
import {
  createProjectSchemaAny,
  updateProjectSchemaAny,
} from "../validators/project.schemas.js";

export const createProjectRouter = ({ middleware, ...dependencies }) => {
  const router = express.Router();
  const controller = createProjectController(dependencies);
  const adminController = createProjectAdminController(dependencies);
  const upload = createImageUpload("portfolio/projects");
  const admin = [middleware.protect, middleware.authorizeAdmin];
  const mongoId = (req, res, next) => (/^[0-9a-fA-F]{24}$/.test(req.params.id) ? next() : res.status(404).json({ message: "Proje bulunamadı." }));

  // ── Admin: stats, bulk, duplicate, CSV, media upload, JSON transfer, revisions (before "/:id")
  router.get("/admin/stats", ...admin, adminController.stats);
  router.get("/admin/export/csv", ...admin, adminController.exportCsv);
  router.post("/admin/media", ...admin, upload.single("image"), adminController.uploadMedia);
  router.post("/admin/bulk", ...admin, adminController.bulkAction);
  router.post("/admin/:id/duplicate", ...admin, mongoId, adminController.duplicate);
  router.get("/admin/export", ...admin, adminController.exportAll);
  router.get("/admin/export/:idOrSlug", ...admin, adminController.exportOne);
  router.get("/admin/template", ...admin, adminController.template);
  router.post("/admin/import", ...admin, validateRequest(importProjectsSchema), adminController.importJson);
  router.get("/admin/revisions", ...admin, adminController.listRevisions);
  router.get("/admin/revisions/:id", ...admin, adminController.getRevision);
  router.post("/admin/revisions/:id/restore", ...admin, validateRequest(restoreProjectRevisionSchema), adminController.restoreRevision);
  router.post("/admin/migrate", ...admin, adminController.migrate);

  // ── Public ──────────────────────────────────────────────────────────────
  router.get("/", middleware.optionalAuth, publicCache(), controller.list);
  // View: increment-only → limit + kısa dedupe; Like: toggle (delta ±1) → yalnız limit
  router.post(
    "/:id/view",
    mongoId,
    ...createActionGuard({ windowMs: 10 * 60 * 1000, max: 120, dedupeWindowMs: 60 * 1000 }),
    controller.view,
  );
  router.post(
    "/:id/like",
    mongoId,
    validateRequest(likeProjectSchema),
    ...createActionGuard({ windowMs: 60 * 60 * 1000, max: 20 }),
    controller.like,
  );
  router.get(
    "/export/json",
    middleware.protect,
    middleware.authorizeAdmin,
    controller.exportJson,
  );
  router.get("/:id", middleware.optionalAuth, publicCache(), controller.get);

  router.post(
    "/",
    middleware.protect,
    middleware.authorizeAdmin,
    upload.single("image"),
    validateRequest(createProjectSchemaAny),
    controller.create,
  );

  router.put(
    "/:id",
    middleware.protect,
    middleware.authorizeAdmin,
    requireFresh(ProjectModel),
    upload.single("image"),
    validateRequest(updateProjectSchemaAny),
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

export default createProjectRouter;
