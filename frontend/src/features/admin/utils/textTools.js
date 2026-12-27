/** Yazı stüdyosunun metin araçları: hepsi saf ve yalnız düz metne dokunur (kod blokları korunur). */
import { splitChunks } from "./contentBlocks.js";

const TR_VOWELS = /[aeıioöuüâîû]/giu;
const lower = (value) => value.toLocaleLowerCase("tr");
export const slugify = (value) =>
  lower(String(value)).replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ş/g, "s").replace(/ç/g, "c").replace(/ö/g, "o").replace(/ü/g, "u").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const isProse = (chunk) => chunk.type === "text" || chunk.type === "heading";
const mapProse = (markdown, transform) =>
  splitChunks(markdown).reverse().reduce((source, chunk) => {
    if (!isProse(chunk)) return source;
    // Satır içi kod, bağlantı adresi ve HTML etiketi değiştirilmez
    const next = chunk.text.split(/(`[^`]*`|\]\([^)]*\)|<[^>]+>|https?:\/\/\S+)/).map((part, index) => (index % 2 ? part : transform(part))).join("");
    return source.slice(0, chunk.start) + next + source.slice(chunk.end);
  }, markdown);

export const plainText = (markdown) =>
  splitChunks(markdown).filter((chunk) => chunk.type === "text").map((chunk) => chunk.text.replace(/!\[[^\]]*\]\([^)]*\)/g, " ").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/^\s*(?:[-*+]|\d+\.|>)\s+/gm, "").replace(/<[^>]+>|[*_`~]/g, "")).join("\n");

const sentencesOf = (text) => text.split(/(?<=[.!?…])\s+|\n+/).map((sentence) => sentence.trim()).filter((sentence) => /\p{L}/u.test(sentence));
const wordsOf = (text) => text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? [];

/** Türkçe okunabilirlik (Ateşman, 1997): 90+ çok kolay, 30 altı çok zor. */
export const readability = (markdown) => {
  const text = plainText(markdown);
  const words = wordsOf(text);
  const sentences = sentencesOf(text);
  if (words.length < 30) return null;
  const syllables = words.reduce((sum, word) => sum + Math.max(1, (word.match(TR_VOWELS) ?? []).length), 0);
  const score = Math.max(0, Math.min(100, Math.round(198.825 - 40.175 * (syllables / words.length) - 2.61 * (words.length / sentences.length))));
  const label = score >= 90 ? "Çok kolay" : score >= 70 ? "Kolay" : score >= 50 ? "Orta" : score >= 30 ? "Zor" : "Çok zor";
  return { score, label, wordsPerSentence: Math.round((words.length / sentences.length) * 10) / 10 };
};
export const longSentences = (markdown, limit = 25) =>
  sentencesOf(plainText(markdown)).map((text) => ({ text, words: wordsOf(text).length })).filter((sentence) => sentence.words > limit).sort((a, b) => b.words - a.words);

const STOP = new Set("ve veya ile için bir bu şu o da de ki mi mı mu mü ne gibi daha çok en ama fakat çünkü olarak olan her kadar sonra önce var yok değil ise the a an of to in is and or".split(" "));
export const repeatedWords = (markdown, minimum = 5) => {
  const counts = new Map();
  for (const word of wordsOf(plainText(markdown)).map(lower)) if (word.length > 3 && !STOP.has(word)) counts.set(word, (counts.get(word) ?? 0) + 1);
  return [...counts].filter(([, count]) => count >= minimum).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([word, count]) => ({ word, count }));
};
const IDIOMS = new Set("sık zaman yavaş tek teker birer ikişer uzun adım yer ayrı ağır çeşit gün hafif derin güzel çok kısa parça gide bile bire baş göz kat yan dizi türlü ince küçük büyük sıcak".split(" "));
/** "bu bu" gibi yan yana tekrarlar; yaygın ikilemeler (sık sık) hata değildir. */
export const doubledWords = (markdown) => [...new Set([...plainText(markdown).matchAll(/(?<![\p{L}])(\p{L}{2,})\s+\1(?![\p{L}])/giu)].filter((match) => !IDIOMS.has(lower(match[1]))).map((match) => match[0]))];

