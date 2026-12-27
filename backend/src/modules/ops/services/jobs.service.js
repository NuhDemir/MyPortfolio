import logger from "../../../shared/infrastructure/logging/logger.js";
import { HttpError } from "../../../shared/errors/HttpError.js";
import { emitEvent } from "../../../shared/infrastructure/events/eventBus.js";
import { JobModel } from "../models/index.js";

/**
 * MongoDB kalıcı iş kuyruğu (tek worker). İstek hemen 202 döner; iş HTTP
 * döngüsünden bağımsız koşar, yeniden başlatmada kaldığı yerden devralınır.
 */
const handlers = new Map();
let working = false;

export const registerJob = (type, handler) => handlers.set(type, handler);
export const jobTypes = () => [...handlers.keys()];

export const enqueueJob = async (type, payload = {}, createdBy = "") => {
  if (!handlers.has(type)) throw new HttpError(400, "Bilinmeyen iş türü.");
  const job = await JobModel.create({ type, payload, createdBy });
  setImmediate(drain);
  return { id: String(job._id), type, status: job.status };
};

const runOne = async (job) => {
  let lastWrite = 0;
  const report = async (progress, message = "") => {
    const rounded = Math.min(100, Math.max(0, Math.round(progress)));
    emitEvent("job.progress", { id: String(job._id), type: job.type, progress: rounded, message });
    if (Date.now() - lastWrite < 1000 && rounded < 100) return;
    lastWrite = Date.now();
    await JobModel.updateOne({ _id: job._id }, { $set: { progress: rounded, message } });
  };
  try {
    const result = await handlers.get(job.type)(job.payload ?? {}, { report, actorId: job.createdBy });
    await JobModel.updateOne({ _id: job._id }, { $set: { status: "done", progress: 100, result, finishedAt: new Date() } });
    emitEvent("job.done", { id: String(job._id), type: job.type });
  } catch (error) {
    await JobModel.updateOne({ _id: job._id }, { $set: { status: "failed", error: error.message, finishedAt: new Date() } });
    emitEvent("job.failed", { id: String(job._id), type: job.type, error: error.message });
  }
};

export const drain = async () => {
  if (working) return;
  working = true;
  try {
    for (;;) {
      const job = await JobModel.findOneAndUpdate(
        { status: "queued", type: { $in: jobTypes() } },
        { $set: { status: "running", startedAt: new Date() }, $inc: { attempts: 1 } },
        { sort: { createdAt: 1 }, returnDocument: "after" },
      ).lean();
      if (!job) break;
      await runOne(job);
    }
  } catch (error) {
    logger.error("İş kuyruğu durdu", { message: error.message });
  } finally {
    working = false;
  }
};

/** Açılışta: yarım kalan işleri (en fazla 2 deneme) yeniden kuyruğa al. */
export const recoverJobs = async () => {
  await JobModel.updateMany({ status: "running", attempts: { $lt: 2 } }, { $set: { status: "queued" } });
  await JobModel.updateMany({ status: "running" }, { $set: { status: "failed", error: "Sunucu yeniden başladı." } });
  await drain();
};

export const listJobs = () => JobModel.find().sort({ createdAt: -1 }).limit(50).select("-payload").lean();
export const getJob = async (id) => {
  const job = await JobModel.findById(id).select("-payload").lean();
  if (!job) throw new HttpError(404, "İş bulunamadı.");
  return job;
};
