import mongoose from "mongoose";

/**
 * AnalyticsEventModel — Self-hosted, privacy-first visitor & performance telemetry.
 * Stores daily-salted visitorHash (never raw PII IP), parsed UA device/browser/OS,
 * offline geoip country/city, Core Web Vitals, dwell time & scroll depth from
 * navigator.sendBeacon(), plus custom interaction events.
 */
const analyticsEventSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["pageview", "duration", "vital", "event"],
      required: true,
      index: true,
    },
    sessionId: { type: String, trim: true, index: true },
    visitorHash: { type: String, trim: true, index: true },
    path: { type: String, trim: true, default: "/", index: true },
    title: { type: String, trim: true, default: "" },
    referrer: { type: String, trim: true, default: "" },
    referrerHost: { type: String, trim: true, default: "" },
    utm: {
      source: { type: String, trim: true, default: "" },
      medium: { type: String, trim: true, default: "" },
      campaign: { type: String, trim: true, default: "" },
    },
    durationMs: { type: Number, min: 0, max: 3_600_000, default: 0 },
    scrollDepth: { type: Number, min: 0, max: 100, default: 0 },
    vital: {
      name: { type: String, trim: true, default: "" }, // LCP, INP, CLS, FCP, TTFB
      value: { type: Number, default: 0 },
      rating: { type: String, trim: true, default: "" }, // good | needs-improvement | poor
    },
    eventName: { type: String, trim: true, default: "" },
    meta: { type: mongoose.Schema.Types.Mixed, default: null },
    device: {
      type: { type: String, trim: true, default: "desktop" }, // desktop | mobile | tablet
      browser: { type: String, trim: true, default: "Bilinmiyor" },
      os: { type: String, trim: true, default: "Bilinmiyor" },
      screen: { type: String, trim: true, default: "" },
      language: { type: String, trim: true, default: "" },
    },
    geo: {
      country: { type: String, trim: true, default: "" },
      region: { type: String, trim: true, default: "" },
      city: { type: String, trim: true, default: "" },
    },
    isBot: { type: Boolean, default: false, index: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

analyticsEventSchema.index({ createdAt: -1 });
analyticsEventSchema.index({ isBot: 1, type: 1, createdAt: -1 });
analyticsEventSchema.index({ isBot: 1, path: 1, createdAt: -1 });
// Retain raw events for 180 days automatically to keep free-tier MongoDB lean
analyticsEventSchema.index({ createdAt: 1 }, { expireAfterSeconds: 180 * 24 * 60 * 60 });

export const AnalyticsEventModel =
  mongoose.models.AnalyticsEvent ||
  mongoose.model("AnalyticsEvent", analyticsEventSchema);

export default AnalyticsEventModel;
