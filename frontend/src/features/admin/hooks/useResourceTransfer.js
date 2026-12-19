import { useCallback, useEffect, useMemo, useState } from "react";
import {
  exportResourceEnvelope,
  exportResourcesEnvelope,
  getResourceRevision,
  getResourceTemplate,
  importResourcesJson,
  listResourceRevisions,
  restoreResourceRevision,
} from "../services/resourceService.js";
import { downloadJson } from "./useAboutTransfer.js";

export const RESOURCE_FORMAT = "nuhdemir.resources";
const DRAFT_KEY = "admin-resources-json-draft";
const VALID_TYPES = ["kitap", "video", "makale", "kurs", "arac", "diger"];
const VALID_DIFFS = ["baslangic", "orta", "ileri", "uzman"];
const VALID_LANGS = ["tr", "en", "de", "fr", "es"];
const VALID_STATUSES = ["okudum", "okuyorum", "referans", "sirada"];
const VALID_PRICES = ["ucretsiz", "ucretli", "freemium"];
const stamp = () => new Date().toISOString().slice(0, 10);

const itemsOf = (data) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  if (data?.resource && typeof data.resource === "object") return [data.resource];
  if (data?.title || data?.slug || data?.url) return [data];
  return null;
};

/**
 * Light client-side validator for the live JSON editor (line-numbered parse
 * errors, envelope format check, array/enum checks). Server Zod stays source of truth.
 */
export const validateResourcesJson = (value) => {
  const text = String(value || "").trim();
  if (!text) return { valid: false, errors: [], count: 0 };

  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    const pos = Number((e.message.match(/position (\d+)/) || [])[1]);
    const line = Number.isFinite(pos) ? text.slice(0, pos).split("\n").length : null;
    return {
      valid: false,
      errors: [`JSON ayrıştırılamadı${line ? ` (satır ${line})` : ""}: ${e.message}`],
      count: 0,
    };
  }

  const errors = [];
  if (data?.format && data.format !== RESOURCE_FORMAT) {
    errors.push(`Biçim "${RESOURCE_FORMAT}" olmalı, "${data.format}" bulundu.`);
  }

  const items = itemsOf(data);
  if (!items?.length) {
    errors.push("Kaynak bulunamadı: items[], dizi ya da tek kaynak nesnesi bekleniyor.");
  }

  (items || []).forEach((r, i) => {
    const at = `#${i + 1}${r?.slug ? ` (${r.slug})` : ""}`;
    if (!r || typeof r !== "object" || Array.isArray(r)) {
      errors.push(`${at}: bir nesne olmalı.`);
      return;
    }
    if (!r.slug && !r.title) errors.push(`${at}: title ya da slug zorunlu.`);
    if (r.type && !VALID_TYPES.includes(r.type)) {
      errors.push(`${at}: type "${VALID_TYPES.join(" | ")}" değerlerinden biri olmalı.`);
    }
    if (r.difficulty && !VALID_DIFFS.includes(r.difficulty)) {
      errors.push(`${at}: difficulty "${VALID_DIFFS.join(" | ")}" veya null olmalı.`);
    }
    if (r.language && !VALID_LANGS.includes(r.language)) {
      errors.push(`${at}: language "${VALID_LANGS.join(" | ")}" değerlerinden biri olmalı.`);
    }
    if (r.rating !== undefined && r.rating !== null) {
      const n = Number(r.rating);
      if (Number.isNaN(n) || n < 0 || n > 5) errors.push(`${at}: rating 0–5 arasında olmalı.`);
    }
    if (r.curation?.status && !VALID_STATUSES.includes(r.curation.status)) {
      errors.push(`${at}: curation.status "${VALID_STATUSES.join(" | ")}" olmalı.`);
    }
    if (r.curation?.priceModel && !VALID_PRICES.includes(r.curation.priceModel)) {
      errors.push(`${at}: curation.priceModel "${VALID_PRICES.join(" | ")}" olmalı.`);
    }
    ["tags", "keyTakeaways", "quotes", "links"].forEach((k) => {
      if (r[k] !== undefined && !Array.isArray(r[k])) {
        errors.push(`${at}: "${k}" bir dizi olmalı.`);
      }
    });
  });

  return {
    valid: errors.length === 0,
    errors,
    formatted: JSON.stringify(data, null, 2),
    data,
    count: items?.length ?? 0,
  };
};

