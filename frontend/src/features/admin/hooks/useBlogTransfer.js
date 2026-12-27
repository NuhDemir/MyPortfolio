import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  exportBlogEnvelope,
  exportBlogsEnvelope,
  getBlogRevision,
  getBlogTemplate,
  importBlogsJson,
  listBlogRevisions,
  restoreBlogRevision,
  uploadBlogMedia,
} from "../services/blogService.js";
import { appendMediaToPayload, patchMediaSlotInPayload } from "../utils/jsonMediaSlots.js";
import { BLOG_RULES } from "../utils/contentRules.js";
import { downloadJson } from "./useAboutTransfer.js";

export const BLOG_FORMAT = "nuhdemir.blogs";
const DRAFT_KEY = "admin-blogs-json-draft";
const { status: VALID_STATUSES, language: VALID_LANGUAGES, contentType: VALID_CONTENT_TYPES, metaRobots: VALID_ROBOTS } = BLOG_RULES;
const stamp = () => new Date().toISOString().slice(0, 10);

const itemsOf = (data) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  if (data?.blog && typeof data.blog === "object") return [data.blog];
  if (data?.title || data?.slug || data?.content) return [data];
  return null;
};

export const validateBlogsJson = (value) => {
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
  if (data?.format && data.format !== BLOG_FORMAT) {
    errors.push(`Biçim "${BLOG_FORMAT}" olmalı, "${data.format}" bulundu.`);
  }

  const items = itemsOf(data);
  if (!items?.length) {
    errors.push("Yazı bulunamadı: items[], dizi ya da tek blog nesnesi bekleniyor.");
  }

  (items || []).forEach((b, i) => {
    const at = `#${i + 1}${b?.slug ? ` (${b.slug})` : ""}`;
    if (!b || typeof b !== "object" || Array.isArray(b)) {
      errors.push(`${at}: bir nesne olmalı.`);
      return;
    }
    if (!b.slug && !b.title) errors.push(`${at}: title ya da slug zorunlu.`);
    if (b.status && !VALID_STATUSES.includes(b.status)) {
      errors.push(`${at}: status "${VALID_STATUSES.join(" | ")}" olmalı.`);
    }
    if (b.language && !VALID_LANGUAGES.includes(b.language)) {
      errors.push(`${at}: language "${VALID_LANGUAGES.join(" | ")}" olmalı.`);
    }
    if (b.contentType && !VALID_CONTENT_TYPES.includes(b.contentType)) {
      errors.push(`${at}: contentType "${VALID_CONTENT_TYPES.join(" | ")}" olmalı.`);
    }
    if (b.priority !== undefined && (Number(b.priority) < 1 || Number(b.priority) > 10)) {
      errors.push(`${at}: priority 1 ile 10 arasında olmalı.`);
    }
    if (b.tags !== undefined && !Array.isArray(b.tags) && typeof b.tags !== "string") {
      errors.push(`${at}: tags dizi veya virgülle ayrılmış metin olmalı.`);
    }
    if (b.galleryImages !== undefined && !Array.isArray(b.galleryImages)) {
      errors.push(`${at}: galleryImages bir dizi olmalı.`);
    }
    if (b.tableOfContents !== undefined && !Array.isArray(b.tableOfContents)) {
      errors.push(`${at}: tableOfContents bir dizi olmalı.`);
    }
    if (b.seo?.metaRobots && !VALID_ROBOTS.includes(b.seo.metaRobots)) {
      errors.push(`${at}: seo.metaRobots "${VALID_ROBOTS.join(" | ")}" olmalı.`);
    }
  });

  return {
    valid: errors.length === 0,
    errors,
    formatted: JSON.stringify(data, null, 2),
    data,
    count: items?.length ?? 0,
  };
};

