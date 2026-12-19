import mongoose from "mongoose";

/**
 * Snapshot of a project taken before every update / import / restore /
 * delete, so any change — including a bad JSON import or a deletion — can be
 * rolled back from the admin.
 */
const projectRevisionSchema = new mongoose.Schema(
  {
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: "Project", index: true },
    slug: { type: String, trim: true, index: true },
    title: { type: String, trim: true },
    version: { type: Number, default: 0 },
    reason: { type: String, enum: ["update", "import", "restore", "delete", "migrate"], default: "update" },
    note: { type: String, trim: true, maxlength: 200 },
    snapshot: { type: mongoose.Schema.Types.Mixed, required: true },
    editedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

projectRevisionSchema.index({ projectId: 1, createdAt: -1 });

export const ProjectRevisionModel =
  mongoose.models.ProjectRevision || mongoose.model("ProjectRevision", projectRevisionSchema);

export default ProjectRevisionModel;
