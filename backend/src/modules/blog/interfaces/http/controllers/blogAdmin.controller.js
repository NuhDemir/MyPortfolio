import { enqueueJob } from "../../../../ops/services/jobs.service.js";
import { inTransaction } from "../../../../../shared/infrastructure/database/transaction.js";
import asyncHandler from "express-async-handler";
import { BlogTransferError } from "../../../application/services/BlogTransferService.js";

const handle = (fn) =>
  asyncHandler(async (req, res, next) => {
    try {
      await fn(req, res, next);
    } catch (error) {
      if (error instanceof BlogTransferError) {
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

export const createBlogAdminController = ({ blogTransferService, blogAnalyticsService }) => {
  const actorId = (req) => req.user?.id ?? req.user?._id?.toString?.() ?? null;
  const attach = (req, res, name) => {
    if (req.query.download !== "0") {
      res.set("Content-Disposition", `attachment; filename="${name}"`);
    }
    res.set("Cache-Control", "no-store");
  };

  const exportAll = handle(async (req, res) => {
    const data = await blogTransferService.exportAll({ ids: listParam(req.query.ids) });
    attach(req, res, `bloglar-${stamp()}.json`);
    res.json(data);
  });

  const exportOne = handle(async (req, res) => {
    const data = await blogTransferService.exportOne(req.params.idOrSlug);
    attach(req, res, `blog-${data.items[0]?.slug ?? "x"}-${stamp()}.json`);
    res.json(data);
  });

  const template = handle(async (_req, res) => {
    res.json(blogTransferService.getTemplate());
  });

  const importJson = handle(async (req, res) => {
    // Büyük aktarımlar istek zaman aşımına takılmasın: istemci isterse kuyruğa alınır
    if (req.get("prefer") === "respond-async" && !req.body?.dryRun) {
      res.status(202).json({ job: await enqueueJob("import-blog", req.body, String(req.user?.id ?? "")) });
      return;
    }
    const result = await blogTransferService.importBlogs(req.body, {
      actorId: actorId(req),
    });
    const wrote = !result.dryRun && result.summary.create + result.summary.update > 0;
    res.status(wrote ? 201 : 200).json(result);
  });

  const listRevisions = handle(async (req, res) => {
    const revisions = await blogTransferService.listRevisions({
      blogId: req.query.blogId,
      slug: req.query.slug,
      limit: req.query.limit,
    });
    res.json(revisions);
  });

  const getRevision = handle(async (req, res) => {
    res.json(await blogTransferService.getRevision(req.params.id));
  });

  const restoreRevision = handle(async (req, res) => {
    res.json(
      await inTransaction(() => blogTransferService.restoreRevision(req.params.id, {
        actorId: actorId(req),
        note: req.body?.note,
      })),
    );
  });

  const stats = handle(async (_req, res) => {
    res.json(await blogAnalyticsService.getStats());
  });

  const bulkAction = handle(async (req, res) => {
    const result = await blogAnalyticsService.bulkAction(req.body, {
      actorId: actorId(req),
    });
    res.json(result);
  });

  const duplicate = handle(async (req, res) => {
    const cloned = await blogAnalyticsService.duplicateBlog(req.params.id, {
      actorId: actorId(req),
    });
    res.status(201).json(cloned);
  });

  const exportCsv = handle(async (_req, res) => {
    const { filename, csv, rowCount } = await blogAnalyticsService.exportCsv();
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.setHeader("X-Export-Rows", String(rowCount));
    res.status(200).send(csv);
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
    exportCsv,
    uploadMedia,
  };
};

export default createBlogAdminController;
