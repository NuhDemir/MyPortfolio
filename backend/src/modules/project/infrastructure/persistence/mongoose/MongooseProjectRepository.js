import { Project } from "../../../domain/entities/Project.js";
import { ProjectRepository } from "../../../domain/repositories/ProjectRepository.js";
import { ProjectModel } from "./ProjectModel.js";
import { ProjectRevisionModel } from "./ProjectRevisionModel.js";

const isObjectId = (v) => /^[0-9a-fA-F]{24}$/.test(String(v ?? ""));
const toRevision = (doc) => (doc ? { ...doc, id: doc._id?.toString?.() ?? doc.id, _id: undefined } : null);

export class MongooseProjectRepository extends ProjectRepository {
  async findAll(filter = {}, options = {}) {
    const query = ProjectModel.find(filter).sort(options.sort ?? { sortOrder: 1, createdAt: -1 });

    if (options.limit) {
      query.limit(options.limit);
    }

    if (options.lean !== false) {
      query.lean();
    }

    const documents = await query.exec();
    return documents.map((document) => Project.fromPersistence(document));
  }

  async findById(id, options = {}) {
    const query = ProjectModel.findById(id);

    if (options.lean !== false) {
      query.lean();
    }

    const document = await query.exec();
    return Project.fromPersistence(document);
  }

  async findBySlug(slug, options = {}) {
    const query = ProjectModel.findOne({ slug });

    if (options.lean !== false) {
      query.lean();
    }

    const document = await query.exec();
    return Project.fromPersistence(document);
  }

  async create(projectData) {
    const document = await ProjectModel.create(projectData);
    return Project.fromPersistence(document);
  }

  /** `options.unset` lists fields to clear (replace-mode JSON imports). */
  async updateById(id, updateData, options = {}) {
    const document = await ProjectModel.findById(id);

    if (!document) {
      return null;
    }

    (options.unset ?? []).forEach((key) => document.set(key, undefined));

    Object.entries(updateData).forEach(([key, value]) => {
      if (value !== undefined) {
        document[key] = value;
      }
    });

    const saved = await document.save();
    return Project.fromPersistence(saved);
  }

  async deleteById(id) {
    const document = await ProjectModel.findById(id);

    if (!document) {
      return null;
    }

    await ProjectModel.moveToTrash({ _id: document._id });
    return { message: "Proje çöp kutusuna taşındı (30 gün saklanır)." };
  }

  async incrementViews(id) {
    const document = await ProjectModel.findByIdAndUpdate(
      id,
      { $inc: { views: 1 } },
      { returnDocument: "after", timestamps: false }
    );

    return Project.fromPersistence(document);
  }

  async adjustLikes(id, delta) {
    const step = delta < 0 ? -1 : 1;
    const filter = step < 0 ? { _id: id, likes: { $gt: 0 } } : { _id: id };
    const document = await ProjectModel.findOneAndUpdate(filter, { $inc: { likes: step } }, { returnDocument: "after", timestamps: false }).lean();
    return document ? Project.fromPersistence(document) : this.findById(id);
  }

  /* ── revisions ──────────────────────────────────────────────────────── */
  async createRevision(revision) {
    const doc = await ProjectRevisionModel.create(revision);
    return toRevision(doc.toObject());
  }

  async listRevisions(filter = {}, { limit = 30 } = {}) {
    const query = {};
    if (filter.projectId && isObjectId(filter.projectId)) query.projectId = filter.projectId;
    if (filter.slug) query.slug = filter.slug;
    const docs = await ProjectRevisionModel.find(query)
      .sort({ createdAt: -1 })
      .limit(limit)
      .select("-snapshot")
      .lean();
    return docs.map(toRevision);
  }

  async findRevision(id) {
    if (!isObjectId(id)) return null;
    return toRevision(await ProjectRevisionModel.findById(id).lean());
  }

  async pruneRevisions(projectId, keep = 30) {
    if (!isObjectId(projectId)) return 0;
    const stale = await ProjectRevisionModel.find({ projectId })
      .sort({ createdAt: -1 })
      .skip(keep)
      .select("_id")
      .lean();
    if (!stale.length) return 0;
    const { deletedCount } = await ProjectRevisionModel.deleteMany({ _id: { $in: stale.map((d) => d._id) } });
    return deletedCount;
  }
}

export default MongooseProjectRepository;
