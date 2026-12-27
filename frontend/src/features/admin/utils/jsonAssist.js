/** JSON hatasının satır/sütunu. */
export const jsonErrorPosition = (text) => {
  try {
    JSON.parse(text);
    return null;
  } catch (error) {
    const match = String(error.message).match(/position (\d+)/);
    const index = match ? Number(match[1]) : text.length;
    const before = text.slice(0, index).split("\n");
    return { index, line: before.length, column: before.at(-1).length + 1 };
  }
};

/** İmlecin bulunduğu nesneye kadar olan anahtar yolu ([] dizileri atlar). */
export const pathAt = (text, cursor) => {
  const stack = [];
  let key = null;
  let string = null;
  let start = 0;
  for (let i = 0; i < cursor; i += 1) {
    const char = text[i];
    if (string !== null) {
      if (char === "\\") i += 1;
      else if (char === '"') {
        string = null;
        const rest = text.slice(i + 1).match(/^\s*:/);
        if (rest) key = text.slice(start, i);
      }
    } else if (char === '"') {
      string = "";
      start = i + 1;
    } else if (char === "{" || char === "[") {
      stack.push({ type: char, key });
      key = null;
    } else if (char === "}" || char === "]") {
      stack.pop();
      key = null;
    } else if (char === ",") key = null;
  }
  return { path: stack.map((frame) => frame.key).filter(Boolean), partial: string !== null && key === null && stack.at(-1)?.type === "{" ? text.slice(start, cursor) : null, start };
};

const resolve = (template, path) => {
  const unwrap = (node) => (Array.isArray(node) ? node[0] : node);
  let node = unwrap(template);
  for (const key of path) node = unwrap(node?.[key]);
  return node && typeof node === "object" ? node : null;
};

/** İmleçteki anahtar için şablondan öneriler: [{ key, type }] */
export const suggestKeys = (text, cursor, template) => {
  const { path, partial, start } = pathAt(text, cursor);
  if (partial === null) return { items: [], start };
  const node = resolve(template, path);
  const items = Object.entries(node ?? {})
    .filter(([key]) => key.toLowerCase().includes(partial.toLowerCase()) && key !== partial)
    .slice(0, 8)
    .map(([key, value]) => ({ key, type: Array.isArray(value) ? "liste" : value === null ? "boş" : { string: "metin", number: "sayı", boolean: "evet/hayır", object: "nesne" }[typeof value] }));
  return { items, start };
};

/** Şablonda olmayan alan adları (yazım hatası yakalamak için). */
export const unknownKeys = (value, template, path = "") => {
  const found = [];
  if (Array.isArray(value)) {
    if (Array.isArray(template) && template.length) value.forEach((item, index) => found.push(...unknownKeys(item, template[0], `${path}[${index}]`)));
  } else if (value && typeof value === "object" && template && typeof template === "object" && !Array.isArray(template) && Object.keys(template).length) {
    for (const [key, child] of Object.entries(value)) {
      const at = path ? `${path}.${key}` : key;
      if (!(key in template)) found.push(at);
      else found.push(...unknownKeys(child, template[key], at));
    }
  }
  return found;
};
