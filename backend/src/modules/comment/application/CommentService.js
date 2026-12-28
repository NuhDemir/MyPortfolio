import { HttpError } from "../../../shared/errors/HttpError.js";
import { emitEvent } from "../../../shared/infrastructure/events/eventBus.js";
import { groupBy } from "../../../shared/utils/groupBy.js";

export const MAX_COMMENT_DEPTH = 3;
const EMAIL = /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/;

/** Herkese açık yanıt: e-posta, IP ve tarayıcı bilgisi asla dışarı çıkmaz. */
export const toPublicComment = (comment) => ({
  _id: String(comment._id),
  id: String(comment._id),
  resourceType: comment.resourceType,
  resourceId: comment.resourceId,
  parentId: comment.parentId ? String(comment.parentId) : null,
  author: { name: comment.author?.name ?? "Anonim", website: comment.author?.website, jobTitle: comment.author?.jobTitle },
  content: comment.content,
  isAdmin: Boolean(comment.isAdmin),
  isEdited: Boolean(comment.isEdited),
  likes: comment.likes ?? 0,
  createdAt: comment.createdAt,
  ...(comment.replies ? { replies: comment.replies.map(toPublicComment) } : {}),
});

/** Düz listeyi ağaca çevirir. */
export const buildThreads = (roots, descendants) => {
  const byParent = groupBy(descendants, (item) => String(item.parentId));
  const attach = (comment) => ({
    ...comment,
    replies: (byParent.get(String(comment._id)) ?? []).sort((a, b) => a.createdAt - b.createdAt).map(attach),
  });
  return roots.map(attach);
};

class CommentService {
  constructor(commentRepository) {
    this.repository = commentRepository;
  }

  getAllComments(options) {
    return this.repository.findAll({}, options);
  }

  async getPublicComments(options) {
    const result = await this.repository.findAll({}, { ...options, status: "approved" });
    return { ...result, data: result.data.map(toPublicComment) };
  }

  async getCommentById(id) {
    const comment = await this.repository.findById(id);
    if (!comment) throw new HttpError(404, "Yorum bulunamadı.");
    return comment;
  }

  async getCommentsByResource(resourceType, resourceId, options = {}) {
    const [result, replies] = await Promise.all([
      this.repository.findAll({ resourceType, resourceId }, { ...options, status: "approved", parentId: null }),
      this.repository.findReplies({ resourceType, resourceId }),
    ]);
    return { ...result, data: buildThreads(result.data, replies).map(toPublicComment) };
  }

  async createComment(input) {
    const data = { ...input };
    if (!data.author?.name || !data.author?.email || !data.content) throw new HttpError(400, "Ad, e-posta ve yorum zorunludur.");
    if (!EMAIL.test(data.author.email)) throw new HttpError(400, "Geçerli bir e-posta adresi girin.");
    if (data.author.website && !/^https?:\/\//i.test(data.author.website)) throw new HttpError(400, "Web sitesi http(s) ile başlamalı.");

    if (data.blogId && !data.resourceType) {
      data.resourceType = "Blog";
      data.resourceId = data.blogId;
    }
    const target = await this.repository.findTarget(data.resourceType, data.resourceId);
    if (!target) throw new HttpError(404, "Yorum yapılacak içerik bulunamadı.");
    if (target.allowComments === false) throw new HttpError(403, "Bu içerik yorumlara kapalı.");

    if (data.parentId) {
      const depth = await this.repository.depthOf(data.parentId, data.resourceId);
      if (depth === null) throw new HttpError(400, "Yanıtlanan yorum bulunamadı.");
      if (depth + 1 >= MAX_COMMENT_DEPTH) throw new HttpError(400, `Yanıtlar en fazla ${MAX_COMMENT_DEPTH} seviye olabilir.`);
    }

    // Public akışta durum asla istemciden gelmez
    const comment = await this.repository.create({ ...data, status: "pending", isAdmin: false });
    emitEvent("comment.created", { id: String(comment._id), author: data.author.name.slice(0, 60), excerpt: data.content.slice(0, 120) });
    return comment;
  }

  /** Panelden rozetli yanıt; ziyaretçinin yorumu da onaylanır. */
  async replyAsAdmin(id, { content, author }) {
    const parent = await this.repository.findById(id);
    if (!parent) throw new HttpError(404, "Yorum bulunamadı.");
    const text = String(content ?? "").trim();
    if (!text || text.length > 2000) throw new HttpError(400, "Yanıt 1–2000 karakter olmalı.");
    const depth = await this.repository.depthOf(id);
    const reply = await this.repository.create({
      resourceType: parent.resourceType,
      resourceId: parent.resourceId?._id ?? parent.resourceId,
      blogId: parent.blogId?._id ?? parent.blogId,
      // Azami derinlikte yanıt, aynı dalda kardeş olarak eklenir
      parentId: depth + 1 >= MAX_COMMENT_DEPTH ? parent.parentId : parent._id,
      author: { name: author.name, email: author.email },
      content: text,
      status: "approved",
      isAdmin: true,
    });
    if (parent.status === "pending") await this.repository.updateStatus(id, "approved");
    return { reply, parent };
  }

  async updateComment(id, input) {
    const comment = await this.getCommentById(id);
    // Yalnız düzenlenebilir alanlar; gövde olduğu gibi yazılmaz
    const patch = {};
    if (typeof input.content === "string") {
      const text = input.content.trim();
      if (!text || text.length > 2000) throw new HttpError(400, "Yorum 1–2000 karakter olmalı.");
      if (text !== comment.content) Object.assign(patch, { content: text, isEdited: true, editedAt: new Date() });
    }
    if (["pending", "approved", "rejected", "spam"].includes(input.status)) patch.status = input.status;
    return Object.keys(patch).length ? this.repository.update(id, patch) : comment;
  }

  /** Politika: silinen yorumun tüm alt yanıtları da silinir. */
  async deleteComment(id) {
    await this.getCommentById(id);
    return this.repository.delete(id);
  }

  async setStatus(id, status) {
    const updated = await this.repository.updateStatus(id, status);
    if (!updated) throw new HttpError(404, "Yorum bulunamadı.");
    return updated;
  }

  approveComment(id) {
    return this.setStatus(id, "approved");
  }

  rejectComment(id) {
    return this.setStatus(id, "rejected");
  }

  markAsSpam(id) {
    return this.setStatus(id, "spam");
  }

  getStats() {
    return this.repository.getStats();
  }

  getRecentComments(limit) {
    return this.repository.getRecentComments(limit);
  }
}

export default CommentService;
