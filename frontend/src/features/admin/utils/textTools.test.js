import { describe, expect, it } from "vitest";
import * as t from "./textTools.js";

describe("textTools", () => {
  it("yazım düzeltmesi koda ve adreslere dokunmaz", () => {
    const code = '```js\nconst a  = "x"...\n```';
    const out = t.fixTypography(`Nuh'un  "sözü" ,bitti ... \`a  "b"\` [x](https://a.test/a'b)\n\n${code}`);
    expect(out).toContain("Nuh’un “sözü”");
    expect(out).toContain('`a  "b"`');
    expect(out).toContain("https://a.test/a'b");
    expect(out).toContain(code);
  });
  it("Türkçe arar, geçersiz ifadede çökmez", () => {
    expect(t.findAll("kedi kedicik", t.buildSearch("kedi", { wholeWord: true }))).toHaveLength(1);
    expect(t.buildSearch("(", { regex: true })).toBeNull();
    expect(t.findAll("a.b", t.buildSearch("."))).toHaveLength(1);
  });
  it("bölümü alt başlıklarıyla taşır", () => {
    const md = "Giriş\n\n## A\n\na\n\n### A1\n\na1\n\n## B\n\nb\n\n## C\n\nc\n";
    const moved = t.moveSection(md, 0, 1);
    expect(t.outline(moved).map((h) => h.title)).toEqual(["B", "A", "A1", "C"]);
    expect(t.moveSection(moved, 1, -1).trim()).toBe(md.trim());
    expect(t.moveSection(md, 0, -1)).toBe(md);
  });
  it("tekrarlayan başlıklara ayrı çapa verir", () => expect(t.outline("## Özet\n\n## Özet\n").map((h) => h.anchor)).toEqual(["ozet", "ozet-1"]));
  it("ikilemeyi değil, yanlış tekrarı bulur", () => expect(t.doubledWords("Sık sık bu bu olur.")).toEqual(["bu bu"]));
  it("okunabilirlik kısa cümlede yüksek çıkar", () => {
    const easy = t.readability("Kedi eve gitti. ".repeat(20));
    const hard = t.readability(`${"karşılaştırılabilirliklerinden bahsedilebilmesine ".repeat(20)}.`);
    expect(easy.score).toBeGreaterThan(hard.score);
    expect(t.readability("kısa")).toBeNull();
  });
  it(".md dosyasını kayıpsız çevirir", () => {
    const post = { title: 'Bir: "iki"', slug: "bir", excerpt: "Öz", category: "k", tags: ["a", "b"], content: "## X\n\ny" };
    expect(t.fromMarkdownFile(t.toMarkdownFile(post))).toEqual(post);
    expect(t.fromMarkdownFile("# Başlık\n\nmetin")).toEqual({ title: "Başlık", content: "metin" });
    expect(t.fromMarkdownFile("---\ntags: [x, 'y']\n---\nm").tags).toEqual(["x", "y"]);
  });
  it("zengin metni Markdown'a çevirir, tehlikeli bağlantıyı atar", () => {
    expect(t.htmlToMarkdown('<h1>B</h1><p>a <strong>k</strong> <a href="javascript:x">l</a></p><ul><li>1</li><li>2</li></ul>')).toBe("## B\n\na **k** l\n\n- 1\n- 2");
    expect(t.htmlToMarkdown("<span>düz</span>")).toBeNull();
  });
});
