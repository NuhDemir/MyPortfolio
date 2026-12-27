import { uploadBlogMedia } from "../services/blogService.js";
import { optimizeImage } from "./imageTools.js";

const MAX_BYTES = 5 * 1024 * 1024;

/** Görseli tarayıcıda küçültüp yükler, adresini döner. */
export const uploadImage = async (file, options) => {
  if (!file?.type.startsWith("image/")) throw new Error("Yalnızca görsel dosyası yükleyebilirsiniz.");
  const ready = await optimizeImage(file, options);
  if (ready.size > MAX_BYTES) throw new Error("Görsel küçültüldükten sonra da 5 MB sınırını aşıyor.");
  const { url } = await uploadBlogMedia(ready);
  if (!url) throw new Error("Yükleme tamamlandı ama görsel adresi gelmedi.");
  return url;
};
export const imageFiles = (transfer) => [...(transfer?.files ?? [])].filter((file) => file.type.startsWith("image/"));
export const nameToAlt = (file) => file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
