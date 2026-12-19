/**
 * About — domain helpers. Pure functions that turn the API document (+ live
 * GitHub numbers) into what the page renders. No React, no fetch.
 */

export const SECTION_LABELS = {
  hero: "Giriş",
  manifesto: "Manifesto",
  numbers: "Rakamlar",
  principles: "İlkeler",
  experience: "Parça listesi",
  skills: "Krediler",
  services: "Neler yapıyorum",
  toolbox: "Araç kutusu",
  now: "Şu sıralar",
  certifications: "Sertifikalar",
  awards: "Ödüller",
  testimonials: "Söyledikleri",
  languages: "Diller",
  interests: "İlgi alanları",
  facts: "Künye",
  faq: "Sorular",
  contact: "İletişim",
};

export const KIND_LABELS = {
  work: "İş",
  education: "Eğitim",
  teaching: "Eğitmenlik",
  volunteer: "Gönüllü",
  freelance: "Serbest",
  project: "Proje",
};

export const CATEGORY_LABELS = {
  language: "Diller",
  frontend: "Frontend",
  backend: "Backend",
  mobile: "Mobil",
  data: "Veri",
  devops: "DevOps",
  design: "Tasarım",
  other: "Diğer",
};

/** Optional usage cadence — qualitative signal, never a score/percentage. */
export const CADENCE_LABELS = {
  daily: "Günlük",
  often: "Sık",
  familiar: "Aşina",
};

/** Default role/context line when a skill has no explicit `note`. */
export const CATEGORY_ROLES = {
  language: "Dil & tip sistemi",
  frontend: "Arayüz & etkileşim",
  backend: "Servis & API mimarisi",
  mobile: "Mobil uygulama",
  data: "Veritabanı & önbellek",
  devops: "Altyapı & dağıtım",
  design: "Arayüz & ürün tasarımı",
  other: "Araç & ekosistem",
};

export const AVAILABILITY = {
  open: { label: "Yeni projelere açığım", tone: "open" },
  limited: { label: "Sınırlı müsaitlik", tone: "limited" },
  busy: { label: "Şu an dolu", tone: "busy" },
};

const byOrder = (a, b) => Number(a?.order ?? 0) - Number(b?.order ?? 0);
const list = (v) => (Array.isArray(v) ? v : []);

/** "2023" | "2023-04" | "2023-04-12" → Date (start of that period). */
export const parsePartialDate = (value) => {
  const m = String(value || "").match(/^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/);
  if (!m) return null;
  return new Date(Number(m[1]), m[2] ? Number(m[2]) - 1 : 0, m[3] ? Number(m[3]) : 1);
};

const MONTHS = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
export const formatPartialDate = (value) => {
  const m = String(value || "").match(/^(\d{4})(?:-(\d{2}))?/);
  if (!m) return "";
  return m[2] ? `${MONTHS[Number(m[2]) - 1]} ${m[1]}` : m[1];
};

export const formatPeriod = ({ startDate, endDate, current }) => {
  const start = formatPartialDate(startDate);
  const end = current ? "Bugün" : formatPartialDate(endDate);
  if (!start) return end;
  return end && end !== start ? `${start} — ${end}` : start;
};

/** Whole months between start and end (or now); year-only ends count to year end. */
export const durationMonths = ({ startDate, endDate, current }, now = new Date()) => {
  const start = parsePartialDate(startDate);
  if (!start) return 0;
  let end = current ? now : parsePartialDate(endDate);
  if (!end) return 0;
  if (!current && /^\d{4}$/.test(String(endDate))) end = new Date(end.getFullYear(), 11, 31);
  return Math.max(1, (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth()) + 1);
};

export const formatDuration = (months) => {
  if (!months) return "";
  const y = Math.floor(months / 12);
  const m = months % 12;
  return [y ? `${y} yıl` : "", m ? `${m} ay` : ""].filter(Boolean).join(" ");
};

/** Years since the earliest work/teaching/freelance start. */
export const careerYears = (experiences, now = new Date()) => {
  const starts = experiences
    .filter((e) => e.kind !== "education")
    .map((e) => parsePartialDate(e.startDate))
    .filter(Boolean);
  if (!starts.length) return 0;
  const first = new Date(Math.min(...starts));
  return Math.max(1, Math.round((now - first) / (365.25 * 864e5)));
};

const statValue = (stat, github) => {
  if (stat.valueSource === "github" && github) {
    const map = { public_repos: github.repos, followers: github.followers, following: github.following, public_gists: github.gists };
    const v = map[stat.githubField];
    return Number.isFinite(v) ? v : null;
  }
  const n = Number(stat.staticValue);
  return Number.isFinite(n) && String(stat.staticValue).trim() !== "" ? n : stat.staticValue || null;
};

/** Number tiles: configured stats first, then derived ones that add signal. */
export const buildNumbers = (content, github, experiences, skills) => {
  const tiles = list(content.stats)
    .sort(byOrder)
    .map((s) => ({ key: s.key, label: s.label, value: statValue(s, github), href: s.cta?.url, hint: s.cta?.label }))
    .filter((t) => t.value !== null && t.value !== "");
  const has = new Set(tiles.map((t) => t.key));
  const years = careerYears(experiences);
  if (years && !has.has("years")) tiles.push({ key: "years", label: "Yıllık deneyim", value: years, suffix: "+" });
  if (github?.stars && !has.has("stars")) tiles.push({ key: "stars", label: "GitHub yıldızı", value: github.stars });
  if (skills.length && !has.has("skills")) tiles.push({ key: "skills", label: "Teknoloji", value: skills.length });
  return tiles.slice(0, 6);
};

