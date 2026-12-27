/**
 * jsonMediaSlots — Deep image-slot scanner & lossless patcher for Admin JSON
 * import previews (Blog & Project).
 *
 * Extracts every image slot (cover, OG/hero, visuals, gallery arrays, Markdown
 * inline images, Before/After sliders, HTML <img>, and interactive fenced JSON
 * blocks such as `gallery` and `annotated-image`) and deterministically patches
 * uploaded Cloudinary URLs (or custom URLs) back into the original JSON shape.
 */

const PLACEHOLDER_PATTERNS = [
  /res\.cloudinary\.com\/demo\//i,
  /picsum\.photos/i,
  /via\.placeholder\.com/i,
  /placehold\.co/i,
  /example\.com/i,
  /dummyimage\.com/i,
  /^\/assets\//i,
  /^todo\b/i,
  /^\{\{.*\}\}$/,
];

export const classifyMediaUrl = (url) => {
  const val = String(url || "").trim();
  if (!val) return "missing";
  if (PLACEHOLDER_PATTERNS.some((re) => re.test(val))) return "placeholder";
  return "ready";
};

/** Deep clone plain JSON safely. */
const cloneJson = (data) => JSON.parse(JSON.stringify(data));

/** Resolves the array of items in any supported transfer payload shape. */
export const extractPayloadItems = (data, domain = "blog") => {
  if (!data || typeof data !== "object") return [];
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.items)) return data.items;
  if (domain === "blog" && data.blog && typeof data.blog === "object") return [data.blog];
  if (domain === "project" && data.project && typeof data.project === "object") return [data.project];
  if (data.title || data.slug || data.content || data.metadata?.title) return [data];
  return [];
};

const getByPath = (obj, path) => {
  let cur = obj;
  for (const seg of path) {
    if (cur == null) return undefined;
    cur = cur[seg];
  }
  return cur;
};

const setByPath = (obj, path, value) => {
  if (!path.length) return;
  let cur = obj;
  for (let i = 0; i < path.length - 1; i += 1) {
    const key = path[i];
    const nextKey = path[i + 1];
    if (cur[key] == null || typeof cur[key] !== "object") {
      cur[key] = typeof nextKey === "number" ? [] : {};
    }
    cur = cur[key];
  }
  cur[path[path.length - 1]] = value;
};

/* ── Markdown Content Scanners (Blog & Project long-form content) ───────── */

