/**
 * blockRegistry — Single Source of Truth for all 48 interactive editorial blog
 * components (Open/Closed Principle).
 *
 * Consumed by:
 *   1. BlogContentRenderer (runtime lazy dispatch)
 *   2. Admin BlogForm (categorized block inserter palette)
 *   3. Public BlogList & BlogDetail (richness badges & block jump sheet)
 */

export const BLOCK_CATEGORIES = [
  { id: "core", label: "Çekirdek & Grafik" },
  { id: "editorial", label: "Editoryal Anlatım" },
  { id: "structured", label: "Yapısal & Karar" },
  { id: "technical", label: "Teknik & Mühendislik" },
  { id: "visual", label: "Görsel & Etkileşimli" },
];

export const BLOG_BLOCK_CATALOG = [
  // ── Core & Upgraded (6) ────────────────────────────────────────────────
  {
    id: "chart",
    aliases: ["graph"],
    family: "core",
    category: "core",
    label: "İnteraktif Grafik",
    desc: "7 grafik türü (Bar/Çizgi/Alan/Karma/Pasta/Radar/Dağılım) + tablo",
    snippet: '\n```chart\n{"type":"bar","title":"Performans Karşılaştırması","description":"Önbellek öncesi ve sonrası yanıt süreleri (ms)","unit":" ms","data":[{"aşama":"Önce","ms":340,"p95":510},{"aşama":"Sonra","ms":42,"p95":78}]}\n```\n',
  },
  {
    id: "quiz",
    aliases: ["question"],
    family: "core",
    category: "core",
    label: "Soru / Quiz",
    desc: "Tekli veya çoklu sorulu ipuçlu bilgi kontrolü",
    snippet: '\n```quiz\n{"title":"Hızlı Kontrol","question":"React 19’da gereksiz re-render’ı önleyen en temiz yaklaşım hangisidir?","options":["State’i tüketen alt bileşene izole etmek","Tüm bileşeni tek Context içine koymak","Her render’da yeni obje referansı üretmek"],"answer":0,"hint":"Context bölme desenini düşün.","explanation":"Yüksek frekanslı state’i (örn. zaman sayacı) ayrı bir context’e almak tüm üst ağacı korur."}\n```\n',
  },
  {
    id: "mermaid",
    aliases: [],
    family: "core",
    category: "core",
    label: "Mermaid Diyagram",
    desc: "Akış, sıra, ER veya mimari diyagram",
    snippet: "\n```mermaid\ngraph LR\n  A[İstemci] --> B[API Gateway]\n  B --> C[(Cache)]\n  B --> D[(MongoDB)]\n```\n",
  },
  {
    id: "tabs",
    aliases: [],
    family: "core",
    category: "core",
    label: "Kod Sekmeleri",
    desc: "Çoklu dil veya yaklaşım karşılaştırma sekmeleri",
    snippet: '\n```tabs\n{"tabs":[{"label":"JavaScript","language":"js","content":"export const sum = (a, b) => a + b;"},{"label":"TypeScript","language":"ts","content":"export const sum = (a: number, b: number): number => a + b;"}]}\n```\n',
  },
  {
    id: "js:live",
    aliases: ["live", "javascript:live"],
    family: "core",
    category: "core",
    label: "Canlı JS Oyun Alanı",
    desc: "Tarayıcıda anında çalıştırılabilir JavaScript",
    snippet: '\n```js:live\nconst nums = [12, 24, 36];\nconsole.log("Ortalama:", nums.reduce((a, b) => a + b, 0) / nums.length);\n```\n',
  },
  {
    id: "before-after",
    aliases: [],
    family: "core",
    category: "core",
    label: "Önce / Sonra Slider",
    desc: "İki görsel arasında sürüklenebilir karşılaştırma",
    snippet: "\n![before-after Önce | Sonra](https://picsum.photos/seed/before/900/520|https://picsum.photos/seed/after/900/520)\n",
  },

  // ── Editorial Family (12) ──────────────────────────────────────────────
  {
    id: "callout",
    aliases: ["admonition", "note", "tip", "warning"],
    family: "editorial",
    category: "editorial",
    label: "Editoryal Not (Callout)",
    desc: "Bilgi, ipucu, uyarı veya kritik not kutusu",
    snippet: '\n```callout\n{"variant":"tip","title":"Mimari İpucu","body":"Yüksek frekanslı animasyonlarda React state yerine ref + GPU transform kullanın."}\n```\n',
  },
  {
    id: "pullquote",
    aliases: [],
    family: "editorial",
    category: "editorial",
    label: "Büyük Alıntı (Pull Quote)",
    desc: "Dergi stili vurgulu serif alıntı",
    snippet: '\n```pullquote\n{"quote":"İyi yazılım mimarisi, yarın değiştirmek zorunda kalacağın kararları bugün ucuz tutma sanatıdır.","author":"Nuh Demir","source":"Mimari Defter"}\n```\n',
  },
  {
    id: "quote",
    aliases: ["citation"],
    family: "editorial",
    category: "editorial",
    label: "Referans Alıntı Kartı",
    desc: "Kaynak bağlantılı ve unvanlı alıntı",
    snippet: '\n```quote\n{"text":"Basitlik güvenilirliğin ön koşuludur.","author":"Edsger W. Dijkstra","role":"Bilgisayar Bilimcisi","url":"https://en.wikipedia.org/wiki/Edsger_W._Dijkstra"}\n```\n',
  },
  {
    id: "tldr",
    aliases: ["summary"],
    family: "editorial",
    category: "editorial",
    label: "Özet (TL;DR)",
    desc: "Yazının ana fikrini 30 saniyede özetleyen kutu",
    snippet: '\n```tldr\n{"title":"30 Saniyede Özet","points":["Context’i frekansa göre böl.","Ağır bileşenleri lazy-load et.","Görselleri decode() sonrası GPU’ya yükle."]}\n```\n',
  },
  {
    id: "author-note",
    aliases: [],
    family: "editorial",
    category: "editorial",
    label: "Yazar Notu",
    desc: "İmzalı kişisel editoryal kenar notu",
    snippet: '\n```author-note\n{"author":"Nuh Demir","role":"Yazılım Mühendisi","note":"Bu deseni kendi portfolyo projemde 17 diskli 3D sahneyi 60fps’te tutmak için uyguladım."}\n```\n',
  },
  {
    id: "footnote",
    aliases: ["marginalia"],
    family: "editorial",
    category: "editorial",
    label: "Dipnot / Kenar Notu",
    desc: "Numaralı akademik veya editoryal referans",
    snippet: '\n```footnote\n{"number":"01","label":"Performans Ölçümü","text":"Tüm testler Chrome 131 + 4x CPU throttle profilinde 3 kez tekrarlanarak medyan alındı."}\n```\n',
  },
  {
    id: "definition",
    aliases: ["glossary"],
    family: "editorial",
    category: "editorial",
    label: "Kavram Sözlüğü",
    desc: "Terim, okunuş ve net tanım kartı",
    snippet: '\n```definition\n{"term":"Idempotency","phonetic":"/ˌaɪ.dɛmˈpoʊ.tən.si/","partOfSpeech":"Mimari İlke","definition":"Aynı işlemin birden fazla kez uygulanmasının tek sefer uygulanmasıyla birebir aynı sonucu üretmesi."}\n```\n',
  },
  {
    id: "key-takeaways",
    aliases: ["takeaways"],
    family: "editorial",
    category: "editorial",
    label: "Temel Çıkarımlar",
    desc: "Numaralı öne çıkan dersler şeridi",
    snippet: '\n```key-takeaways\n{"title":"Akılda Kalacak 3 İlke","items":["Önce ölç, sonra optimize et.","Tek sorumluluk ilkesi test maliyetini yarıya indirir.","Tasarım token’ları tek merkezden yönetilmelidir."]}\n```\n',
  },
  {
    id: "alert-banner",
    aliases: ["banner"],
    family: "editorial",
    category: "editorial",
    label: "Durum Şeridi (Banner)",
    desc: "Güncelleme, sürüm veya önemli duyuru şeridi",
    snippet: '\n```alert-banner\n{"tone":"accent","badge":"2026 Güncellemesi","message":"Bu rehber React 19 ve Vite 6 API’lerine göre tamamen güncellendi."}\n```\n',
  },
  {
    id: "checkpoint",
    aliases: [],
    family: "editorial",
    category: "editorial",
    label: "Okuma Kontrol Noktası",
    desc: "Okuyucunun ilerlemesini işaretleyebildiği mola kartı",
    snippet: '\n```checkpoint\n{"stage":"Bölüm 1 Tamamlandı","prompt":"Buraya kadar mimari akışı netleştirdin mi?","action":"Evet, hazırım"}\n```\n',
  },
  {
    id: "spoiler",
    aliases: ["reveal"],
    family: "editorial",
    category: "editorial",
    label: "Gizli Cevap / Spoiler",
    desc: "Tıklayınca açılan çözüm veya detay perdesi",
    snippet: '\n```spoiler\n{"label":"Çözümü Göster","content":"Asıl darboğaz, her scroll tick’inde Environment cubemap’in yeniden pişirilmesiydi."}\n```\n',
  },
  {
    id: "accordion",
    aliases: ["faq"],
    family: "editorial",
    category: "editorial",
    label: "Sık Sorulanlar / Akordeon",
    desc: "Açılır-kapanır soru-cevap veya derin detaylar",
    snippet: '\n```accordion\n{"title":"Sık Sorulan Sorular","items":[{"q":"Neden Redux yerine bölünmüş Context?","a":"Yalnızca iki frekans katmanı olduğunda ek bağımlılık olmadan sıfır re-render sağlar."},{"q":"Mobilde nasıl davranır?","a":"Tüm bileşenler dokunmatik hedeflere ve küçük ekranlara otomatik uyarlanır."}]}\n```\n',
  },

  // ── Structured & Decision Family (10) ──────────────────────────────────
  {
    id: "timeline",
    aliases: [],
    family: "structured",
    category: "structured",
    label: "Zaman Çizelgesi",
    desc: "Kronolojik kilometre taşları",
    snippet: '\n```timeline\n{"title":"Mimari Evrim","events":[{"date":"Faz 1","title":"Monolit","detail":"Tek dosya prototip."},{"date":"Faz 2","title":"Modüler Katman","detail":"Domain, Application ve UI ayrımı."}]}\n```\n',
  },
  {
    id: "stepper",
    aliases: ["steps"],
    family: "structured",
    category: "structured",
    label: "Adım Adım Rehber",
    desc: "İleri/geri gezilebilen interaktif öğretici",
    snippet: '\n```stepper\n{"title":"3 Adımda Kurulum","steps":[{"title":"Bağımlılığı Kur","body":"npm install komutuyla paketi projeye ekleyin."},{"title":"Token Tanımla","body":"CSS değişkenlerini tek tema dosyasında toplayın."},{"title":"Doğrula","body":"ESLint ve production build ile kontrol edin."}]}\n```\n',
  },
  {
    id: "pros-cons",
    aliases: ["tradeoffs"],
    family: "structured",
    category: "structured",
    label: "Artılar & Eksiler",
    desc: "İki sütunlu teknik karar terazisi",
    snippet: '\n```pros-cons\n{"title":"SSR vs CSR Değerlendirmesi","pros":["İlk boyama (FCP) hızlıdır","SEO indeksi güçlüdür"],"cons":["Sunucu CPU maliyeti artar","Hydration senkronizasyonu dikkat ister"]}\n```\n',
  },
  {
    id: "comparison",
    aliases: ["matrix"],
    family: "structured",
    category: "structured",
    label: "Karşılaştırma Tablosu",
    desc: "✓ / ✕ / kısmi işaretli özellik tablosu",
    snippet: '\n```comparison\n{"title":"State Araçları","columns":["Context","Zustand","Redux"],"rows":[{"feature":"Sıfır Bağımlılık","values":[true,false,false]},{"feature":"Seçici Abonelik","values":["partial",true,true]},{"feature":"DevTools","values":[false,true,true]}]}\n```\n',
  },
  {
    id: "decision-matrix",
    aliases: [],
    family: "structured",
    category: "structured",
    label: "Ağırlıklı Karar Matrisi",
    desc: "Kriter ağırlıklarına göre kazananı otomatik hesaplar",
    snippet: '\n```decision-matrix\n{"title":"Veritabanı Seçimi","criteria":[{"name":"Esneklik","weight":3},{"name":"Analitik","weight":2},{"name":"Hız","weight":4}],"options":[{"name":"MongoDB","scores":[9,7,8]},{"name":"PostgreSQL","scores":[7,9,8]}]}\n```\n',
  },
  {
    id: "changelog",
    aliases: ["release-notes"],
    family: "structured",
    category: "structured",
    label: "Sürüm Notları (Changelog)",
    desc: "Added / Changed / Fixed rozetli sürüm kaydı",
    snippet: '\n```changelog\n{"version":"v2.4.0","date":"2026-12-20","entries":[{"type":"added","text":"48 interaktif editoryal blog bileşeni eklendi."},{"type":"fixed","text":"Quiz bileşenindeki hook sırası düzeltildi."}]}\n```\n',
  },
  {
    id: "roadmap",
    aliases: [],
    family: "structured",
    category: "structured",
    label: "Yol Haritası (Roadmap)",
    desc: "Tamamlandı / Aktif / Planlandı rozetli plan",
    snippet: '\n```roadmap\n{"title":"Ürün Yol Haritası","milestones":[{"status":"done","quarter":"Q1","title":"Tasarım Sistemi","desc":"Editoryal token mimarisi."},{"status":"active","quarter":"Q2","title":"Analitik Stüdyo","desc":"Recharts + istatistik motoru."},{"status":"planned","quarter":"Q3","title":"AI Editör","desc":"İçerik kalite asistanı."}]}\n```\n',
  },
  {
    id: "rubric",
    aliases: ["scorecard"],
    family: "structured",
    category: "structured",
    label: "Kalite Karnesi (Rubric)",
    desc: "Çok boyutlu puanlama çubukları",
    snippet: '\n```rubric\n{"title":"Mimari Değerlendirme","items":[{"label":"Okunabilirlik","score":92},{"label":"Performans","score":96},{"label":"Test Kapsamı","score":84}]}\n```\n',
  },
  {
    id: "checklist",
    aliases: ["tasks"],
    family: "structured",
    category: "structured",
    label: "İnteraktif Kontrol Listesi",
    desc: "İşaretlenebilen ve tarayıcıda saklanan görev listesi",
    snippet: '\n```checklist\n{"id":"deploy-check","title":"Yayın Öncesi Kontrol","items":["ESLint 0 hata","Lighthouse mobil > 90","OG görseli ve meta etiketleri hazır"]}\n```\n',
  },
  {
    id: "flashcards",
    aliases: ["cards"],
    family: "structured",
    category: "structured",
    label: "Çalışma Kartları (Flashcards)",
    desc: "Ön/arka yüzü çevrilebilen bilgi kartları",
    snippet: '\n```flashcards\n{"title":"Kavram Kartları","cards":[{"front":"OCP (Open/Closed)","back":"Modüller genişlemeye açık, değişikliğe kapalı olmalıdır."},{"front":"LCP","back":"Sayfadaki en büyük görünür öğenin çizilme süresidir."}]}\n```\n',
  },

  // ── Technical & Engineering Family (10) ────────────────────────────────
  {
    id: "code-diff",
    aliases: ["diff"],
    family: "technical",
    category: "technical",
    label: "Kod Farkı (Diff)",
    desc: "Eski/yeni kod satırlarını kırmızı/yeşil gösterir",
    snippet: '\n```code-diff\n{"title":"useMemo Leak Düzeltmesi","before":"const mat = useMemo(() => new Material(accent), [accent]);","after":"const mat = useMemo(() => new Material(), []);\\nmat.color.lerp(target, dt);"}\n```\n',
  },
  {
    id: "terminal",
    aliases: ["cli", "shell-session"],
    family: "technical",
    category: "technical",
    label: "Terminal Oturumu",
    desc: "Komut kopyalanabilir editoryal CLI penceresi",
    snippet: '\n```terminal\n{"title":"Build & Test","commands":[{"cmd":"npm run lint","out":"0 errors, 0 warnings"},{"cmd":"npm run build","out":"✓ built in 4.2s"}]}\n```\n',
  },
  {
    id: "api-spec",
    aliases: ["endpoint"],
    family: "technical",
    category: "technical",
    label: "API Endpoint Kartı",
    desc: "HTTP metot, yol, parametre ve yanıt önizlemesi",
    snippet: '\n```api-spec\n{"method":"GET","path":"/api/projects/admin/stats","auth":"Bearer Admin","description":"Portfolyo görsel analitik ve olgunluk radarını döndürür.","response":"{\\"summary\\":{\\"total\\":12,\\"avgReadiness\\":88}}"}\n```\n',
  },
  {
    id: "architecture",
    aliases: ["layers"],
    family: "technical",
    category: "technical",
    label: "Mimari Katman Diyagramı",
    desc: "İnteraktif katmanlı sistem yığını",
    snippet: '\n```architecture\n{"title":"Clean Architecture Katmanları","layers":[{"name":"Presentation","items":["React 19","Framer Motion","Recharts"]},{"name":"Application","items":["Use Cases","Analytics Engine"]},{"name":"Domain & Data","items":["Entities","MongoDB","Redis"]}]}\n```\n',
  },
  {
    id: "file-tree",
    aliases: ["tree"],
    family: "technical",
    category: "technical",
    label: "Klasör Ağacı (File Tree)",
    desc: "Açıklamalı ve vurgulu proje dizin yapısı",
    snippet: '\n```file-tree\n{"title":"Modül Yapısı","nodes":[{"name":"blocks/","open":true,"children":[{"name":"blockRegistry.js","note":"Tek doğruluk kaynağı"},{"name":"EditorialBlocks.jsx","highlight":true},{"name":"editorial-blocks.css"}]}]}\n```\n',
  },
  {
    id: "shortcuts",
    aliases: ["keymap"],
    family: "technical",
    category: "technical",
    label: "Klavye Kısayol Tablosu",
    desc: "Stil sahibi <kbd> kısayol rehberi",
    snippet: '\n```shortcuts\n{"title":"Okuyucu Kısayolları","items":[{"keys":["J","K"],"desc":"Bölümler arası gezin"},{"keys":["Z"],"desc":"Odak (Zen) modu"},{"keys":["T"],"desc":"İçindekiler"}]}\n```\n',
  },
  {
    id: "benchmark",
    aliases: ["perf"],
    family: "technical",
    category: "technical",
    label: "Performans Benchmark",
    desc: "Hızlanma katsayılı karşılaştırma çubukları",
    snippet: '\n```benchmark\n{"title":"Render Maliyeti (düşük daha iyi)","unit":"ms","lowerIsBetter":true,"items":[{"label":"Eski Monolit","value":48},{"label":"Bölünmüş Context","value":6}]}\n```\n',
  },
  {
    id: "formula",
    aliases: ["math-box"],
    family: "technical",
    category: "technical",
    label: "Formül & Denklem Kutusu",
    desc: "Değişken açıklamalı editoryal denklem bloğu",
    snippet: '\n```formula\n{"title":"Üstel Sönümleme (Damping)","expression":"x(t) = lerp(x, target, 1 - e^(-λ · dt))","legend":[{"symbol":"λ","meaning":"Sertlik katsayısı"},{"symbol":"dt","meaning":"Kare süresi (sn)"}]}\n```\n',
  },
  {
    id: "prompt-card",
    aliases: ["ai-prompt"],
    family: "technical",
    category: "technical",
    label: "AI Prompt Kartı",
    desc: "Tek tıkla kopyalanabilir sistem/kullanıcı prompt’u",
    snippet: '\n```prompt-card\n{"model":"System Architect","title":"Mimari İnceleme Promptu","prompt":"Bu modülü SOLID prensipleri, bellek sızıntıları ve mobil UX açısından denetle."}\n```\n',
  },
  {
    id: "tech-stack",
    aliases: ["stack"],
    family: "technical",
    category: "technical",
    label: "Teknoloji Yığını",
    desc: "Sürüm ve rol etiketli teknoloji rozetleri",
    snippet: '\n```tech-stack\n{"title":"Kullanılan Araçlar","items":[{"name":"React","version":"19","role":"UI"},{"name":"Recharts","version":"3.9","role":"Veri Görselleştirme"},{"name":"Three.js","version":"0.180","role":"WebGL"}]}\n```\n',
  },

  // ── Visual, Data & Interactive Family (10) ─────────────────────────────
  {
    id: "metrics",
    aliases: ["kpi", "stats"],
    family: "visual",
    category: "visual",
    label: "Metrik Şeridi",
    desc: "Artış/azalış rozetli büyük serif metrik kartları",
    snippet: '\n```metrics\n{"items":[{"label":"LCP","value":"0.9s","delta":"-58%"},{"label":"FPS","value":"60","delta":"Stabil"},{"label":"Bundle","value":"-32%","delta":"Lazy Split"}]}\n```\n',
  },
  {
    id: "poll",
    aliases: ["vote"],
    family: "visual",
    category: "visual",
    label: "Okuyucu Anketi (Poll)",
    desc: "Oylanabilir ve anında yüzdeli sonuç gösteren anket",
    snippet: '\n```poll\n{"id":"arch-poll","question":"Bir sonraki derin teknik inceleme hangi konuda olsun?","options":["WebGL & Shaders","Node.js Performans","Tasarım Sistemleri"]}\n```\n',
  },
  {
    id: "calculator",
    aliases: ["calc", "simulator"],
    family: "visual",
    category: "visual",
    label: "İnteraktif Hesaplayıcı",
    desc: "Kaydırıcılı canlı maliyet / bütçe / performans simülatörü",
    snippet: '\n```calculator\n{"title":"Aylık İstek Maliyet Simülatörü","unit":" ms toplam","formula":"requests * latency","sliders":[{"key":"requests","label":"Günlük İstek (Bin)","min":1,"max":100,"step":1,"default":15},{"key":"latency","label":"Ort. Gecikme (ms)","min":10,"max":500,"step":5,"default":45}]}\n```\n',
  },
  {
    id: "rating",
    aliases: ["verdict"],
    family: "visual",
    category: "visual",
    label: "Editoryal Değerlendirme",
    desc: "10 üzerinden puanlı inceleme ve karar kutusu",
    snippet: '\n```rating\n{"title":"Araç İncelemesi","score":9.2,"verdict":"Üretim ortamında yüksek performans ve temiz DX sunuyor.","breakdown":[{"label":"Performans","score":9.5},{"label":"Ekosistem","score":9.0},{"label":"Öğrenme Eğrisi","score":8.8}]}\n```\n',
  },
  {
    id: "color-palette",
    aliases: ["palette", "swatches"],
    family: "visual",
    category: "visual",
    label: "Renk Paleti (Swatches)",
    desc: "Tıklayınca HEX kodu kopyalanan tasarım paleti",
    snippet: '\n```color-palette\n{"title":"Editoryal Kağıt Paleti","colors":[{"name":"Kağıt","hex":"#eeece8","role":"Arka Plan"},{"name":"Mürekkep","hex":"#121110","role":"Tipografi"},{"name":"Terracotta","hex":"#ff7a45","role":"Vurgu"}]}\n```\n',
  },
  {
    id: "gallery",
    aliases: ["carousel"],
    family: "visual",
    category: "visual",
    label: "Görsel Galeri / Carousel",
    desc: "Altyazılı çoklu görsel şeridi + büyütme",
    snippet: '\n```gallery\n{"title":"Ekran Görüntüleri","images":[{"url":"https://picsum.photos/seed/ed1/900/540","caption":"Editoryal Masaüstü"},{"url":"https://picsum.photos/seed/ed2/900/540","caption":"Mobil Görünüm"}]}\n```\n',
  },
  {
    id: "annotated-image",
    aliases: ["hotspots"],
    family: "visual",
    category: "visual",
    label: "İşaretli Görsel (Hotspots)",
    desc: "Görsel üzerinde tıklanabilir numaralı açıklama noktaları",
    snippet: '\n```annotated-image\n{"src":"https://picsum.photos/seed/arch/960/540","alt":"Arayüz Mimarisi","pins":[{"x":28,"y":35,"title":"Masthead","desc":"Instrument Serif başlık alanı"},{"x":68,"y":62,"title":"İnteraktif Sahne","desc":"GPU hızlandırmalı içerik katmanı"}]}\n```\n',
  },
  {
    id: "link-card",
    aliases: ["bookmark"],
    family: "visual",
    category: "visual",
    label: "Zengin Bağlantı Kartı",
    desc: "Editoryal yer imi önizleme kartı",
    snippet: '\n```link-card\n{"title":"Web.dev — Core Web Vitals","description":"LCP, INP ve CLS metrikleri için resmi optimizasyon rehberi.","url":"https://web.dev/vitals/","domain":"web.dev"}\n```\n',
  },
  {
    id: "embed",
    aliases: ["video", "audio-embed"],
    family: "visual",
    category: "visual",
    label: "Güvenli Medya Gömme",
    desc: "YouTube, Vimeo, CodePen, Figma veya Spotify embed",
    snippet: '\n```embed\n{"provider":"youtube","title":"Mimari Sunum","url":"https://www.youtube.com/embed/dQw4w9WgXcQ"}\n```\n',
  },
  {
    id: "resource-shelf",
    aliases: ["reading-list"],
    family: "visual",
    category: "visual",
    label: "Kaynak Rafı (Reading Shelf)",
    desc: "Önerilen kitap, makale ve araç listesi",
    snippet: '\n```resource-shelf\n{"title":"İleri Okuma Rafı","items":[{"title":"Designing Data-Intensive Applications","type":"Kitap","url":"https://dataintensive.net/"},{"title":"React Docs","type":"Doküman","url":"https://react.dev"}]}\n```\n',
  },
];

