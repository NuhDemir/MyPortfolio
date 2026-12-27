import crypto from "node:crypto";
import mongoose from "mongoose";
import cloudinary from "cloudinary";
import { HttpError } from "../../../shared/errors/HttpError.js";
import { BackupModel } from "../models/index.js";
import { createZip, readZip } from "./zip.js";

const { EJSON } = mongoose.mongo.BSON;

/** Kimlik bilgisi/oturum/türetilmiş veri yedeğe girmez. */
const CONTENT = [
  "abouts", "blogs", "projects", "resources", "comments", "subscribers", "contactmessages", "redirects", "runtimesettings",
  "aboutrevisions", "blogrevisions", "projectrevisions", "resourcerevisions", "analyticsdailysummaries",
];
const KEEP = 8;
const MAGIC = Buffer.from("PFB1");

export const buildBackupZip = async () => {
  const counts = {};
  const files = [];
  for (const name of CONTENT) {
    const docs = await mongoose.connection.db.collection(name).find().toArray();
    counts[name] = docs.length;
    // EJSON: ObjectId ve Date tipleri geri yüklemede korunur
    files.push({ name: `${name}.json`, data: EJSON.stringify(docs, null, 1, { relaxed: false }) });
  }
  files.unshift({ name: "manifest.json", data: JSON.stringify({ format: "portfolio.backup", version: 1, createdAt: new Date().toISOString(), counts }, null, 2) });
  return { buffer: createZip(files), counts };
};

const keyFrom = (secret, salt) => crypto.scryptSync(secret, salt, 32);

export const encryptBackup = (buffer, secret) => {
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", keyFrom(secret, salt), iv);
  const body = Buffer.concat([cipher.update(buffer), cipher.final()]);
  return Buffer.concat([MAGIC, salt, iv, cipher.getAuthTag(), body]);
};

export const decryptBackup = (payload, secret) => {
  if (!payload.subarray(0, 4).equals(MAGIC)) throw new Error("Tanınmayan yedek biçimi.");
  const decipher = crypto.createDecipheriv("aes-256-gcm", keyFrom(secret, payload.subarray(4, 20)), payload.subarray(20, 32));
  decipher.setAuthTag(payload.subarray(32, 48));
  return Buffer.concat([decipher.update(payload.subarray(48)), decipher.final()]);
};

export const isCloudBackupConfigured = () => Boolean(process.env.BACKUP_ENCRYPTION_KEY && process.env.CLOUDINARY_API_SECRET);

/** Şifreli yedeği Cloudinary'ye (authenticated raw) yükler, son 8 kopyayı tutar. */
export const runCloudBackup = async (trigger = "manual") => {
  if (!isCloudBackupConfigured()) throw new HttpError(409, "Bulut yedeği için BACKUP_ENCRYPTION_KEY tanımlanmalı.");
  const { buffer, counts } = await buildBackupZip();
  const encrypted = encryptBackup(buffer, process.env.BACKUP_ENCRYPTION_KEY);
  const uploaded = await new Promise((resolve, reject) => {
    cloudinary.v2.uploader
      .upload_stream(
        { resource_type: "raw", type: "authenticated", folder: "portfolio-backups", public_id: `yedek-${new Date().toISOString().replace(/[:.]/g, "-")}.pfb` },
        (error, result) => (error ? reject(new Error(error.message)) : resolve(result)),
      )
      .end(encrypted);
  });
  await BackupModel.create({ publicId: uploaded.public_id, bytes: encrypted.length, collections: counts, trigger });

  const stale = await BackupModel.find().sort({ createdAt: -1 }).skip(KEEP).lean();
  for (const old of stale) {
    await cloudinary.v2.uploader.destroy(old.publicId, { resource_type: "raw", type: "authenticated" });
    await BackupModel.deleteOne({ _id: old._id });
  }
  return { publicId: uploaded.public_id, bytes: encrypted.length, counts };
};

/**
 * Yedeği geri yükler: kayıtlar _id ile eklenir/üzerine yazılır, yedekte olmayan
 * mevcut kayıtlara dokunulmaz. dryRun yalnız sayıları döndürür.
 */
export const restoreFromZip = async (zip, { dryRun = true } = {}) => {
  const files = readZip(zip);
  const manifest = JSON.parse(files.get("manifest.json")?.toString("utf8") ?? "{}");
  if (manifest.format !== "portfolio.backup") throw new HttpError(400, "Bu dosya bir portfolyo yedeği değil.");
  const summary = {};
  for (const name of CONTENT) {
    const file = files.get(`${name}.json`);
    if (!file) continue;
    const docs = EJSON.parse(file.toString("utf8"), { relaxed: false });
    summary[name] = docs.length;
    if (dryRun || !docs.length) continue;
    await mongoose.connection.db.collection(name).bulkWrite(docs.map((doc) => ({ replaceOne: { filter: { _id: doc._id }, replacement: doc, upsert: true } })), { ordered: false });
  }
  return { dryRun, createdAt: manifest.createdAt, collections: summary };
};

export const listBackups = () => BackupModel.find().sort({ createdAt: -1 }).lean();

/** Buluttaki şifreli yedeği indirir ve çözer. */
export const downloadBackup = async (id) => {
  const backup = mongoose.isValidObjectId(id) ? await BackupModel.findById(id).lean() : null;
  if (!backup) throw new HttpError(404, "Yedek bulunamadı.");
  const url = cloudinary.v2.utils.private_download_url(backup.publicId, "", { resource_type: "raw", type: "authenticated", expires_at: Math.floor(Date.now() / 1000) + 120 });
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new HttpError(502, `Yedek indirilemedi (HTTP ${response.status}).`);
  return decryptBackup(Buffer.from(await response.arrayBuffer()), process.env.BACKUP_ENCRYPTION_KEY ?? "");
};