/** State & actions for the Resources "JSON & Sürümler" workspace (Admin About pattern). */
export const useResourceTransfer = ({ onApplied } = {}) => {
  const [json, setJson] = useState(() => {
    try {
      return localStorage.getItem(DRAFT_KEY) || "";
    } catch {
      return "";
    }
  });
  const [mode, setMode] = useState("merge");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState("");
  const [plan, setPlan] = useState(null);
  const [lastApplied, setLastApplied] = useState([]);
  const [message, setMessage] = useState(null);
  const [issues, setIssues] = useState([]);
  const [revisions, setRevisions] = useState([]);
  const [revisionFilter, setRevisionFilter] = useState("");

  const validation = useMemo(() => validateResourcesJson(json), [json]);

  useEffect(() => {
    try {
      if (json) localStorage.setItem(DRAFT_KEY, json);
      else localStorage.removeItem(DRAFT_KEY);
    } catch {
      /* quota */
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
      if (error.items?.length) {
        setPlan({ dryRun: true, failed: true, items: error.items, summary: error.summary });
      }
      return null;
    } finally {
      setBusy("");
    }
  }, []);

  const loadRevisions = useCallback(
    () =>
      run("revisions", async () =>
        setRevisions(await listResourceRevisions({ resourceId: revisionFilter, limit: 40 })),
      ),
    [run, revisionFilter],
  );
  useEffect(() => {
    loadRevisions();
  }, [loadRevisions]);

  const put = (data, text) => {
    setJson(JSON.stringify(data, null, 2));
    setMessage({ tone: "ok", text });
  };

  const loadAll = useCallback(
    () =>
      run("load", async () => {
        const data = await exportResourcesEnvelope();
        put(data, `${data.count} kaynak editöre yüklendi.`);
      }),
    [run],
  );

  const loadOne = useCallback(
    (idOrSlug) =>
      run(`load:${idOrSlug}`, async () => {
        const data = await exportResourceEnvelope(idOrSlug);
        put(data, `"${data.items[0]?.title}" editöre yüklendi.`);
      }),
    [run],
  );

  const exportFile = useCallback(
    () =>
      run("export", async () => {
        const data = await exportResourcesEnvelope();
        downloadJson(data, `kaynaklar-${stamp()}.json`);
        setMessage({ tone: "ok", text: `${data.count} kaynak JSON dosyası olarak indirildi.` });
      }),
    [run],
  );

  const copyExport = useCallback(
    () =>
      run("copy", async () => {
        const data = await exportResourcesEnvelope();
        await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
        setMessage({ tone: "ok", text: `${data.count} kaynak panoya kopyalandı.` });
      }),
    [run],
  );

  const loadTemplate = useCallback(
    () =>
      run("template", async () => {
        put(
          await getResourceTemplate(),
          "Tam kürasyon şablonu yüklendi. Düzenleyip önce Önizle ile kontrol edebilirsin.",
        );
      }),
    [run],
  );

  const pickFile = useCallback((event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 2_000_000) {
      setMessage({ tone: "error", text: "Dosya çok büyük (en fazla 2 MB)." });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setJson(String(reader.result || ""));
      setMessage({ tone: "ok", text: `${file.name} editöre yüklendi.` });
    };
    reader.readAsText(file);
  }, []);

  const format = useCallback(() => {
    if (validation.formatted) setJson(validation.formatted);
  }, [validation]);

  const dryRun = useCallback(
    () =>
      run("preview", async () => {
        if (!validation.valid) throw new Error("Önce JSON hatalarını düzelt.");
        const result = await importResourcesJson({ data: validation.data, mode, dryRun: true });
        setPlan(result);
        const { create, update } = result.summary;
        if (!create && !update && !result.summary.invalid) {
          setMessage({ tone: "ok", text: "Değişiklik yok: kaynaklar zaten güncel." });
        }
      }),
    [run, validation, mode],
  );

  const apply = useCallback(
    () =>
      run("apply", async () => {
        const result = await importResourcesJson({
          data: validation.data,
          mode,
          dryRun: false,
          note,
        });
        const { create, update } = result.summary;
        setPlan(null);
        setNote("");
        setLastApplied(Array.isArray(result.applied) ? result.applied : []);
        setMessage({
          tone: "ok",
          text: `${create} yeni kaynak eklendi, ${update} kaynak güncellendi. Önceki hâller sürüm geçmişine kaydedildi.`,
        });
        await loadRevisions();
        onApplied?.();
      }),
    [run, validation, mode, note, loadRevisions, onApplied],
  );

  const restore = useCallback(
    (id) =>
      run(`restore:${id}`, async () => {
        const result = await restoreResourceRevision(id);
        setMessage({
          tone: "ok",
          text: result.created
            ? "Silinmiş kaynak geri getirildi."
            : "Sürüm geri yüklendi; mevcut hâl de geçmişe eklendi.",
        });
        await loadRevisions();
        onApplied?.();
      }),
    [run, loadRevisions, onApplied],
  );

  const openRevision = useCallback(
    (id, { download = false } = {}) =>
      run(`open:${id}`, async () => {
        const rev = await getResourceRevision(id);
        const envelope = {
          format: RESOURCE_FORMAT,
          schemaVersion: 2,
          exportedAt: rev.createdAt,
          items: [rev.snapshot],
        };
        if (download) {
          downloadJson(envelope, `kaynak-${rev.slug}-v${rev.version}.json`);
        } else {
          put(envelope, `"${rev.title}" v${rev.version} editöre açıldı.`);
        }
      }),
    [run],
  );

  return {
    json,
    setJson,
    mode,
    setMode,
    note,
    setNote,
    busy,
    plan,
    lastApplied,
    message,
    issues,
    validation,
    revisions,
    revisionFilter,
    setRevisionFilter,
    loadAll,
    loadOne,
    exportFile,
    copyExport,
    loadTemplate,
    pickFile,
    format,
    dryRun,
    apply,
    restore,
    openRevision,
    clear: () => setJson(""),
  };
};

export default useResourceTransfer;
