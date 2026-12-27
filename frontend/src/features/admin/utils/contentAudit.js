/** Yazarken çalışan SEO ve okunabilirlik denetimi (tamamen yerel). */
const lower = (value) => String(value ?? "").toLocaleLowerCase("tr").trim();
const plain = (markdown) =>
  String(markdown ?? "").replace(/```[\s\S]*?```/g, " ").replace(/!\[[^\]]*\]\([^)]*\)/g, " ").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/[#*_`>~|]/g, " ").replace(/\s+/g, " ").trim();

export const auditContent = ({ title = "", excerpt = "", content = "", slug = "", seo = {} }) => {
  const text = plain(content);
  const words = text ? text.split(" ").length : 0;
  const sentences = text.split(/[.!?]+\s/).filter((sentence) => sentence.trim().split(" ").length > 2);
  const longSentences = sentences.filter((sentence) => sentence.trim().split(/\s+/).length > 25).length;
  const body = content.replace(/```[\s\S]*?```/g, "");
  const levels = [...body.matchAll(/^(#{1,6})\s+\S/gm)].map((match) => match[1].length);
  const skipsLevel = levels.some((level, index) => index > 0 && level - levels[index - 1] > 1);
  const images = [...body.matchAll(/!\[([^\]]*)\]\(/g)];
  const links = [...body.matchAll(/(?<!!)\[[^\]]+\]\(([^)\s]+)/g)].map((match) => match[1]);
  const internal = links.filter((href) => href.startsWith("/") || href.includes("nuhdemir.")).length;
  const metaTitle = seo.title || title;
  const description = seo.description || excerpt;
  const keyword = lower(seo.focusKeyword);
  const slugified = keyword.replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ö/g, "o").replace(/ç/g, "c").replace(/[^a-z0-9]+/g, "-");
  const rule = (label, ok, hint) => ({ label, ok: Boolean(ok), hint });

  const checks = [
    rule("Başlık 30–60 karakter", metaTitle.length >= 30 && metaTitle.length <= 60, `${metaTitle.length} karakter`),
    rule("Açıklama 70–160 karakter", description.length >= 70 && description.length <= 160, `${description.length} karakter`),
    rule("En az 300 kelime", words >= 300, `${words} kelime`),
    rule("Alt başlık var, seviye atlamıyor", levels.length > 0 && !skipsLevel, skipsLevel ? "Başlık seviyesi atlanmış" : `${levels.length} başlık`),
    rule("Sayfa içinde ikinci H1 yok", !levels.includes(1), "Yazı başlığı zaten H1; içeride ## kullanın"),
    rule("Görsellerin alt metni var", images.every((match) => match[1].trim()), `${images.filter((match) => !match[1].trim()).length} eksik`),
    rule("İç bağlantı var", internal > 0, `${internal} iç, ${links.length - internal} dış bağlantı`),
    rule("Cümleler kısa", sentences.length === 0 || longSentences / sentences.length <= 0.25, `${longSentences}/${sentences.length} cümle 25 kelimeden uzun`),
    ...(keyword
      ? [
          rule("Odak kelime başlıkta", lower(metaTitle).includes(keyword), seo.focusKeyword),
          rule("Odak kelime ilk 100 kelimede", lower(text.split(" ").slice(0, 100).join(" ")).includes(keyword), seo.focusKeyword),
          rule("Odak kelime adreste", !slug || slug.includes(slugified), slugified),
        ]
      : [rule("Odak anahtar kelime belirlendi", false, "SEO alanından ekleyin")]),
  ];
  return { checks, passed: checks.filter((check) => check.ok).length, words, minutes: Math.max(1, Math.ceil(words / 200)) };
};