// Fast O(1) lookup map supporting canonical ids & aliases
const BLOCK_MAP = new Map();
BLOG_BLOCK_CATALOG.forEach((def) => {
  BLOCK_MAP.set(def.id, def);
  (def.aliases || []).forEach((alias) => BLOCK_MAP.set(alias, def));
});

export const resolveBlockDef = (lang = "") => {
  const key = String(lang || "").toLowerCase().trim();
  if (!key) return null;
  if (key.endsWith(":live")) return BLOCK_MAP.get("js:live");
  return BLOCK_MAP.get(key) || null;
};

/** Safe JSON parser that tolerates trailing commas or raw fallback text. */
export const parseBlockPayload = (raw) => {
  if (raw && typeof raw === "object") return raw;
  const text = String(raw || "").trim();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    try {
      const cleaned = text.replace(/,\s*([}\]])/g, "$1");
      return JSON.parse(cleaned);
    } catch {
      return { _raw: text };
    }
  }
};

/** Scans Markdown content and returns detected interactive blocks + counts. */
export const extractContentBlocks = (markdown = "") => {
  const src = String(markdown || "").replace(/\r\n?/g, "\n");
  const counts = {};
  const found = [];

  const fenceRe = /```([a-zA-Z][\w:+-]*)\b/g;
  let m;
  while ((m = fenceRe.exec(src)) !== null) {
    const def = resolveBlockDef(m[1]);
    if (def) {
      counts[def.id] = (counts[def.id] || 0) + 1;
      found.push({ id: def.id, label: def.label, category: def.category });
    }
  }

  const baMatches = src.match(/!\[[^\]]*before-after[^\]]*\]\([^)]*\|[^)]*\)/gi) || [];
  if (baMatches.length > 0) {
    counts["before-after"] = (counts["before-after"] || 0) + baMatches.length;
    baMatches.forEach(() => found.push({ id: "before-after", label: "Önce / Sonra Slider", category: "core" }));
  }

  return {
    total: found.length,
    counts,
    blocks: found,
    uniqueTypes: Object.keys(counts),
  };
};
