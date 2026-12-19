import { useEffect, useState } from "react";
import * as THREE from "three";

/**
 * Loads SoundCloud artwork as a texture (upgraded from 100px "-large" to
 * 300px). SoundCloud's CDN sends CORS headers, so the canvas stays clean.
 * Returns null while loading / on error so callers can show their fallback.
 */
export const useArtworkTexture = (artworkUrl) => {
  const [tex, setTex] = useState(null);

  useEffect(() => {
    if (!artworkUrl) { setTex(null); return undefined; }
    let alive = true;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin("anonymous");
    loader.load(
      artworkUrl.replace("-large", "-t300x300"),
      (t) => {
        if (!alive) { t.dispose(); return; }
        t.colorSpace = THREE.SRGBColorSpace;
        setTex(t);
      },
      undefined,
      () => { if (alive) setTex(null); },
    );
    return () => { alive = false; };
  }, [artworkUrl]);

  useEffect(() => () => tex?.dispose(), [tex]);
  return tex;
};
