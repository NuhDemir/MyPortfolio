import mongoose from "mongoose";

const { Schema } = mongoose;
const Mixed = Schema.Types.Mixed;
const DAY = 24 * 60 * 60;
const define = (name, schema) => mongoose.models[name] || mongoose.model(name, schema);
const created = { timestamps: { createdAt: true, updatedAt: false } };

const auditSchema = new Schema(
  {
    action: { type: String, required: true, index: true },
    actorId: { type: String, default: "" },
    actorName: { type: String, default: "" },
    actorRole: { type: String, default: "" },
    method: String,
    path: String,
    statusCode: Number,
    success: Boolean,
    ip: String,
    userAgent: String,
    requestId: String,
    meta: { type: Mixed, default: null },
  },
  created,
);
auditSchema.index({ createdAt: 1 }, { expireAfterSeconds: 365 * DAY });
export const AuditLogModel = define("AuditLog", auditSchema);

export const RuntimeSettingModel = define(
  "RuntimeSetting",
  new Schema({ key: { type: String, unique: true, required: true }, value: Mixed, updatedBy: String }, { timestamps: true }),
);

export const RedirectModel = define(
  "Redirect",
  new Schema(
    {
      from: { type: String, unique: true, required: true, trim: true },
      to: { type: String, required: true, trim: true },
      auto: { type: Boolean, default: false },
      hits: { type: Number, default: 0 },
      lastHitAt: Date,
    },
    { timestamps: true },
  ),
);

export const ApiKeyModel = define(
  "ApiKey",
  new Schema(
    {
      name: { type: String, required: true, trim: true, maxlength: 80 },
      prefix: { type: String, required: true },
      hash: { type: String, required: true, unique: true },
      scopes: { type: [String], default: [] },
      expiresAt: { type: Date, default: null },
      lastUsedAt: Date,
      revokedAt: { type: Date, default: null },
      createdBy: String,
    },
    { timestamps: true },
  ),
);

const messageSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 200 },
    subject: { type: String, trim: true, maxlength: 200, default: "" },
    message: { type: String, required: true, trim: true, maxlength: 5000 },
    status: { type: String, enum: ["new", "read", "replied", "archived", "spam"], default: "new", index: true },
    replies: [{ _id: false, body: String, sentAt: Date, delivered: Boolean, by: String }],
    ipAddress: String,
    userAgent: String,
  },
  { timestamps: true },
);
messageSchema.index({ status: 1, createdAt: -1 });
export const ContactMessageModel = define("ContactMessage", messageSchema);

const notificationSchema = new Schema(
  {
    type: { type: String, required: true },
    severity: { type: String, enum: ["info", "warning", "critical"], default: "info" },
    title: String,
    body: String,
    link: String,
    readAt: { type: Date, default: null, index: true },
  },
  created,
);
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * DAY });
export const NotificationModel = define("Notification", notificationSchema);

const jobSchema = new Schema(
  {
    type: { type: String, required: true, index: true },
    status: { type: String, enum: ["queued", "running", "done", "failed"], default: "queued", index: true },
    payload: { type: Mixed, default: {} },
    progress: { type: Number, default: 0 },
    message: { type: String, default: "" },
    result: { type: Mixed, default: null },
    error: { type: String, default: "" },
    attempts: { type: Number, default: 0 },
    createdBy: String,
    startedAt: Date,
    finishedAt: Date,
  },
  { timestamps: true },
);
jobSchema.index({ createdAt: 1 }, { expireAfterSeconds: 30 * DAY });
export const JobModel = define("Job", jobSchema);

const idempotencySchema = new Schema(
  { key: { type: String, unique: true, required: true }, state: String, statusCode: Number, body: Mixed },
  created,
);
idempotencySchema.index({ createdAt: 1 }, { expireAfterSeconds: DAY });
export const IdempotencyModel = define("IdempotencyRecord", idempotencySchema);

const clientErrorSchema = new Schema(
  {
    fingerprint: { type: String, unique: true, required: true },
    message: String,
    stack: String,
    path: String,
    release: String,
    browser: String,
    count: { type: Number, default: 1 },
    lastSeenAt: { type: Date, default: Date.now },
  },
  created,
);
clientErrorSchema.index({ lastSeenAt: 1 }, { expireAfterSeconds: 30 * DAY });
export const ClientErrorModel = define("ClientError", clientErrorSchema);

const uptimeSchema = new Schema({ source: String, latencyMs: Number, coldStart: Boolean, ok: Boolean }, created);
uptimeSchema.index({ createdAt: 1 }, { expireAfterSeconds: 30 * DAY });
export const UptimeModel = define("UptimeSample", uptimeSchema);

export const BuildMetricModel = define(
  "BuildMetric",
  new Schema(
    { commit: { type: String, unique: true, required: true }, builtAt: Date, entryGzipKb: Number, totalGzipKb: Number, chunkCount: Number, topChunks: Mixed },
    created,
  ),
);

export const BackupModel = define(
  "Backup",
  new Schema({ publicId: String, bytes: Number, collections: Mixed, trigger: String, encrypted: { type: Boolean, default: true } }, created),
);
