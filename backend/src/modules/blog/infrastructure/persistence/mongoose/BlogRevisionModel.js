import mongoose from "mongoose";

/**
 * Snapshot of a blog post taken before every update / import / restore /
 * delete so any change (or accidental deletion) can be rolled back in Admin.
 */
const blogRevisionSchema = new mongoose.Schema(
  {
    blogId: { type: mongoose.Schema.Types.ObjectId, ref: "Blog", index: true },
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

blogRevisionSchema.index({ blogId: 1, createdAt: -1 });

export const BlogRevisionModel =
  mongoose.models.BlogRevision ||
  mongoose.model("BlogRevision", blogRevisionSchema);

export default BlogRevisionModel;
