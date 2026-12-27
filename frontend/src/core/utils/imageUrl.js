/** Uzak görseli gösterileceği genişliğe göre ister (Cloudinary, Pexels, Unsplash). */
export const sizedImage = (url, width = 1200) => {
  const value = String(url ?? "");
  if (value.includes("res.cloudinary.com") && value.includes("/image/upload/") && !value.endsWith(".svg")) {
    return value.replace("/upload/f_auto,q_auto/", "/upload/").replace(/\/upload\/(?!.*c_limit)/, `/upload/f_auto,q_auto,c_limit,w_${width}/`);
  }
  if (/^https:\/\/images\.(pexels|unsplash)\.com\//.test(value)) {
    const target = new URL(value);
    target.searchParams.set("auto", target.hostname.includes("pexels") ? "compress" : "format");
    target.searchParams.set("w", String(width));
    return target.href;
  }
  return value;
};

/** Yarım kalmış kayıtlardaki yer tutucu adresleri (ör. "http://ss-ekle/…") eler. */
export const isPublicUrl = (url) => /^https?:\/\/[^/\s]+\.[a-z]{2,}(\/|$|\?|:)/i.test(String(url ?? "")) || String(url ?? "").startsWith("/");
