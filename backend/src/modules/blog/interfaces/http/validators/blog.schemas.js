import { z } from "zod";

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
  thumbnail: z.string().trim().optional(),
  thumbnailUrl: z.string().trim().optional(),
  isPublished: z.coerce.boolean().optional(),
  featured: z.coerce.boolean().optional(),
  allowComments: z.coerce.boolean().optional(),
  readingTime: z.coerce.number().min(0).optional(),
  status: z.enum(["draft", "published", "archived", "scheduled"]).optional(),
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
