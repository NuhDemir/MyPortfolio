import mongoose from "mongoose";

/**
 * Snapshot of a resource taken before every update / import / restore /
 * delete, so any change — including a bad JSON import or deletion — can be
 * rolled back from the admin panel.
 */
const resourceRevisionSchema = new mongoose.Schema(
  {
    resourceId: { type: mongoose.Schema.Types.ObjectId, ref: "Resource", index: true },
    slug: { type: String, trim: true, index: true },
    title: { type: String, trim: true },
    version: { type: Number, default: 0 },
    reason: {
      type: String,
      enum: ["update", "import", "restore", "delete"],
      default: "update",
    },
    note: { type: String, trim: true, maxlength: 200 },
    snapshot: { type: mongoose.Schema.Types.Mixed, required: true },
    editedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

resourceRevisionSchema.index({ resourceId: 1, createdAt: -1 });

export const ResourceRevisionModel =
  mongoose.models.ResourceRevision ||
  mongoose.model("ResourceRevision", resourceRevisionSchema);

export default ResourceRevisionModel;
