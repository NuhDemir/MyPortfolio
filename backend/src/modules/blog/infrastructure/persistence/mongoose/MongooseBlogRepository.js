import mongoose from "mongoose";
import { Blog } from "../../../domain/entities/Blog.js";
import { BlogRepository } from "../../../domain/repositories/BlogRepository.js";
import { BlogModel } from "./BlogModel.js";

const authorPopulate = {
  path: "author",
  select:
    // Public yanıtlara da girer: e-posta/rol gibi alanlar eklenmemeli
    "username profile.firstName profile.lastName profile.avatar",
};

export class MongooseBlogRepository extends BlogRepository {
  async findAll(filter = {}, options = {}) {
    const query = BlogModel.find(filter)
      .sort({ createdAt: -1 })
      .populate(authorPopulate);

    if (options.limit) {
      query.limit(options.limit);
    }

    if (options.lean === false) {
      // leave as mongoose documents
    } else {
      query.lean();
    }

    const documents = await query.exec();
    return documents.map((document) => Blog.fromPersistence(document));
  }

  async findBySlug(slug, filter = {}) {
    const document = await BlogModel.findOne({ slug, ...filter })
      .populate(authorPopulate)
      .lean();
    return Blog.fromPersistence(document);
  }

  async findById(id) {
    if (!id) {
      return null;
    }

    const normalizedId = mongoose.Types.ObjectId.isValid(id)
      ? id
      : slugToObjectId(id);

    if (!normalizedId) {
      return null;
    }

    const document = await BlogModel.findById(normalizedId)
      .populate(authorPopulate)
      .lean();
    return Blog.fromPersistence(document);
  }

  async create(blogData) {
    const document = await BlogModel.create(blogData);
    return this.findById(document._id);
  }

  async updateById(id, updateData) {
    if (!id) {
      return null;
    }

    const normalizedId = mongoose.Types.ObjectId.isValid(id)
      ? id
      : slugToObjectId(id);

    if (!normalizedId) {
      return null;
    }

    // Use findById + save() so that pre("save") hooks fire.
    // findByIdAndUpdate skips middleware hooks, causing isPublished to desync.
    const doc = await BlogModel.findById(normalizedId).populate(authorPopulate);

    if (!doc) {
      return null;
    }

    // Apply each field from updateData onto the Mongoose document
    Object.keys(updateData).forEach((key) => {
      if (updateData[key] !== undefined) {
        doc[key] = updateData[key];
      }
    });

    await doc.save();

    // Re-fetch as lean to get the final state after hooks ran
    const updated = await BlogModel.findById(normalizedId)
      .populate(authorPopulate)
      .lean();

    return Blog.fromPersistence(updated);
  }

  async deleteById(id) {
    if (!id) {
      return null;
    }

    const normalizedId = mongoose.Types.ObjectId.isValid(id)
      ? id
      : slugToObjectId(id);

    if (!normalizedId) {
      return null;
    }

    const document = await BlogModel.findById(normalizedId).lean();
    if (!document) {
      return null;
    }

    await BlogModel.moveToTrash({ _id: normalizedId });
    return { message: "Blog yazısı çöp kutusuna taşındı (30 gün saklanır)." };
  }

  async incrementViews(id) {
    const document = await BlogModel.findByIdAndUpdate(
      id,
      { $inc: { views: 1 } },
      { returnDocument: "after" }
    )
      .populate(authorPopulate)
      .lean();

    return Blog.fromPersistence(document);
  }

  async incrementLikes(id) {
    const document = await BlogModel.findByIdAndUpdate(
      id,
      { $inc: { likes: 1 } },
      { returnDocument: "after" }
    )
      .populate(authorPopulate)
      .lean();

    return Blog.fromPersistence(document);
  }
}

const slugToObjectId = (value) => {
  if (!value) {
    return null;
  }

  if (mongoose.Types.ObjectId.isValid(value)) {
    return value;
  }

  return null;
};

export default MongooseBlogRepository;
