import mongoose from "mongoose";
import { Resource } from "../../../domain/entities/Resource.js";
import { ResourceRepository } from "../../../domain/repositories/ResourceRepository.js";
import { ResourceModel } from "./ResourceModel.js";

export class MongooseResourceRepository extends ResourceRepository {
  async findAll(filter = {}) {
    const documents = await ResourceModel.find(filter)
      .sort({ createdAt: -1 })
      .lean();

    return documents.map((document) => Resource.fromPersistence(document));
  }

  async findBySlug(slug, filter = {}) {
    const document = await ResourceModel.findOne({ slug, ...filter }).lean();
    return Resource.fromPersistence(document);
  }

  async findById(id) {
    if (!id) return null;

    const normalizedId = mongoose.Types.ObjectId.isValid(id)
      ? id
      : null;

    if (!normalizedId) return null;

    const document = await ResourceModel.findById(normalizedId).lean();
    return Resource.fromPersistence(document);
  }

  async create(resourceData) {
    const document = await ResourceModel.create(resourceData);
    return this.findById(document._id);
  }

  async updateById(id, updateData) {
    if (!id) return null;

    const normalizedId = mongoose.Types.ObjectId.isValid(id)
      ? id
      : null;

    if (!normalizedId) return null;

    const updated = await ResourceModel.findByIdAndUpdate(
      normalizedId,
      updateData,
      { returnDocument: "after", runValidators: true }
    ).lean();

    return Resource.fromPersistence(updated);
  }

  async deleteById(id) {
    if (!id) return null;

    const normalizedId = mongoose.Types.ObjectId.isValid(id)
      ? id
      : null;

    if (!normalizedId) return null;

    const document = await ResourceModel.findById(normalizedId).lean();
    if (!document) return null;

    await ResourceModel.moveToTrash({ _id: normalizedId });
    return { message: "Kaynak çöp kutusuna taşındı (30 gün saklanır)." };
  }

  async incrementCounter(id, field, delta = 1) {
    if (!id || !["views", "upvotes", "clicks"].includes(field)) return null;
    if (!mongoose.Types.ObjectId.isValid(id)) return null;

    const step = Number(delta) >= 0 ? 1 : -1;
    const filter = step < 0 ? { _id: id, [field]: { $gt: 0 } } : { _id: id };

    let updated = await ResourceModel.findOneAndUpdate(
      filter,
      { $inc: { [field]: step } },
      { returnDocument: "after", timestamps: false },
    ).lean();

    if (!updated && step < 0) {
      updated = await ResourceModel.findById(id).lean();
    }

    return Resource.fromPersistence(updated);
  }
}

export default MongooseResourceRepository;
