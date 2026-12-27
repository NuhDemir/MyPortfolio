/** Yüklemeden önce tarayıcıda küçültür ve WebP'ye çevirir; odak noktasına göre 16:9 kırpabilir. */
const PASS_THROUGH = new Set(["image/gif", "image/svg+xml"]);

export const cropRect = (width, height, ratio, focal = { x: 0.5, y: 0.5 }) => {
  if (!ratio) return { x: 0, y: 0, width, height };
  const cropWidth = Math.min(width, height * ratio);
  const cropHeight = cropWidth / ratio;
  const clamp = (value, max) => Math.min(Math.max(0, value), max);
  return { x: clamp(focal.x * width - cropWidth / 2, width - cropWidth), y: clamp(focal.y * height - cropHeight / 2, height - cropHeight), width: cropWidth, height: cropHeight };
};

export const optimizeImage = async (file, { maxWidth = 1920, quality = 0.82, ratio = null, focal } = {}) => {
  if (!file?.type?.startsWith("image/") || PASS_THROUGH.has(file.type) || typeof createImageBitmap === "undefined") return file;
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file;
  }
  const area = cropRect(bitmap.width, bitmap.height, ratio, focal);
  const scale = Math.min(1, maxWidth / area.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(area.width * scale);
  canvas.height = Math.round(area.height * scale);
  canvas.getContext("2d").drawImage(bitmap, area.x, area.y, area.width, area.height, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/webp", quality));
  // Tarayıcı WebP yazamıyorsa veya sonuç büyüdüyse özgün dosya kalır
  if (!blob || blob.type !== "image/webp" || (blob.size >= file.size && !ratio)) return file;
  return new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.webp`, { type: "image/webp" });
};