export const useBlogTransfer = ({ onApplied } = {}) => {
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
  const skipPlanResetRef = useRef(false);

  const validation = useMemo(() => validateBlogsJson(json), [json]);

  useEffect(() => {
    try {
      if (json) localStorage.setItem(DRAFT_KEY, json);
      else localStorage.removeItem(DRAFT_KEY);
    } catch {
      /* quota */
    }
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
      if (error.items?.length) {
        setPlan({ dryRun: true, failed: true, items: error.items, summary: error.summary });
      }
      return null;
    } finally {
      setBusy("");
    }
  }, []);

  const loadRevisions = useCallback(
    // run() dışında: az önceki işlemin sonuç mesajını silmesin
    async () => {
      try {
        setRevisions(await listBlogRevisions({ blogId: revisionFilter, limit: 40 }));
      } catch (error) {
        setMessage({ tone: "error", text: error.message });
      }
    },
    [revisionFilter],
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
        const data = await exportBlogsEnvelope();
        put(data, `${data.count} blog yazısı editöre yüklendi.`);
      }),
    [run],
  );

  const loadOne = useCallback(
    (idOrSlug) =>
      run(`load:${idOrSlug}`, async () => {
        const data = await exportBlogEnvelope(idOrSlug);
        put(data, `"${data.items[0]?.title}" editöre yüklendi.`);
      }),
    [run],
  );

  const exportFile = useCallback(
    () =>
      run("export", async () => {
        const data = await exportBlogsEnvelope();
        downloadJson(data, `bloglar-${stamp()}.json`);
        setMessage({ tone: "ok", text: `${data.count} blog yazısı indirildi.` });
      }),
    [run],
  );

  const copyExport = useCallback(
    () =>
      run("copy", async () => {
        const data = await exportBlogsEnvelope();
        await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
        setMessage({ tone: "ok", text: `${data.count} blog yazısı panoya kopyalandı.` });
      }),
    [run],
  );

  const loadTemplate = useCallback(
    () =>
      run("template", async () => {
        put(
          await getBlogTemplate(),
          "Blog şablonu yüklendi. Slug & içeriği düzenleyip Önizle ile kontrol edebilirsin.",
        );
      }),
    [run],
  );

  const pickFile = useCallback((event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 3_000_000) {
      setMessage({ tone: "error", text: "Dosya çok büyük (en fazla 3 MB)." });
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
        const result = await importBlogsJson({ data: validation.data, mode, dryRun: true });
        setPlan(result);
        const { create, update } = result.summary;
        if (!create && !update && !result.summary.invalid) {
          setMessage({ tone: "ok", text: "Değişiklik yok: yazılar zaten güncel." });
        }
      }),
    [run, validation, mode],
  );

  const apply = useCallback(
    () =>
      run("apply", async () => {
        // Hatalı dosya burada durur; plan ekrana gelir ve hiçbir şey yazılmaz
        const check = await importBlogsJson({ data: validation.data, mode, dryRun: true });
        setPlan(check);
        if (check.summary.invalid) throw new Error("Bazı yazılarda hata var; aşağıdaki listeye göre düzeltin. Hiçbir şey kaydedilmedi.");
        if (!check.summary.create && !check.summary.update) {
          setMessage({ tone: "ok", text: "Değişiklik yok: yazılar zaten güncel." });
          return;
        }
        if (mode === "replace" && check.summary.update && !window.confirm(`${check.summary.update} mevcut yazının dosyada olmayan alanları sıfırlanacak. Devam edilsin mi? (Önceki hâl sürüm geçmişinde kalır.)`)) return;
        const result = await importBlogsJson({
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
          text: `${create} yeni yazı eklendi, ${update} yazı güncellendi. Önceki hâller sürüm geçmişinde.${check.items.flatMap((item) => item.warnings ?? []).map((text) => ` ${text}`).join("")}`,
        });
        await loadRevisions();
        onApplied?.();
      }),
    [run, validation, mode, note, loadRevisions, onApplied],
  );

  const restore = useCallback(
    (id) =>
      run(`restore:${id}`, async () => {
        const result = await restoreBlogRevision(id);
        setMessage({
          tone: "ok",
          text: result.created
            ? "Silinmiş yazı geri getirildi."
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
        const rev = await getBlogRevision(id);
        const envelope = {
          format: BLOG_FORMAT,
          schemaVersion: 2,
          exportedAt: rev.createdAt,
          items: [rev.snapshot],
        };
        if (download) {
          downloadJson(envelope, `blog-${rev.slug}-v${rev.version}.json`);
        } else {
          put(envelope, `"${rev.title}" v${rev.version} editöre açıldı.`);
        }
      }),
    [run],
  );

  const patchMediaSlot = useCallback(
    (slot, nextUrl, options = {}) => {
      if (!validation.data) return;
      const updated = patchMediaSlotInPayload(validation.data, "blog", slot, nextUrl, options);
      skipPlanResetRef.current = true;
      setJson(JSON.stringify(updated, null, 2));
      setMessage({ tone: "ok", text: `"${slot.label}" görseli JSON'a işlendi. Hazır olduğunda Uygula'ya tıkla.` });
    },
    [validation.data],
  );

  const appendMediaSlot = useCallback(
    (itemIndex, media) => {
      if (!validation.data) return;
      const updated = appendMediaToPayload(validation.data, "blog", itemIndex, media);
      skipPlanResetRef.current = true;
      setJson(JSON.stringify(updated, null, 2));
      setMessage({ tone: "ok", text: "Yeni görsel JSON'a eklendi. Hazır olduğunda Uygula'ya tıkla." });
    },
    [validation.data],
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
    clearLastApplied: () => setLastApplied([]),
    message,
    issues,
    validation,
    revisions,
    loadRevisions,
    revisionFilter,
    setRevisionFilter,
    uploadMedia: uploadBlogMedia,
    patchMediaSlot,
    appendMediaSlot,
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

export default useBlogTransfer;
