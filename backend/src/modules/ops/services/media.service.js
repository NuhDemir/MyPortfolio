import mongoose from "mongoose";
import cloudinary from "cloudinary";
import { HttpError } from "../../../shared/errors/HttpError.js";
import { withBreaker } from "../../../shared/infrastructure/http/circuitBreaker.js";

/** Referans aranan koleksiyonlar; revizyon ve çöp kutusu da "kullanımda" sayılır. */
const SOURCES = ["blogs", "projects", "resources", "abouts", "blogrevisions", "projectrevisions", "resourcerevisions", "aboutrevisions", "users"];
const FOLDERS = /^(portfolio|resources|projects)(\/|$)/;

export const collectReferences = async () => {
  let haystack = "";
  for (const name of SOURCES) {
    for await (const doc of mongoose.connection.db.collection(name).find()) {
      haystack += `${JSON.stringify(doc).match(/res\.cloudinary\.com[^"\\\s)]+/g)?.join("\n") ?? ""}\n`;
    }
  }
  try {
    return `${haystack}\n${decodeURIComponent(haystack)}`;
  } catch {
    return haystack;
  }
};

const listPage = (cursor) =>
  withBreaker(
    "cloudinary",
    () => cloudinary.v2.api.resources({ type: "upload", max_results: 100, ...(cursor ? { next_cursor: cursor } : {}) }),
    { timeoutMs: 12_000 },
  );

const toItem = (asset, references) => ({
  publicId: asset.public_id,
  url: asset.secure_url,
  format: asset.format,
  bytes: asset.bytes,
  width: asset.width,
  height: asset.height,
  createdAt: asset.created_at,
  inUse: references.includes(asset.public_id),
});

export const listMedia = async (cursor) => {
  const [page, references] = await Promise.all([listPage(cursor), collectReferences()]);
  return { items: page.resources.map((asset) => toItem(asset, references)), nextCursor: page.next_cursor ?? null };
};

/** Yalnız içerik klasörlerindeki, 7 günden eski ve hiçbir yerde geçmeyen dosyalar. */
export const findOrphans = async (report = async () => {}) => {
  const references = await collectReferences();
  const orphans = [];
  let cursor;
  let scanned = 0;
  do {
    const page = await listPage(cursor);
    scanned += page.resources.length;
    orphans.push(
      ...page.resources
        .filter((asset) => FOLDERS.test(asset.public_id) && Date.now() - new Date(asset.created_at).getTime() > 7 * 86_400_000)
        .map((asset) => toItem(asset, references))
        .filter((asset) => !asset.inUse),
    );
    cursor = page.next_cursor;
    await report(cursor ? 50 : 95, `${scanned} dosya tarandı`);
  } while (cursor);
  return { scanned, orphanCount: orphans.length, orphanBytes: orphans.reduce((sum, item) => sum + (item.bytes ?? 0), 0), orphans: orphans.slice(0, 200) };
};

export const deleteMedia = async (publicIds) => {
  const ids = (Array.isArray(publicIds) ? publicIds : []).filter((id) => typeof id === "string").slice(0, 100);
  if (!ids.length) throw new HttpError(400, "Silinecek dosya seçilmedi.");
  const references = await collectReferences();
  const inUse = ids.filter((id) => references.includes(id));
  if (inUse.length) throw new HttpError(409, `${inUse.length} dosya hâlâ kullanımda; silinmedi.`, { details: { inUse } });
  const result = await cloudinary.v2.api.delete_resources(ids);
  return { deleted: Object.values(result.deleted ?? {}).filter((state) => state === "deleted").length };
};
