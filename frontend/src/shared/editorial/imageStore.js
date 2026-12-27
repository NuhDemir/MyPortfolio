import { COVER_PALETTES } from "../data/coverPalettes.js";
import { paletteFromImage, FALLBACK_PALETTE } from "./palette.js";

/**
 * imageStore — loads and decodes each image once (CORS-enabled so it can be
 * sampled and uploaded to WebGL without main-thread decode jank) and memoises
 * the decoded HTMLImageElement. Palettes are computed only when asked for. Shared by DiscScene,
 * DiscAmbience, and the blog.
 */
const cache = new Map(); // url → Promise<{ img: HTMLImageElement|null }>

export const loadArtwork = (url) => {
  if (!url) return Promise.resolve({ img: null });
  let p = cache.get(url);
  if (!p) {
    p = new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.referrerPolicy = "no-referrer";
      img.decoding = "async";
      const finish = () => resolve({ img });
      img.onload = () => {
        if (typeof img.decode === "function") {
          img.decode().then(finish).catch(finish);
        } else {
          finish();
        }
      };
      img.onerror = () => resolve({ img: null });
      img.src = url;
    });
    cache.set(url, p);
  }
  return p;
};

/* ── Paletler ─────────────────────────────────────────────────────────────── */
const STORE_KEY = "cover-palettes-v1";
const MAX_STORED = 80;
const readStored = () => {
  try {
    return new Map(Object.entries(JSON.parse(localStorage.getItem(STORE_KEY)) ?? {}));
  } catch {
    return new Map();
  }
};
let stored = null; // ziyaretçinin tarayıcısında daha önce hesaplananlar

/** Koda gömülü ya da daha önce hesaplanmış palet; yoksa undefined. */
export const knownPalette = (url) => {
  if (!url) return undefined;
  if (Object.hasOwn(COVER_PALETTES, url)) return COVER_PALETTES[url];
  stored ??= readStored();
  return stored.get(url);
};

export const loadPalette = async (url) => {
  const known = knownPalette(url);
  if (known) return known;
  const { img } = await loadArtwork(url);
  const palette = img ? paletteFromImage(img) : FALLBACK_PALETTE;
  if (palette !== FALLBACK_PALETTE) {
    stored.set(url, palette);
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(Object.fromEntries([...stored].slice(-MAX_STORED))));
    } catch {
      // Depolama kapalıysa palet yalnız bu ziyaret boyunca saklanır
    }
  }
  return palette;
};

/** Warm the cache for covers that are about to scroll into view. */
export const prefetchArtwork = (urls) => urls.forEach((u) => u && loadArtwork(u));
