import { describe, expect, it } from "vitest";
import { BLOG_BLOCK_CATALOG } from "../../blog/components/Interactive/blocks/blockRegistry.js";
import * as b from "./contentBlocks.js";

const doc = '## Giriş\n\nParagraf bir.\n\n![Alt](https://a.test/x.png)\n\n```chart\n{"type":"bar","data":[{"ay":"Oca","n":1}]}\n```\nBitişik metin.\n\n| A | B |\n| --- | ---: |\n| 1 | 2 |\n';

describe("contentBlocks", () => {
  it("içeriği türlerine ayırır ve konumları kaynağa uyar", () => {
    const chunks = b.splitChunks(doc);
    expect(chunks.map((c) => c.type)).toEqual(["heading", "text", "image", "chart", "text", "table"]);
    chunks.forEach((c) => expect(doc.slice(c.start, c.end)).toBe(c.text));
  });
  it("CRLF, boş satırlı kod ve liste içindeki girintili blokta bölünmez", () => {
    expect(b.splitChunks("```js\r\na\r\n\r\nb\r\n```\r\n\r\nson").map((c) => c.type)).toEqual(["code", "text"]);
    expect(b.splitChunks("- adım\n  ```js\n  a\n\n  b\n  ```\n\nson")).toHaveLength(2);
  });
  it("kapanmamış bloğu işaretler", () => expect(b.chunkProblems(b.splitChunks("```chart\n{}")[0])[0]).toMatch(/kapatılmamış/));
  it("taşır, siler, ekler ve geri alınabilir kalır", () => {
    const moved = b.moveChunk(doc, 3, 0);
    expect(b.splitChunks(moved)[0].type).toBe("chart");
    expect(b.splitChunks(b.moveChunk(moved, 0, 3)).map((c) => c.type)).toEqual(b.splitChunks(doc).map((c) => c.type));
    expect(b.splitChunks(b.removeChunk(doc, 2))).toHaveLength(5);
    expect(b.splitChunks(b.insertChunk(doc, 1, "Yeni"))[1].text).toBe("Yeni");
  });
  it("kaynak değiştiyse yanlış yere yazmaz", () => {
    const chunk = b.splitChunks(doc)[2];
    expect(b.replaceChunk(`x${doc}`, chunk, "y")).toBe(`x${doc}`);
  });
  it("48 bloğun her birini veri kaybetmeden açıp kapatır", () => {
    for (const block of BLOG_BLOCK_CATALOG) {
      const [chunk, ...rest] = b.splitChunks(block.snippet);
      expect(rest, block.id).toHaveLength(0);
      expect(chunk.type, block.id).toBe(block.id);
      expect(b.chunkProblems(chunk), block.id).toEqual([]);
      if (chunk.kind !== "fence" || b.isRawBlock(chunk.type)) continue;
      const data = JSON.parse(b.fenceBody(chunk));
      const again = b.splitChunks(b.buildJsonFence(chunk.lang, data))[0];
      expect(JSON.parse(b.fenceBody(again))).toEqual(data);
    }
  });
  it("bozuk JSON'u onarır, metnin içine dokunmaz", () => {
    expect(b.repairJson('{“a”: "x, }", b: [1,2,],}').value).toEqual({ a: "x, }", b: [1, 2] });
    expect(b.repairJson("{{{").value).toBeNull();
  });
  it("içinde ``` geçen gövde için daha uzun çit kullanır", () => {
    const fence = b.buildFence("code", "```js\nx\n```");
    expect(b.splitChunks(fence)).toHaveLength(1);
  });
  it("görsel ve tabloyu geri yazar", () => {
    for (const text of ['![Alt](https://a.test/x.png "Başlık")', "![before-after Eski | Yeni](a|b)"]) expect(b.buildImage(b.parseImage(text))).toBe(text);
    const table = b.parseTable("| A | B |\n| --- | ---: |\n| x\\|y | 2 |");
    expect(table.rows).toEqual([["x|y", "2"]]);
    expect(b.parseTable(b.buildTable(table))).toEqual(table);
  });
  it("Excel, CSV ve Türkçe sayı biçimini grafiğe çevirir", () => {
    expect(b.rowsToChartData(b.parseDelimited("Ay\tSatış\nOca\t1.234,5\nŞub\t7"))).toEqual([{ Ay: "Oca", Satış: 1234.5 }, { Ay: "Şub", Satış: 7 }]);
    expect(b.parseDelimited('a,b\n"x, ""y""",2')[1]).toEqual(['x, "y"', "2"]);
  });
  it("quiz ve grafik hatalarını bulur", () => {
    expect(b.validateBlock("quiz", { question: "?", options: ["a", "b"], answer: 5 })).toHaveLength(1);
    expect(b.validateBlock("chart", { data: [{ a: "x", n: "" }] })).toHaveLength(1);
  });
});
