import { useCallback, useEffect, useMemo, useState } from "react";
import {
  exportAboutJson,
  getAboutRevision,
  getAboutTemplate,
  importAboutJson,
  listAboutRevisions,
  restoreAboutRevision,
} from "../services/aboutService";

const FORMAT = "nuhdemir.about";
const DRAFT_KEY = "admin-about-json-draft";

const stamp = () => new Date().toISOString().slice(0, 10);

/** Saves a JSON value as a file (no server round trip). */
export const downloadJson = (data, filename) => {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/**
 * Light client-side check before hitting the server: parse errors with a
 * line number, envelope format, and obvious type mistakes. The server's zod
 * schema stays the source of truth.
 */
export const validateAboutJson = (value) => {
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
  if (!data || typeof data !== "object" || Array.isArray(data)) errors.push("Kök değer bir nesne olmalı.");
  const content = data?.content ?? data;
  if (data?.format && data.format !== FORMAT) errors.push(`Biçim "${FORMAT}" olmalı, "${data.format}" bulundu.`);
  const arrays = ["experiences", "skills", "principles", "socials", "faq", "services", "stats", "sections", "toolbox"];
  arrays.forEach((k) => { if (content?.[k] !== undefined && !Array.isArray(content[k])) errors.push(`"${k}" bir dizi olmalı.`); });
  (content?.skills || []).forEach((s, i) => {
    if (s?.level !== undefined && (s.level < 0 || s.level > 100)) errors.push(`skills[${i}].level 0–100 arasında olmalı.`);
  });
  return { valid: errors.length === 0, errors, formatted: JSON.stringify(data, null, 2), data };
};

export const useAboutTransfer = ({ onApplied } = {}) => {
  const [json, setJson] = useState(() => {
    try { return localStorage.getItem(DRAFT_KEY) || ""; } catch { return ""; }
  });
  const [mode, setMode] = useState("merge");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState("");
  const [preview, setPreview] = useState(null);
  const [message, setMessage] = useState(null);
  const [issues, setIssues] = useState([]);
  const [revisions, setRevisions] = useState([]);

  const validation = useMemo(() => validateAboutJson(json), [json]);

  // Draft survives reloads; invalidates a stale preview on every edit.
  useEffect(() => {
    try { json ? localStorage.setItem(DRAFT_KEY, json) : localStorage.removeItem(DRAFT_KEY); } catch { /* quota */ }
    setPreview(null);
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
      return null;
    } finally {
      setBusy("");
    }
  }, []);

  const loadRevisions = useCallback(() => run("revisions", async () => setRevisions(await listAboutRevisions(30))), [run]);
  useEffect(() => { loadRevisions(); }, [loadRevisions]);

  const loadCurrent = useCallback(() => run("load", async () => {
    const data = await exportAboutJson();
    setJson(JSON.stringify(data, null, 2));
    setMessage({ tone: "ok", text: `Canlı içerik (v${data.version}) editöre yüklendi.` });
  }), [run]);

  const exportFile = useCallback(() => run("export", async () => {
    const data = await exportAboutJson();
    downloadJson(data, `hakkimda-${stamp()}-v${data.version}.json`);
    setMessage({ tone: "ok", text: "JSON dosyası indirildi." });
  }), [run]);

  const copyExport = useCallback(() => run("copy", async () => {
    const data = await exportAboutJson();
    await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
    setMessage({ tone: "ok", text: "JSON panoya kopyalandı." });
  }), [run]);

  const loadTemplate = useCallback(() => run("template", async () => {
    setJson(JSON.stringify(await getAboutTemplate(), null, 2));
    setMessage({ tone: "ok", text: "Şablon yüklendi. Düzenleyip önizleyebilirsin." });
  }), [run]);

  const pickFile = useCallback((event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 900_000) { setMessage({ tone: "error", text: "Dosya çok büyük (en fazla ~900 KB)." }); return; }
    const reader = new FileReader();
    reader.onload = () => { setJson(String(reader.result || "")); setMessage({ tone: "ok", text: `${file.name} yüklendi.` }); };
    reader.readAsText(file);
  }, []);

  const dryRun = useCallback(() => run("preview", async () => {
    if (!validation.valid) throw new Error("Önce JSON hatalarını düzelt.");
    const result = await importAboutJson({ data: validation.data, mode, dryRun: true });
    setPreview(result);
    if (!result.changed) setMessage({ tone: "ok", text: "Değişiklik yok: içerik zaten aynı." });
  }), [run, validation, mode]);

  const apply = useCallback(() => run("apply", async () => {
    const result = await importAboutJson({ data: validation.data, mode, dryRun: false, note });
    setPreview(null);
    setNote("");
    setMessage({ tone: "ok", text: result.changed ? `${result.changes.length} alan güncellendi. Önceki hâli sürüm geçmişine kaydedildi.` : "Değişiklik yok." });
    await loadRevisions();
    onApplied?.(result.content);
  }), [run, validation, mode, note, loadRevisions, onApplied]);

  const restore = useCallback((id) => run(`restore:${id}`, async () => {
    await restoreAboutRevision(id);
    setMessage({ tone: "ok", text: "Sürüm geri yüklendi; mevcut hâl de geçmişe eklendi." });
    await loadRevisions();
    onApplied?.();
  }), [run, loadRevisions, onApplied]);

  const downloadRevision = useCallback((id) => run(`download:${id}`, async () => {
    const rev = await getAboutRevision(id);
    downloadJson({ format: FORMAT, schemaVersion: rev.snapshot?.schemaVersion ?? 2, exportedAt: rev.createdAt, version: rev.version, content: rev.snapshot }, `hakkimda-surum-v${rev.version}.json`);
  }), [run]);

  const openRevisionInEditor = useCallback((id) => run(`open:${id}`, async () => {
    const rev = await getAboutRevision(id);
    setJson(JSON.stringify({ format: FORMAT, schemaVersion: rev.snapshot?.schemaVersion ?? 2, version: rev.version, content: rev.snapshot }, null, 2));
    setMessage({ tone: "ok", text: `v${rev.version} editöre açıldı.` });
  }), [run]);

  return {
    json, setJson, mode, setMode, note, setNote, busy, preview, message, issues, revisions, validation,
    loadCurrent, exportFile, copyExport, loadTemplate, pickFile, dryRun, apply, restore, downloadRevision, openRevisionInEditor,
    clear: () => setJson(""),
  };
};

export default useAboutTransfer;
