import crypto from "node:crypto";
import cloudinary from "cloudinary";
import multer from "multer";
import { HttpError } from "../../errors/HttpError.js";

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp", "image/avif"];

/** Tarayıcının bildirdiği türe güvenilmez; dosyanın ilk baytlarına bakılır. */
export const isImageBuffer = (buffer) => {
  if (!buffer || buffer.length < 12) return false;
  const ascii = buffer.toString("latin1", 0, 12);
  return (
    (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) ||
    ascii.startsWith("\x89PNG\r\n") ||
    ascii.startsWith("GIF8") ||
    (ascii.startsWith("RIFF") && ascii.endsWith("WEBP")) ||
    /^.{4}ftypavi[fs]/s.test(ascii)
  );
};

const publicIdFor = (name) => {
  const base = String(name ?? "").replace(/\.[^.]+$/, "").normalize("NFD").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  return `${base || "gorsel"}-${crypto.randomBytes(5).toString("hex")}`;
};

const cloudinaryStorage = (folder) => ({
  _handleFile(_req, file, callback) {
    const chunks = [];
    file.stream.on("error", callback);
    file.stream.on("data", (chunk) => chunks.push(chunk));
    file.stream.on("end", () => {
      const buffer = Buffer.concat(chunks);
      if (file.stream.truncated) return callback(null, { size: buffer.length });
      if (!isImageBuffer(buffer)) return callback(new HttpError(400, "Dosya geçerli bir görsel değil."));
      return cloudinary.v2.uploader
        .upload_stream({ folder, public_id: publicIdFor(file.originalname), resource_type: "image", timeout: 30_000 }, (error, result) =>
          error ? callback(new HttpError(502, "Görsel Cloudinary'ye yüklenemedi.")) : callback(null, { path: result.secure_url, filename: result.public_id, size: result.bytes }))
        .end(buffer);
    });
  },
  _removeFile(_req, file, callback) {
    if (!file.filename) return callback(null);
    return cloudinary.v2.uploader.destroy(file.filename).then(() => callback(null), callback);
  },
});

export const createImageUpload = (folder) => {
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
  cloudinary.v2.config({ cloud_name: CLOUDINARY_CLOUD_NAME, api_key: CLOUDINARY_API_KEY, api_secret: CLOUDINARY_API_SECRET });
  return multer({
    storage: cloudinaryStorage(folder),
    limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, callback) =>
      IMAGE_TYPES.includes(file.mimetype) ? callback(null, true) : callback(new HttpError(400, "Desteklenmeyen dosya tipi. JPEG, PNG, GIF, WebP veya AVIF yükleyin.")),
  });
};