export const fixTypography = (markdown) =>
  mapProse(markdown, (text) =>
    text.replace(/(\S)[ \t]{2,}(?=\S)/g, "$1 ").replace(/[ \t]+([,;:!?.])(?=\s|$)/g, "$1").replace(/\.{3,}/g, "…").replace(/(\p{L})'(?=\p{L})/gu, "$1’").replace(/(^|[\s(])"([^"\n]+)"/g, "$1“$2”").replace(/ -- /g, " – "));

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const buildSearch = (query, { regex = false, caseSensitive = false, wholeWord = false } = {}) => {
  if (!query) return null;
  try {
    const body = regex ? query : escapeRegExp(query);
    return new RegExp(wholeWord ? `(?<![\\p{L}\\p{N}])(?:${body})(?![\\p{L}\\p{N}])` : body, caseSensitive ? "gu" : "giu");
  } catch {
    return null;
  }
};
export const findAll = (text, pattern) => (pattern ? [...text.matchAll(pattern)].filter((match) => match[0]).slice(0, 2000).map((match) => ({ start: match.index, end: match.index + match[0].length })) : []);

/** Başlıklar ve her bölümün kelime sayısı. */
export const outline = (markdown) => {
  const chunks = splitChunks(markdown);
  const heads = chunks.filter((chunk) => chunk.type === "heading");
  const seen = new Map();
  return heads.map((chunk, index) => {
    const [, marks, title] = chunk.text.match(/^(#{1,6})\s+([^\n]*)/);
    const base = slugify(title) || "bolum";
    const repeat = seen.get(base) ?? 0;
    seen.set(base, repeat + 1);
    const end = heads[index + 1]?.start ?? markdown.length;
    return { level: marks.length, title: title.replace(/[*_`#]/g, "").trim(), anchor: repeat ? `${base}-${repeat}` : base, start: chunk.start, words: wordsOf(plainText(markdown.slice(chunk.end, end))).length };
  });
};
/** Bölümü alt başlıklarıyla birlikte aynı düzeydeki komşusuyla yer değiştirir. */
export const moveSection = (markdown, index, direction) => {
  const heads = outline(markdown);
  const endOf = (position) => heads.slice(position + 1).find((head) => head.level <= heads[position].level)?.start ?? markdown.length;
  const current = heads[index];
  let other = -1;
  for (let i = index + direction; heads[i] && heads[i].level >= current.level; i += direction) {
    if (heads[i].level === current.level) {
      other = i;
      break;
    }
  }
  if (other < 0) return markdown;
  const [first, second] = [index, other].sort((a, b) => a - b);
  const a = markdown.slice(heads[first].start, endOf(first)).trimEnd();
  const b = markdown.slice(heads[second].start, endOf(second)).trimEnd();
  return `${markdown.slice(0, heads[first].start)}${b}\n\n${a}\n${markdown.slice(endOf(second)) ? `\n${markdown.slice(endOf(second))}` : ""}`;
};

export const linksOf = (markdown) =>
  splitChunks(markdown).filter((chunk) => chunk.kind !== "fence").flatMap((chunk) => [...chunk.text.matchAll(/(?<!!)\[([^\]]+)\]\(([^)\s]+)/g)].map((match) => ({ text: match[1], href: match[2], start: chunk.start + match.index })));

/* ── .md dosyası (front matter) ──────────────────────────────────────────── */
export const toMarkdownFile = ({ title, slug, excerpt, category, tags, content }) =>
  `---\n${Object.entries({ title, slug, excerpt, category, tags }).filter(([, value]) => value && value.length).map(([key, value]) => `${key}: ${JSON.stringify(value)}`).join("\n")}\n---\n\n${content}`;
export const fromMarkdownFile = (text) => {
  const source = text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  const match = source.match(/^---\n([\s\S]*?)\n---\n*/);
  const fields = {};
  for (const line of match?.[1].split("\n") ?? []) {
    const [, key, raw] = line.match(/^(title|slug|excerpt|description|category|tags):\s*(.*)$/) ?? [];
    if (!key) continue;
    let value;
    try {
      value = JSON.parse(raw);
    } catch {
      value = raw.replace(/^(['"])(.*)\1$/, "$2");
      if (key === "tags") value = value.replace(/^\[|\]$/g, "").split(",").map((tag) => tag.trim().replace(/^['"]|['"]$/g, "")).filter(Boolean);
    }
    fields[key === "description" ? "excerpt" : key] = value;
  }
  let content = match ? source.slice(match[0].length) : source;
  const heading = content.match(/^\s*# ([^\n]+)\n+/);
  if (heading) {
    fields.title ??= heading[1].trim();
    content = content.slice(heading[0].length);
  }
  return { ...fields, content };
};

/* ── Zengin metin yapıştırma ─────────────────────────────────────────────── */
export const htmlToMarkdown = (html) => {
  const document = new DOMParser().parseFromString(html, "text/html");
  if (!document.body.querySelector("h1,h2,h3,h4,h5,h6,ul,ol,table,a[href],strong,blockquote")) return null;
  const inline = (node) => [...node.childNodes].map(convert).join("");
  const convert = (node) => {
    if (node.nodeType === 3) return node.textContent.replace(/\s+/g, " ");
    if (node.nodeType !== 1) return "";
    const tag = node.tagName.toLowerCase();
    const body = () => inline(node).trim();
    if (["script", "style", "meta", "title"].includes(tag)) return "";
    if (/^h[1-6]$/.test(tag)) return `\n\n${"#".repeat(Math.max(2, Number(tag[1])))} ${body()}\n\n`;
    if (tag === "br") return "\n";
    if (tag === "strong") return body() ? `**${body()}**` : "";
    if (tag === "em" || tag === "i") return body() ? `*${body()}*` : "";
    if (tag === "code" && node.parentElement?.tagName !== "PRE") return `\`${node.textContent}\``;
    if (tag === "pre") return `\n\n\`\`\`\n${node.textContent.trimEnd()}\n\`\`\`\n\n`;
    if (tag === "a") return /^https?:|^\/|^mailto:/.test(node.getAttribute("href") ?? "") ? `[${body()}](${node.getAttribute("href")})` : body();
    if (tag === "img") return /^https?:/.test(node.getAttribute("src") ?? "") ? `![${node.getAttribute("alt") ?? ""}](${node.getAttribute("src")})` : "";
    if (tag === "blockquote") return `\n\n${body().replace(/^/gm, "> ")}\n\n`;
    if (tag === "ul" || tag === "ol") return `\n\n${[...node.children].map((item, index) => `${tag === "ol" ? `${index + 1}.` : "-"} ${inline(item).trim().replace(/\n+/g, "\n   ")}`).join("\n")}\n\n`;
    if (tag === "table") {
      const rows = [...node.querySelectorAll("tr")].map((row) => `| ${[...row.children].map((cell) => inline(cell).trim().replace(/\|/g, "\\|").replace(/\n/g, " ")).join(" | ")} |`);
      const width = node.querySelector("tr")?.children.length ?? 1;
      return `\n\n${[rows[0], `|${" --- |".repeat(width)}`, ...rows.slice(1)].join("\n")}\n\n`;
    }
    return ["p", "div", "section", "article"].includes(tag) ? `\n\n${body()}\n\n` : inline(node);
  };
  return inline(document.body).replace(/\n{3,}/g, "\n\n").trim();
};
