export const STATUS_META = {
  pending: { label: "Beklemede", shortLabel: "Bekleyen", tone: "pending" },
  approved: { label: "Onaylandı", shortLabel: "Onaylı", tone: "approved" },
  rejected: { label: "Reddedildi", shortLabel: "Reddedilen", tone: "rejected" },
  spam: { label: "Spam", shortLabel: "Spam", tone: "spam" },
};

const AVATAR_TONES = [
  "#c25934",
  "#2f6f5e",
  "#4c5f99",
  "#8c5638",
  "#6b5280",
  "#2d6b7c",
  "#96622b",
];

export const getAuthorInitials = (name = "") => {
  const clean = String(name || "A").trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
};

export const getAuthorTone = (seed = "") => {
  const str = String(seed || "anon");
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return AVATAR_TONES[hash % AVATAR_TONES.length];
};

export const formatCommentDate = (dateString) => {
  if (!dateString) return "—";
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("tr-TR", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export const formatRelativeCommentDate = (dateString) => {
  if (!dateString) return "—";
  const date = new Date(dateString);
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (!Number.isFinite(diffSec) || diffSec < 0) return formatCommentDate(dateString);
  if (diffSec < 60) return "az önce";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} dk önce`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} sa önce`;
  if (diffSec < 86400 * 7) return `${Math.floor(diffSec / 86400)} gün önce`;
  return date.toLocaleDateString("tr-TR", { day: "2-digit", month: "short" });
};

export const getCommentResourceInfo = (comment) => {
  const type = comment?.resourceType || "Blog";
  const rawRef = comment?.resourceId || comment?.blogId;
  const title =
    (typeof rawRef === "object" ? rawRef?.title : null) ||
    comment?.blogId?.title ||
    "Genel İçerik";
  const slug =
    (typeof rawRef === "object" ? rawRef?.slug : null) ||
    comment?.blogId?.slug ||
    null;
  const id =
    (typeof rawRef === "object" ? rawRef?._id || rawRef?.id : rawRef) || null;
  const publicUrl = slug
    ? type === "Project"
      ? `/projects/${slug}`
      : `/blog/${slug}`
    : null;

  return { type, title, slug, id, publicUrl };
};

export const truncateText = (text, maxLength = 140) => {
  if (!text || text.length <= maxLength) return text || "";
  return `${text.slice(0, maxLength).trimEnd()}…`;
};
