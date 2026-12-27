import { formBoolean } from "../../../../../shared/validation/zodHelpers.js";
import { z } from "zod";

const galleryItemSchema = z.object({
  url: z.string().trim().min(1),
  alt: z.string().trim().optional().default(""),
  caption: z.string().trim().optional().default(""),
  order: z.coerce.number().int().optional().default(0),
});

const tocItemSchema = z.object({
  level: z.coerce.number().int().min(1).max(6),
  title: z.string().trim().min(1),
  anchor: z.string().trim().min(1),
});

const seoSchema = z
  .object({
    title: z.string().trim().max(60).optional(),
    description: z.string().trim().max(160).optional(),
    keywords: z.array(z.string().trim()).optional(),
    ogImage: z.string().trim().optional(),
    canonicalUrl: z.string().trim().optional(),
    focusKeyword: z.string().trim().optional(),
    metaRobots: z
      .enum(["index,follow", "noindex,follow", "index,nofollow", "noindex,nofollow"])
      .optional(),
  })
  .partial();

const baseBlogSchema = {
  title: z.string().min(3, "Başlık en az 3 karakter olmalıdır."),
  slug: z.string().trim().optional(),
  content: z.string().min(10, "İçerik en az 10 karakter olmalıdır."),
  excerpt: z.string().trim().max(300).optional(),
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
    .optional(),
  category: z.string().optional(),
  contentType: z.enum(["markdown", "html", "rich-text"]).optional(),
  language: z.enum(["tr", "en", "de", "fr", "es"]).optional(),
  priority: z.coerce.number().int().min(1).max(10).optional(),
  thumbnail: z.string().trim().optional(),
  thumbnailUrl: z.string().trim().optional(),
  galleryImages: z.array(galleryItemSchema).optional(),
  tableOfContents: z.array(tocItemSchema).optional(),
  isPublished: formBoolean().optional(),
  publishedAt: z.union([z.string(), z.date(), z.null()]).optional(),
  scheduledFor: z.union([z.string(), z.date(), z.null()]).optional(),
  featured: formBoolean().optional(),
  allowComments: formBoolean().optional(),
  readingTime: z.coerce.number().min(0).optional(),
  status: z.enum(["draft", "published", "archived", "scheduled"]).optional(),
  seo: seoSchema.optional(),
  translationGroupId: z.string().uuid().nullable().optional(),
};

export const createBlogSchema = z.object({
  ...baseBlogSchema,
});

export const updateBlogSchema = z.object({
  ...baseBlogSchema,
  title: baseBlogSchema.title.optional(),
  content: baseBlogSchema.content.optional(),
});

export default {
  createBlogSchema,
  updateBlogSchema,
};
