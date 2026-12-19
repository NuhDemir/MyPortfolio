import mongoose from "mongoose";

/**
 * Snapshot of the About document taken before every save / import, so any
 * change (including a bad JSON import) can be rolled back from the admin.
 */
const aboutRevisionSchema = new mongoose.Schema(
  {
    aboutSlug: { type: String, required: true, default: "main", index: true },
    version: { type: Number, default: 0 },
    reason: { type: String, enum: ["update", "import", "restore"], default: "update" },
    note: { type: String, trim: true, maxlength: 200 },
    snapshot: { type: mongoose.Schema.Types.Mixed, required: true },
    editedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

aboutRevisionSchema.index({ aboutSlug: 1, createdAt: -1 });

export const AboutRevisionModel =
  mongoose.models.AboutRevision || mongoose.model("AboutRevision", aboutRevisionSchema);

export default AboutRevisionModel;
