/**
 * Markdown içeriğini düzenlenebilir parçalara ayırır ve kaynağı bozmadan geri yazar.
 * Parça = kod/JSON bloğu, tek başına görsel, tablo ya da boş satırla ayrılmış metin.
 */
import { BLOG_BLOCK_CATALOG, resolveBlockDef } from "../../blog/components/Interactive/blocks/blockRegistry.js";

const FENCE_OPEN = /^(`{3,}|~{3,})[ \t]*([^\s`]*)[^`]*$/;
const NESTED_FENCE = /^\s+(`{3,}|~{3,})/;
const IMAGE = /^!\[([^\]]*)\]\(\s*([^)\s]*)(?:\s+"([^"]*)")?\s*\)$/;
const TABLE = /^\|.*\|\s*\n\|[\s:|-]+\|/;

const describe = (chunk) => {
  if (chunk.kind === "fence") {
    const def = resolveBlockDef(chunk.lang);
    return { ...chunk, type: def?.id ?? "code", label: def?.label ?? `Kod${chunk.lang ? ` (${chunk.lang})` : ""}` };
  }
  const text = chunk.text.trim();
  const image = text.match(IMAGE);
  if (image && /before-after/i.test(image[1])) return { ...chunk, kind: "image", type: "before-after", label: "Önce / Sonra" };
  if (image) return { ...chunk, kind: "image", type: "image", label: "Görsel" };
  if (TABLE.test(text)) return { ...chunk, kind: "table", type: "table", label: "Tablo" };
  if (/^#{1,6}\s/.test(text)) return { ...chunk, type: "heading", label: "Başlık" };
  return { ...chunk, type: "text", label: "Metin" };
};

export const splitChunks = (markdown = "") => {
  const source = String(markdown);
  const chunks = [];
  let open = null; // { start, fence, lang }
  let nested = null; // liste içindeki girintili blok metnin parçasıdır
  let textStart = -1;
  let textEnd = -1;
  const flush = () => {
    if (textStart >= 0) chunks.push({ kind: "text", start: textStart, end: textEnd, text: source.slice(textStart, textEnd) });
    textStart = -1;
  };

  let offset = 0;
  for (const raw of source.split("\n")) {
    const line = raw.replace(/\r$/, "");
    const end = offset + line.length;
    if (open) {
      const close = line.match(/^(`{3,}|~{3,})\s*$/);
      if (close && close[1][0] === open.fence[0] && close[1].length >= open.fence.length) {
        chunks.push({ kind: "fence", lang: open.lang, start: open.start, end, text: source.slice(open.start, end) });
        open = null;
      }
    } else {
      const fence = nested ? null : line.match(FENCE_OPEN);
      if (fence) {
        flush();
        open = { start: offset, fence: fence[1], lang: fence[2].toLowerCase() };
      } else if (!line.trim() && !nested) {
        flush();
      } else {
        const inner = line.match(NESTED_FENCE);
        if (inner) nested = nested ? null : inner[1];
        if (textStart < 0) textStart = offset;
        textEnd = end;
      }
    }
    offset += raw.length + 1;
  }
  flush();
  if (open) chunks.push({ kind: "fence", lang: open.lang, start: open.start, end: source.length, text: source.slice(open.start), unclosed: true });
  return chunks.map((chunk, index) => ({ ...describe(chunk), index, line: source.slice(0, chunk.start).split("\n").length }));
};

/** Parçaları yeniden birleştirir; bitişik parçalar arasında en az bir boş satır bırakır. */
const join = (texts) => `${texts.filter((text) => text.trim()).join("\n\n")}\n`;
const texts = (markdown) => splitChunks(markdown).map((chunk) => chunk.text);

export const replaceChunk = (markdown, chunk, text) =>
  // Kaynak bu arada değiştiyse yanlış yere yazma
  markdown.slice(chunk.start, chunk.end) === chunk.text ? markdown.slice(0, chunk.start) + text + markdown.slice(chunk.end) : markdown;

export const moveChunk = (markdown, from, to) => {
  const list = texts(markdown);
  if (from === to || !list[from] || to < 0 || to >= list.length) return markdown;
  list.splice(to, 0, ...list.splice(from, 1));
  return join(list);
};
export const removeChunk = (markdown, index) => join(texts(markdown).filter((_, position) => position !== index));
export const insertChunk = (markdown, index, text) => {
  const list = texts(markdown);
  list.splice(index, 0, text.trim());
  return join(list);
};

/* ── Blok verisi ─────────────────────────────────────────────────────────── */
export const fenceBody = (chunk) => {
  const lines = chunk.text.replace(/\r/g, "").split("\n").slice(1);
  if (!chunk.unclosed) lines.pop();
  return lines.join("\n");
};
export const buildFence = (lang, body) => {
  const longest = Math.max(2, ...[...body.matchAll(/^`{3,}/gm)].map((match) => match[0].length));
  const fence = "`".repeat(longest + 1);
  return `${fence}${lang}\n${body}\n${fence}`;
};
export const buildJsonFence = (lang, payload) => buildFence(lang, JSON.stringify(payload, null, 2));

/** Sık yapılan JSON hatalarını onarır: kıvrık tırnak, sondaki virgül, yorum satırı, tırnaksız anahtar. */
export const repairJson = (raw) => {
  try {
    return { value: JSON.parse(raw), repaired: false };
  } catch {
    // Onarım yalnız ayrıştırılamayan metinde denenir
  }
  const unquote = (text) => text.replace(/[“”„]/g, '"');
  const outsideStrings = (text) =>
    text.replace(/("(?:[^"\\]|\\.)*")|\/\/[^\n]*|\/\*[\s\S]*?\*\/|,(\s*[}\]])|([{,]\s*)([A-Za-z_]\w*)(\s*:)/g, (match, string, closing, before, key, colon) => {
      if (string) return string;
      if (closing) return closing;
      if (key) return `${before}"${key}"${colon}`;
      return "";
    });
  for (const candidate of [outsideStrings(raw), outsideStrings(unquote(raw))]) {
    try {
      return { value: JSON.parse(candidate), repaired: true };
    } catch {
      // sıradaki onarımı dene
    }
  }
  return { value: null, repaired: false };
};