/** The whole page, ready to render. */
export const toAboutView = (content, github) => {
  if (!content) return null;
  const sections = list(content.sections).filter((s) => s.visible !== false).sort(byOrder).map((s) => s.key);
  const experiences = list(content.experiences).sort(byOrder).map((e) => ({
    ...e,
    period: formatPeriod(e),
    months: durationMonths(e),
    kindLabel: KIND_LABELS[e.kind] || KIND_LABELS.work,
  }));
  const longest = Math.max(1, ...experiences.map((e) => e.months));
  experiences.forEach((e) => { e.share = e.months / longest; });

  // Cross-reference where each technology appears across experiences & services.
  const usedInByTech = new Map();
  const addUsage = (techName, label) => {
    if (!techName || !label) return;
    const key = String(techName).trim().toLocaleLowerCase("tr-TR");
    if (!usedInByTech.has(key)) usedInByTech.set(key, []);
    const arr = usedInByTech.get(key);
    if (!arr.includes(label)) arr.push(label);
  };
  experiences.forEach((e) => {
    const label = e.organization || e.title;
    list(e.tech).forEach((t) => addUsage(t, label));
  });
  list(content.services).forEach((s) => {
    list(s.tech).forEach((t) => addUsage(t, s.title));
  });

  const skills = list(content.skills).sort(byOrder).map((s) => {
    const key = String(s.name || "").trim().toLocaleLowerCase("tr-TR");
    const derived = usedInByTech.get(key) || [];
    const explicit = list(s.usedIn).filter(Boolean);
    const usedIn = [...new Set([...explicit, ...derived])];
    return {
      ...s,
      category: s.category || "other",
      categoryLabel: CATEGORY_LABELS[s.category] || CATEGORY_LABELS.other,
      roleNote: s.note || CATEGORY_ROLES[s.category] || CATEGORY_ROLES.other,
      cadenceLabel: s.cadence ? CADENCE_LABELS[s.cadence] || s.cadence : "",
      usedIn,
    };
  });
  const categories = [...new Set(skills.map((s) => s.category || "other"))];
  const profile = content.profile || {};
  const name = profile.displayName || profile.fullName || content.header?.title || "";
  const roles = list(profile.roles).length ? profile.roles : [profile.role].filter(Boolean);

  return {
    sections,
    name,
    profile: { ...profile, roles, availability: { status: "open", ...(profile.availability || {}) } },
    header: content.header || {},
    bio: { paragraphs: [], ...(content.bio || {}) },
    principles: list(content.principles).sort(byOrder),
    experiences,
    kinds: [...new Set(experiences.map((e) => e.kind || "work"))],
    skills,
    categories,
    services: list(content.services).sort(byOrder),
    toolbox: list(content.toolbox),
    now: content.now || {},
    certifications: list(content.certifications),
    awards: list(content.awards),
    testimonials: list(content.testimonials),
    languages: list(content.languages),
    interests: list(content.interests),
    facts: list(content.facts),
    faq: list(content.faq),
    socials: list(content.socials).sort(byOrder),
    cta: content.cta || {},
    seo: content.seo || {},
    github: content.github || {},
    numbers: buildNumbers(content, github, experiences, skills),
    githubLanguages: github?.languages || [],
    updatedAt: content.updatedAt,
  };
};

/** Which sections actually have something to show. */
export const hasContent = (view, key) => {
  switch (key) {
    case "hero": case "contact": return true;
    case "manifesto": return Boolean(view.bio.manifesto || view.bio.paragraphs.length);
    case "numbers": return view.numbers.length > 0;
    case "experience": return view.experiences.length > 0;
    case "now": return list(view.now.items).length > 0;
    default: return list(view[key]).length > 0;
  }
};

/* ── exports for the outside world ──────────────────────────────────────── */
const vEscape = (s = "") => String(s).replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/[,;]/g, (c) => `\\${c}`);

/** vCard 3.0 for "Rehbere ekle". Only public fields. */
export const buildVCard = (view, pageUrl) => {
  const p = view.profile;
  const [first, ...rest] = String(p.fullName || view.name).split(" ");
  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${vEscape(rest.join(" "))};${vEscape(first)};;;`,
    `FN:${vEscape(p.fullName || view.name)}`,
    p.role && `TITLE:${vEscape(p.role)}`,
    p.email && `EMAIL;TYPE=INTERNET:${p.email}`,
    p.location && `ADR;TYPE=WORK:;;;${vEscape(p.location)};;;`,
    pageUrl && `URL:${pageUrl}`,
    ...view.socials.map((s) => `X-SOCIALPROFILE;TYPE=${vEscape(s.platform)}:${s.url}`),
    view.bio.short && `NOTE:${vEscape(view.bio.short)}`,
    "END:VCARD",
  ];
  return lines.filter(Boolean).join("\r\n");
};

/** schema.org Person for search engines. */
export const buildPersonJsonLd = (view, pageUrl) => ({
  "@context": "https://schema.org",
  "@type": "Person",
  name: view.profile.fullName || view.name,
  jobTitle: view.profile.role || undefined,
  description: view.bio.short || view.seo.description || undefined,
  url: pageUrl,
  image: view.profile.avatarUrl ? new URL(view.profile.avatarUrl, pageUrl).href : undefined,
  address: view.profile.location ? { "@type": "PostalAddress", addressLocality: view.profile.location } : undefined,
  sameAs: view.socials.map((s) => s.url),
  knowsAbout: view.skills.map((s) => s.name),
  knowsLanguage: view.languages.map((l) => l.name),
  alumniOf: view.experiences.filter((e) => e.kind === "education" && e.organization).map((e) => ({ "@type": "EducationalOrganization", name: e.organization })),
});
