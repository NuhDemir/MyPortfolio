import { ProjectTransferService, ProjectError } from "../../../../src/modules/project/application/services/ProjectTransferService.js";
import { validateProjectContent } from "../../../../src/modules/project/interfaces/http/validators/project.schemas.js";
import { PROJECT_EXPORT_FORMAT, upgradeToV4, toPortable, diffContent, mergeContent } from "../../../../src/modules/project/domain/projectContent.js";

/** In-memory repository implementing the ProjectRepository port. */
const createRepo = (seed = []) => {
  let seq = 0;
  const oid = () => (++seq).toString(16).padStart(24, "a");
  const projects = new Map(seed.map((p) => { const id = oid(); return [id, { ...p, id }]; }));
  const revisions = [];
  return {
    projects,
    revisions,
    findAll: async () => [...projects.values()].map((p) => structuredClone(p)),
    findById: async (id) => (projects.has(id) ? structuredClone(projects.get(id)) : null),
    findBySlug: async (slug) => structuredClone([...projects.values()].find((p) => p.slug === slug) ?? null),
    create: async (data) => { const id = oid(); projects.set(id, { ...structuredClone(data), id }); return structuredClone(projects.get(id)); },
    updateById: async (id, data, { unset = [] } = {}) => {
      const cur = projects.get(id);
      if (!cur) return null;
      unset.forEach((k) => delete cur[k]);
      Object.entries(data).forEach(([k, v]) => { if (v !== undefined) cur[k] = structuredClone(v); });
      return structuredClone(cur);
    },
    createRevision: async (r) => { const rev = { ...structuredClone(r), id: oid(), createdAt: new Date().toISOString() }; revisions.push(rev); return rev; },
    listRevisions: async ({ projectId }) => revisions.filter((r) => !projectId || r.projectId === projectId).map(({ snapshot: _snapshot, ...r }) => r),
    findRevision: async (id) => revisions.find((r) => r.id === id) ?? null,
    pruneRevisions: async () => 0,
  };
};

const legacy = {
  slug: "carsi",
  title: "Çarşı",
  tagline: "Pazar ruhunun modern yüzü",
  description: "MERN e-ticaret platformu. Hızlı ve dinamik.",
  revision: 2,
  context: { platform: "Web Application", startDate: "2025-03-01T00:00:00.000Z" },
  visuals: { thumbnailUrl: "https://img/carsi.jpg" },
  caseStudy: {
    problem: { title: "Hantal altyapılar", description: "Sayfalar yavaş." },
    solution: { title: "SPA", description: "Anlık filtreleme." },
    challenges: [{ title: "State", description: "Context + reducer." }],
    metrics: [{ label: "LCP", value: "0.9", unit: "sn" }],
  },
};

const setup = (seed = [legacy]) => {
  const repo = createRepo(seed);
  const service = new ProjectTransferService({ projectRepository: repo, validateContent: validateProjectContent, clock: () => new Date("2026-12-19T10:00:00Z") });
  return { repo, service };
};

describe("projectContent (domain)", () => {
  it("upgradeToV4 derives story, outcomes, year and frame without overwriting authored fields", () => {
    const v4 = upgradeToV4(legacy);
    expect(v4.story.chapters.map((c) => c.key)).toEqual(["problem", "solution", "challenge-1"]);
    expect(v4.outcomes).toEqual([{ label: "LCP", value: "0.9", unit: "sn" }]);
    expect(v4.year).toBe(2025);
    expect(v4.presentation.frame).toBe("browser");
    const authored = upgradeToV4({ ...legacy, story: { chapters: [{ key: "mine", title: "x" }] }, presentation: { frame: "phone" } });
    expect(authored.story.chapters).toHaveLength(1);
    expect(authored.presentation.frame).toBe("phone");
  });

  it("infers a phone frame for mobile projects", () => {
    expect(upgradeToV4({ ...legacy, context: { platform: "iOS & Android (React Native)" } }).presentation.frame).toBe("phone");
  });

  it("toPortable strips Mongo internals and empty values", () => {
    const out = toPortable({ ...legacy, _id: "x", __v: 3, views: 9, tags: [], technologies: [{ _id: "t", name: "React" }] });
    expect(out).not.toHaveProperty("views");
    expect(out).not.toHaveProperty("tags");
    expect(out.technologies).toEqual([{ name: "React" }]);
  });

  it("mergeContent merges objects and replaces arrays; diffContent lists nested keys", () => {
    const merged = mergeContent({ context: { role: "A", teamSize: 1 }, tags: ["a"] }, { context: { role: "B" }, tags: ["b"] });
    expect(merged).toEqual({ context: { role: "B", teamSize: 1 }, tags: ["b"] });
    expect(diffContent({ context: { role: "A" } }, { context: { role: "B" } })).toEqual([{ field: "context.role", from: "A", to: "B" }]);
  });
});

