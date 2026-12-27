import mongoose from "mongoose";

/**
 * AnalyticsCronLogModel — Audit trail of automated node-cron and manually
 * triggered operational jobs (daily rollup, 90-day retention purge, weekly digest).
 */
const analyticsCronLogSchema = new mongoose.Schema(
  {
    jobName: {
      type: String,
      enum: ["daily-rollup", "retention-cleanup", "weekly-digest", "scheduled-publish", "trash-purge", "cloud-backup"],
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ["success", "error"],
      required: true,
    },
    triggeredBy: {
      type: String,
      enum: ["cron", "manual"],
      default: "cron",
    },
    startedAt: { type: Date, required: true },
    finishedAt: { type: Date, required: true },
    durationMs: { type: Number, default: 0 },
    summary: { type: String, default: "" },
    details: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

analyticsCronLogSchema.index({ createdAt: -1 });
analyticsCronLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 180 * 24 * 60 * 60 });

export const AnalyticsCronLogModel =
  mongoose.models.AnalyticsCronLog ||
  mongoose.model("AnalyticsCronLog", analyticsCronLogSchema);

export default AnalyticsCronLogModel;
