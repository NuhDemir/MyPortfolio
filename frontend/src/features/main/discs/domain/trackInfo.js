/**
 * trackInfo — normalises a SoundCloud widget "sound" into the shape the
 * disc homepage renders. The widget hydrates long playlists lazily, so every
 * field has a fallback (a sound can arrive as `{ id }` only).
 */

/** SoundCloud serves `-large` (100px) by default; discs need the 500px cut. */
export const hiResArtwork = (url) => (url ? url.replace(/-(large|t300x300|crop)\./, "-t500x500.") : "");

const yearOf = (sound) => {
  const raw = sound?.release_date || sound?.display_date || sound?.created_at;
  const y = raw ? new Date(raw).getFullYear() : NaN;
  return Number.isFinite(y) ? String(y) : "";
};

export const toDiscTrack = (sound, index) => {
  const artist = sound?.user?.username || "Nuh Demir";
  return {
    key: sound?.id != null ? `sc-${sound.id}` : `idx-${index}`,
    index,
    hydrated: Boolean(sound?.title),
    title: sound?.title || `Parça ${String(index + 1).padStart(2, "0")}`,
    artist,
    genre: sound?.genre || "",
    year: yearOf(sound),
    durationMs: sound?.duration || sound?.full_duration || 0,
    plays: sound?.playback_count ?? null,
    likes: sound?.likes_count ?? sound?.favoritings_count ?? null,
    art: hiResArtwork(sound?.artwork_url || sound?.user?.avatar_url),
    permalink: sound?.permalink_url || "",
  };
};

export const fmtClock = (ms) => {
  const t = Math.max(0, Math.round((ms || 0) / 1000));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  const mm = h ? String(m).padStart(2, "0") : String(m);
  return `${h ? `${h}:` : ""}${mm}:${String(s).padStart(2, "0")}`;
};

export const fmtCount = (n) => {
  if (n == null) return "";
  return new Intl.NumberFormat("tr-TR", { notation: n >= 10000 ? "compact" : "standard" }).format(n);
};

/** Placeholder discs while the widget is still booting. */
export const PLACEHOLDER_COUNT = 7;
export const placeholderTracks = () =>
  Array.from({ length: PLACEHOLDER_COUNT }, (_, i) => ({ ...toDiscTrack(null, i), key: `ph-${i}`, placeholder: true }));