const RAW_TYPES = new Set(["code", "mermaid", "js:live"]);
export const isRawBlock = (type) => RAW_TYPES.has(type);

/* ── Görsel ve tablo ─────────────────────────────────────────────────────── */
export const parseImage = (text) => {
  const [, alt = "", url = "", title = ""] = text.trim().match(IMAGE) ?? [];
  if (!/before-after/i.test(alt)) return { alt, url, title };
  const [beforeLabel = "", afterLabel = ""] = alt.replace(/before-after/i, "").split("|").map((part) => part.trim());
  const [before = "", after = ""] = url.split("|");
  return { before, after, beforeLabel, afterLabel };
};
const cleanAlt = (value) => String(value ?? "").replace(/[[\]\n]/g, " ").trim();
export const buildImage = (image) =>
  "before" in image
    ? `![before-after ${cleanAlt(image.beforeLabel) || "Önce"} | ${cleanAlt(image.afterLabel) || "Sonra"}](${image.before}|${image.after})`
    : `![${cleanAlt(image.alt)}](${image.url}${image.title ? ` "${image.title.replace(/"/g, "'")}"` : ""})`;

const cells = (line) => line.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((cell) => cell.trim().replace(/\\\|/g, "|"));
export const parseTable = (text) => {
  const [head, rule, ...body] = text.trim().split(/\r?\n/);
  const columns = cells(head);
  return { columns, align: cells(rule).map((cell) => (cell.endsWith(":") ? (cell.startsWith(":") ? "center" : "right") : "left")), rows: body.map((line) => columns.map((_, index) => cells(line)[index] ?? "")) };
};
export const buildTable = ({ columns, align = [], rows }) => {
  const safe = (value) => String(value ?? "").replace(/\n/g, " ").replace(/\|/g, "\\|");
  const widths = columns.map((column, index) => Math.max(3, safe(column).length, ...rows.map((row) => safe(row[index]).length)));
  const line = (row) => `| ${row.map((cell, index) => (align[index] === "right" ? safe(cell).padStart(widths[index]) : safe(cell).padEnd(widths[index]))).join(" | ")} |`;
  const rule = `| ${widths.map((width, index) => ({ right: `${"-".repeat(width - 1)}:`, center: `:${"-".repeat(width - 2)}:` })[align[index]] ?? "-".repeat(width)).join(" | ")} |`;
  return [line(columns), rule, ...rows.map(line)].join("\n");
};

