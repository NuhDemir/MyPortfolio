import fs from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { BLOG_RULES } from "./contentRules.js";

// Sunucu ve panel ayrı dağıtılır; ortak paket yerine şema metniyle karşılaştırılır
const read = (file) => fs.readFileSync(path.resolve("../backend/src/modules/blog", file), "utf8");
const files = ["interfaces/http/validators/blog.schemas.js", "application/services/BlogTransferService.js"];

it.each(["status", "language", "contentType"])("%s seçenekleri sunucu şemalarıyla aynı", (field) => {
  for (const file of files) {
    const match = read(file).match(new RegExp(`\\b${field}: z\\.enum\\((\\[[^\\]]*\\])\\)`));
    expect(match, `${file} içinde ${field}`).not.toBeNull();
    expect(JSON.parse(match[1])).toEqual(BLOG_RULES[field]);
  }
});
