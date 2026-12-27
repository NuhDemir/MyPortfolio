import { useEffect, useState } from "react";
import { loadPalette, knownPalette } from "./imageStore.js";
import { FALLBACK_PALETTE } from "./palette.js";

/** Kapağın paleti. Bilinen kapakta ilk çizimde hazırdır; yenisinde hesaplanana dek önceki palet kalır. */
export const usePalette = (url) => {
  const [computed, setComputed] = useState(FALLBACK_PALETTE);
  const known = knownPalette(url);
  useEffect(() => {
    if (known) {
      setComputed(known); // sonraki bilinmeyen kapak hesaplanırken bu renkte kalsın
      return undefined;
    }
    let alive = true;
    loadPalette(url).then((palette) => alive && setComputed(palette));
    return () => {
      alive = false;
    };
  }, [known, url]);
  return known ?? computed;
};
