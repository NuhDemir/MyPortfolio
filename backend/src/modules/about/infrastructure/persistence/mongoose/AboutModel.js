import mongoose from "mongoose";

const ctaSchema = new mongoose.Schema(
  {
    label: {
      type: String,
      trim: true,
      maxlength: 80,
    },
    url: {
      type: String,
      trim: true,
    },
  },
  { _id: false },
);

const statSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    label: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    valueSource: {
      type: String,
      enum: ["static", "github"],
      default: "static",
    },
    staticValue: {
      type: mongoose.Schema.Types.Mixed,
      default: "",
    },
    githubField: {
      type: String,
      enum: ["public_repos", "followers", "following", "public_gists"],
      default: "public_repos",
    },
    cta: {
      type: ctaSchema,
      default: () => ({}),
    },
    order: {
      type: Number,
      default: 0,
    },
  },
  { _id: false },
);

const modalItemSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    body: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    linkLabel: {
      type: String,
      trim: true,
      maxlength: 80,
    },
    linkUrl: {
      type: String,
      trim: true,
    },
  },
  { _id: false },
);

const modalSectionSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    items: {
      type: [modalItemSchema],
      default: [],
    },
  },
  { _id: false },
);

const serviceModalSchema = new mongoose.Schema(
  {
    heading: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    lead: {
      type: String,
      required: true,
      trim: true,
      maxlength: 600,
    },
    sections: {
      type: [modalSectionSchema],
      default: [],
    },
    footnote: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    footnoteLinkLabel: {
      type: String,
      trim: true,
      maxlength: 80,
    },
    footnoteLinkUrl: {
      type: String,
      trim: true,
    },
  },
  { _id: false },
);

const linkSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true, maxlength: 80 },
    url: { type: String, required: true, trim: true },
  },
  { _id: false },
);

const serviceSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    iconUrl: {
      type: String,
      trim: true,
    },
    iconBgColor: {
      type: String,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 800,
    },
    order: {
      type: Number,
      default: 0,
    },
    image: {
      type: String,
      trim: true,
    },
    problem: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
    solution: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
    desc: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
    tech: {
      type: [String],
      default: [],
    },
    links: {
      type: [linkSchema],
      default: [],
    },
    modal: {
      type: serviceModalSchema,
    },
  },
  { _id: false },
);


/* ── v2: richer profile (all optional, so v1 documents stay valid) ───────── */
const str = (max, extra = {}) => ({ type: String, trim: true, maxlength: max, ...extra });
const ordered = { order: { type: Number, default: 0 } };
const sub = (definition) => new mongoose.Schema(definition, { _id: false });

const profileSchema = sub({
  fullName: str(120),
  displayName: str(120),
  role: str(120),
  roles: { type: [str(80)], default: [] },
  location: str(120),
  timezone: str(64),
  avatarUrl: str(500),
  avatarAlt: str(160),
  email: str(160, { lowercase: true }),
  showEmail: { type: Boolean, default: false },
  resumeUrl: str(500),
  availability: sub({
    status: { type: String, enum: ["open", "limited", "busy"], default: "open" },
    label: str(80),
    note: str(240),
  }),
});

const bioSchema = sub({
  short: str(300),
  paragraphs: { type: [str(2000)], default: [] },
  manifesto: str(400),
});

const principleSchema = sub({ title: str(80, { required: true }), body: str(400), ...ordered });

const experienceSchema = sub({
  id: str(60, { lowercase: true }),
  kind: { type: String, enum: ["work", "education", "teaching", "volunteer", "freelance", "project"], default: "work" },
  title: str(140, { required: true }),
  organization: str(140),
  organizationUrl: str(500),
  location: str(120),
  startDate: str(20),
  endDate: str(20),
  current: { type: Boolean, default: false },
  summary: str(1200),
  highlights: { type: [str(400)], default: [] },
  tech: { type: [str(60)], default: [] },
  ...ordered,
});

const skillSchema = sub({
  name: str(60, { required: true }),
  category: { type: String, enum: ["language", "frontend", "backend", "mobile", "data", "devops", "design", "other"], default: "other" },
  cadence: { type: String, enum: ["daily", "often", "familiar"] },
  note: str(200),
  usedIn: { type: [str(80)], default: [] },
  level: { type: Number, min: 0, max: 100 },
  years: { type: Number, min: 0, max: 60 },
  icon: str(500),
  featured: { type: Boolean, default: false },
  ...ordered,
});