const MD_IMG_RE = /!\[([^\]]*)\]\(([^)\s]+(?:\|[^)\s]+)?)((?:\s+"[^"]*")?)\)/g;
const HTML_IMG_RE = /<img\b[^>]*?\bsrc=["']([^"']*)["'][^>]*>/gi;
const FENCE_RE = /```([a-zA-Z][\w:+-]*)[ \t]*\r?\n([\s\S]*?)```/g;

const scanMarkdownContentSlots = (content, itemIndex, fieldPath = ["content"]) => {
  const src = String(content || "");
  if (!src) return [];
  const slots = [];

  // 1) Fenced JSON blocks: gallery / carousel / annotated-image / hotspots
  let fenceIdx = 0;
  FENCE_RE.lastIndex = 0;
  let fm;
  while ((fm = FENCE_RE.exec(src)) !== null) {
    const curFenceIdx = fenceIdx;
    fenceIdx += 1;
    const lang = String(fm[1] || "").toLowerCase().trim();
    const body = String(fm[2] || "").trim();

    if (lang === "gallery" || lang === "carousel") {
      try {
        const parsed = JSON.parse(body);
        if (Array.isArray(parsed?.images)) {
          parsed.images.forEach((img, imgIdx) => {
            const url = typeof img === "string" ? img : img?.url || "";
            const caption = typeof img === "object" ? img?.caption || "" : "";
            slots.push({
              id: `item-${itemIndex}-fence-${curFenceIdx}-gal-${imgIdx}`,
              itemIndex,
              kind: "fence-gallery",
              fieldPath,
              fenceIndex: curFenceIdx,
              galleryImageIndex: imgIdx,
              group: "İçerik Bloğu",
              label: `Galeri Bloğu #${imgIdx + 1}`,
              hint: caption || parsed.title || "```gallery``` bloğu",
              url,
              status: classifyMediaUrl(url),
            });
          });
        }
      } catch { /* ignore malformed draft fence */ }
    } else if (lang === "annotated-image" || lang === "hotspots") {
      try {
        const parsed = JSON.parse(body);
        const url = parsed?.src || "";
        slots.push({
          id: `item-${itemIndex}-fence-${curFenceIdx}-ann`,
          itemIndex,
          kind: "fence-annotated",
          fieldPath,
          fenceIndex: curFenceIdx,
          group: "İçerik Bloğu",
          label: "İşaretli Görsel (Hotspot)",
          hint: parsed?.alt || "```annotated-image``` bloğu",
          url,
          status: classifyMediaUrl(url),
        });
      } catch { /* ignore */ }
    }
  }

  // 2) Standard Markdown images & Before/After sliders (skip fenced ranges)
  const fencedRanges = [];
  FENCE_RE.lastIndex = 0;
  while ((fm = FENCE_RE.exec(src)) !== null) {
    fencedRanges.push([fm.index, fm.index + fm[0].length]);
  }
  const inFence = (idx) => fencedRanges.some(([s, e]) => idx >= s && idx < e);

  MD_IMG_RE.lastIndex = 0;
  let mdMatchIdx = 0;
  let mm;
  while ((mm = MD_IMG_RE.exec(src)) !== null) {
    if (inFence(mm.index)) continue;
    const occIdx = mdMatchIdx;
    mdMatchIdx += 1;
    const alt = (mm[1] || "").trim();
    const rawTarget = (mm[2] || "").trim();

    if (rawTarget.includes("|") && alt.toLowerCase().includes("before-after")) {
      const [beforeUrl = "", afterUrl = ""] = rawTarget.split("|");
      const labels = alt.replace(/before-after/i, "").trim().split("|").map((s) => s.trim());
      slots.push({
        id: `item-${itemIndex}-md-${occIdx}-before`,
        itemIndex,
        kind: "md-before-after",
        fieldPath,
        mdIndex: occIdx,
        side: "before",
        group: "Önce / Sonra",
        label: `Önce / Sonra (${labels[0] || "Önce"})`,
        hint: "Slider sol görseli",
        url: beforeUrl.trim(),
        status: classifyMediaUrl(beforeUrl),
      });
      slots.push({
        id: `item-${itemIndex}-md-${occIdx}-after`,
        itemIndex,
        kind: "md-before-after",
        fieldPath,
        mdIndex: occIdx,
        side: "after",
        group: "Önce / Sonra",
        label: `Önce / Sonra (${labels[1] || "Sonra"})`,
        hint: "Slider sağ görseli",
        url: afterUrl.trim(),
        status: classifyMediaUrl(afterUrl),
      });
    } else {
      slots.push({
        id: `item-${itemIndex}-md-${occIdx}`,
        itemIndex,
        kind: "md-image",
        fieldPath,
        mdIndex: occIdx,
        group: "İçerik Görseli",
        label: `İçerik Görseli #${occIdx + 1}`,
        hint: alt || "Markdown görseli",
        url: rawTarget,
        status: classifyMediaUrl(rawTarget),
      });
    }
  }

  // 3) Raw HTML <img src="..."> inside content
  HTML_IMG_RE.lastIndex = 0;
  let htmlIdx = 0;
  let hm;
  while ((hm = HTML_IMG_RE.exec(src)) !== null) {
    if (inFence(hm.index)) continue;
    const occIdx = htmlIdx;
    htmlIdx += 1;
    const url = (hm[1] || "").trim();
    slots.push({
      id: `item-${itemIndex}-html-${occIdx}`,
      itemIndex,
      kind: "html-image",
      fieldPath,
      htmlIndex: occIdx,
      group: "HTML Görseli",
      label: `HTML Görsel #${occIdx + 1}`,
      hint: "<img src=...> etiketi",
      url,
      status: classifyMediaUrl(url),
    });
  }

  return slots;
};

/* ── Blog Item Scanner ──────────────────────────────────────────────────── */

const scanBlogItem = (item, itemIndex) => {
  const slots = [];
  const title = item?.title || item?.slug || `Yazı #${itemIndex + 1}`;

  // 1. Cover / Thumbnail (always shown so user can upload even when empty)
  const thumbUrl = typeof item?.thumbnail === "string" ? item.thumbnail : item?.thumbnail?.url || "";
  slots.push({
    id: `item-${itemIndex}-thumbnail`,
    itemIndex,
    kind: "path",
    path: typeof item?.thumbnail === "object" && item?.thumbnail !== null ? ["thumbnail", "url"] : ["thumbnail"],
    isCover: true,
    group: "Kapak",
    label: "Kapak Görseli (Thumbnail)",
    hint: "Kart ve yazı üstü ana kapak",
    url: thumbUrl,
    status: classifyMediaUrl(thumbUrl),
  });

  // 2. SEO OG Image (shown if seo exists or ogImage is present)
  const ogUrl = item?.seo?.ogImage || "";
  if (item?.seo || ogUrl) {
    slots.push({
      id: `item-${itemIndex}-seo-og`,
      itemIndex,
      kind: "path",
      path: ["seo", "ogImage"],
      group: "SEO / Sosyal",
      label: "SEO OG Görseli",
      hint: "Sosyal medya paylaşım kartı",
      url: ogUrl,
      status: classifyMediaUrl(ogUrl),
    });
  }

  // 3. Structured galleryImages[]
  if (Array.isArray(item?.galleryImages)) {
    item.galleryImages.forEach((g, idx) => {
      const url = typeof g === "string" ? g : g?.url || "";
      slots.push({
        id: `item-${itemIndex}-gallery-${idx}`,
        itemIndex,
        kind: "path",
        path: typeof g === "string" ? ["galleryImages", idx] : ["galleryImages", idx, "url"],
        group: "Galeri",
        label: `Galeri Görseli #${idx + 1}`,
        hint: (typeof g === "object" && (g?.caption || g?.alt)) || `galleryImages[${idx}]`,
        url,
        status: classifyMediaUrl(url),
      });
    });
  }

  // 4. In-content Markdown / HTML / Interactive Block images
  if (typeof item?.content === "string") {
    slots.push(...scanMarkdownContentSlots(item.content, itemIndex, ["content"]));
  }

  return {
    itemIndex,
    title,
    slug: item?.slug || "",
    slots,
  };
};

/* ── Project Item Scanner ───────────────────────────────────────────────── */

const PROJECT_VISUAL_FIELDS = [
  { key: "thumbnailUrl", label: "Kapak Görseli (Thumbnail)", hint: "Proje listesi ana görseli", group: "Kapak", isCover: true, always: true },
  { key: "heroImageUrl", label: "Hero Görseli", hint: "Proje detay üst vitrin görseli", group: "Vitrin" },
  { key: "ogImage", label: "SEO OG Görseli", hint: "Sosyal paylaşım görseli", group: "SEO / Sosyal" },
  { key: "architectureDiagramUrl", label: "Mimari Diyagram", hint: "Sistem mimarisi görseli", group: "Teknik" },
  { key: "wireframeUrl", label: "Wireframe / Taslak", hint: "Tasarım taslağı görseli", group: "Tasarım" },
  { key: "beforeImageUrl", label: "Önce Görseli", hint: "Karşılaştırma öncesi", group: "Önce / Sonra" },
  { key: "afterImageUrl", label: "Sonra Görseli", hint: "Karşılaştırma sonrası", group: "Önce / Sonra" },
];

const scanProjectItem = (item, itemIndex) => {
  const slots = [];
  const title = item?.metadata?.title || item?.title || item?.slug || `Proje #${itemIndex + 1}`;
  const visuals = item?.visuals || {};

  // 1. Visuals fields
  PROJECT_VISUAL_FIELDS.forEach((field) => {
    const val = field.key === "thumbnailUrl"
      ? visuals.thumbnailUrl ?? item?.imageUrl ?? ""
      : visuals[field.key] ?? "";
    const shouldInclude = field.always || Object.prototype.hasOwnProperty.call(visuals, field.key) || Boolean(val);
    if (!shouldInclude) return;
    slots.push({
      id: `item-${itemIndex}-vis-${field.key}`,
      itemIndex,
      kind: "path",
      path: ["visuals", field.key],
      alsoSyncPath: field.isCover && Object.prototype.hasOwnProperty.call(item || {}, "imageUrl") ? ["imageUrl"] : null,
      isCover: Boolean(field.isCover),
      group: field.group,
      label: field.label,
      hint: field.hint,
      url: val,
      status: classifyMediaUrl(val),
    });
  });

  // 2. galleryImages[]
  if (Array.isArray(item?.galleryImages)) {
    item.galleryImages.forEach((g, idx) => {
      const url = typeof g === "string" ? g : g?.url || "";
      slots.push({
        id: `item-${itemIndex}-gal-${idx}`,
        itemIndex,
        kind: "path",
        path: typeof g === "string" ? ["galleryImages", idx] : ["galleryImages", idx, "url"],
        group: "Galeri",
        label: `Galeri Görseli #${idx + 1}`,
        hint: (typeof g === "object" && (g?.caption || g?.alt)) || `galleryImages[${idx}]`,
        url,
        status: classifyMediaUrl(url),
      });
    });
  }

  // 3. caseStudy.gallery[]
  if (Array.isArray(item?.caseStudy?.gallery)) {
    item.caseStudy.gallery.forEach((g, idx) => {
      const url = typeof g === "string" ? g : g?.url || "";
      slots.push({
        id: `item-${itemIndex}-csgal-${idx}`,
        itemIndex,
        kind: "path",
        path: typeof g === "string" ? ["caseStudy", "gallery", idx] : ["caseStudy", "gallery", idx, "url"],
        group: "Vaka Galerisi",
        label: `Vaka Çalışması Görsel #${idx + 1}`,
        hint: (typeof g === "object" && (g?.caption || g?.alt)) || `caseStudy.gallery[${idx}]`,
        url,
        status: classifyMediaUrl(url),
      });
    });
  }

  // 4. v4 presentation / story / chapters / features / architecture image slots
  if (Array.isArray(item?.story?.chapters)) {
    item.story.chapters.forEach((ch, idx) => {
      ["image", "imageUrl", "mediaUrl"].forEach((k) => {
        if (Object.prototype.hasOwnProperty.call(ch || {}, k)) {
          slots.push({
            id: `item-${itemIndex}-ch-${idx}-${k}`,
            itemIndex,
            kind: "path",
            path: ["story", "chapters", idx, k],
            group: "Hikaye Bölümü",
            label: `Bölüm #${idx + 1} Görseli`,
            hint: ch?.title || `story.chapters[${idx}].${k}`,
            url: ch?.[k] || "",
            status: classifyMediaUrl(ch?.[k]),
          });
        }
      });
      // v4 chapter media object: { type, url, poster, alt }
      if (ch?.media && typeof ch.media === "object") {
        const isVideo = ch.media.type === "video";
        if (!isVideo) {
          slots.push({
            id: `item-${itemIndex}-ch-${idx}-media-url`,
            itemIndex,
            kind: "path",
            path: ["story", "chapters", idx, "media", "url"],
            group: "Hikaye Bölümü",
            label: `Bölüm #${idx + 1} Görseli`,
            hint: ch?.media?.alt || ch?.title || `story.chapters[${idx}].media.url`,
            url: ch.media.url || "",
            status: classifyMediaUrl(ch.media.url),
          });
        }
        if (isVideo || Object.prototype.hasOwnProperty.call(ch.media, "poster")) {
          slots.push({
            id: `item-${itemIndex}-ch-${idx}-media-poster`,
            itemIndex,
            kind: "path",
            path: ["story", "chapters", idx, "media", "poster"],
            group: "Hikaye Bölümü",
            label: `Bölüm #${idx + 1} Video Kapağı`,
            hint: ch?.title || `story.chapters[${idx}].media.poster`,
            url: ch.media.poster || "",
            status: classifyMediaUrl(ch.media.poster),
          });
        }
      }
      if (typeof ch?.body === "string") {
        slots.push(...scanMarkdownContentSlots(ch.body, itemIndex, ["story", "chapters", idx, "body"]));
      }
    });
  }

  if (Array.isArray(item?.features)) {
    item.features.forEach((f, idx) => {
      ["image", "imageUrl", "screenshot", "mediaUrl"].forEach((k) => {
        if (Object.prototype.hasOwnProperty.call(f || {}, k)) {
          slots.push({
            id: `item-${itemIndex}-feat-${idx}-${k}`,
            itemIndex,
            kind: "path",
            path: ["features", idx, k],
            group: "Özellik",
            label: `Özellik #${idx + 1} Görseli`,
            hint: f?.title || `features[${idx}].${k}`,
            url: f?.[k] || "",
            status: classifyMediaUrl(f?.[k]),
          });
        }
      });
    });
  }

  if (item?.architecture && typeof item.architecture === "object") {
    ["diagramUrl", "imageUrl", "image"].forEach((k) => {
      if (Object.prototype.hasOwnProperty.call(item.architecture, k)) {
        slots.push({
          id: `item-${itemIndex}-arch-${k}`,
          itemIndex,
          kind: "path",
          path: ["architecture", k],
          group: "Mimari",
          label: "Mimari Şema Görseli",
          hint: `architecture.${k}`,
          url: item.architecture[k] || "",
          status: classifyMediaUrl(item.architecture[k]),
        });
      }
    });
  }

  if (typeof item?.description === "string" && /!\[|<img\b|```(?:gallery|annotated-image)/i.test(item.description)) {
    slots.push(...scanMarkdownContentSlots(item.description, itemIndex, ["description"]));
  }

  return {
    itemIndex,
    title,
    slug: item?.slug || "",
    slots,
  };
};

/** Scans a parsed Blog or Project import payload and returns grouped media slots. */
export const scanJsonMediaSlots = (data, domain = "blog") => {
  const items = extractPayloadItems(data, domain);
  const groups = items.map((item, idx) =>
    domain === "project" ? scanProjectItem(item, idx) : scanBlogItem(item, idx),
  );
  const allSlots = groups.flatMap((g) => g.slots);
  const missingCount = allSlots.filter((s) => s.status === "missing").length;
  const placeholderCount = allSlots.filter((s) => s.status === "placeholder").length;
  const readyCount = allSlots.filter((s) => s.status === "ready").length;

  return {
    groups,
    total: allSlots.length,
    missingCount,
    placeholderCount,
    needsAttentionCount: missingCount + placeholderCount,
    readyCount,
  };
};

/* ── Deterministic Patchers ─────────────────────────────────────────────── */

const patchMarkdownString = (src, slot, nextUrl) => {
  const cleanUrl = String(nextUrl || "").trim();

  if (slot.kind === "fence-gallery" || slot.kind === "fence-annotated") {
    let fenceIdx = 0;
    return src.replace(FENCE_RE, (fullMatch, lang, body) => {
      const cur = fenceIdx;
      fenceIdx += 1;
      if (cur !== slot.fenceIndex) return fullMatch;
      try {
        const parsed = JSON.parse(String(body || "").trim());
        if (slot.kind === "fence-gallery" && Array.isArray(parsed.images)) {
          const entry = parsed.images[slot.galleryImageIndex];
          if (typeof entry === "string") parsed.images[slot.galleryImageIndex] = cleanUrl;
          else if (entry && typeof entry === "object") entry.url = cleanUrl;
        } else if (slot.kind === "fence-annotated") {
          parsed.src = cleanUrl;
        }
        return `\`\`\`${lang}\n${JSON.stringify(parsed, null, 2)}\n\`\`\``;
      } catch {
        return fullMatch;
      }
    });
  }

  // Compute fenced ranges so we skip fences for md-image / md-before-after / html-image
  const fencedRanges = [];
  FENCE_RE.lastIndex = 0;
  let fm;
  while ((fm = FENCE_RE.exec(src)) !== null) {
    fencedRanges.push([fm.index, fm.index + fm[0].length]);
  }
  const inFence = (idx) => fencedRanges.some(([s, e]) => idx >= s && idx < e);

  if (slot.kind === "md-image" || slot.kind === "md-before-after") {
    let mdIdx = 0;
    return src.replace(MD_IMG_RE, (fullMatch, alt, rawTarget, imageTitle, offset) => {
      if (inFence(offset)) return fullMatch;
      const cur = mdIdx;
      mdIdx += 1;
      if (cur !== slot.mdIndex) return fullMatch;
      if (slot.kind === "md-before-after") {
        const [beforeUrl = "", afterUrl = ""] = rawTarget.split("|");
        const nextPair = slot.side === "before"
          ? `${cleanUrl}|${afterUrl.trim()}`
          : `${beforeUrl.trim()}|${cleanUrl}`;
        return `![${alt}](${nextPair}${imageTitle})`;
      }
      return `![${alt}](${cleanUrl}${imageTitle})`;
    });
  }

  if (slot.kind === "html-image") {
    let htmlIdx = 0;
    return src.replace(HTML_IMG_RE, (fullMatch, oldUrl, offset) => {
      if (inFence(offset)) return fullMatch;
      const cur = htmlIdx;
      htmlIdx += 1;
      if (cur !== slot.htmlIndex) return fullMatch;
      return fullMatch.replace(oldUrl, cleanUrl);
    });
  }

  return src;
};

