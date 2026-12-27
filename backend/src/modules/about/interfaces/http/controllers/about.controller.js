import asyncHandler from "express-async-handler";
import crypto from "node:crypto";
import getPublicAboutUseCase from "../../../application/use-cases/getPublicAbout.use-case.js";
import getAdminAboutUseCase from "../../../application/use-cases/getAdminAbout.use-case.js";
import updateAboutUseCase from "../../../application/use-cases/updateAbout.use-case.js";
import {
  exportAboutUseCase,
  getAboutRevisionUseCase,
  getAboutTemplateUseCase,
  importAboutUseCase,
  listAboutRevisionsUseCase,
  restoreAboutRevisionUseCase,
} from "../../../application/use-cases/aboutTransfer.use-cases.js";
import { inTransaction } from "../../../../../shared/infrastructure/database/transaction.js";
import { emitEvent } from "../../../../../shared/infrastructure/events/eventBus.js";
import { AboutError } from "../../../application/services/AboutService.js";

/** Domain errors become JSON responses with their own status and details. */
const handle = (fn) =>
  asyncHandler(async (req, res, next) => {
    try {
      await fn(req, res, next);
    } catch (error) {
      if (error instanceof AboutError) {
        res.status(error.status).json({ message: error.message, ...(error.details || {}) });
        return;
      }
      throw error;
    }
  });

/** İçerik + revizyon tek işlemde yazılır; sonra yayın olayı duyurulur. */
const write = async (task) => {
  const result = await inTransaction(task);
  if (!result?.dryRun) emitEvent("content.changed", { type: "about" });
  return result;
};

const stamp = () => new Date().toISOString().slice(0, 10);

export const createAboutController = (dependencies) => {
  const actor = (req) => ({ ...dependencies, actorId: req.user?.id ?? req.user?._id?.toString?.() });

  const getPublic = handle(async (req, res) => {
    const content = await getPublicAboutUseCase({}, dependencies);
    const body = JSON.stringify(content);
    const etag = `W/"${crypto.createHash("sha1").update(body).digest("base64url").slice(0, 27)}"`;
    res.set("ETag", etag);
    res.set("Cache-Control", "public, max-age=60, stale-while-revalidate=600");
    if (req.headers["if-none-match"] === etag) {
      res.status(304).end();
      return;
    }
    res.type("application/json").send(body);
  });

  const getAdmin = handle(async (_req, res) => {
    res.set("Cache-Control", "no-store");
    res.json(await getAdminAboutUseCase({}, dependencies));
  });

  const update = handle(async (req, res) => {
    const expected = Date.parse(req.get("if-match")?.replace(/^W\/|"/g, "") ?? "");
    if (Number.isFinite(expected)) {
      const { updatedAt } = await getAdminAboutUseCase({}, dependencies);
      if (updatedAt && new Date(updatedAt).getTime() !== expected) {
        throw new AboutError("Bu kayıt siz düzenlerken başka bir oturumda değişti.", 409, { code: "EDIT_CONFLICT", updatedAt });
      }
    }
    res.json(await write(() => updateAboutUseCase(req.body, actor(req))));
  });

  const exportJson = handle(async (req, res) => {
    const data = await exportAboutUseCase({}, dependencies);
    if (req.query.download !== "0") {
      res.set("Content-Disposition", `attachment; filename="hakkimda-${stamp()}-v${data.version}.json"`);
    }
    res.set("Cache-Control", "no-store");
    res.json(data);
  });

  const template = handle(async (_req, res) => {
    res.json(await getAboutTemplateUseCase({}, dependencies));
  });

  const importJson = handle(async (req, res) => {
    const result = await write(() => importAboutUseCase(req.body, actor(req)));
    res.status(result.dryRun || !result.changed ? 200 : 201).json(result);
  });

  const listRevisions = handle(async (req, res) => {
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    res.json(await listAboutRevisionsUseCase({ limit }, dependencies));
  });

  const getRevision = handle(async (req, res) => {
    res.json(await getAboutRevisionUseCase({ id: req.params.id }, dependencies));
  });

  const restoreRevision = handle(async (req, res) => {
    res.json(await write(() => restoreAboutRevisionUseCase({ id: req.params.id, note: req.body?.note }, actor(req))));
  });

  return { getPublic, getAdmin, update, exportJson, template, importJson, listRevisions, getRevision, restoreRevision };
};

export default createAboutController;
