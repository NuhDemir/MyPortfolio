import { z } from "zod";
import { SECTION_KEYS } from "../../../domain/aboutDefaults.js";

/* ── primitives ─────────────────────────────────────────────────────────── */
const text = (max) => z.string().trim().max(max);
const optText = (max) => text(max).optional().or(z.literal(""));
const reqText = (min, max) => z.string().trim().min(min).max(max);
/** Absolute http(s), site-relative ("/iletisim") or mailto: links. */
const link = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || /^(https?:\/\/|\/|mailto:|#)/i.test(v), { message: "Geçerli bir bağlantı değil (http(s)://, / veya mailto:)" });
const optLink = link.optional();
const order = z.coerce.number().int().min(0).max(1000).optional();
const dateish = text(20).refine((v) => v === "" || /^\d{4}(-\d{2}(-\d{2})?)?$/.test(v), { message: "Tarih YYYY, YYYY-MM ya da YYYY-MM-DD olmalı" }).optional();

/* ── legacy blocks (v1) ─────────────────────────────────────────────────── */
const statSchema = z.object({
  key: reqText(2, 40),
  label: reqText(2, 80),
  valueSource: z.enum(["static", "github"]).optional(),
  staticValue: z.union([z.string(), z.number()]).optional(),
  githubField: z.enum(["public_repos", "followers", "following", "public_gists"]).optional(),
  cta: z.object({ label: optText(80), url: optLink }).optional(),
  order,
});

const modalItemSchema = z.object({
  title: reqText(2, 120),
  body: reqText(2, 500),
  linkLabel: optText(80),
  linkUrl: optLink,
});

const serviceSchema = z.object({
  id: reqText(2, 50),
  iconUrl: optLink,
  iconBgColor: optText(50),
  title: reqText(2, 120),
  description: optText(800),
  order,
  image: optLink,
  problem: optText(1000),
  solution: optText(1000),
  desc: optText(1000),
  tech: z.array(reqText(1, 80)).optional(),
  links: z.array(z.object({ label: reqText(1, 80), url: link })).optional(),
  modal: z
    .object({
      heading: reqText(2, 120),
      lead: reqText(2, 600),
      sections: z.array(z.object({ title: reqText(2, 120), items: z.array(modalItemSchema).optional() })).optional(),
      footnote: optText(500),
      footnoteLinkLabel: optText(80),
      footnoteLinkUrl: optLink,
    })
    .optional(),
});

/* ── v2 blocks ──────────────────────────────────────────────────────────── */
const profileSchema = z.object({
  fullName: optText(120),
  displayName: optText(120),
  role: optText(120),
  roles: z.array(reqText(1, 80)).max(8).optional(),
  location: optText(120),
  timezone: optText(64).refine((tz) => {
    if (!tz) return true;
    try { new Intl.DateTimeFormat("en", { timeZone: tz }); return true; } catch { return false; }
  }, { message: "Geçersiz IANA saat dilimi (ör. Europe/Istanbul)" }),
  avatarUrl: optLink,
  avatarAlt: optText(160),
  email: z.string().trim().email().max(160).optional().or(z.literal("")),
  showEmail: z.boolean().optional(),
  resumeUrl: optLink,
  availability: z
    .object({ status: z.enum(["open", "limited", "busy"]).optional(), label: optText(80), note: optText(240) })
    .optional(),
});

const bioSchema = z.object({
  short: optText(300),
  paragraphs: z.array(reqText(1, 2000)).max(12).optional(),
  manifesto: optText(400),
});

const experienceSchema = z.object({
  id: optText(60),
  kind: z.enum(["work", "education", "teaching", "volunteer", "freelance", "project"]).optional(),
  title: reqText(2, 140),
  organization: optText(140),
  organizationUrl: optLink,
  location: optText(120),
  startDate: dateish,
  endDate: dateish,
  current: z.boolean().optional(),
  summary: optText(1200),
  highlights: z.array(reqText(1, 400)).max(12).optional(),
  tech: z.array(reqText(1, 60)).max(30).optional(),
  order,
});

const skillSchema = z.object({
  name: reqText(1, 60),
  category: z.enum(["language", "frontend", "backend", "mobile", "data", "devops", "design", "other"]).optional(),
  cadence: z.enum(["daily", "often", "familiar"]).optional(),
  note: optText(200),
  usedIn: z.array(reqText(1, 80)).max(12).optional(),
  level: z.coerce.number().min(0).max(100).optional(),
  years: z.coerce.number().min(0).max(60).optional(),
  icon: optLink,
  featured: z.boolean().optional(),
  order,
});

const credentialSchema = z.object({
  title: reqText(2, 160),
  issuer: optText(140),
  date: dateish,
  url: optLink,
  credentialId: optText(120),
  description: optText(600),
});

const ctaLink = z.object({ label: optText(80), url: optLink }).optional();

/** Every editable field of the About document. */
export const aboutContentShape = {
  header: z.object({ badge: optText(50), title: reqText(2, 120).optional(), subtitle: optText(300) }).optional(),
  profile: profileSchema.optional(),
  bio: bioSchema.optional(),
  principles: z.array(z.object({ title: reqText(2, 80), body: optText(400), order })).max(12).optional(),
  experiences: z.array(experienceSchema).max(40).optional(),
  skills: z.array(skillSchema).max(80).optional(),
  toolbox: z
    .array(z.object({ category: reqText(1, 80), items: z.array(z.object({ name: reqText(1, 80), note: optText(200), url: optLink })).max(30).optional() }))
    .max(12)
    .optional(),
  now: z
    .object({
      updatedAt: z.union([z.string(), z.date(), z.null()]).optional(),
      items: z.array(z.object({ label: optText(60), value: optText(300) })).max(10).optional(),
    })
    .optional(),
  certifications: z.array(credentialSchema).max(40).optional(),
  awards: z.array(credentialSchema).max(40).optional(),
  testimonials: z
    .array(z.object({ quote: reqText(4, 800), author: reqText(2, 120), role: optText(120), company: optText(120), avatarUrl: optLink, url: optLink }))
    .max(20)
    .optional(),
  languages: z.array(z.object({ name: reqText(1, 60), level: optText(80) })).max(12).optional(),
  interests: z.array(z.object({ name: reqText(1, 60), note: optText(200) })).max(24).optional(),
  facts: z.array(z.object({ label: reqText(1, 80), value: optText(160) })).max(16).optional(),
  faq: z.array(z.object({ question: reqText(4, 200), answer: optText(1200) })).max(20).optional(),
  socials: z
    .array(z.object({ platform: reqText(2, 40), label: optText(60), url: link, handle: optText(80), order }))
    .max(16)
    .optional(),
  cta: z.object({ title: optText(140), body: optText(400), primary: ctaLink, secondary: ctaLink }).optional(),
  sections: z
    .array(z.object({ key: z.enum(SECTION_KEYS), visible: z.boolean().optional(), order }))
    .max(SECTION_KEYS.length)
    .optional(),
  github: z.object({ username: text(60).optional(), profileUrl: optLink }).optional(),
  stats: z.array(statSchema).max(12).optional(),
  services: z.array(serviceSchema).max(20).optional(),
  seo: z
    .object({ title: optText(80), description: optText(180), keywords: z.array(reqText(1, 60)).max(20).optional(), ogImage: optLink })
    .optional(),
  isActive: z.boolean().optional(),
};

export const updateAboutSchema = z.object(aboutContentShape).strict();

/** Accepts the raw content or a full export envelope ({ format, content }). */
export const importAboutSchema = z
  .object({
    mode: z.enum(["merge", "replace"]).default("merge"),
    dryRun: z.boolean().default(false),
    note: optText(200),
    data: z.object({}).passthrough(),
  })
  .strict();

export const restoreRevisionSchema = z.object({ note: optText(200) }).strict();

/** Parses content and returns `{ ok, data, issues }` with readable paths. */
export const parseAboutContent = (input) => {
  const result = z.object(aboutContentShape).strip().safeParse(input);
  if (result.success) return { ok: true, data: result.data, issues: [] };
  return {
    ok: false,
    data: null,
    issues: result.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
  };
};

export default { updateAboutSchema, importAboutSchema, restoreRevisionSchema, parseAboutContent };
