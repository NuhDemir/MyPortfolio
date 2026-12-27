/**
 * Sürümlü, idempotent şema geçişleri.
 *   npm run migrate            → bekleyenleri uygular
 *   npm run migrate -- --dry   → yalnız listeler
 * Uygulananlar `migrations` koleksiyonunda tutulur; aynı dosya iki kez koşmaz.
 */
import "dotenv/config";
import fs from "node:fs/promises";
import mongoose from "mongoose";

const directory = new URL("./migrations/", import.meta.url);

export const runMigrations = async (db, { dryRun = false, log = console.log } = {}) => {
  const ledger = db.collection("migrations");
  const applied = new Set((await ledger.find().toArray()).map((row) => row._id));
  const files = (await fs.readdir(directory)).filter((name) => /^\d{4}-.+\.js$/.test(name)).sort();
  const pending = files.filter((name) => !applied.has(name));
  for (const name of pending) {
    if (dryRun) {
      log(`bekliyor: ${name}`);
      continue;
    }
    const { up } = await import(new URL(name, directory));
    const result = await up(db);
    await ledger.insertOne({ _id: name, appliedAt: new Date(), result: result ?? null });
    log(`uygulandı: ${name}`, result ?? "");
  }
  if (!pending.length) log("Bekleyen geçiş yok.");
  return pending;
};

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, "/").split("/").pop())) {
  await mongoose.connect(process.env.MONGO_URI || process.env.MONGODB_URI);
  try {
    await runMigrations(mongoose.connection.db, { dryRun: process.argv.includes("--dry") });
  } finally {
    await mongoose.disconnect();
  }
}
