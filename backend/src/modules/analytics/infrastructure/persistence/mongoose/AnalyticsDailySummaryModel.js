import mongoose from "mongoose";

/**
 * AnalyticsDailySummaryModel — Pre-aggregated daily rollup produced by node-cron
 * (daily at 00:05 Europe/Istanbul). Preserves multi-year trends and statistics
 * cleanly even after 90-day raw AnalyticsEvent records are purged to protect DB quota.
 */
const analyticsDailySummarySchema = new mongoose.Schema(
  {
    date: { type: String, required: true, unique: true, index: true }, // YYYY-MM-DD (Europe/Istanbul)
    timezone: { type: String, default: "Europe/Istanbul" },
    views: { type: Number, default: 0 },
    uniqueVisitors: { type: Number, default: 0 },
    sessions: { type: Number, default: 0 },
    bounceRate: { type: Number, default: 0 },
    medianDurationSec: { type: Number, default: 0 },
    p95DurationSec: { type: Number, default: 0 },
    avgDurationSec: { type: Number, default: 0 },
    avgScrollDepth: { type: Number, default: 0 },
    customEvents: { type: Number, default: 0 },
    botHits: { type: Number, default: 0 },
    topPages: [
      {
        path: String,
        views: Number,
        visitors: Number,
      },
    ],
    devices: {
      desktop: { type: Number, default: 0 },
      mobile: { type: Number, default: 0 },
      tablet: { type: Number, default: 0 },
    },
    countries: [
      {
        code: String,
        count: Number,
      },
    ],
    webVitalsP75: {
      LCP: { type: Number, default: 0 },
      INP: { type: Number, default: 0 },
      CLS: { type: Number, default: 0 },
      FCP: { type: Number, default: 0 },
      TTFB: { type: Number, default: 0 },
    },
    generatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

export const AnalyticsDailySummaryModel =
  mongoose.models.AnalyticsDailySummary ||
  mongoose.model("AnalyticsDailySummary", analyticsDailySummarySchema);

export default AnalyticsDailySummaryModel;
