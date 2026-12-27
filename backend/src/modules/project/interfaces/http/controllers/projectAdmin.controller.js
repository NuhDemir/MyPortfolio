import { enqueueJob } from "../../../../ops/services/jobs.service.js";
import { inTransaction } from "../../../../../shared/infrastructure/database/transaction.js";
import asyncHandler from "express-async-handler";
import {
  exportProjectUseCase,
  exportProjectsUseCase,
  getProjectRevisionUseCase,
  getProjectTemplateUseCase,
  importProjectsUseCase,
  listProjectRevisionsUseCase,
  migrateProjectsUseCase,
  restoreProjectRevisionUseCase,
} from "../../../application/use-cases/projectTransfer.use-cases.js";
import { ProjectError } from "../../../application/services/ProjectTransferService.js";

/** Domain errors become JSON responses with their own status and details. */
export const handle = (fn) =>
  asyncHandler(async (req, res, next) => {
    try {
      await fn(req, res, next);
    } catch (error) {
      if (error instanceof ProjectError) {
        res.status(error.status).json({ message: error.message, ...(error.details || {}) });
        return;
      }
      throw error;
    }
  });

const stamp = () => new Date().toISOString().slice(0, 10);
const listParam = (v) => String(v ?? "").split(",").map((s) => s.trim()).filter(Boolean);

export const createProjectAdminController = (dependencies) => {
  const actor = (req) => ({ ...dependencies, actorId: req.user?.id ?? req.user?._id?.toString?.() });
  const attach = (req, res, name) => {
    if (req.query.download !== "0") res.set("Content-Disposition", `attachment; filename="${name}"`);
    res.set("Cache-Control", "no-store");
  };

  const exportAll = handle(async (req, res) => {
    const data = await exportProjectsUseCase({ ids: listParam(req.query.ids) }, dependencies);
    attach(req, res, `projeler-${stamp()}.json`);
    res.json(data);
  });

  const exportOne = handle(async (req, res) => {
    const data = await exportProjectUseCase({ idOrSlug: req.params.idOrSlug }, dependencies);
    attach(req, res, `proje-${data.items[0]?.slug ?? "x"}-${stamp()}.json`);
    res.json(data);
  });

  const template = handle(async (_req, res) => res.json(await getProjectTemplateUseCase({}, dependencies)));

  const importJson = handle(async (req, res) => {
    // Büyük aktarımlar istek zaman aşımına takılmasın: istemci isterse kuyruğa alınır
    if (req.get("prefer") === "respond-async" && !req.body?.dryRun) {
      res.status(202).json({ job: await enqueueJob("import-project", req.body, String(req.user?.id ?? "")) });
      return;
    }
    const result = await importProjectsUseCase(req.body, actor(req));
    const wrote = !result.dryRun && (result.summary.create + result.summary.update) > 0;
    res.status(wrote ? 201 : 200).json(result);
  });

  const listRevisions = handle(async (req, res) => {
    res.json(await listProjectRevisionsUseCase({ projectId: req.query.projectId, slug: req.query.slug, limit: req.query.limit }, dependencies));
  });

  const getRevision = handle(async (req, res) => res.json(await getProjectRevisionUseCase({ id: req.params.id }, dependencies)));

  const restoreRevision = handle(async (req, res) => {
    res.json(await inTransaction(() => restoreProjectRevisionUseCase({ id: req.params.id, note: req.body?.note }, actor(req))));
  });

  const migrate = handle(async (req, res) => {
    res.json(await migrateProjectsUseCase({ dryRun: req.body?.dryRun !== false }, actor(req)));
  });

  const stats = handle(async (_req, res) => {
    const data = await dependencies.projectAnalyticsService.getStats();
    res.set("Cache-Control", "no-store");
    res.json(data);
  });

  const bulkAction = handle(async (req, res) => {
    const { ids, action, value } = req.body || {};
    const result = await dependencies.projectAnalyticsService.bulkAction({ ids, action, value });
    res.json(result);
  });

  const duplicate = handle(async (req, res) => {
    const cloned = await dependencies.projectAnalyticsService.duplicateProject(req.params.id);
    if (!cloned) {
      res.status(404).json({ message: "Kopyalanacak proje bulunamadı." });
      return;
    }
    res.status(201).json(cloned);
  });

  const exportCsv = handle(async (_req, res) => {
    const { csv } = await dependencies.projectAnalyticsService.exportCsv();
    res.set("Content-Type", "text/csv; charset=utf-8");
    res.set("Content-Disposition", `attachment; filename="projeler-${stamp()}.csv"`);
    res.set("Cache-Control", "no-store");
    res.send(csv);
  });

  const uploadMedia = handle(async (req, res) => {
    if (!req.file?.path) {
      res.status(400).json({ message: "Yüklenecek görsel dosyası bulunamadı." });
      return;
    }
    res.status(201).json({
      url: req.file.path,
      publicId: req.file.filename || "",
      originalName: req.file.originalname || "",
      mimeType: req.file.mimetype || "",
      size: req.file.size || 0,
    });
  });

  return {
    exportAll, exportOne, template, importJson,
    listRevisions, getRevision, restoreRevision, migrate,
    stats, bulkAction, duplicate, exportCsv, uploadMedia,
  };
};

export default createProjectAdminController;
