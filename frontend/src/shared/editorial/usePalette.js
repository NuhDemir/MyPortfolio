import { useEffect, useState } from "react";
import { loadArtwork } from "./imageStore.js";
import { FALLBACK_PALETTE } from "./palette.js";

/** Palette of a cover URL; keeps the previous palette until the new one is ready (no flash). */
export const usePalette = (url) => {
  const [palette, setPalette] = useState(FALLBACK_PALETTE);
  useEffect(() => {
    let alive = true;
    loadArtwork(url).then(({ palette: p }) => { if (alive) setPalette(p); });
    return () => { alive = false; };
  }, [url]);
  return palette;
};
