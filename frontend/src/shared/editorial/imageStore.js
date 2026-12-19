import { paletteFromImage, FALLBACK_PALETTE } from "./palette.js";

/**
 * imageStore — loads each image once (CORS-enabled so it can be sampled and
 * uploaded as a texture) and memoises the image + its palette. Shared by the disc homepage and the blog, so an image is fetched one time.
 */
const cache = new Map(); // url → Promise<{ img: HTMLImageElement|null, palette }>

export const loadArtwork = (url) => {
  if (!url) return Promise.resolve({ img: null, palette: FALLBACK_PALETTE });
  let p = cache.get(url);
  if (!p) {
    p = new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.decoding = "async";
      img.onload = () => resolve({ img, palette: paletteFromImage(img) });
      img.onerror = () => resolve({ img: null, palette: FALLBACK_PALETTE });
      img.src = url;
    });
    cache.set(url, p);
  }
  return p;
};

/** Warm the cache for covers that are about to scroll into view. */
export const prefetchArtwork = (urls) => urls.forEach((u) => u && loadArtwork(u));