const toolboxSchema = sub({
  category: str(80, { required: true }),
  items: { type: [sub({ name: str(80, { required: true }), note: str(200), url: str(500) })], default: [] },
});

const credentialSchema = sub({
  title: str(160, { required: true }),
  issuer: str(140),
  date: str(20),
  url: str(500),
  credentialId: str(120),
  description: str(600),
});

const testimonialSchema = sub({
  quote: str(800, { required: true }),
  author: str(120, { required: true }),
  role: str(120),
  company: str(120),
  avatarUrl: str(500),
  url: str(500),
});

const socialSchema = sub({
  platform: str(40, { lowercase: true, required: true }),
  label: str(60),
  url: str(500, { required: true }),
  handle: str(80),
  ...ordered,
});

const ctaLinkSchema = sub({ label: str(80), url: str(500) });

const aboutV2Fields = {
  schemaVersion: { type: Number, default: 2 },
  profile: { type: profileSchema, default: () => ({}) },
  bio: { type: bioSchema, default: () => ({}) },
  principles: { type: [principleSchema], default: [] },
  experiences: { type: [experienceSchema], default: [] },
  skills: { type: [skillSchema], default: [] },
  toolbox: { type: [toolboxSchema], default: [] },
  now: { type: sub({ updatedAt: Date, items: { type: [sub({ label: str(60), value: str(300) })], default: [] } }), default: () => ({}) },
  certifications: { type: [credentialSchema], default: [] },
  awards: { type: [credentialSchema], default: [] },
  testimonials: { type: [testimonialSchema], default: [] },
  languages: { type: [sub({ name: str(60, { required: true }), level: str(80) })], default: [] },
  interests: { type: [sub({ name: str(60, { required: true }), note: str(200) })], default: [] },
  facts: { type: [sub({ label: str(80, { required: true }), value: str(160) })], default: [] },
  faq: { type: [sub({ question: str(200, { required: true }), answer: str(1200) })], default: [] },
  socials: { type: [socialSchema], default: [] },
  cta: { type: sub({ title: str(140), body: str(400), primary: ctaLinkSchema, secondary: ctaLinkSchema }), default: () => ({}) },
  sections: { type: [sub({ key: str(40, { required: true }), visible: { type: Boolean, default: true }, ...ordered })], default: [] },
};

const aboutSchema = new mongoose.Schema(
  {
    ...aboutV2Fields,
    slug: {
      type: String,
      required: true,
      unique: true,
      default: "main",
      trim: true,
      lowercase: true,
    },
    header: {
      badge: {
        type: String,
        trim: true,
        maxlength: 50,
      },
      title: {
        type: String,
        required: true,
        trim: true,
        maxlength: 120,
      },
      subtitle: {
        type: String,
        trim: true,
        maxlength: 300,
      },
    },
    github: {
      username: {
        type: String,
        required: true,
        trim: true,
      },
      profileUrl: {
        type: String,
        required: true,
        trim: true,
      },
    },
    stats: {
      type: [statSchema],
      default: [],
    },
    services: {
      type: [serviceSchema],
      default: [],
    },
    seo: {
      title: {
        type: String,
        trim: true,
        maxlength: 80,
      },
      description: {
        type: String,
        trim: true,
        maxlength: 180,
      },
      keywords: {
        type: [String],
        default: [],
      },
      ogImage: {
        type: String,
        trim: true,
      },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    meta: {
      version: {
        type: Number,
        default: 1,
      },
      lastEditedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
      lastEditedAt: {
        type: Date,
        default: Date.now,
      },
    },
  },
  {
    timestamps: true,
  },
);

aboutSchema.pre("validate", function (next) {
  if (this.github?.username && !this.github?.profileUrl) {
    this.github.profileUrl = `https://github.com/${this.github.username}`;
  }

  next();
});

aboutSchema.index({ isActive: 1, updatedAt: -1 });

export const AboutModel =
  mongoose.models.About || mongoose.model("About", aboutSchema);

export default AboutModel;
