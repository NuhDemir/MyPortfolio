import { enqueueJob } from "../../../../ops/services/jobs.service.js";
import { inTransaction } from "../../../../../shared/infrastructure/database/transaction.js";
import asyncHandler from "express-async-handler";
import { ResourceTransferError } from "../../../application/services/ResourceTransferService.js";

const handle = (fn) =>
  asyncHandler(async (req, res, next) => {
    try {
      await fn(req, res, next);
    } catch (error) {
      if (error instanceof ResourceTransferError) {
        res.status(error.status).json({ message: error.message, ...(error.details || {}) });
        return;
      }
      throw error;
    }
  });

const stamp = () => new Date().toISOString().slice(0, 10);
const listParam = (v) =>
  String(v ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

export const createResourceAdminController = ({
  resourceService,
  resourceTransferService,
  resourceAnalyticsService,
}) => {
  const actorId = (req) => req.user?.id ?? req.user?._id?.toString?.() ?? null;
  const attach = (req, res, name) => {
    if (req.query.download !== "0") {
      res.set("Content-Disposition", `attachment; filename="${name}"`);
    }
    res.set("Cache-Control", "no-store");
  };

  const listAll = handle(async (req, res) => {
    const resources = await resourceService.listResources({
      isAdmin: true,
      filters: req.query,
    });
    res.json(resources);
  });

  const exportAll = handle(async (req, res) => {
    const data = await resourceTransferService.exportAll({ ids: listParam(req.query.ids) });
    attach(req, res, `kaynaklar-${stamp()}.json`);
    res.json(data);
  });

  const exportOne = handle(async (req, res) => {
    const data = await resourceTransferService.exportOne(req.params.idOrSlug);
    attach(req, res, `kaynak-${data.items[0]?.slug ?? "x"}-${stamp()}.json`);
    res.json(data);
  });

  const template = handle(async (_req, res) => {
    res.json(resourceTransferService.getTemplate());
  });

  const importJson = handle(async (req, res) => {
    // Büyük aktarımlar istek zaman aşımına takılmasın: istemci isterse kuyruğa alınır
    if (req.get("prefer") === "respond-async" && !req.body?.dryRun) {
      res.status(202).json({ job: await enqueueJob("import-resource", req.body, String(req.user?.id ?? "")) });
      return;
    }
    const result = await resourceTransferService.importResources(req.body, {
      actorId: actorId(req),
    });
    const wrote = !result.dryRun && (result.summary.create + result.summary.update) > 0;
    res.status(wrote ? 201 : 200).json(result);
  });

  const listRevisions = handle(async (req, res) => {
    const revisions = await resourceTransferService.listRevisions({
      resourceId: req.query.resourceId,
      slug: req.query.slug,
      limit: req.query.limit,
    });
    res.json(revisions);
  });

  const getRevision = handle(async (req, res) => {
    res.json(await resourceTransferService.getRevision(req.params.id));
  });

  const restoreRevision = handle(async (req, res) => {
    res.json(
      await inTransaction(() => resourceTransferService.restoreRevision(req.params.id, {
        actorId: actorId(req),
        note: req.body?.note,
      })),
    );
  });

  const stats = handle(async (_req, res) => {
    res.json(await resourceAnalyticsService.getStats());
  });

  const bulkAction = handle(async (req, res) => {
    const result = await resourceAnalyticsService.bulkAction(req.body, {
      actorId: actorId(req),
    });
    res.json(result);
  });

  const duplicate = handle(async (req, res) => {
    const cloned = await resourceAnalyticsService.duplicateResource(req.params.id);
    res.status(201).json(cloned);
  });

  const checkLinks = handle(async (req, res) => {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids : [];
    if (ids.length && ids.length <= 5) return res.json(await resourceAnalyticsService.checkLinks({ ids }));
    return res.status(202).json({ job: await enqueueJob("check-links", { ids }, String(req.user?.id ?? "")) });
  });

  const fetchMetadata = handle(async (req, res) => {
    const data = await resourceAnalyticsService.fetchUrlMetadata(req.body?.url, { rehostCover: req.body?.rehostCover === true });
    res.json(data);
  });

  const exportCsv = handle(async (_req, res) => {
    const { filename, csv, rowCount } = await resourceAnalyticsService.exportCsv();
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.setHeader("X-Export-Rows", String(rowCount));
    res.status(200).send(csv);
  });

  return {
    listAll,
    exportAll,
    exportOne,
    template,
    importJson,
    listRevisions,
    getRevision,
    restoreRevision,
    stats,
    bulkAction,
    duplicate,
    checkLinks,
    fetchMetadata,
    exportCsv,
  };
};

export default createResourceAdminController;
