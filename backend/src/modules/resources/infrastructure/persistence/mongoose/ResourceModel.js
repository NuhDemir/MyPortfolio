import { contentLifecycle } from "../../../../../shared/infrastructure/database/contentLifecycle.plugin.js";
import mongoose from "mongoose";

const resourceSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
  },
  slug: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  },
  description: {
    type: String,
    default: "",
    trim: true,
  },
  url: {
    type: String,
    required: true,
    trim: true,
  },
  type: {
    type: String,
    enum: ["kitap", "video", "makale", "kurs", "arac", "diger"],
    default: "diger",
  },
  tags: [
    {
      type: String,
      trim: true,
    },
  ],
  coverImage: {
    type: String,
    default: null,
  },
  coverImageFit: {
    type: String,
    enum: ["cover", "contain", "auto"],
    default: "cover",
  },
  author: {
    type: String,
    default: "",
    trim: true,
  },
  rating: {
    type: Number,
    min: 0,
    max: 5,
    default: 0,
  },
  language: {
    type: String,
    default: "tr",
    enum: ["tr", "en", "de", "fr", "es"],
  },
  difficulty: {
    type: String,
    enum: ["baslangic", "orta", "ileri", "uzman", null],
    default: null,
  },
  notes: {
    type: String,
    default: "",
    trim: true,
  },
  whyRecommend: {
    type: String,
    default: "",
    trim: true,
  },
  keyTakeaways: [
    {
      type: String,
      trim: true,
    },
  ],
  quotes: [
    {
      text: { type: String, required: true, trim: true },
      locator: { type: String, default: "", trim: true },
      note: { type: String, default: "", trim: true },
    },
  ],
  audience: {
    idealFor: [{ type: String, trim: true }],
    skipIf: [{ type: String, trim: true }],
  },
  curation: {
    status: {
      type: String,
      enum: ["okudum", "okuyorum", "referans", "sirada", null],
      default: null,
    },
    priceModel: {
      type: String,
      enum: ["ucretsiz", "ucretli", "freemium", null],
      default: null,
    },
    estimatedTime: { type: String, default: "", trim: true },
    releaseYear: { type: Number, default: null },
    collection: { type: String, default: "", trim: true },
    progress: { type: Number, min: 0, max: 100, default: 0 },
    priority: { type: Number, min: 1, max: 10, default: 5 },
    verdict: { type: String, default: "", trim: true, maxlength: 220 },
    isEssential: { type: Boolean, default: false },
    lastReviewedAt: { type: Date, default: null },
  },
  linkHealth: {
    status: {
      type: String,
      enum: ["unknown", "ok", "broken"],
      default: "unknown",
    },
    statusCode: { type: Number, default: null },
    latencyMs: { type: Number, default: null },
    checkedAt: { type: Date, default: null },
    error: { type: String, default: "", trim: true },
  },
  links: [
    {
      label: { type: String, required: true, trim: true },
      url: { type: String, required: true, trim: true },
    },
  ],
  views: {
    type: Number,
    default: 0,
    min: 0,
  },
  upvotes: {
    type: Number,
    default: 0,
    min: 0,
  },
  clicks: {
    type: Number,
    default: 0,
    min: 0,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  isFeatured: {
    type: Boolean,
    default: false,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

resourceSchema.pre("validate", function () {
  if (this.title && !this.slug) {
    this.slug = this.title
      .toString()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim()
      .replace(/\s+/g, "-")
      .replace(/[^\w-]+/g, "")
      .replace(/--+/g, "-");
  }

});

resourceSchema.pre("save", function () {
  this.updatedAt = Date.now();
});

resourceSchema.index({ type: 1 });
resourceSchema.index({ tags: 1 });
resourceSchema.index({ language: 1 });
resourceSchema.index({ difficulty: 1 });
resourceSchema.index({ rating: -1 });
resourceSchema.index({ upvotes: -1 });
resourceSchema.index({ "curation.collection": 1 });
resourceSchema.index({ isActive: 1 });
resourceSchema.index({ isFeatured: 1 });
resourceSchema.index({ createdAt: -1 });
resourceSchema.index({ type: 1, isActive: 1 });
resourceSchema.index({ isFeatured: 1, isActive: 1 });
resourceSchema.index({ title: "text", description: "text" });

resourceSchema.virtual("typeDisplay").get(function () {
  const typeMap = {
    kitap: "Kitap",
    video: "Video",
    makale: "Makale",
    kurs: "Kurs",
    arac: "Araç",
    diger: "Diğer",
  };
  return typeMap[this.type] || this.type;
});

resourceSchema.virtual("difficultyDisplay").get(function () {
  const difficultyMap = {
    baslangic: "Başlangıç",
    orta: "Orta",
    ileri: "İleri",
    uzman: "Uzman",
  };
  return this.difficulty ? difficultyMap[this.difficulty] || this.difficulty : "";
});

resourceSchema.plugin(contentLifecycle, { basePath: "/kaynaklar", type: "resource" });

export const ResourceModel =
  mongoose.models.Resource || mongoose.model("Resource", resourceSchema);

export default ResourceModel;
