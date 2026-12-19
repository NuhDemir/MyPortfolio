import express from "express";
import { validateRequest } from "../../../../../shared/interfaces/http/middleware/validation.middleware.js";
import createAboutController from "../controllers/about.controller.js";
import { importAboutSchema, restoreRevisionSchema, updateAboutSchema } from "../validators/about.schemas.js";

export const createAboutRouter = ({ middleware, ...dependencies }) => {
  const router = express.Router();
  const controller = createAboutController(dependencies);
  const admin = [middleware.protect, middleware.authorizeAdmin];

  router.get("/", controller.getPublic);

  router.get("/admin/content", ...admin, controller.getAdmin);
  router.put("/admin/content", ...admin, validateRequest(updateAboutSchema), controller.update);

  router.get("/admin/export", ...admin, controller.exportJson);
  router.get("/admin/template", ...admin, controller.template);
  router.post("/admin/import", ...admin, validateRequest(importAboutSchema), controller.importJson);

  router.get("/admin/revisions", ...admin, controller.listRevisions);
  router.get("/admin/revisions/:id", ...admin, controller.getRevision);
  router.post("/admin/revisions/:id/restore", ...admin, validateRequest(restoreRevisionSchema), controller.restoreRevision);

  return router;
};

export default createAboutRouter;
