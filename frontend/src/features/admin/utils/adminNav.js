import {
  Activity,
  BookMarked,
  Clock,
  Feather,
  FolderKanban,
  Images,
  Inbox,
  LayoutGrid,
  ListFilter,
  Mail,
  MessageSquare,
  Server,
  ServerCog,
  ShieldCheck,
  UserRound,
  Wrench,
} from "lucide-react";
import { adminPath, ADMIN_BASE } from "../../../core/routing/adminPaths.js";

export const ADMIN_NAV_LINKS = [
  {
    key: "dashboard",
    to: adminPath("dashboard"),
    publicTo: "/",
    publicLabel: "Ana Sayfayı Gör",
    label: "Genel Bakış",
    shortLabel: "Özet",
    description: "Anlık özet ve son hareketler",
    Icon: LayoutGrid,
    eyebrow: "Kontrol Merkezi",
    shortcut: "D",
  },
  {
    key: "analytics",
    to: adminPath("analytics"),
    publicTo: "/",
    publicLabel: "Canlı Site",
    label: "Analitik",
    shortLabel: "Analitik",
    description: "İstatistik, Web Vitals, Sunucu & Cron",
    Icon: Activity,
    eyebrow: "Telemetri",
    shortcut: "A",
  },
  {
    key: "projects",
    to: adminPath("projects"),
    publicTo: "/projects",
    publicLabel: "Projeler Sayfası",
    label: "Projeler",
    shortLabel: "Projeler",
    description: "Portföy projeleri ve JSON sürümleme",
    Icon: FolderKanban,
    eyebrow: "İçerik Stüdyosu",
    shortcut: "P",
  },
  {
    key: "blog",
    to: adminPath("blog"),
    publicTo: "/blog",
    publicLabel: "Blog Sayfası",
    label: "Blog",
    shortLabel: "Blog",
    description: "Yazılar, Markdown şablonları ve sürümler",
    Icon: Feather,
    eyebrow: "İçerik Stüdyosu",
    shortcut: "B",
  },
  {
    key: "resources",
    to: adminPath("resources"),
    publicTo: "/kaynaklar",
    publicLabel: "Kaynaklar Sayfası",
    label: "Kaynaklar",
    shortLabel: "Kaynak",
    description: "Kütüphane rafı ve kürasyon fişleri",
    Icon: BookMarked,
    eyebrow: "İçerik Stüdyosu",
    shortcut: "K",
  },
  {
    key: "comments",
    to: adminPath("comments"),
    publicTo: "/blog",
    publicLabel: "Blog Yorumları",
    label: "Yorumlar",
    shortLabel: "Yorum",
    description: "Okuyucu yorumları ve moderasyon",
    Icon: MessageSquare,
    eyebrow: "Moderasyon",
    shortcut: "Y",
  },
  {
    key: "about",
    to: adminPath("about"),
    publicTo: "/hakkimda",
    publicLabel: "Hakkımda Sayfası",
    label: "Hakkımda",
    shortLabel: "Profil",
    description: "Profil, deneyim ve JSON sürüm geçmişi",
    Icon: UserRound,
    eyebrow: "Profil",
    shortcut: "H",
  },
  {
    key: "security",
    to: adminPath("security"),
    publicTo: "/",
    publicLabel: "Canlı Site",
    label: "Güvenlik",
    shortLabel: "Güvenlik",
    description: "Oturumlar, 2FA ve hesap erişimi",
    Icon: ShieldCheck,
    eyebrow: "Hesap",
    shortcut: "G",
  },
];

/** Üst çubukta "Araçlar" menüsünde ve mobil sayfada listelenir. */
export const ADMIN_TOOL_LINKS = [
  { key: "messages", to: adminPath("messages"), label: "Mesajlar", description: "İletişim formu gelen kutusu ve yanıtlar", Icon: Inbox, eyebrow: "İletişim", shortcut: "M", publicTo: "/iletisim", publicLabel: "İletişim Sayfası" },
  { key: "newsletter", to: adminPath("newsletter"), label: "Bülten", description: "Aboneler, bülten yazma ve gönderim", Icon: Mail, eyebrow: "İletişim", shortcut: "N", publicTo: "/", publicLabel: "Canlı Site" },
  { key: "media", to: adminPath("media"), label: "Medya", description: "Görsel kütüphanesi ve sahipsiz dosyalar", Icon: Images, eyebrow: "İçerik Stüdyosu", shortcut: "I", publicTo: "/", publicLabel: "Canlı Site" },
  { key: "tools", to: adminPath("tools"), label: "İçerik Araçları", description: "Çöp kutusu, yönlendirme, etiket, sıralama", Icon: Wrench, eyebrow: "İçerik Stüdyosu", shortcut: "T", publicTo: "/", publicLabel: "Canlı Site" },
  { key: "catalog", to: adminPath("catalog"), label: "Bileşen Kataloğu", description: "Blog bloklarının canlı örnekleri ve kaynakları", Icon: LayoutGrid, eyebrow: "İçerik Stüdyosu", shortcut: "K", publicTo: "/blog", publicLabel: "Blog" },
  { key: "ops", to: adminPath("ops"), label: "Sistem", description: "Sağlık, yedek, günlük, ayarlar, API anahtarları", Icon: ServerCog, eyebrow: "Operasyon", shortcut: "S", publicTo: "/", publicLabel: "Canlı Site" },
];
export const ALL_ADMIN_LINKS = [...ADMIN_NAV_LINKS, ...ADMIN_TOOL_LINKS];

export const ADMIN_ANALYTICS_QUICK_JUMPS = [
  {
    key: "analytics-logs",
    to: `${adminPath("analytics")}?tab=logs`,
    label: "Ziyaretçi & Olay Logları",
    description: "Ham trafik, cihaz, GeoIP ve bot kayıtları",
    Icon: ListFilter,
    group: "Analitik & Sistem",
  },
  {
    key: "analytics-system",
    to: `${adminPath("analytics")}?tab=system`,
    label: "Sunucu Sağlığı & Prometheus",
    description: "CPU, RAM, Event Loop, P95/P99 endpoint hızları",
    Icon: Server,
    group: "Analitik & Sistem",
  },
  {
    key: "analytics-ops",
    to: `${adminPath("analytics")}?tab=ops`,
    label: "Cron Otomasyonu & CSV Raporları",
    description: "Günlük özet, RAM önbellek ve tek tıkla CSV",
    Icon: Clock,
    group: "Analitik & Sistem",
  },
];

const DEFAULT_META = {
  eyebrow: "Kontrol Merkezi",
  title: "Stüdyo",
  publicTo: "/",
  publicLabel: "Siteyi Gör",
};

export const getAdminPageMeta = (pathname) => {
  const path = String(pathname || "");

  const match =
    ALL_ADMIN_LINKS.find((item) => item.to === path) ||
    ALL_ADMIN_LINKS.find((item) => path.startsWith(`${item.to}/`));

  if (match) {
    return {
      eyebrow: match.eyebrow || DEFAULT_META.eyebrow,
      title: match.label,
      publicTo: match.publicTo || "/",
      publicLabel: match.publicLabel || DEFAULT_META.publicLabel,
    };
  }

  if (path.startsWith(ADMIN_BASE)) {
    return DEFAULT_META;
  }

  return DEFAULT_META;
};

export const getPublicPreviewPath = (pathname) => getAdminPageMeta(pathname);
