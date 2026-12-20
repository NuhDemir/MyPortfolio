import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  exportProjectEnvelope,
  exportProjectsEnvelope,
  getProjectRevision,
  getProjectTemplate,
  importProjectsJson,
  listProjectRevisions,
  migrateProjects,
  restoreProjectRevision,
  uploadProjectMedia,
} from "../services/projectService";
import { appendMediaToPayload, patchMediaSlotInPayload } from "../utils/jsonMediaSlots.js";
import { downloadJson } from "./useAboutTransfer";

export const PROJECT_FORMAT = "nuhdemir.projects";
const DRAFT_KEY = "admin-projects-json-draft";
const ARRAYS = ["tags", "technologies", "galleryImages", "features", "decisions", "outcomes", "timeline", "learnings", "roadmap", "team", "testimonials"];
const stamp = () => new Date().toISOString().slice(0, 10);

/** Items of an import payload: envelope, array, {project} or a single project. */
const itemsOf = (data) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  if (data?.project) return [data.project];
  if (data?.title || data?.slug) return [data];
  return null;
};

/**
 * Light client-side check before hitting the server: parse errors with a
 * line number, envelope format, required identity and obvious type mistakes.
 * The server's zod schema stays the source of truth.
 */
export const validateProjectsJson = (value) => {
  const text = String(value || "").trim();
  if (!text) return { valid: false, errors: [] };
  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    const pos = Number((e.message.match(/position (\d+)/) || [])[1]);
    const line = Number.isFinite(pos) ? text.slice(0, pos).split("\n").length : null;
    return { valid: false, errors: [`JSON ayrıştırılamadı${line ? ` (satır ${line})` : ""}: ${e.message}`] };
  }
  const errors = [];
  if (data?.format && data.format !== PROJECT_FORMAT) errors.push(`Biçim "${PROJECT_FORMAT}" olmalı, "${data.format}" bulundu.`);
  const items = itemsOf(data);
  if (!items?.length) errors.push("Proje bulunamadı: items[], dizi ya da tek proje nesnesi bekleniyor.");
  (items || []).forEach((p, i) => {
    const at = `#${i + 1}${p?.slug ? ` (${p.slug})` : ""}`;
    if (!p || typeof p !== "object") { errors.push(`${at}: nesne olmalı.`); return; }
    if (!p.slug && !p.title) errors.push(`${at}: title ya da slug zorunlu.`);
    ARRAYS.forEach((k) => { if (p[k] !== undefined && !Array.isArray(p[k])) errors.push(`${at}: "${k}" bir dizi olmalı.`); });
    if (p.story?.chapters !== undefined && !Array.isArray(p.story.chapters)) errors.push(`${at}: story.chapters bir dizi olmalı.`);
    (p.timeline || []).forEach((t, j) => {
      if (t?.date && !/^\d{4}(-\d{2}(-\d{2})?)?$/.test(t.date)) errors.push(`${at}: timeline[${j}].date YYYY, YYYY-AA ya da YYYY-AA-GG olmalı.`);
    });
  });
  return { valid: errors.length === 0, errors, formatted: JSON.stringify(data, null, 2), data, count: items?.length ?? 0 };
};

