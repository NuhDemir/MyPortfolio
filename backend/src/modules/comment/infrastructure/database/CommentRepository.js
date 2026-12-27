import Comment from "../../domain/Comment.js";
import BlogModel from "../../../blog/infrastructure/persistence/mongoose/BlogModel.js";
import { ProjectModel } from "../../../project/infrastructure/persistence/mongoose/ProjectModel.js";

const TARGETS = { Blog: BlogModel, Project: ProjectModel };

class CommentRepository {
  async findAll(filters = {}, options = {}) {
    const {
      status,
      blogId,
      resourceType,
      resourceId,
      parentId,
      page = 1,
      limit = 20,
      sort = { createdAt: -1 },
    } = options;

    const query = { ...filters };

    if (status) query.status = status;
    if (blogId) query.blogId = blogId;
    if (resourceType) query.resourceType = resourceType;
    if (resourceId) query.resourceId = resourceId;
    if (parentId !== undefined) query.parentId = parentId;

    const size = Math.min(200, Math.max(1, Number(limit) || 20));
    const current = Math.max(1, Number(page) || 1);
    const [comments, total] = await Promise.all([
      Comment.find(query).populate("blogId", "title slug").sort(sort).skip((current - 1) * size).limit(size).lean(),
      Comment.countDocuments(query),
    ]);

    // İçerik başlıkları tek sorguda alınır (yorum başına sorgu yok)
    const titles = new Map();
    await Promise.all(
      Object.entries(TARGETS).map(async ([type, Model]) => {
        const ids = [...new Set(comments.filter((item) => item.resourceType === type && this.isObjectId(item.resourceId)).map((item) => String(item.resourceId)))];
        if (!ids.length) return;
        for (const doc of await Model.find({ _id: { $in: ids } }).select("title slug").lean()) titles.set(String(doc._id), doc);
      }),
    );

    return {
      data: comments.map((comment) => ({ ...comment, resourceId: titles.get(String(comment.resourceId)) ?? comment.resourceId })),
      total,
      page: current,
      limit: size,
      totalPages: Math.ceil(total / size),
    };
  }

  /** Yorum yapılacak içerik gerçekten yayında mı? */
  async findTarget(resourceType, resourceId) {
    const Model = Object.hasOwn(TARGETS, resourceType ?? "") ? TARGETS[resourceType] : null;
    if (!Model || !this.isObjectId(resourceId)) return null;
    const visible = resourceType === "Blog" ? { status: "published" } : { status: { $ne: "draft" } };
    return Model.findOne({ _id: String(resourceId), ...visible }).select("allowComments").lean();
  }

  findReplies({ resourceType, resourceId }) {
    return Comment.find({ resourceType, resourceId, parentId: { $ne: null }, status: "approved" }).limit(500).lean();
  }

  /** Kök yorum 0'dır. Zincir bozuksa veya başka içeriğe aitse null. */
  async depthOf(id, resourceId = null) {
    let depth = -1;
    let cursor = id;
    while (cursor && depth < 10) {
      if (!this.isObjectId(cursor)) return null;
      const node = await Comment.findById(String(cursor)).select("parentId resourceId").lean();
      if (!node || (resourceId && String(node.resourceId) !== String(resourceId))) return null;
      depth += 1;
      cursor = node.parentId;
    }
    return depth;
  }

  // Helper method to check if value is a valid ObjectId
  isObjectId(value) {
    return /^[0-9a-fA-F]{24}$/.test(String(value ?? ""));
  }

  async findById(id) {
    return Comment.findById(id)
      .populate("blogId", "title slug")
      .populate({
        path: "replies",
        match: { status: "approved" },
        options: { sort: { createdAt: 1 } },
      })
      .lean();
  }

  async create(commentData) {
    const comment = new Comment(commentData);
    return comment.save();
  }

  async update(id, updateData) {
    return Comment.findByIdAndUpdate(id, updateData, {
      returnDocument: "after",
      runValidators: true,
    }).lean();
  }

  async delete(id) {
    const ids = [id];
    let layer = [id];
    while (layer.length) {
      const children = await Comment.find({ parentId: { $in: layer } }).select("_id").lean();
      layer = children.map((child) => child._id);
      ids.push(...layer);
    }
    const { deletedCount } = await Comment.deleteMany({ _id: { $in: ids } });
    return { success: true, deletedCount };
  }

  async updateStatus(id, status) {
    return this.update(id, { status });
  }

  async getStats() {
    // Single aggregation round-trip instead of five countDocuments calls
    // (was ~5x MongoDB latency on /api/comments/stats).
    const rows = await Comment.aggregate([
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]);

    const byStatus = Object.fromEntries(rows.map((r) => [r._id ?? "unknown", r.count]));

    return {
      total: rows.reduce((sum, r) => sum + r.count, 0),
      pending: byStatus.pending ?? 0,
      approved: byStatus.approved ?? 0,
      rejected: byStatus.rejected ?? 0,
      spam: byStatus.spam ?? 0,
    };
  }

  async getRecentComments(limit = 10) {
    return Comment.find()
      .populate("blogId", "title slug")
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
  }
}

export default CommentRepository;
