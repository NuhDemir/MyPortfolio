/**
 * Default "Hakkımda" document. Seeded once when the collection is empty and
 * served as the import template. Only facts already published on the site;
 * collections without real data (testimonials, certifications…) start empty
 * and the page hides empty sections.
 */
export const ABOUT_SCHEMA_VERSION = 2;

export const SECTION_KEYS = Object.freeze([
  "hero",
  "manifesto",
  "numbers",
  "principles",
  "experience",
  "skills",
  "services",
  "toolbox",
  "now",
  "certifications",
  "awards",
  "testimonials",
  "languages",
  "interests",
  "facts",
  "faq",
  "contact",
]);

export const DEFAULT_SECTIONS = SECTION_KEYS.map((key, index) => ({
  key,
  visible: true,
  order: index + 1,
}));

export const DEFAULT_ABOUT_CONTENT = {
  header: {
    badge: "Hakkımda",
    title: "Hakkımda",
    subtitle: "Üretim kalitesi, hızlı iterasyon ve etkili ürün teslimi odağında çalışıyorum.",
  },
  profile: {
    fullName: "Nuh Demir",
    displayName: "Nuh Demir",
    role: "Full Stack Developer",
    roles: ["Full Stack Developer", "Mobil geliştirici", "Eğitmen"],
    location: "Türkiye",
    timezone: "Europe/Istanbul",
    avatarUrl: "/me/nuhdemir.png",
    avatarAlt: "Nuh Demir portresi",
    email: "",
    showEmail: false,
    resumeUrl: "",
    availability: {
      status: "open",
      label: "Yeni projelere açığım",
      note: "Freelance ve tam zamanlı fırsatlar için yazabilirsin.",
    },
  },
  bio: {
    short: "Modern web ve mobil teknolojilerde uzmanlaşmış bir Full Stack geliştiriciyim.",
    paragraphs: [
      "Bartın Üniversitesi Bilgisayar Teknolojisi ve Bilişim Sistemleri bölümünde öğrenim gören, modern web ve mobil teknolojilerde uzmanlaşmış bir Full Stack geliştiriciyim. React 19, Next.js 16, TypeScript, Node.js ve NestJS ekosistemlerinde derinlemesine deneyime sahibim.",
      "Monorepo mimariler, RESTful API tasarımı, veritabanı mühendisliği ve 60 FPS mobil uygulama geliştirme konularında uzmanlaştım. Frontend'de Feature-Sliced Design (FSD), Server Components ve PWA; backend'de Modular Monolith, DDD ve Clean Architecture prensipleriyle çalışıyorum.",
    ],
    manifesto: "İyi yazılım, kimse fark etmeden işini yapan yazılımdır. Ben o sessiz güvenilirliği tasarlıyorum.",
  },
  principles: [
    { title: "Önce problem", body: "Teknolojiyi değil, çözülmesi gereken sorunu seçerek başlarım.", order: 1 },
    { title: "Okunabilir kod", body: "Yarın bu kodu okuyacak kişiyi bugünden düşünürüm; çoğu zaman o kişi benim.", order: 2 },
    { title: "Ölç, sonra iyileştir", body: "Performans ve kalite kararlarını sezgiye değil veriye dayandırırım.", order: 3 },
    { title: "Paylaşarak öğren", body: "Öğrendiğimi yazıya, derse ve açık kaynağa dönüştürürüm.", order: 4 },
  ],
  experiences: [
    {
      id: "deneyap",
      kind: "teaching",
      title: "Yazılım & Siber Güvenlik Eğitmeni",
      organization: "Deneyap Teknoloji Atölyeleri",
      location: "Türkiye",
      startDate: "2023",
      endDate: "2024",
      current: false,
      summary: "Full stack geliştirme ve Linux tabanlı sistemler (Kali, Red Hat) eğitimi verdim. Öğrenci gruplarına güvenli kodlama pratikleri ve sistem yönetimi konularında mentörlük yaptım.",
      highlights: [
        "Haftalık atölye programları hazırlayarak 30+ öğrenciye yazılım geliştirme ve siber güvenlik temellerini aktardım.",
        "CTF yarışmaları ve uygulamalı lab çalışmaları düzenledim.",
      ],
      tech: ["Linux", "Kali", "Red Hat", "JavaScript"],
      order: 1,
    },
    {
      id: "ogm",
      kind: "work",
      title: "Ağ Altyapı Stajyeri",
      organization: "Ankara Orman Bölge Müdürlüğü",
      location: "Ankara",
      startDate: "2022",
      endDate: "2023",
      current: false,
      summary: "Kurumsal ağ altyapısının kurulumu, yönetimi ve güvenlik sıkılaştırması süreçlerinde görev aldım.",
      highlights: [
        "Network cihaz konfigürasyonu, firewall yönetimi ve sistem izleme araçlarının kurulumunda aktif rol aldım.",
        "Kurumsal IT altyapı yönetimi konusunda saha deneyimi kazandım.",
      ],
      tech: ["Networking", "Firewall", "Monitoring"],
      order: 2,
    },
    {
      id: "bartin",
      kind: "education",
      title: "Bilgisayar Teknolojisi ve Bilişim Sistemleri",
      organization: "Bartın Üniversitesi",
      location: "Bartın",
      startDate: "2021",
      endDate: "2026",
      current: true,
      summary: "Yazılım mühendisliği, veritabanı sistemleri ve ağ güvenliği alanlarında akademik eğitim.",
      highlights: [
        "Data Mining, Database Architecture, Web Development, Algorithms ve UI/UX Design Principles derslerinde uzmanlaştım.",
        "Bölüm projelerinde tam yığın uygulama geliştirme deneyimi kazandım.",
      ],
      tech: [],
      order: 3,
    },
  ],
  skills: [
    { name: "React", category: "frontend", level: 90, featured: true, order: 1 },
    { name: "Next.js", category: "frontend", level: 85, featured: true, order: 2 },
    { name: "TypeScript", category: "language", level: 85, featured: true, order: 3 },
    { name: "Tailwind CSS", category: "frontend", level: 80, order: 4 },
    { name: "Node.js", category: "backend", level: 85, featured: true, order: 5 },
    { name: "NestJS", category: "backend", level: 75, order: 6 },
    { name: "PostgreSQL", category: "data", level: 75, order: 7 },
    { name: "MongoDB", category: "data", level: 80, order: 8 },
    { name: "Redis", category: "data", level: 65, order: 9 },
    { name: "Python", category: "language", level: 70, order: 10 },
    { name: "Docker", category: "devops", level: 70, order: 11 },
    { name: "Prisma", category: "data", level: 70, order: 12 },
    { name: "React Native", category: "mobile", level: 75, order: 13 },
    { name: "Git", category: "devops", level: 85, order: 14 },
    { name: "Figma", category: "design", level: 65, order: 15 },
  ],
  toolbox: [
    { category: "Editör", items: [{ name: "VS Code", note: "Günlük çalışma alanım" }] },
    { category: "Altyapı", items: [{ name: "Render", note: "Backend yayını" }, { name: "Netlify", note: "Frontend yayını" }, { name: "GitHub Actions", note: "CI/CD" }] },
  ],
  now: {
    updatedAt: null,
    items: [
      { label: "Odak", value: "Portfolyoyu editoryal bir deneyime dönüştürmek" },
      { label: "Okuyorum", value: "Mimari ve ürün tasarımı üzerine yazılar" },
    ],
  },
  certifications: [],
  awards: [],
  testimonials: [],
  languages: [
    { name: "Türkçe", level: "Ana dil" },
    { name: "İngilizce", level: "Teknik okuma ve yazma" },
  ],
  interests: [
    { name: "Müzik", note: "Bu sitedeki CD'lerin sebebi" },
    { name: "Açık kaynak" },
    { name: "Siber güvenlik" },
  ],
  facts: [],
  faq: [
    { question: "Hangi tür projelerde çalışıyorsun?", answer: "Web ve mobil ürünler, API tasarımı ve mevcut sistemlerin modernizasyonu." },
    { question: "Nasıl iletişime geçebilirim?", answer: "İletişim sayfasındaki formdan ya da sosyal hesaplarımdan yazabilirsin." },
  ],
  socials: [
    { platform: "github", label: "GitHub", url: "https://github.com/NuhDemir", handle: "NuhDemir", order: 1 },
    { platform: "soundcloud", label: "SoundCloud", url: "https://soundcloud.com/nuh-demir-210070335", order: 2 },
  ],
  cta: {
    title: "Birlikte bir şey yapalım.",
    body: "Bir fikrin, bir sorunun ya da sadece merhaba demek istiyorsan kapım açık.",
    primary: { label: "İletişime geç", url: "/iletisim" },
    secondary: { label: "Projelere bak", url: "/projects" },
  },
  sections: DEFAULT_SECTIONS,
  github: {
    username: "NuhDemir",
    profileUrl: "https://github.com/NuhDemir",
  },
  stats: [
    { key: "repositories", label: "Repo", valueSource: "github", githubField: "public_repos", cta: { label: "Repo'ları gör", url: "https://github.com/NuhDemir?tab=repositories" }, order: 1 },
    { key: "followers", label: "Takipçi", valueSource: "github", githubField: "followers", cta: { label: "Takip et", url: "https://github.com/NuhDemir" }, order: 2 },
  ],
  services: [],
  seo: {
    title: "Nuh Demir | Hakkımda",
    description: "Yazılım geliştirme, ürün odaklı teslim ve teknik liderlik perspektifimi paylaştığım Hakkımda bölümü.",
    keywords: ["nuh demir", "hakkımda", "portfolio", "full stack"],
    ogImage: "",
  },
  isActive: true,
};

export default DEFAULT_ABOUT_CONTENT;
