import { paletteFromImage, FALLBACK_PALETTE } from "./palette.js";

/**
 * imageStore — loads and decodes each image once (CORS-enabled so it can be
 * sampled and uploaded to WebGL without main-thread decode jank) and memoises
 * both the decoded HTMLImageElement and its palette. Shared by DiscScene,
 * DiscAmbience, and the blog.
 */
const cache = new Map(); // url → Promise<{ img: HTMLImageElement|null, palette }>

export const loadArtwork = (url) => {
  if (!url) return Promise.resolve({ img: null, palette: FALLBACK_PALETTE });
  let p = cache.get(url);
  if (!p) {
    p = new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.referrerPolicy = "no-referrer";
      img.decoding = "async";
      const finish = () => resolve({ img, palette: paletteFromImage(img) });
      img.onload = () => {
        if (typeof img.decode === "function") {
          img.decode().then(finish).catch(finish);
        } else {
          finish();
        }
      };
      img.onerror = () => resolve({ img: null, palette: FALLBACK_PALETTE });
      img.src = url;
    });
    cache.set(url, p);
  }
  return p;
};

/** Warm the cache for covers that are about to scroll into view. */
export const prefetchArtwork = (urls) => urls.forEach((u) => u && loadArtwork(u));
