/** Content fields of the About document (everything an export carries). */
export const ABOUT_CONTENT_FIELDS = Object.freeze({
  objects: ["header", "profile", "bio", "now", "cta", "github", "seo"],
  arrays: [
    "principles", "experiences", "skills", "toolbox", "certifications", "awards",
    "testimonials", "languages", "interests", "facts", "faq", "socials",
    "sections", "stats", "services",
  ],
});

export class AboutContent {
  constructor(props = {}) {
    const { id, slug = "main", isActive = true, meta = {}, schemaVersion = 1, createdAt, updatedAt } = props;
    this.id = id;
    this.slug = slug;
    this.schemaVersion = schemaVersion;
    ABOUT_CONTENT_FIELDS.objects.forEach((key) => { this[key] = props[key] ?? {}; });
    ABOUT_CONTENT_FIELDS.arrays.forEach((key) => { this[key] = Array.isArray(props[key]) ? props[key] : []; });
    this.isActive = isActive;
    this.meta = meta;
    this.createdAt = createdAt;
    this.updatedAt = updatedAt;
  }

  /** Plain content (no ids / meta / timestamps) — the shape of an export. */
  toContent() {
    const out = { schemaVersion: this.schemaVersion, isActive: this.isActive };
    ABOUT_CONTENT_FIELDS.objects.forEach((key) => { out[key] = this[key]; });
    ABOUT_CONTENT_FIELDS.arrays.forEach((key) => { out[key] = this[key]; });
    return out;
  }

  static fromPersistence(model) {
    if (!model) return null;
    const doc = typeof model.toObject === "function" ? model.toObject() : model;
    return new AboutContent({
      ...doc,
      id: doc._id?.toString?.() ?? doc.id,
      isActive: doc.isActive !== false,
      schemaVersion: doc.schemaVersion ?? 1,
    });
  }
}

export default AboutContent;
