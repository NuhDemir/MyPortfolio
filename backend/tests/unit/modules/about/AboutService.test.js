import { jest } from "@jest/globals";
import { AboutService, AboutError, EXPORT_FORMAT } from "../../../../src/modules/about/application/services/AboutService.js";
import { AboutContent } from "../../../../src/modules/about/domain/entities/AboutContent.js";
import { parseAboutContent } from "../../../../src/modules/about/interfaces/http/validators/about.schemas.js";
import { SECTION_KEYS } from "../../../../src/modules/about/domain/aboutDefaults.js";

const baseDoc = () =>
  new AboutContent({
    id: "a1",
    header: { title: "Hakkımda", subtitle: "eski" },
    profile: { fullName: "Nuh Demir", email: "x@y.dev", showEmail: false },
    skills: [{ name: "React", category: "frontend", level: 90, order: 1 }],
    experiences: [{ id: "a", title: "Eğitmen", organization: "Deneyap", order: 1 }],
    sections: [{ key: "skills", visible: false, order: 1 }],
    github: { username: "NuhDemir", profileUrl: "https://github.com/NuhDemir" },
    meta: { version: 4 },
    isActive: true,
    schemaVersion: 2,
  });

const setup = (doc = baseDoc()) => {
  const aboutRepository = {
    getMain: jest.fn().mockResolvedValue(doc),
    createMain: jest.fn(),
    updateMain: jest.fn().mockImplementation(async (data) => new AboutContent({ ...data, meta: { version: 5 } })),
    saveRevision: jest.fn().mockResolvedValue({ id: "r1" }),
    listRevisions: jest.fn().mockResolvedValue([]),
    getRevision: jest.fn(),
    pruneRevisions: jest.fn().mockResolvedValue(0),
  };
  const service = new AboutService({
    aboutRepository,
    validateContent: parseAboutContent,
    clock: () => new Date("2026-12-19T10:00:00Z"),
  });
  return { service, aboutRepository };
};

