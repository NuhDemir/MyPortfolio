import { formBoolean } from "../../../../../shared/validation/zodHelpers.js";
import { z } from "zod";

const parseMaybeJson = (fallback) => (value) => {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return fallback;
    }
  }
  return value;
};

const stringListSchema = z.preprocess((value) => {
  if (value === undefined || value === null || value === "") return [];
  if (Array.isArray(value)) return value.map((v) => String(v).trim()).filter(Boolean);
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) return parsed.map((v) => String(v).trim()).filter(Boolean);
      } catch {
        // fall through to newline split
      }
    }
    return trimmed
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
  }
  return [];
}, z.array(z.string()));

const quoteItemSchema = z.object({
  text: z.string().trim().min(1),
  locator: z.string().trim().optional().default(""),
  note: z.string().trim().optional().default(""),
});

const quotesSchema = z.preprocess(
  parseMaybeJson([]),
  z.array(quoteItemSchema).default([]),
);

const audienceSchema = z.preprocess(
  parseMaybeJson({ idealFor: [], skipIf: [] }),
  z
    .object({
      idealFor: stringListSchema.optional().default([]),
      skipIf: stringListSchema.optional().default([]),
    })
    .default({ idealFor: [], skipIf: [] }),
);

const nullableEnum = (values) =>
  z.preprocess(
    (v) => (v === "" || v === undefined || v === null ? null : v),
    z.enum(values).nullable(),
  );

const curationSchema = z.preprocess(
  parseMaybeJson({}),
  z
    .object({
      status: nullableEnum(["okudum", "okuyorum", "referans", "sirada"]).optional().default(null),
      priceModel: nullableEnum(["ucretsiz", "ucretli", "freemium"]).optional().default(null),
      estimatedTime: z.string().trim().optional().default(""),
      releaseYear: z.preprocess(
        (v) => {
          if (v === "" || v === undefined || v === null) return null;
          const n = Number(v);
          return Number.isFinite(n) && n >= 1900 && n <= 2100 ? n : null;
        },
        z.number().int().min(1900).max(2100).nullable().optional().default(null),
      ),
      collection: z.string().trim().optional().default(""),
      progress: z.preprocess(
        (v) => (v === "" || v === undefined || v === null ? 0 : Math.min(100, Math.max(0, Math.round(Number(v) || 0)))),
        z.number().int().min(0).max(100).optional().default(0),
      ),
      priority: z.preprocess(
        (v) => (v === "" || v === undefined || v === null ? 5 : Math.min(10, Math.max(1, Math.round(Number(v) || 5)))),
        z.number().int().min(1).max(10).optional().default(5),
      ),
      verdict: z.string().trim().max(220).optional().default(""),
      isEssential: formBoolean().optional().default(false),
      lastReviewedAt: z.preprocess(
        (v) => {
          if (v === "" || v === undefined || v === null) return null;
          const d = v instanceof Date ? v : new Date(v);
          return Number.isNaN(d.getTime()) ? null : d;
        },
        z.date().nullable().optional().default(null),
      ),
    })
    .default({
      status: null,
      priceModel: null,
      estimatedTime: "",
      releaseYear: null,
      collection: "",
      progress: 0,
      priority: 5,
      verdict: "",
      isEssential: false,
      lastReviewedAt: null,
    }),
);

const linkItemSchema = z.object({
  label: z.string().trim().min(1),
  url: z.string().trim().url("Geçerli bir ek URL giriniz."),
});

const linksSchema = z.preprocess(
  parseMaybeJson([]),
  z.array(linkItemSchema).default([]),
);

const baseResourceSchema = {
  title: z.string().min(2, "Başlık en az 2 karakter olmalıdır."),
  url: z.string().url("Geçerli bir URL giriniz."),
  description: z.string().optional().default(""),
  type: z
    .enum(["kitap", "video", "makale", "kurs", "arac", "diger"])
    .optional()
    .default("diger"),
  tags: z
    .union([
      z.string().transform((value) =>
        value
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean)
      ),
      z.array(z.string()),
    ])
    .optional()
    .default([]),
  author: z.string().optional().default(""),
  rating: z
    .union([z.string(), z.number()])
    .transform((v) => Math.min(5, Math.max(0, Number(v) || 0)))
    .optional()
    .default(0),
  language: z.enum(["tr", "en", "de", "fr", "es"]).optional().default("tr"),
  difficulty: nullableEnum(["baslangic", "orta", "ileri", "uzman"])
    .optional()
    .default(null),
  notes: z.string().optional().default(""),
  whyRecommend: z.string().optional().default(""),
  keyTakeaways: stringListSchema.optional().default([]),
  quotes: quotesSchema.optional().default([]),
  audience: audienceSchema.optional().default({ idealFor: [], skipIf: [] }),
  curation: curationSchema.optional(),
  links: linksSchema.optional().default([]),
  coverImage: z.string().optional().default(""),
  coverImageFit: z.enum(["cover", "contain", "auto"]).optional().default("cover"),
  isActive: formBoolean().optional().default(true),
  isFeatured: formBoolean().optional().default(false),
};

export const createResourceSchema = z.object({
  ...baseResourceSchema,
});

export const updateResourceSchema = z.object({
  title: baseResourceSchema.title.optional(),
  url: baseResourceSchema.url.optional(),
  description: baseResourceSchema.description.optional(),
  type: baseResourceSchema.type.optional(),
  tags: baseResourceSchema.tags.optional(),
  author: baseResourceSchema.author.optional(),
  rating: baseResourceSchema.rating.optional(),
  language: baseResourceSchema.language.optional(),
  difficulty: baseResourceSchema.difficulty.optional(),
  notes: baseResourceSchema.notes.optional(),
  whyRecommend: baseResourceSchema.whyRecommend.optional(),
  keyTakeaways: baseResourceSchema.keyTakeaways.optional(),
  quotes: baseResourceSchema.quotes.optional(),
  audience: baseResourceSchema.audience.optional(),
  curation: baseResourceSchema.curation.optional(),
  links: baseResourceSchema.links.optional(),
  coverImage: baseResourceSchema.coverImage.optional(),
  coverImageFit: baseResourceSchema.coverImageFit.optional(),
  isActive: baseResourceSchema.isActive.optional(),
  isFeatured: baseResourceSchema.isFeatured.optional(),
});

export default {
  createResourceSchema,
  updateResourceSchema,
};
