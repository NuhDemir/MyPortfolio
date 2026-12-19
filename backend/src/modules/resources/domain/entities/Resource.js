export class Resource {
  constructor({
    id,
    title,
    slug,
    description = "",
    url,
    type = "diger",
    tags = [],
    coverImage = null,
    coverImageFit = "cover",
    author = "",
    rating = 0,
    language = "tr",
    difficulty = null,
    notes = "",
    whyRecommend = "",
    keyTakeaways = [],
    quotes = [],
    audience = { idealFor: [], skipIf: [] },
    curation = {
      status: null,
      priceModel: null,
      estimatedTime: "",
      releaseYear: null,
      collection: "",
    },
    links = [],
    views = 0,
    upvotes = 0,
    clicks = 0,
    isActive = true,
    isFeatured = false,
    createdAt,
    updatedAt,
  }) {
    this.id = id;
    this.title = title;
    this.slug = slug;
    this.description = description;
    this.url = url;
    this.type = type;
    this.tags = tags;
    this.coverImage = coverImage;
    this.coverImageFit = coverImageFit;
    this.author = author;
    this.rating = rating;
    this.language = language;
    this.difficulty = difficulty;
    this.notes = notes;
    this.whyRecommend = whyRecommend;
    this.keyTakeaways = keyTakeaways;
    this.quotes = quotes;
    this.audience = audience;
    this.curation = curation;
    this.links = links;
    this.views = views;
    this.upvotes = upvotes;
    this.clicks = clicks;
    this.isActive = isActive;
    this.isFeatured = isFeatured;
    this.createdAt = createdAt;
    this.updatedAt = updatedAt;
  }

  static fromPersistence(model) {
    if (!model) return null;

    const doc = typeof model.toObject === "function" ? model.toObject() : model;
    const rawCuration = doc.curation ?? {};
    const rawAudience = doc.audience ?? {};

    return new Resource({
      id: doc._id?.toString?.() ?? doc.id,
      title: doc.title,
      slug: doc.slug,
      description: doc.description,
      url: doc.url,
      type: doc.type,
      tags: Array.isArray(doc.tags) ? doc.tags : [],
      coverImage: doc.coverImage,
      coverImageFit: doc.coverImageFit || "cover",
      author: doc.author,
      rating: doc.rating,
      language: doc.language,
      difficulty: doc.difficulty,
      notes: doc.notes,
      whyRecommend: doc.whyRecommend || "",
      keyTakeaways: Array.isArray(doc.keyTakeaways) ? doc.keyTakeaways : [],
      quotes: Array.isArray(doc.quotes)
        ? doc.quotes.map((q) => ({
            text: q.text || "",
            locator: q.locator || "",
            note: q.note || "",
          }))
        : [],
      audience: {
        idealFor: Array.isArray(rawAudience.idealFor) ? rawAudience.idealFor : [],
        skipIf: Array.isArray(rawAudience.skipIf) ? rawAudience.skipIf : [],
      },
      curation: {
        status: rawCuration.status ?? null,
        priceModel: rawCuration.priceModel ?? null,
        estimatedTime: rawCuration.estimatedTime || "",
        releaseYear: rawCuration.releaseYear ?? null,
        collection: rawCuration.collection || "",
      },
      links: Array.isArray(doc.links)
        ? doc.links.map((l) => ({
            label: l.label || "",
            url: l.url || "",
          }))
        : [],
      views: Number(doc.views) || 0,
      upvotes: Number(doc.upvotes) || 0,
      clicks: Number(doc.clicks) || 0,
      isActive: doc.isActive,
      isFeatured: doc.isFeatured,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    });
  }
}

export default Resource;