describe("AboutService", () => {
  describe("public view", () => {
    it("hides private email and empties hidden sections", async () => {
      const { service } = setup();
      const pub = await service.getPublicAboutContent();
      expect(pub.profile.email).toBeUndefined();
      expect(pub.profile.showEmail).toBeUndefined();
      expect(pub.skills).toEqual([]);
      expect(pub.experiences).toHaveLength(1);
      expect(pub.sections.map((s) => s.key).sort()).toEqual([...SECTION_KEYS].sort());
    });

    it("throws 404 when the page is inactive", async () => {
      const doc = baseDoc();
      doc.isActive = false;
      const { service } = setup(doc);
      await expect(service.getPublicAboutContent()).rejects.toMatchObject({ status: 404 });
    });
  });

  describe("export", () => {
    it("wraps content in a versioned envelope without ids", async () => {
      const { service } = setup();
      const out = await service.exportContent();
      expect(out.format).toBe(EXPORT_FORMAT);
      expect(out.version).toBe(4);
      expect(out.exportedAt).toBe("2026-12-19T10:00:00.000Z");
      expect(out.content.id).toBeUndefined();
      expect(out.content.meta).toBeUndefined();
      expect(out.content.skills[0].name).toBe("React");
    });
  });

  describe("import", () => {
    it("dry run reports changes and writes nothing", async () => {
      const { service, aboutRepository } = setup();
      const res = await service.importContent({ data: { header: { subtitle: "yeni" } }, mode: "merge", dryRun: true });
      expect(res.changed).toBe(true);
      expect(res.changes.map((c) => c.field)).toContain("header");
      expect(aboutRepository.updateMain).not.toHaveBeenCalled();
      expect(aboutRepository.saveRevision).not.toHaveBeenCalled();
    });

    it("merge keeps untouched fields and snapshots before writing", async () => {
      const { service, aboutRepository } = setup();
      const res = await service.importContent({ data: { header: { subtitle: "yeni" } }, mode: "merge" });
      const written = aboutRepository.updateMain.mock.calls[0][0];
      expect(written.header).toEqual({ title: "Hakkımda", subtitle: "yeni" });
      expect(written.skills).toHaveLength(1);
      expect(aboutRepository.saveRevision).toHaveBeenCalledWith(expect.objectContaining({ reason: "import", version: 4 }));
      expect(res.revisionId).toBe("r1");
    });

    it("replace empties fields absent from the file", async () => {
      const { service, aboutRepository } = setup();
      await service.importContent({ data: { content: { header: { title: "Ben" } }, format: EXPORT_FORMAT }, mode: "replace" });
      const written = aboutRepository.updateMain.mock.calls[0][0];
      expect(written.skills).toEqual([]);
      expect(written.header.title).toBe("Ben");
      expect(written.github.username).toBe("NuhDemir");
    });

    it("rejects invalid content with readable issue paths", async () => {
      const { service } = setup();
      await expect(
        service.importContent({ data: { skills: [{ name: "", level: 500 }] } }),
      ).rejects.toMatchObject({ status: 422, details: { issues: expect.arrayContaining([expect.objectContaining({ path: "skills.0.level" })]) } });
    });

    it("rejects foreign or newer files", async () => {
      const { service } = setup();
      await expect(service.importContent({ data: { format: "other", content: {} } })).rejects.toBeInstanceOf(AboutError);
      await expect(service.importContent({ data: { format: EXPORT_FORMAT, schemaVersion: 99, content: {} } })).rejects.toBeInstanceOf(AboutError);
    });

    it("reports ignored unknown fields and no-op imports", async () => {
      const { service, aboutRepository } = setup();
      const res = await service.importContent({ data: { header: { title: "Hakkımda", subtitle: "eski" }, foo: 1 } });
      expect(res.ignoredFields).toEqual(["foo"]);
      expect(res.changed).toBe(false);
      expect(aboutRepository.updateMain).not.toHaveBeenCalled();
    });
  });

  describe("normalisation", () => {
    it("dedupes skills, slugs experience ids and clears end date when current", () => {
      const { service } = setup();
      const out = service.normalize({
        skills: [{ name: "React" }, { name: "react" }],
        experiences: [{ title: "Geliştirici", organization: "Şirket Ç", current: true, endDate: "2024" }],
      });
      expect(out.skills).toHaveLength(1);
      expect(out.experiences[0].id).toBe("sirket-c-gelistirici");
      expect(out.experiences[0].endDate).toBe("");
    });

    it("keeps every section once, in order", () => {
      const { service } = setup();
      const out = service.normalizeSections([{ key: "faq", order: 1 }, { key: "faq", order: 2 }, { key: "nope" }]);
      expect(out[0]).toEqual({ key: "faq", visible: true, order: 1 });
      expect(out).toHaveLength(SECTION_KEYS.length);
    });
  });

  describe("migration", () => {
    it("fills only empty v2 fields on a v1 document, after a snapshot", async () => {
      const doc = baseDoc();
      doc.schemaVersion = 1;
      const { service, aboutRepository } = setup(doc);
      await service.getAdminAboutContent();
      const written = aboutRepository.updateMain.mock.calls[0][0];
      expect(aboutRepository.saveRevision).toHaveBeenCalled();
      expect(written.schemaVersion).toBe(2);
      expect(written.skills).toHaveLength(1); // kept, not replaced by defaults
      expect(written.principles.length).toBeGreaterThan(0); // filled
      expect(written.header.subtitle).toBe("eski");
    });
  });

  describe("revisions", () => {
    it("restores a snapshot after saving the current state", async () => {
      const { service, aboutRepository } = setup();
      aboutRepository.getRevision.mockResolvedValue({ id: "r9", version: 2, snapshot: { header: { title: "Eski" } } });
      await service.restoreRevision("r9", { editorId: "u1" });
      expect(aboutRepository.saveRevision).toHaveBeenCalledWith(expect.objectContaining({ reason: "restore" }));
      expect(aboutRepository.updateMain.mock.calls[0][0].header.title).toBe("Eski");
    });

    it("404s on a missing revision", async () => {
      const { service, aboutRepository } = setup();
      aboutRepository.getRevision.mockResolvedValue(null);
      await expect(service.restoreRevision("nope")).rejects.toMatchObject({ status: 404 });
    });
  });
});