/**
 * Returns a new cloned payload with the target slot patched to `nextUrl`.
 * Optionally syncs cover URL to `seo.ogImage` (blog) or `visuals.heroImageUrl` (project).
 */
export const patchMediaSlotInPayload = (data, domain, slot, nextUrl, options = {}) => {
  const cloned = cloneJson(data);
  const items = extractPayloadItems(cloned, domain);
  const item = items[slot.itemIndex];
  if (!item) return cloned;

  const cleanUrl = String(nextUrl || "").trim();

  if (slot.kind === "path") {
    setByPath(item, slot.path, cleanUrl);
    if (slot.alsoSyncPath) setByPath(item, slot.alsoSyncPath, cleanUrl);
  } else if (slot.fieldPath) {
    const currentText = String(getByPath(item, slot.fieldPath) || "");
    const updatedText = patchMarkdownString(currentText, slot, cleanUrl);
    setByPath(item, slot.fieldPath, updatedText);
  }

  if (options.syncCover && slot.isCover) {
    if (domain === "blog") {
      setByPath(item, ["seo", "ogImage"], cleanUrl);
    } else if (domain === "project") {
      setByPath(item, ["visuals", "heroImageUrl"], cleanUrl);
      setByPath(item, ["visuals", "ogImage"], cleanUrl);
      if (Object.prototype.hasOwnProperty.call(item, "imageUrl")) {
        item.imageUrl = cleanUrl;
      }
    }
  }

  return cloned;
};

