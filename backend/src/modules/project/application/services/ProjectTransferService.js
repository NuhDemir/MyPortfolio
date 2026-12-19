import { generateSlug } from "../../../../shared/utils/slug.js";
import {
  PROJECT_CONTENT_FIELDS,
  PROJECT_EXPORT_FORMAT,
  PROJECT_REQUIRED_FIELDS,
  PROJECT_SCHEMA_VERSION,
  PROJECT_TEMPLATE,
  clean,
  diffContent,
  mergeContent,
  toPortable,
  upgradeToV4,
} from "../../domain/projectContent.js";

const REVISIONS_TO_KEEP = 30;
const MAX_IMPORT_ITEMS = 100;
const LIST_SORT = { order: 1, priority: -1, createdAt: -1 };

const isObjectId = (v) => /^[0-9a-fA-F]{24}$/.test(String(v ?? ""));

/** Error with an HTTP status (and optional details) the controller forwards. */
export class ProjectError extends Error {
  constructor(message, status = 400, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

/**
 * ProjectTransferService — JSON export / import, revision history, restore
 * and the v3 → v4 migration. Persistence goes through the repository port;
 * validation is injected so this stays free of HTTP / zod concerns.
 */
export class ProjectTransferService {
  /**
   * @param {object} deps
   * @param {import("../../domain/repositories/ProjectRepository.js").ProjectRepository} deps.projectRepository
   * @param {(input: unknown) => { ok: boolean, data: object|null, issues: object[] }} [deps.validateContent]
   * @param {() => Date} [deps.clock]
   */
  constructor({ projectRepository, validateContent, clock = () => new Date() }) {
    this.projectRepository = projectRepository;
    this.validateContent = validateContent ?? ((data) => ({ ok: true, data, issues: [] }));
    this.clock = clock;
  }

  /* ── lookups ──────────────────────────────────────────────────────────── */
  async find(idOrSlug) {
    if (!idOrSlug) return null;
    if (isObjectId(idOrSlug)) {
      const byId = await this.projectRepository.findById(idOrSlug);
      if (byId) return byId;
    }
    return this.projectRepository.findBySlug(String(idOrSlug).toLowerCase());
  }

  async require(idOrSlug) {
    const project = await this.find(idOrSlug);
    if (!project) throw new ProjectError("Proje bulunamadı.", 404);
    return project;
  }

  /** What the admin edits: v4 shape (derived where still empty) + read-only meta. */
  portableOf(project, { meta = true } = {}) {
    const content = toPortable(upgradeToV4(project));
    if (!meta) return content;
    return {
      ...content,
      _meta: clean({
        id: project.id,
        revision: project.revision ?? 0,
        schemaVersion: project.schemaVersion ?? 3,
        views: project.views ?? 0,
        likes: project.likes ?? 0,
        createdAt: project.createdAt,
        updatedAt: project.updatedAt,
      }),
    };
  }

  envelope(items) {
    return {
      format: PROJECT_EXPORT_FORMAT,
      schemaVersion: PROJECT_SCHEMA_VERSION,
      exportedAt: this.clock().toISOString(),
      count: items.length,
      items,
    };
  }

  /* ── export ───────────────────────────────────────────────────────────── */
  async exportAll({ ids } = {}) {
    const all = await this.projectRepository.findAll({}, { sort: LIST_SORT });
    const wanted = ids?.length ? new Set(ids.map(String)) : null;
    const picked = wanted ? all.filter((p) => wanted.has(String(p.id)) || wanted.has(p.slug)) : all;
    return this.envelope(picked.map((p) => this.portableOf(p)));
  }

  async exportOne(idOrSlug) {
    return this.envelope([this.portableOf(await this.require(idOrSlug))]);
  }

  exportTemplate() {
    return { ...structuredClone(PROJECT_TEMPLATE), exportedAt: this.clock().toISOString() };
  }

  /* ── import ───────────────────────────────────────────────────────────── */
  extractItems(data) {
    let items;
    if (Array.isArray(data)) items = data;
    else if (data && typeof data === "object") {
      if (data.format && data.format !== PROJECT_EXPORT_FORMAT) {
        throw new ProjectError(`Biçim "${PROJECT_EXPORT_FORMAT}" olmalı, "${data.format}" bulundu.`, 400);
      }
      if (Array.isArray(data.items)) items = data.items;
      else if (data.project && typeof data.project === "object") items = [data.project];
      else if (data.title || data.slug) items = [data];
    }
    if (!items?.length) throw new ProjectError("JSON içinde proje bulunamadı (items[], tek proje nesnesi ya da dizi bekleniyor).", 400);
    if (items.length > MAX_IMPORT_ITEMS) throw new ProjectError(`Tek seferde en fazla ${MAX_IMPORT_ITEMS} proje içe aktarılabilir.`, 400);
    return items;
  }

  /** Builds the per-item plan (create / update / unchanged / invalid) without writing. */
  async plan(items, mode) {
    const existing = await this.projectRepository.findAll({});
    const bySlug = new Map(existing.map((p) => [p.slug, p]));
    const byExternal = new Map(existing.filter((p) => p.externalId).map((p) => [p.externalId, p]));
    const seen = new Set();

    return items.map((raw, index) => {
      const label = { index, title: raw?.title ?? null, slug: raw?.slug ?? null };
      const checked = this.validateContent(raw);
      if (!checked.ok) return { ...label, action: "invalid", issues: checked.issues };

      const { id: _ignored, ...item } = clean(checked.data);
      const slug = item.slug || generateSlug(item.title || "");
      if (!slug) return { ...label, action: "invalid", issues: [{ path: "slug", message: "title ya da slug zorunlu." }] };
      if (seen.has(slug)) return { ...label, slug, action: "invalid", issues: [{ path: "slug", message: `"${slug}" dosyada birden fazla kez geçiyor.` }] };
      seen.add(slug);

      const match = bySlug.get(slug) ?? (item.externalId ? byExternal.get(item.externalId) : undefined);
      const before = match ? this.portableOf(match, { meta: false }) : {};
      const after = match && mode === "merge" ? mergeContent(before, { ...item, slug }) : { ...item, slug };

      const missing = PROJECT_REQUIRED_FIELDS.filter((f) => !after[f]);
      if (missing.length) {
        return { ...label, slug, action: "invalid", issues: missing.map((f) => ({ path: f, message: `${f} zorunlu.` })) };
      }

      const changes = diffContent(before, after);
      const warnings = after.visuals?.thumbnailUrl ? [] : ["Kapak görseli (visuals.thumbnailUrl) yok: listede yer tutucu görünecek."];
      const action = !match ? "create" : changes.length ? "update" : "unchanged";
      return { index, slug, title: after.title, id: match?.id ?? null, action, changes, warnings, match, after };
    });
  }

  static summarize(plan) {
    const summary = { create: 0, update: 0, unchanged: 0, invalid: 0 };
    plan.forEach((p) => { summary[p.action] += 1; });
    return summary;
  }

  static publicPlan(plan) {
    return plan.map(({ match: _m, after: _a, ...rest }) => rest);
  }

  async importProjects({ data, mode = "merge", dryRun = false, note } = {}, { editorId } = {}) {
    const items = this.extractItems(data);
    const plan = await this.plan(items, mode);
    const summary = ProjectTransferService.summarize(plan);

    if (dryRun) return { dryRun: true, mode, summary, items: ProjectTransferService.publicPlan(plan) };
    if (summary.invalid) {
      throw new ProjectError("Bazı projeler geçersiz; hiçbir değişiklik uygulanmadı.", 422, {
        summary,
        items: ProjectTransferService.publicPlan(plan),
      });
    }

    const results = [];
    for (const step of plan) {
      if (step.action === "create") {
        const created = await this.projectRepository.create({ ...step.after, schemaVersion: PROJECT_SCHEMA_VERSION, revision: 1 });
        results.push({ ...step, id: created.id });
      } else if (step.action === "update") {
        await this.snapshot(step.match, { reason: "import", note, editorId });
        const unset = mode === "replace" ? PROJECT_CONTENT_FIELDS.filter((f) => !(f in step.after) && !PROJECT_REQUIRED_FIELDS.includes(f)) : [];
        await this.projectRepository.updateById(
          step.id,
          { ...step.after, schemaVersion: PROJECT_SCHEMA_VERSION, revision: (step.match.revision ?? 0) + 1 },
          { unset },
        );
        results.push(step);
      } else {
        results.push(step);
      }
    }
    return { dryRun: false, mode, summary, items: ProjectTransferService.publicPlan(results) };
  }

  /* ── revisions ────────────────────────────────────────────────────────── */
  /** Stores the project's current (raw, not derived) content before a change. */
  async snapshot(project, { reason = "update", note, editorId } = {}) {
    if (!project) return null;
    const revision = await this.projectRepository.createRevision({
      projectId: isObjectId(project.id) ? project.id : undefined,
      slug: project.slug,
      title: project.title,
      version: project.revision ?? 0,
      reason,
      note,
      snapshot: toPortable(project),
      editedBy: isObjectId(editorId) ? editorId : undefined,
    });
    if (isObjectId(project.id)) await this.projectRepository.pruneRevisions(project.id, REVISIONS_TO_KEEP);
    return revision;
  }

  /** Hook for the plain CRUD routes: snapshot by id before update / delete. */
  async snapshotById(id, options) {
    if (!isObjectId(id)) return null;
    return this.snapshot(await this.projectRepository.findById(id), options);
  }

  listRevisions({ projectId, slug, limit = 30 } = {}) {
    return this.projectRepository.listRevisions({ projectId, slug }, { limit: Math.min(50, Math.max(1, Number(limit) || 30)) });
  }

  async getRevision(id) {
    const revision = await this.projectRepository.findRevision(id);
    if (!revision) throw new ProjectError("Sürüm bulunamadı.", 404);
    return revision;
  }

  /** Restores a snapshot; re-creates the project if it was deleted. */
  async restoreRevision(id, { editorId, note } = {}) {
    const revision = await this.getRevision(id);
    const content = clean(revision.snapshot ?? {});
    const current = (revision.projectId && (await this.find(String(revision.projectId)))) || (await this.find(revision.slug));

    if (!current) {
      const created = await this.projectRepository.create({ ...content, schemaVersion: content.schemaVersion ?? PROJECT_SCHEMA_VERSION, revision: (revision.version ?? 0) + 1 });
      return { restored: true, created: true, project: this.portableOf(created) };
    }

    await this.snapshot(current, { reason: "restore", note: note || `v${revision.version} geri yüklenmeden önce`, editorId });
    const unset = PROJECT_CONTENT_FIELDS.filter((f) => !(f in content) && !PROJECT_REQUIRED_FIELDS.includes(f));
    const updated = await this.projectRepository.updateById(current.id, { ...content, revision: (current.revision ?? 0) + 1 }, { unset });
    return { restored: true, created: false, project: this.portableOf(updated) };
  }

  /* ── v3 → v4 migration (explicit, admin-triggered) ────────────────────── */
  async migrateAll({ dryRun = true, editorId } = {}) {
    const all = await this.projectRepository.findAll({});
    const items = [];
    for (const project of all) {
      const before = toPortable(project);
      const after = toPortable(upgradeToV4(project));
      const changes = diffContent(before, after);
      const pending = changes.length > 0 || (project.schemaVersion ?? 3) < PROJECT_SCHEMA_VERSION;
      items.push({ id: project.id, slug: project.slug, title: project.title, action: pending ? "update" : "unchanged", changes });
      if (!dryRun && pending) {
        await this.snapshot(project, { reason: "migrate", note: `Şema v${project.schemaVersion ?? 3} → v${PROJECT_SCHEMA_VERSION}`, editorId });
        await this.projectRepository.updateById(project.id, { ...after, schemaVersion: PROJECT_SCHEMA_VERSION, revision: (project.revision ?? 0) + 1 });
      }
    }
    return { dryRun, total: items.length, pending: items.filter((i) => i.action === "update").length, items };
  }
}

export const createProjectTransferService = (deps) => new ProjectTransferService(deps);

export default ProjectTransferService;
