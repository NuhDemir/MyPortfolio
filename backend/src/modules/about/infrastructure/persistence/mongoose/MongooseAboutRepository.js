import mongoose from "mongoose";
import { AboutContent } from "../../../domain/entities/AboutContent.js";
import { AboutRepository } from "../../../domain/repositories/AboutRepository.js";
import { AboutModel } from "./AboutModel.js";
import { AboutRevisionModel } from "./AboutRevisionModel.js";

const MAIN_SLUG = "main";

const toRevision = (doc, { withSnapshot = false } = {}) => doc && ({
  id: doc._id.toString(),
  version: doc.version,
  reason: doc.reason,
  note: doc.note || "",
  editedBy: doc.editedBy?.toString?.() ?? null,
  createdAt: doc.createdAt,
  ...(withSnapshot ? { snapshot: doc.snapshot } : {}),
});

export class MongooseAboutRepository extends AboutRepository {
  async getMain() {
    const document = await AboutModel.findOne({ slug: MAIN_SLUG }).lean();
    return AboutContent.fromPersistence(document);
  }

  async createMain(aboutData) {
    try {
      const document = await AboutModel.create({ slug: MAIN_SLUG, ...aboutData });
      return AboutContent.fromPersistence(document);
    } catch (error) {
      // İlk açılışta eşzamanlı iki istek: kaybeden, kazananın kaydını okur
      if (error?.code === 11000) return this.getMain();
      throw error;
    }
  }

  async updateMain(aboutData) {
    const { meta, ...rest } = aboutData ?? {};
    const setPayload = { ...rest, slug: MAIN_SLUG };
    if (meta?.lastEditedBy) setPayload["meta.lastEditedBy"] = meta.lastEditedBy;
    if (meta?.lastEditedAt) setPayload["meta.lastEditedAt"] = meta.lastEditedAt;

    const updated = await AboutModel.findOneAndUpdate(
      { slug: MAIN_SLUG },
      { $set: setPayload, $inc: { "meta.version": 1 } },
      { returnDocument: "after", upsert: true, runValidators: true },
    ).lean();

    return AboutContent.fromPersistence(updated);
  }

  async saveRevision({ version, reason, note, snapshot, editedBy }) {
    const doc = await AboutRevisionModel.create({
      aboutSlug: MAIN_SLUG,
      version,
      reason,
      note,
      snapshot,
      editedBy: editedBy && mongoose.isValidObjectId(editedBy) ? editedBy : undefined,
    });
    return toRevision(doc.toObject());
  }

  async listRevisions({ limit = 20 } = {}) {
    const docs = await AboutRevisionModel.find({ aboutSlug: MAIN_SLUG })
      .sort({ createdAt: -1 })
      .limit(limit)
      .select("-snapshot")
      .lean();
    return docs.map((d) => toRevision(d));
  }

  async getRevision(id) {
    if (!mongoose.isValidObjectId(id)) return null;
    const doc = await AboutRevisionModel.findOne({ _id: id, aboutSlug: MAIN_SLUG }).lean();
    return toRevision(doc, { withSnapshot: true });
  }

  async pruneRevisions(keep = 30) {
    const stale = await AboutRevisionModel.find({ aboutSlug: MAIN_SLUG })
      .sort({ createdAt: -1 })
      .skip(keep)
      .select("_id")
      .lean();
    if (stale.length) await AboutRevisionModel.deleteMany({ _id: { $in: stale.map((d) => d._id) } });
    return stale.length;
  }
}

export default MongooseAboutRepository;
