/** Satır bazlı LCS farkı → yan yana satır çiftleri. Büyük metinde ortak baş/son kırpılır. */
export const diffLines = (before = "", after = "") => {
  const a = String(before).split("\n");
  const b = String(after).split("\n");
  let head = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head += 1;
  let tail = 0;
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail += 1;
  const left = a.slice(head, a.length - tail);
  const right = b.slice(head, b.length - tail);
  const rows = a.slice(0, head).map((line) => ({ type: "same", left: line, right: line }));

  if (left.length * right.length > 4_000_000) {
    left.forEach((line) => rows.push({ type: "removed", left: line, right: null }));
    right.forEach((line) => rows.push({ type: "added", left: null, right: line }));
  } else {
    const table = Array.from({ length: left.length + 1 }, () => new Uint32Array(right.length + 1));
    for (let i = left.length - 1; i >= 0; i -= 1) {
      for (let j = right.length - 1; j >= 0; j -= 1) table[i][j] = left[i] === right[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
    let i = 0;
    let j = 0;
    const removed = [];
    const added = [];
    const flush = () => {
      for (let k = 0; k < Math.max(removed.length, added.length); k += 1) {
        const hasLeft = k < removed.length;
        const hasRight = k < added.length;
        rows.push({ type: hasLeft && hasRight ? "changed" : hasLeft ? "removed" : "added", left: hasLeft ? removed[k] : null, right: hasRight ? added[k] : null });
      }
      removed.length = 0;
      added.length = 0;
    };
    while (i < left.length || j < right.length) {
      if (i < left.length && j < right.length && left[i] === right[j]) {
        flush();
        rows.push({ type: "same", left: left[i], right: right[j] });
        i += 1;
        j += 1;
      } else if (j >= right.length || (i < left.length && table[i + 1][j] >= table[i][j + 1])) removed.push(left[i++]);
      else added.push(right[j++]);
    }
    flush();
  }
  if (tail) a.slice(a.length - tail).forEach((line) => rows.push({ type: "same", left: line, right: line }));
  return rows;
};

/** Nesneyi satır satır okunur metne çevirir; Markdown gibi uzun alanlar kendi satırlarıyla görünür. */
export const toComparable = (value = {}) =>
  Object.keys(value ?? {})
    .filter((key) => !/^(_id|id|createdAt|updatedAt|views|likes)$/.test(key))
    .sort()
    .map((key) => {
      const item = value[key];
      if (typeof item === "string") return item.includes("\n") ? `${key}:\n${item}` : `${key}: ${item}`;
      return `${key}: ${JSON.stringify(item, null, 2)}`;
    })
    .join("\n");
