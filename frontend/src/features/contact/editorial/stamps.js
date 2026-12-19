/**
 * stamps — postal themes, contextual fields, starter prompts, and editorial
 * metadata for the Contact Dispatch Desk ("Posta Masası").
 */

export const STAMP_PRESETS = [
  {
    id: "proje",
    code: "01 · PRJ",
    title: "Proje Teklifi",
    short: "Proje",
    subtitle: "Web, mobil veya sistem mimarisi üzerine birlikte üretelim.",
    accent: "#d95d39",
    deep: "#2c1610",
    soft: "#f7e5dc",
    contextType: "chips",
    contextLabel: "Tahmini zaman çizelgesi",
    contextOptions: ["Hemen / Acil", "1–2 Ay İçinde", "Esnek / Keşif"],
    placeholder: "Projenin amacından, hedeflerinden ve zaman planından kısaca bahsedebilirsin…",
    prompts: [
      "Yeni bir web/mobil ürün fikrim var, teknik mimari ve geliştirme sürecini konuşmak istiyorum.",
      "Mevcut ürünümüzün performansını ve mimarisini iyileştirmek için destek arıyoruz.",
    ],
  },
  {
    id: "kariyer",
    code: "02 · İŞ",
    title: "Ekip & Rol",
    short: "Kariyer",
    subtitle: "Mühendislik ekibi, danışmanlık veya liderlik fırsatları.",
    accent: "#3c6fd1",
    deep: "#121c30",
    soft: "#e1e9f8",
    contextType: "input",
    contextLabel: "Şirket / Ekip & Rol (isteğe bağlı)",
    contextPlaceholder: "Örn: Acme Tech — Senior Frontend / Full-Stack",
    placeholder: "Ekip yapısından, ürün vizyonundan ve rolden bahsedebilirsin…",
    prompts: [
      "Ekibimizdeki mühendislik rolü için profilinin harika uyduğunu düşünüyoruz, kısa bir görüşme yapabilir miyiz?",
      "Teknik danışmanlık / mimari inceleme konusunda destek alabilir miyiz?",
    ],
  },
  {
    id: "kaynak",
    code: "03 · KYN",
    title: "Kaynak Önerisi",
    short: "Kaynak",
    subtitle: "Kütüphane rafında mutlaka olmalı dediğin kitap, video veya araç.",
    accent: "#2d8c65",
    deep: "#10261d",
    soft: "#dff2ea",
    contextType: "url",
    contextLabel: "Önerdiğin kaynağın bağlantısı (isteğe bağlı)",
    contextPlaceholder: "https://…",
    placeholder: "Bu kaynağı neden sevdiğini ve kime faydalı olacağını paylaşabilirsin…",
    prompts: [
      "Kaynaklar rafına çok yakışacağını düşündüğüm bir kitap/makale önerim var:",
      "Yakın zamanda keşfettiğim çok faydalı bir geliştirici aracını paylaşmak istedim:",
    ],
  },
  {
    id: "merhaba",
    code: "04 · SLM",
    title: "Kahve & Merhaba",
    short: "Merhaba",
    subtitle: "Sadece tanışmak, bir yazı üzerine konuşmak veya fikir alışverişi.",
    accent: "#c4842d",
    deep: "#291e0f",
    soft: "#f6ebda",
    contextType: "none",
    placeholder: "Aklından geçenleri, bir blog yazısı hakkındaki düşünceni ya da sadece bir selamı bırak…",
    prompts: [
      "Selam Nuh! Portfolyonu ve yazılarını inceledim, tanışmak istedim.",
      "Yazılım mimarisi / açık kaynak üzerine kısa bir fikir alışverişi yapabilir miyiz?",
    ],
  },
];

export const STAMP_BY_ID = Object.fromEntries(STAMP_PRESETS.map((s) => [s.id, s]));

export const DEFAULT_CONTACT = {
  fullName: "Nuh Demir",
  email: import.meta.env.VITE_CONTACT_EMAIL || "nuhdemir.dev@gmail.com",
  location: import.meta.env.VITE_CONTACT_LOCATION || "Ankara, Türkiye",
  coordinates: "39.93° N · 32.85° E",
  timeZone: "Europe/Istanbul",
  availability: {
    status: "open",
    label: "Seçili iş birliklerine açığım",
    note: "Teknik danışmanlık, açık kaynak iş birlikleri veya proje görüşmeleri için yazabilirsin.",
  },
  responseTime: "~24 saat içinde",
};

export const DISPATCH_NOTES = [
  {
    num: "01",
    title: "Ne kadar sürede dönerim?",
    body: "Tüm mesajları bizzat okuyup genellikle 24 saat içinde net bir yanıtla dönüş yapıyorum.",
  },
  {
    num: "02",
    title: "Hangi konulara açığım?",
    body: "Uçtan uca web & mobil ürün geliştirme, sistem mimarisi danışmanlığı, açık kaynak iş birlikleri ve teknik sohbetler.",
  },
  {
    num: "03",
    title: "İyi bir ilk mesajda ne olur?",
    body: "Kısaca ne inşa etmek istediğini, hedefin ve zaman çerçevenin ne olduğunu paylaşman sohbeti hızlandırır.",
  },
];

export const PLATFORM_LABELS = {
  github: { name: "GitHub", hint: "Kod & açık kaynak" },
  linkedin: { name: "LinkedIn", hint: "Profesyonel ağ" },
  youtube: { name: "YouTube", hint: "Yazılım Kıraathanesi" },
  spotify: { name: "Spotify", hint: "Podcast & yayınlar" },
  soundcloud: { name: "SoundCloud", hint: "Müzik & atmosfer" },
  x: { name: "X / Twitter", hint: "Kısa notlar" },
  twitter: { name: "X / Twitter", hint: "Kısa notlar" },
  instagram: { name: "Instagram", hint: "Görsel günlük" },
  medium: { name: "Medium", hint: "Makaleler" },
};

export const formatPostmarkDate = (date = new Date()) => {
  try {
    const day = String(date.getDate()).padStart(2, "0");
    const month = new Intl.DateTimeFormat("tr-TR", { month: "short" })
      .format(date)
      .replace(".", "")
      .toUpperCase();
    return `${day} ${month} ${date.getFullYear()}`;
  } catch {
    return "TR";
  }
};

export const buildVCardFile = ({ fullName, email, location, socials = [] }) => {
  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `FN:${fullName || "Nuh Demir"}`,
    "TITLE:Full-Stack & Mobile Software Engineer",
    email ? `EMAIL;TYPE=INTERNET:${email}` : "",
    location ? `ADR;TYPE=WORK:;;${location};;;;` : "",
    "URL:https://nuhdemir.dev",
    ...socials.slice(0, 3).map((s) => (s.url ? `URL:${s.url}` : "")),
    "END:VCARD",
  ].filter(Boolean);
  return lines.join("\r\n");
};
