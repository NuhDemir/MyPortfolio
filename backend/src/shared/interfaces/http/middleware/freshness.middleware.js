import mongoose from "mongoose";
import { HttpError } from "../../../errors/HttpError.js";

/**
 * İyimser kilit: istemci düzenlemeye başladığı sürümün `updatedAt` değerini
 * If-Match ile yollar; kayıt o arada değiştiyse 409 döner, üzerine yazılmaz.
 */
export const requireFresh = (Model) => async (req, _res, next) => {
  const expected = Date.parse(req.get("if-match")?.replace(/^W\/|"/g, "") ?? "");
  if (!Number.isFinite(expected) || !mongoose.isValidObjectId(req.params.id)) return next();
  const current = await Model.findById(req.params.id).select("updatedAt").lean();
  if (current?.updatedAt && new Date(current.updatedAt).getTime() !== expected) {
    throw new HttpError(409, "Bu kayıt siz düzenlerken başka bir oturumda değişti.", {
      code: "EDIT_CONFLICT",
      details: { updatedAt: current.updatedAt },
    });
  }
  return next();
};

/** Herkese açık okumalar: kısa tarayıcı/CDN önbelleği + SWR. Yönetici yanıtı saklanmaz. */
export const publicCache = (maxAge = 30, swr = 300) => (req, res, next) => {
  res.vary("Cookie");
  if (!req.user) res.set("Cache-Control", `public, max-age=${maxAge}, stale-while-revalidate=${swr}`);
  next();
};
