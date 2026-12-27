import { formBoolean } from "../../../../../shared/validation/zodHelpers.js";
import { z } from "zod";

/**
 * v4 project content schemas. Shared by create/update (multipart bodies, so
 * nested values may arrive as JSON strings) and by the JSON import, which
 * validates every item and reports issues per item.
 */
const jsonPreprocess = (value) => {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
};
const json = (schema) => z.preprocess(jsonPreprocess, schema);

const text = (max) => z.string().trim().max(max);
/** Absolute http(s), site-relative ("/assets/x.mp4") or empty. */
const link = z
  .string()
  .trim()
  .max(800)
  .refine((v) => v === "" || /^(https?:\/\/|\/|mailto:)/i.test(v), { message: "Bağlantı http(s):// ya da / ile başlamalı." });
const partialDate = z
  .string()
  .trim()
  .regex(/^\d{4}(-\d{2}(-\d{2})?)?$/, { message: "Tarih YYYY, YYYY-AA ya da YYYY-AA-GG olmalı." });
const list = (schema, max = 60) => json(z.array(schema).max(max));

export const mediaSchema = z.object({
  type: z.enum(["image", "video", "none"]).optional(),
  url: link.optional(),
  poster: link.optional(),
  alt: text(200).optional(),
  caption: text(300).optional(),
});

export const chapterSchema = z.object({
  key: text(60).optional(),
  kicker: text(40).optional(),
  title: text(200).optional(),
  body: text(8000).optional(),
  layout: z.enum(["text", "split", "full", "quote", "stat"]).optional(),
  media: mediaSchema.optional(),
  quote: text(600).optional(),
  stat: z.object({ value: text(24).optional(), unit: text(16).optional(), label: text(80).optional() }).optional(),
});

export const v4FieldSchemas = {
  order: z.coerce.number().int().min(0).max(999).optional(),
  year: z.coerce.number().int().min(1990).max(2100).optional(),
  presentation: json(
    z.object({
      frame: z.enum(["browser", "phone", "tablet", "terminal", "none"]).optional(),
      theme: z.enum(["auto", "light", "dark"]).optional(),
      cover: z.enum(["image", "video"]).optional(),
      intro: text(160).optional(),
    }),
  ).optional(),
  summary: json(
    z.object({ pitch: text(600).optional(), audience: text(200).optional(), scope: text(200).optional() }),
  ).optional(),
  story: json(z.object({ hook: text(300).optional(), chapters: z.array(chapterSchema).max(24).optional() })).optional(),
  features: list(
    z.object({ title: text(120).min(1), description: text(600).optional(), icon: text(40).optional(), mediaUrl: link.optional() }),
    30,
  ).optional(),
  architecture: json(
    z.object({
      summary: text(1500).optional(),
      diagramUrl: link.optional(),
      layers: z
        .array(z.object({ name: text(80).optional(), description: text(300).optional(), items: z.array(text(80)).max(20).optional() }))
        .max(10)
        .optional(),
      flow: z.array(text(120)).max(16).optional(),
    }),
  ).optional(),
  decisions: list(
    z.object({
      title: text(160).optional(),
      context: text(800).optional(),
      decision: text(800).optional(),
      consequence: text(800).optional(),
      alternatives: z.array(text(80)).max(8).optional(),
    }),
    16,
  ).optional(),
  outcomes: list(
    z.object({ label: text(80).optional(), before: text(24).optional(), value: text(24).optional(), unit: text(16).optional(), note: text(200).optional() }),
    16,
  ).optional(),
  timeline: list(
    z.object({
      date: partialDate.optional(),
      title: text(120).optional(),
      description: text(400).optional(),
      kind: z.enum(["start", "milestone", "release", "pivot", "launch"]).optional(),
    }),
    30,
  ).optional(),
  learnings: list(text(400), 20).optional(),
  roadmap: list(z.object({ title: text(160).optional(), status: z.enum(["planned", "in-progress", "done"]).optional(), note: text(300).optional() }), 20).optional(),
  team: list(z.object({ name: text(80).optional(), role: text(80).optional(), url: link.optional() }), 20).optional(),
  testimonials: list(
    z.object({ quote: text(600).optional(), author: text(80).optional(), role: text(80).optional(), url: link.optional(), avatarUrl: link.optional() }),
    10,
  ).optional(),
};

/** v4 additions to existing sub-objects (merged into the v3 schemas). */
export const v4LinkFields = {
  appStore: link.optional(),
  playStore: link.optional(),
  video: link.optional(),
  article: link.optional(),
  other: z.array(z.object({ label: text(60).optional(), url: link.optional() })).max(10).optional(),
};

export const importProjectsSchema = z.object({
  data: z.unknown().refine((v) => v !== undefined && v !== null, { message: "data alanı zorunlu." }),
  mode: z.enum(["merge", "replace"]).default("merge"),
  dryRun: formBoolean().default(false),
  note: text(200).optional(),
});

export const restoreProjectRevisionSchema = z.object({ note: text(200).optional() }).optional().default({});

export const likeProjectSchema = z.object({ delta: z.coerce.number().int().min(-1).max(1).default(1) });
