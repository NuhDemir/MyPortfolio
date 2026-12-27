/** Excel formül enjeksiyonu: =, +, -, @ ile başlayan metin hücreleri zararsızlaştırır. */
export const csvCell = (value) => (typeof value === "string" && /^[=+\-@\t\r]/.test(value) ? `'${value}` : value);
export const csvRows = (rows) => rows.map((row) => Object.fromEntries(Object.entries(row).map(([key, value]) => [key, csvCell(value)])));
