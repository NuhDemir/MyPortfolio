/**
 * trackInfo — normalises a SoundCloud widget "sound" into the shape the
 * disc homepage renders. The widget hydrates long playlists lazily, so every
 * field has a fallback (a sound can arrive as `{ id }` only).
 */

/** SoundCloud serves `-large` (100px) by default; discs & backdrop need the 500px cut over HTTPS. */
export const hiResArtwork = (url) => {
  if (!url) return "";
  return url
    .replace(/^http:\/\//i, "https://")
    .replace(/-(large|t300x300|t200x200|crop|badge|small|tiny|mini)\./, "-t500x500.");
};

const yearOf = (sound) => {
  const raw = sound?.release_date || sound?.display_date || sound?.created_at;
  const y = raw ? new Date(raw).getFullYear() : NaN;
  return Number.isFinite(y) ? String(y) : "";
};

export const slugifyTrack = (title = "", fallback = "track") => {
  const trMap = { ç: "c", ğ: "g", ı: "i", İ: "i", ö: "o", ş: "s", ü: "u" };
  const s = String(title)
    .replace(/[çğıİöşü]/gi, (ch) => trMap[ch] || trMap[ch.toLowerCase()] || ch)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return s || fallback;
};

const parseTagList = (raw = "") => {
  if (!raw || typeof raw !== "string") return [];
  const tags = [];
  const regex = /"([^"]+)"|(\S+)/g;
  let m;
  while ((m = regex.exec(raw)) !== null) {
    const t = (m[1] || m[2] || "").trim();
    if (t) tags.push(t);
  }
  return tags.slice(0, 6);
};

export const toDiscTrack = (sound, index) => {
  const artist = sound?.user?.username || "Nuh Demir";
  const title = sound?.title || `Parça ${String(index + 1).padStart(2, "0")}`;
  const slug = sound?.permalink || slugifyTrack(title, `parca-${index + 1}`);
  return {
    key: sound?.id != null ? `sc-${sound.id}` : `idx-${index}`,
    id: sound?.id ?? null,
    index,
    slug,
    hydrated: Boolean(sound?.title),
    title,
    artist,
    genre: sound?.genre || "",
    year: yearOf(sound),
    durationMs: sound?.duration || sound?.full_duration || 0,
    plays: sound?.playback_count ?? null,
    likes: sound?.likes_count ?? sound?.favoritings_count ?? null,
    description: typeof sound?.description === "string" ? sound.description.trim() : "",
    tags: parseTagList(sound?.tag_list),
    art: hiResArtwork(sound?.artwork_url || sound?.user?.avatar_url),
    permalink: sound?.permalink_url || "",
  };
};

export const findTrackIndexByQuery = (tracks, query) => {
  if (!query || !Array.isArray(tracks) || tracks.length === 0) return -1;
  const q = slugifyTrack(query, "");
  if (!q) return -1;
  const bySlug = tracks.findIndex((t) => slugifyTrack(t.slug, "") === q || slugifyTrack(t.title, "") === q);
  if (bySlug >= 0) return bySlug;
  const num = Number(query);
  if (Number.isInteger(num) && num >= 1 && num <= tracks.length) return num - 1;
  return -1;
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