/** State + actions of the projects "JSON & Sürümler" panel. */
export const useProjectTransfer = ({ onApplied } = {}) => {
  const [json, setJson] = useState(() => {
    try { return localStorage.getItem(DRAFT_KEY) || ""; } catch { return ""; }
  });
  const [mode, setMode] = useState("merge");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState("");
  const [plan, setPlan] = useState(null);
  const [message, setMessage] = useState(null);
  const [issues, setIssues] = useState([]);
  const [revisions, setRevisions] = useState([]);
  const [revisionFilter, setRevisionFilter] = useState("");
  const [migration, setMigration] = useState(null);
  const skipPlanResetRef = useRef(false);

  const validation = useMemo(() => validateProjectsJson(json), [json]);

  useEffect(() => {
    try { json ? localStorage.setItem(DRAFT_KEY, json) : localStorage.removeItem(DRAFT_KEY); } catch { /* quota */ }
    if (skipPlanResetRef.current) {
      skipPlanResetRef.current = false;
      return;
    }
    setPlan(null);
  }, [json, mode]);

  const run = useCallback(async (label, fn) => {
    setBusy(label);
    setMessage(null);
    setIssues([]);
    try {
      return await fn();
    } catch (error) {
      setMessage({ tone: "error", text: error.message });
      setIssues(error.issues || []);
      if (error.items?.length) setPlan({ dryRun: true, failed: true, items: error.items, summary: error.summary });
      return null;
    } finally {
      setBusy("");
    }
  }, []);

  const loadRevisions = useCallback(
    () => run("revisions", async () => setRevisions(await listProjectRevisions({ projectId: revisionFilter, limit: 40 }))),
    [run, revisionFilter],
  );
  useEffect(() => { loadRevisions(); }, [loadRevisions]);

  const put = (data, text) => { setJson(JSON.stringify(data, null, 2)); setMessage({ tone: "ok", text }); };

  const loadAll = useCallback(() => run("load", async () => {
    const data = await exportProjectsEnvelope();
    put(data, `${data.count} proje editöre yüklendi.`);
  }), [run]);

  const loadOne = useCallback((idOrSlug) => run(`load:${idOrSlug}`, async () => {
    const data = await exportProjectEnvelope(idOrSlug);
    put(data, `"${data.items[0]?.title}" editöre yüklendi.`);
  }), [run]);

  const exportFile = useCallback(() => run("export", async () => {
    const data = await exportProjectsEnvelope();
    downloadJson(data, `projeler-${stamp()}.json`);
    setMessage({ tone: "ok", text: `${data.count} proje indirildi.` });
  }), [run]);

  const copyExport = useCallback(() => run("copy", async () => {
    await navigator.clipboard.writeText(JSON.stringify(await exportProjectsEnvelope(), null, 2));
    setMessage({ tone: "ok", text: "JSON panoya kopyalandı." });
  }), [run]);

  const loadTemplate = useCallback(() => run("template", async () => {
    put(await getProjectTemplate(), "Şablon yüklendi: slug'ı değiştirip yeni proje olarak içe aktarabilirsin.");
  }), [run]);

  const pickFile = useCallback((event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 2_000_000) { setMessage({ tone: "error", text: "Dosya çok büyük (en fazla 2 MB)." }); return; }
    const reader = new FileReader();
    reader.onload = () => { setJson(String(reader.result || "")); setMessage({ tone: "ok", text: `${file.name} yüklendi.` }); };
    reader.readAsText(file);
  }, []);

  const format = useCallback(() => { if (validation.formatted) setJson(validation.formatted); }, [validation]);

  const dryRun = useCallback(() => run("preview", async () => {
    if (!validation.valid) throw new Error("Önce JSON hatalarını düzelt.");
    const result = await importProjectsJson({ data: validation.data, mode, dryRun: true });
    setPlan(result);
    const { create, update } = result.summary;
    if (!create && !update && !result.summary.invalid) setMessage({ tone: "ok", text: "Değişiklik yok: projeler zaten aynı." });
  }), [run, validation, mode]);

  const apply = useCallback(() => run("apply", async () => {
    const result = await importProjectsJson({ data: validation.data, mode, dryRun: false, note });
    const { create, update } = result.summary;
    setPlan(null);
    setNote("");
    setMessage({ tone: "ok", text: `${create} proje eklendi, ${update} proje güncellendi. Önceki hâller sürüm geçmişinde.` });
    await loadRevisions();
    onApplied?.();
  }), [run, validation, mode, note, loadRevisions, onApplied]);

  const restore = useCallback((id) => run(`restore:${id}`, async () => {
    const result = await restoreProjectRevision(id);
    setMessage({ tone: "ok", text: result.created ? "Silinmiş proje geri getirildi." : "Sürüm geri yüklendi; mevcut hâl de geçmişe eklendi." });
    await loadRevisions();
    onApplied?.();
  }), [run, loadRevisions, onApplied]);

  const openRevision = useCallback((id, { download = false } = {}) => run(`open:${id}`, async () => {
    const rev = await getProjectRevision(id);
    const envelope = { format: PROJECT_FORMAT, schemaVersion: 4, exportedAt: rev.createdAt, items: [rev.snapshot] };
    if (download) downloadJson(envelope, `proje-${rev.slug}-v${rev.version}.json`);
    else put(envelope, `"${rev.title}" v${rev.version} editöre açıldı.`);
  }), [run]);

  const checkMigration = useCallback(() => run("migrate-check", async () => setMigration(await migrateProjects(true))), [run]);
  const runMigration = useCallback(() => run("migrate", async () => {
    const result = await migrateProjects(false);
    setMigration(null);
    setMessage({ tone: "ok", text: `${result.pending} proje v4 biçimine taşındı (öncesi sürüm geçmişinde).` });
    await loadRevisions();
    onApplied?.();
  }), [run, loadRevisions, onApplied]);

  const patchMediaSlot = useCallback(
    (slot, nextUrl, options = {}) => {
      if (!validation.data) return;
      const updated = patchMediaSlotInPayload(validation.data, "project", slot, nextUrl, options);
      skipPlanResetRef.current = true;
      setJson(JSON.stringify(updated, null, 2));
      setMessage({ tone: "ok", text: `"${slot.label}" görseli JSON'a işlendi. Hazır olduğunda Uygula'ya tıkla.` });
    },
    [validation.data],
  );

  const appendMediaSlot = useCallback(
    (itemIndex, media) => {
      if (!validation.data) return;
      const updated = appendMediaToPayload(validation.data, "project", itemIndex, media);
      skipPlanResetRef.current = true;
      setJson(JSON.stringify(updated, null, 2));
      setMessage({ tone: "ok", text: "Yeni galeri görseli JSON'a eklendi. Hazır olduğunda Uygula'ya tıkla." });
    },
    [validation.data],
  );

  return {
    json, setJson, mode, setMode, note, setNote, busy, plan, message, issues, validation,
    revisions, revisionFilter, setRevisionFilter, migration,
    uploadMedia: uploadProjectMedia,
    patchMediaSlot,
    appendMediaSlot,
    loadAll, loadOne, exportFile, copyExport, loadTemplate, pickFile, format, dryRun, apply,
    restore, openRevision, checkMigration, runMigration,
    clear: () => setJson(""),
  };
};

export default useProjectTransfer;