describe("ProjectTransferService", () => {
  it("exports a v4 envelope with meta", async () => {
    const { service } = setup();
    const out = await service.exportAll();
    expect(out.format).toBe(PROJECT_EXPORT_FORMAT);
    expect(out.count).toBe(1);
    expect(out.items[0].story.chapters.length).toBeGreaterThan(0);
    expect(out.items[0]._meta.revision).toBe(2);
  });

  it("re-importing an unchanged export is a no-op", async () => {
    const { service, repo } = setup();
    const exported = await service.exportAll();
    const result = await service.importProjects({ data: exported });
    expect(result.summary).toEqual({ create: 0, update: 0, unchanged: 1, invalid: 0 });
    expect(repo.revisions).toHaveLength(0);
  });

  it("dry run plans create + update without writing", async () => {
    const { service, repo } = setup();
    const result = await service.importProjects({
      dryRun: true,
      data: { format: PROJECT_EXPORT_FORMAT, items: [{ slug: "carsi", tagline: "Yeni vaat" }, { title: "Yeni Proje", description: "Açıklama" }] },
    });
    expect(result.summary).toMatchObject({ create: 1, update: 1 });
    expect(result.items[0].changes).toEqual([expect.objectContaining({ field: "tagline", to: "Yeni vaat" })]);
    expect(result.items[1].slug).toBe("yeni-proje");
    expect(result.items[1].warnings.length).toBe(1);
    expect(repo.projects.size).toBe(1);
  });

  it("applies a merge import, snapshots the previous state and bumps the revision", async () => {
    const { service, repo } = setup();
    await service.importProjects({ data: { slug: "carsi", timeline: [{ date: "2025-03", title: "Başlangıç", kind: "start" }] }, note: "zaman çizelgesi" });
    const saved = [...repo.projects.values()][0];
    expect(saved.timeline).toHaveLength(1);
    expect(saved.caseStudy.problem.title).toBe("Hantal altyapılar");
    expect(saved.revision).toBe(3);
    expect(saved.schemaVersion).toBe(4);
    expect(repo.revisions[0]).toMatchObject({ reason: "import", version: 2, note: "zaman çizelgesi" });
  });

  it("replace mode clears fields missing from the item but keeps identity", async () => {
    const { service, repo } = setup();
    await service.importProjects({ mode: "replace", data: { slug: "carsi", title: "Çarşı", description: "Kısa." } });
    const saved = [...repo.projects.values()][0];
    expect(saved.caseStudy).toBeUndefined();
    expect(saved.title).toBe("Çarşı");
  });

  it("rejects the whole import when any item is invalid", async () => {
    const { service, repo } = setup();
    await expect(
      service.importProjects({ data: [{ title: "Tamam", description: "x" }, { title: "Bozuk", description: "x", timeline: [{ date: "mart" }] }] }),
    ).rejects.toMatchObject({ status: 422 });
    expect(repo.projects.size).toBe(1);
  });

  it("flags duplicate slugs and unknown formats", async () => {
    const { service } = setup();
    const plan = await service.importProjects({ dryRun: true, data: [{ title: "A", description: "x" }, { title: "A", description: "y" }] });
    expect(plan.items[1].action).toBe("invalid");
    await expect(service.importProjects({ data: { format: "other", items: [] } })).rejects.toBeInstanceOf(ProjectError);
  });

  it("restores a revision, and re-creates a deleted project", async () => {
    const { service, repo } = setup();
    await service.importProjects({ data: { slug: "carsi", tagline: "Değişti" } });
    const [rev] = repo.revisions;
    await service.restoreRevision(rev.id);
    expect([...repo.projects.values()][0].tagline).toBe("Pazar ruhunun modern yüzü");

    repo.projects.clear();
    const result = await service.restoreRevision(rev.id);
    expect(result.created).toBe(true);
    expect(repo.projects.size).toBe(1);
  });

  it("migrateAll dry-runs by default and writes v4 when asked", async () => {
    const { service, repo } = setup();
    const dry = await service.migrateAll();
    expect(dry.pending).toBe(1);
    expect([...repo.projects.values()][0].story).toBeUndefined();
    await service.migrateAll({ dryRun: false });
    const saved = [...repo.projects.values()][0];
    expect(saved.story.chapters.length).toBe(3);
    expect(repo.revisions[0].reason).toBe("migrate");
  });
});
