import { ABOUT_CONTENT_FIELDS } from "../../domain/entities/AboutContent.js";
import {
  ABOUT_SCHEMA_VERSION,
  DEFAULT_ABOUT_CONTENT,
  DEFAULT_SECTIONS,
  SECTION_KEYS,
} from "../../domain/aboutDefaults.js";

export const EXPORT_FORMAT = "nuhdemir.about";
const REVISIONS_TO_KEEP = 30;

const sortByOrder = (items = []) =>
  [...items].sort((a, b) => Number(a?.order ?? 0) - Number(b?.order ?? 0));

const withOrder = (items = []) =>
  sortByOrder(items).map((item, index) => ({ ...item, order: Number(item.order ?? index + 1) }));

const slugify = (value = "") =>
  String(value)
    .toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ö/g, "o").replace(/ç/g, "c")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

const isPlainObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

/** Error with an HTTP status the controller can forward. */
export class AboutError extends Error {
  constructor(message, status = 400, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export class AboutService {
  /**
   * @param {object} deps
   * @param {import("../../domain/repositories/AboutRepository.js").AboutRepository} deps.aboutRepository
   * @param {(input: unknown) => { ok: boolean, data: object|null, issues: object[] }} deps.validateContent
   * @param {() => Date} [deps.clock]
   */
  constructor({ aboutRepository, validateContent, clock = () => new Date() }) {
    this.aboutRepository = aboutRepository;
    this.validateContent = validateContent ?? ((data) => ({ ok: true, data, issues: [] }));
    this.clock = clock;
  }

  /* ── normalisation ───────────────────────────────────────────────────── */
  normalizeStats(stats = []) {
    return withOrder(stats).map((stat, index) => ({
      ...stat,
      key: stat.key || `stat-${index + 1}`,
      cta: stat.cta ?? {},
    }));
  }

  normalizeServices(services = []) {
    return withOrder(services).map((service, index) => ({
      ...service,
      id: service.id || `service-${index + 1}`,
      modal: service.modal
        ? {
            heading: service.modal.heading || service.title || "Service Details",
            lead: service.modal.lead || "",
            sections: Array.isArray(service.modal.sections) ? service.modal.sections : [],
            footnote: service.modal.footnote || "",
            footnoteLinkLabel: service.modal.footnoteLinkLabel || "",
            footnoteLinkUrl: service.modal.footnoteLinkUrl || "",
          }
        : undefined,
    }));
  }

  normalizeExperiences(experiences = []) {
    const seen = new Set();
    return withOrder(experiences).map((exp, index) => {
      let id = slugify(exp.id || `${exp.organization || ""}-${exp.title || ""}`) || `exp-${index + 1}`;
      while (seen.has(id)) id = `${id}-${index + 1}`;
      seen.add(id);
      return {
        ...exp,
        id,
        kind: exp.kind || "work",
        current: Boolean(exp.current),
        endDate: exp.current ? "" : exp.endDate || "",
        highlights: (exp.highlights || []).filter(Boolean),
        tech: [...new Set((exp.tech || []).map((t) => t.trim()).filter(Boolean))],
      };
    });
  }

  normalizeSkills(skills = []) {
    const seen = new Set();
    return withOrder(skills).filter((s) => {
      const key = s.name.toLocaleLowerCase("tr-TR");
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).map((s) => {
      const out = { ...s, category: s.category || "other" };
      if (s.level !== undefined) out.level = Math.round(Number(s.level));
      if (Array.isArray(s.usedIn)) out.usedIn = [...new Set(s.usedIn.map((u) => u.trim()).filter(Boolean))];
      return out;
    });
  }

  /** Every known section exactly once; unknown keys dropped, missing appended. */
  normalizeSections(sections = []) {
    const byKey = new Map();
    sortByOrder(sections).forEach((s) => {
      if (SECTION_KEYS.includes(s.key) && !byKey.has(s.key)) byKey.set(s.key, s);
    });
    const merged = [...byKey.values()];
    DEFAULT_SECTIONS.forEach((d) => { if (!byKey.has(d.key)) merged.push({ ...d, order: 1000 + d.order }); });
    return merged.map((s, index) => ({ key: s.key, visible: s.visible !== false, order: index + 1 }));
  }

  normalizeProfile(profile = {}) {
    if (!isPlainObject(profile)) return {};
    const roles = [...new Set((profile.roles || []).map((r) => r.trim()).filter(Boolean))];
    return {
      ...profile,
      roles,
      role: profile.role || roles[0] || "",
      availability: { status: "open", ...(profile.availability || {}) },
    };
  }

  /** Applies every normaliser to a (partial) payload. */
  normalize(payload = {}) {
    const out = { ...payload };
    if (Array.isArray(out.stats)) out.stats = this.normalizeStats(out.stats);
    if (Array.isArray(out.services)) out.services = this.normalizeServices(out.services);
    if (Array.isArray(out.experiences)) out.experiences = this.normalizeExperiences(out.experiences);
    if (Array.isArray(out.skills)) out.skills = this.normalizeSkills(out.skills);
    if (Array.isArray(out.sections)) out.sections = this.normalizeSections(out.sections);
    ["principles", "socials"].forEach((key) => { if (Array.isArray(out[key])) out[key] = withOrder(out[key]); });
    if (out.profile) out.profile = this.normalizeProfile(out.profile);
    if (out.github?.username && !out.github.profileUrl) out.github = { ...out.github, profileUrl: `https://github.com/${out.github.username}` };
    return out;
  }

  /* ── reads ───────────────────────────────────────────────────────────── */
  async ensureMainDocument() {
    const existing = await this.aboutRepository.getMain();
    if (!existing) {
      return this.aboutRepository.createMain({ ...DEFAULT_ABOUT_CONTENT, schemaVersion: ABOUT_SCHEMA_VERSION });
    }
    if ((existing.schemaVersion ?? 1) < ABOUT_SCHEMA_VERSION) return this.migrate(existing);
    return existing;
  }

  /** v1 → v2: fills only *empty* new fields from defaults; never overwrites. */
  upgradeContent(content) {
    const isEmpty = (v) => v == null || (Array.isArray(v) ? v.length === 0 : isPlainObject(v) && Object.keys(v).length === 0);
    const out = { ...content };
    const v1Fields = new Set(["header", "github", "stats", "services", "seo"]);
    [...ABOUT_CONTENT_FIELDS.objects, ...ABOUT_CONTENT_FIELDS.arrays].forEach((key) => {
      if (!v1Fields.has(key) && isEmpty(out[key]) && DEFAULT_ABOUT_CONTENT[key] !== undefined) out[key] = DEFAULT_ABOUT_CONTENT[key];
    });
    out.sections = this.normalizeSections(out.sections);
    return out;
  }

  async migrate(existing) {
    await this.snapshot(existing, { reason: "update", note: `Şema v${existing.schemaVersion ?? 1} → v${ABOUT_SCHEMA_VERSION} geçişi öncesi` });
    return this.aboutRepository.updateMain({
      ...this.upgradeContent(existing.toContent()),
      schemaVersion: ABOUT_SCHEMA_VERSION,
      meta: { lastEditedAt: this.clock() },
    });
  }

  async getAdminAboutContent() {
    const doc = await this.ensureMainDocument();
    return { ...doc, sections: this.normalizeSections(doc.sections) };
  }

  /**
   * Public view: hidden sections emptied, private fields removed, empty
   * collections kept as [] so the client can show its own empty states.
   */
  async getPublicAboutContent() {
    const doc = await this.ensureMainDocument();
    if (doc.isActive === false) throw new AboutError("Hakkımda sayfası şu an yayında değil.", 404);
    return this.toPublic(doc);
  }

  toPublic(doc) {
    const content = typeof doc.toContent === "function" ? doc.toContent() : { ...doc };
    const sections = this.normalizeSections(content.sections);
    const hidden = new Set(sections.filter((s) => !s.visible).map((s) => s.key));
    const sectionFields = {
      manifesto: [], principles: ["principles"], experience: ["experiences"], skills: ["skills"],
      services: ["services"], toolbox: ["toolbox"], certifications: ["certifications"], awards: ["awards"],
      testimonials: ["testimonials"], languages: ["languages"], interests: ["interests"], facts: ["facts"],
      faq: ["faq"], numbers: ["stats"],
    };
    hidden.forEach((key) => (sectionFields[key] || []).forEach((field) => { content[field] = []; }));
    if (hidden.has("now")) content.now = {};

    const profile = { ...(content.profile || {}) };
    if (!profile.showEmail) delete profile.email;
    delete profile.showEmail;

    return {
      ...content,
      profile,
      sections,
      updatedAt: doc.updatedAt,
      version: doc.meta?.version ?? 1,
    };
  }

  /* ── writes ──────────────────────────────────────────────────────────── */
  async snapshot(current, { reason, note, editorId }) {
    if (!current) return null;
    const content = typeof current.toContent === "function" ? current.toContent() : current;
    const revision = await this.aboutRepository.saveRevision({
      version: current.meta?.version ?? 0,
      reason,
      note,
      snapshot: content,
      editedBy: editorId,
    });
    await this.aboutRepository.pruneRevisions(REVISIONS_TO_KEEP);
    return revision;
  }

  /** Deep-merges objects; arrays in the patch replace whole arrays. */
  mergeContent(current = {}, patch = {}) {
    const out = { ...current };
    Object.entries(patch).forEach(([key, value]) => {
      if (value === undefined) return;
      out[key] = isPlainObject(value) && isPlainObject(current[key]) ? this.mergeContent(current[key], value) : value;
    });
    return out;
  }

  /** Full document from a payload: every field present, missing ones emptied. */
  completeContent(payload = {}) {
    const full = {};
    ABOUT_CONTENT_FIELDS.objects.forEach((key) => { full[key] = payload[key] ?? {}; });
    ABOUT_CONTENT_FIELDS.arrays.forEach((key) => { full[key] = payload[key] ?? []; });
    full.header = { title: "Hakkımda", ...full.header };
    full.github = { ...DEFAULT_ABOUT_CONTENT.github, ...full.github };
    full.isActive = payload.isActive ?? true;
    return full;
  }

  async persist(nextContent, { editorId }) {
    return this.aboutRepository.updateMain({
      ...nextContent,
      schemaVersion: ABOUT_SCHEMA_VERSION,
      meta: { lastEditedBy: editorId, lastEditedAt: this.clock() },
    });
  }

  async updateAboutContent(payload, { editorId } = {}) {
    const current = await this.ensureMainDocument();
    const next = this.mergeContent(current.toContent(), this.normalize(payload));
    await this.snapshot(current, { reason: "update", editorId });
    return this.persist(next, { editorId });
  }

  /* ── export / import ─────────────────────────────────────────────────── */
  async exportContent() {
    const doc = await this.ensureMainDocument();
    return {
      format: EXPORT_FORMAT,
      schemaVersion: ABOUT_SCHEMA_VERSION,
      exportedAt: this.clock().toISOString(),
      version: doc.meta?.version ?? 1,
      content: { ...doc.toContent(), sections: this.normalizeSections(doc.sections) },
    };
  }

  exportTemplate() {
    return {
      format: EXPORT_FORMAT,
      schemaVersion: ABOUT_SCHEMA_VERSION,
      exportedAt: this.clock().toISOString(),
      content: DEFAULT_ABOUT_CONTENT,
    };
  }

  /** Unwraps an export envelope (or accepts raw content). */
  unwrap(data) {
    if (!isPlainObject(data)) throw new AboutError("JSON bir nesne olmalı.");
    if ("content" in data) {
      if (data.format && data.format !== EXPORT_FORMAT) {
        throw new AboutError(`Bilinmeyen dosya biçimi: "${data.format}". Beklenen: "${EXPORT_FORMAT}".`);
      }
      if (Number(data.schemaVersion) > ABOUT_SCHEMA_VERSION) {
        throw new AboutError(`Dosya daha yeni bir şema sürümünden (${data.schemaVersion}); sunucu ${ABOUT_SCHEMA_VERSION} destekliyor.`);
      }
      return data.content;
    }
    return data;
  }

  /** Field-level summary of what an import would change. */
  diff(before = {}, after = {}) {
    const keys = [...ABOUT_CONTENT_FIELDS.objects, ...ABOUT_CONTENT_FIELDS.arrays, "isActive"];
    const changes = [];
    keys.forEach((key) => {
      const a = JSON.stringify(before[key] ?? null);
      const b = JSON.stringify(after[key] ?? null);
      if (a === b) return;
      const entry = { field: key, type: before[key] == null ? "added" : after[key] == null ? "removed" : "changed" };
      if (Array.isArray(before[key]) || Array.isArray(after[key])) {
        entry.before = (before[key] || []).length;
        entry.after = (after[key] || []).length;
      }
      changes.push(entry);
    });
    return changes;
  }

  async importContent({ data, mode = "merge", dryRun = false, note }, { editorId } = {}) {
    const raw = this.unwrap(data);
    const unknown = Object.keys(raw).filter(
      (k) => ![...ABOUT_CONTENT_FIELDS.objects, ...ABOUT_CONTENT_FIELDS.arrays, "isActive", "schemaVersion"].includes(k),
    );
    const { ok, data: parsed, issues } = this.validateContent(raw);
    if (!ok) throw new AboutError("İçe aktarılan JSON doğrulanamadı.", 422, { issues });

    const current = await this.ensureMainDocument();
    const currentContent = current.toContent();
    const normalized = this.normalize(parsed);
    const next = mode === "replace"
      ? this.completeContent(normalized)
      : this.mergeContent(currentContent, normalized);

    const changes = this.diff(currentContent, next);
    const report = { mode, dryRun, changes, ignoredFields: unknown, changed: changes.length > 0 };
    if (dryRun || !changes.length) return { ...report, content: null };

    const revision = await this.snapshot(current, { reason: "import", note, editorId });
    const saved = await this.persist(next, { editorId });
    return { ...report, revisionId: revision?.id ?? null, content: saved };
  }

  /* ── revisions ───────────────────────────────────────────────────────── */
  listRevisions(options) {
    return this.aboutRepository.listRevisions(options);
  }

  async getRevision(id) {
    const revision = await this.aboutRepository.getRevision(id);
    if (!revision) throw new AboutError("Revizyon bulunamadı.", 404);
    return revision;
  }

  async restoreRevision(id, { editorId, note } = {}) {
    const revision = await this.getRevision(id);
    const current = await this.ensureMainDocument();
    await this.snapshot(current, { reason: "restore", note: note || `v${revision.version} geri yüklendi`, editorId });
    return this.persist(this.completeContent(revision.snapshot), { editorId });
  }
}

export const createAboutService = (deps) => new AboutService(deps);

export default AboutService;