/** Excel/Sheets (sekme) ya da CSV metnini satırlara böler; tırnaklı hücreleri tanır. */
export const parseDelimited = (text) => {
  const source = text.replace(/\r/g, "").trim();
  const first = source.split("\n")[0];
  const separator = first.includes("\t") ? "\t" : first.includes(";") ? ";" : ",";
  const rows = [[""]];
  let quoted = false;
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    const row = rows.at(-1);
    if (char === '"') {
      if (quoted && source[i + 1] === '"') {
        row[row.length - 1] += '"';
        i += 1;
      } else quoted = !quoted;
    } else if (!quoted && char === separator) row.push("");
    else if (!quoted && char === "\n") rows.push([""]);
    else row[row.length - 1] += char;
  }
  return rows.map((row) => row.map((cell) => cell.trim()));
};
/** "1.234,5" ve "1234.5" biçimlerini sayıya çevirir; sayı değilse metni korur. */
export const toCellValue = (text) => {
  const value = String(text).trim();
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(value) || /^-?\d+,\d+$/.test(value)) return Number(value.replace(/\./g, "").replace(",", "."));
  return /^-?\d+(\.\d+)?$/.test(value) ? Number(value) : value;
};
export const rowsToChartData = (rows) => {
  const [head, ...body] = rows;
  return body.filter((row) => row.some(Boolean)).map((row) => Object.fromEntries(head.map((key, index) => [key || `sütun${index + 1}`, index === 0 ? row[0] ?? "" : toCellValue(row[index] ?? "")])));
};

/* ── Dönüştürme ve doğrulama ─────────────────────────────────────────────── */
/** Hepsi düz madde listesi taşıyan bloklar; veri kaybetmeden birbirine çevrilir. */
export const LIST_BLOCKS = { tldr: "points", "key-takeaways": "items", checklist: "items" };
export const convertListBlock = (payload, from, to) => {
  const { [LIST_BLOCKS[from]]: list = [], id, ...rest } = payload;
  return { ...(to === "checklist" ? { id: id ?? `liste-${Date.now().toString(36)}` } : {}), ...rest, [LIST_BLOCKS[to]]: list };
};

export const validateBlock = (type, payload) => {
  if (!payload || typeof payload !== "object") return ["JSON okunamıyor."];
  const problems = [];
  if (type === "chart") {
    const rows = Array.isArray(payload.data) ? payload.data : [];
    const key = payload.xKey || Object.keys(rows[0] ?? {})[0];
    const series = payload.dataKeys ?? Object.keys(rows[0] ?? {}).filter((name) => name !== key);
    if (!rows.length) problems.push("Grafikte veri satırı yok.");
    else if (!series.length) problems.push("Grafikte sayı sütunu yok.");
    else if (rows.some((row) => series.some((name) => !Number.isFinite(Number(row[name])) || row[name] === ""))) problems.push("Sayı olması gereken boş veya metin hücre var.");
  }
  if (type === "quiz") {
    (payload.questions ?? [payload]).forEach((question, index) => {
      const at = payload.questions ? `${index + 1}. soru: ` : "";
      const options = question.options ?? [];
      if (options.length < 2) problems.push(`${at}en az iki seçenek gerekir.`);
      const valid = typeof question.answer === "number" ? question.answer >= 0 && question.answer < options.length : options.includes(question.answer);
      if (!valid) problems.push(`${at}doğru cevap seçeneklerde yok.`);
    });
  }
  if (type === "gallery" && !(payload.images ?? []).length) problems.push("Galeride görsel yok.");
  return problems;
};

export const chunkProblems = (chunk) => {
  if (chunk.unclosed) return ["Blok ``` ile kapatılmamış."];
  if (chunk.kind === "image") {
    const image = parseImage(chunk.text);
    if ("before" in image) return image.before && image.after ? [] : ["Önce ve sonra görsellerinin ikisi de gerekli."];
    return [...(/^https?:\/\/.+|^\/.+/.test(image.url) ? [] : ["Görsel adresi eksik."]), ...(image.alt ? [] : ["Alt metin yok."])];
  }
  if (chunk.kind !== "fence" || isRawBlock(chunk.type)) return [];
  const body = fenceBody(chunk);
  const { value, repaired } = repairJson(body);
  return [...(repaired ? ["JSON bozuk; düzenleyip kaydedince onarılır."] : []), ...validateBlock(chunk.type, value)];
};

/** Bir blok türünün örnek verisi; listelere yeni öğe eklerken alan şablonu olur. */
export const blockSample = (type) => {
  const snippet = BLOG_BLOCK_CATALOG.find((block) => block.id === type)?.snippet ?? "";
  return repairJson(snippet.trim().split("\n").slice(1, -1).join("\n")).value ?? {};
};
export const blankLike = (sample) => {
  if (Array.isArray(sample)) return sample.length ? [blankLike(sample[0])] : [];
  if (sample && typeof sample === "object") return Object.fromEntries(Object.entries(sample).map(([key, value]) => [key, blankLike(value)]));
  if (typeof sample === "number") return 0;
  return typeof sample === "boolean" ? false : "";
};
