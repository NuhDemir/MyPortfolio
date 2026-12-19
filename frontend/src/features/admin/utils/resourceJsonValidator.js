import { formatJson } from "./jsonHighlighter.js";

const VALID_TYPES = ["kitap", "video", "makale", "kurs", "arac", "diger"];
const VALID_DIFFICULTIES = ["baslangic", "orta", "ileri", "uzman"];
const VALID_LANGUAGES = ["tr", "en", "de", "fr", "es"];
const VALID_STATUSES = ["okudum", "okuyorum", "referans", "sirada"];
const VALID_PRICES = ["ucretsiz", "ucretli", "freemium"];

export const validateResourceJson = (text) => {
  if (!text || !text.trim()) {
    return { valid: false, errors: ["JSON bos olamaz."] };
  }

  let data;
  try {
    data = JSON.parse(text.trim());
  } catch (e) {
    return { valid: false, errors: [`JSON parse hatasi: ${e.message}`] };
  }

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { valid: false, errors: ["JSON bir obje olmali (array degil)."] };
  }

  const errors = [];

  if (!data.title || typeof data.title !== "string" || data.title.trim().length < 2) {
    errors.push("title: Zorunlu, en az 2 karakter olmali.");
  }

  if (!data.url || typeof data.url !== "string" || !/^https?:\/\//.test(data.url)) {
    errors.push("url: Zorunlu, gecerli bir URL olmali (http:// veya https://).");
  }

  if (data.type && !VALID_TYPES.includes(data.type)) {
    errors.push(`type: ${VALID_TYPES.join(", ")} degerlerinden biri olmali.`);
  }

  if (data.tags !== undefined && data.tags !== null) {
    if (!Array.isArray(data.tags)) {
      errors.push("tags: Array olmali. Orn: [\"react\", \"frontend\"]");
    } else if (data.tags.some((t) => typeof t !== "string" || !t.trim())) {
      errors.push("tags: Tum elemanlar bos olmayan string olmali.");
    }
  }

  if (data.description !== undefined && data.description !== null && typeof data.description !== "string") {
    errors.push("description: String olmali.");
  }

  if (data.author !== undefined && data.author !== null && typeof data.author !== "string") {
    errors.push("author: String olmali.");
  }

  if (data.rating !== undefined && data.rating !== null) {
    const r = Number(data.rating);
    if (isNaN(r) || r < 0 || r > 5) {
      errors.push("rating: 0 ile 5 arasinda bir sayi olmali.");
    }
  }

  if (data.language && !VALID_LANGUAGES.includes(data.language)) {
    errors.push(`language: ${VALID_LANGUAGES.join(", ")} degerlerinden biri olmali.`);
  }

  if (data.difficulty && !VALID_DIFFICULTIES.includes(data.difficulty)) {
    errors.push(`difficulty: ${VALID_DIFFICULTIES.join(", ")} degerlerinden biri olmali veya null.`);
  }

  if (data.notes !== undefined && data.notes !== null && typeof data.notes !== "string") {
    errors.push("notes: String olmali.");
  }

  if (data.coverImage !== undefined && data.coverImage !== null && typeof data.coverImage !== "string") {
    errors.push("coverImage: String (URL) olmali.");
  }

  if (data.isActive !== undefined && typeof data.isActive !== "boolean") {
    errors.push("isActive: true veya false olmali.");
  }

  if (data.isFeatured !== undefined && typeof data.isFeatured !== "boolean") {
    errors.push("isFeatured: true veya false olmali.");
  }

  if (data.whyRecommend !== undefined && data.whyRecommend !== null && typeof data.whyRecommend !== "string") {
    errors.push("whyRecommend: String olmali.");
  }

  if (data.keyTakeaways !== undefined && data.keyTakeaways !== null && !Array.isArray(data.keyTakeaways)) {
    errors.push("keyTakeaways: String dizisi olmali.");
  }

  if (data.quotes !== undefined && data.quotes !== null && !Array.isArray(data.quotes)) {
    errors.push("quotes: [{ text, locator, note }] dizisi olmali.");
  }

  if (data.curation && typeof data.curation === "object") {
    if (data.curation.status && !VALID_STATUSES.includes(data.curation.status)) {
      errors.push(`curation.status: ${VALID_STATUSES.join(", ")} degerlerinden biri olmali.`);
    }
    if (data.curation.priceModel && !VALID_PRICES.includes(data.curation.priceModel)) {
      errors.push(`curation.priceModel: ${VALID_PRICES.join(", ")} degerlerinden biri olmali.`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    formatted: formatJson(text),
  };
};

export const RESOURCE_JSON_TEMPLATE = {
  title: "Kaynak Başlığı",
  url: "https://example.com/kaynak",
  type: "kitap",
  description: "Kaynağın genel özeti...",
  whyRecommend: "Bu kaynağı rafıma alma nedenim ve bana kattığı bakış açısı.",
  tags: ["mimari", "backend"],
  author: "Yazar Adı",
  rating: 5,
  language: "en",
  difficulty: "ileri",
  curation: {
    status: "referans",
    priceModel: "ucretli",
    estimatedTime: "~18 saat",
    releaseYear: 2017,
    collection: "Mimari Temeller",
  },
  keyTakeaways: [
    "İlk temel çıkarım",
    "İkinci temel çıkarım",
  ],
  quotes: [
    {
      text: "Altını çizdiğim güçlü bir alıntı.",
      locator: "Bölüm 3 · s. 84",
      note: "Üretimde birebir yaşadığım senaryo.",
    },
  ],
  audience: {
    idealFor: ["Sistem tasarımı derinleştirmek isteyenler"],
    skipIf: ["Hızlı pratik tutorial arayanlar"],
  },
  links: [
    { label: "GitHub Özetleri", url: "https://github.com/example" },
  ],
  notes: "Detaylı **Markdown** notlarım...",
  coverImage: "https://example.com/cover.jpg",
  coverImageFit: "contain",
  isActive: true,
  isFeatured: false,
};

export const RESOURCE_JSON_TEMPLATE_INFO = [
  { label: "title", text: "Kaynak başlığı (zorunlu, en az 2 karakter)" },
  { label: "url", text: "Kaynak URL'i (zorunlu, http:// veya https://)" },
  { label: "type", text: "Tür: kitap | video | makale | kurs | arac | diger" },
  { label: "description", text: "Açıklama (opsiyonel)" },
  { label: "whyRecommend", text: "Neden öneriyorum? Kısa küratör gerekçesi (opsiyonel)" },
  { label: "curation", text: "{ status, priceModel, estimatedTime, releaseYear, collection }" },
  { label: "keyTakeaways", text: "Öne çıkan çıkarımlar dizisi (opsiyonel)" },
  { label: "quotes", text: "Alıntılar: [{ text, locator, note }] (opsiyonel)" },
  { label: "audience", text: "{ idealFor: [...], skipIf: [...] } (opsiyonel)" },
  { label: "links", text: "Ek bağlantılar: [{ label, url }] (opsiyonel)" },
  { label: "tags", text: "Etiketler dizisi (opsiyonel)" },
  { label: "author", text: "Yazar / üretici (opsiyonel)" },
  { label: "rating", text: "Puan 0-5 (opsiyonel)" },
  { label: "language", text: "Dil: tr | en | de | fr | es" },
  { label: "difficulty", text: "Zorluk: baslangic | orta | ileri | uzman" },
  { label: "notes", text: "Detaylı kişisel notlar, Markdown destekli (opsiyonel)" },
  { label: "coverImage", text: "Kapak görseli URL'i (opsiyonel)" },
  { label: "coverImageFit", text: "cover | contain | auto (kitap kapakları için contain önerilir)" },
];