/** Görselin alt metni/açıklaması; metin taşımayan alanlarda null döner. */
export const slotText = (data, domain, slot) => {
  const item = extractPayloadItems(data, domain)[slot.itemIndex];
  if (slot.kind === "path") {
    const parent = getByPath(item, slot.path.slice(0, -1));
    return slot.path[0] === "galleryImages" && slot.path.length === 3 ? parent?.alt ?? "" : null;
  }
  const source = String(getByPath(item, slot.fieldPath) ?? "");
  if (slot.kind === "md-image") return slot.hint === "Markdown görseli" ? "" : slot.hint;
  const body = [...source.matchAll(FENCE_RE)][slot.fenceIndex]?.[2];
  if (slot.kind !== "fence-gallery" && slot.kind !== "fence-annotated") return null;
  const block = JSON.parse(body);
  const image = slot.kind === "fence-gallery" ? block.images[slot.galleryImageIndex] : block;
  return typeof image === "string" ? null : image[slot.kind === "fence-gallery" ? "caption" : "alt"] ?? "";
};

export const patchSlotText = (data, domain, slot, text) => {
  const cloned = cloneJson(data);
  const item = extractPayloadItems(cloned, domain)[slot.itemIndex];
  if (slot.kind === "path") {
    setByPath(item, [...slot.path.slice(0, -1), "alt"], text);
    return cloned;
  }
  const source = String(getByPath(item, slot.fieldPath) ?? "");
  let index = -1;
  let next;
  if (slot.kind === "md-image") {
    const fences = [...source.matchAll(FENCE_RE)].map((match) => [match.index, match.index + match[0].length]);
    next = source.replace(MD_IMG_RE, (match, _alt, target, title, offset) => {
      if (fences.some(([start, end]) => offset >= start && offset < end)) return match;
      index += 1;
      return index === slot.mdIndex ? `![${text.replace(/[[\]\n]/g, " ")}](${target}${title})` : match;
    });
  } else {
    next = source.replace(FENCE_RE, (match, lang, body) => {
      index += 1;
      if (index !== slot.fenceIndex) return match;
      const block = JSON.parse(body);
      if (slot.kind === "fence-gallery") block.images[slot.galleryImageIndex].caption = text;
      else block.alt = text;
      return `\`\`\`${lang}\n${JSON.stringify(block, null, 2)}\n\`\`\``;
    });
  }
  setByPath(item, slot.fieldPath, next);
  return cloned;
};

/** Appends a new gallery image (or Markdown content image for blogs) to a specific item. */
export const appendMediaToPayload = (data, domain, itemIndex, { url, caption = "", target = "gallery" }) => {
  const cloned = cloneJson(data);
  const items = extractPayloadItems(cloned, domain);
  const item = items[itemIndex];
  if (!item || !url) return cloned;

  const cleanUrl = String(url).trim();
  const cleanCaption = String(caption || "").trim();

  if (target === "content" && domain === "blog") {
    const mdLine = `\n\n![${cleanCaption || "İçerik görseli"}](${cleanUrl})\n`;
    item.content = `${String(item.content || "").trimEnd()}${mdLine}`;
    return cloned;
  }

  if (!Array.isArray(item.galleryImages)) item.galleryImages = [];
  item.galleryImages.push({
    url: cleanUrl,
    alt: cleanCaption || "Görsel",
    caption: cleanCaption,
    ...(domain === "blog" ? { order: item.galleryImages.length } : { type: "screenshot" }),
  });
  return cloned;
};
