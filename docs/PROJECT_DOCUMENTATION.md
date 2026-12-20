# MyPortfolio — Kapsamlı Proje Dokümantasyonu

> Tek dosyalık referans: mimari, veritabanı yapısı, API şeması, frontend/backend özellikleri, admin paneli, paket envanteri ve metrikler.
> Güncelleme: 2026-12-20 · Branch: `main`

---

## İçindekiler

1. [Genel Bakış & Mimari](#1-genel-bakis--mimari)
2. [Teknoloji Yığını & Paketler](#2-teknoloji-yigini--paketler)
3. [Veritabanı Yapısı (MongoDB)](#3-veritabani-yapisi-mongodb)
4. [API Şeması](#4-api-semasi)
5. [Backend Özellikleri](#5-backend-ozellikleri)
6. [Frontend Özellikleri](#6-frontend-ozellikleri)
7. [Admin Yönetim Paneli](#7-admin-yonetim-paneli)
8. [Metrikler & Gözlemlenebilirlik](#8-metrikler--gozlemlenebilirlik)
9. [Build & Deploy](#9-build--deploy)
10. [Performans Notları & Optimizasyon Geçmişi](#10-performans-notlari--optimizasyon-gecmisi)

---

## 1. Genel Bakış & Mimari

Kişisel portfolyo platformu: deneyim modlu bir frontend (editoryal sayfalar, 3D sahneler, yönetim paneli) + modüler bir REST API + MongoDB.

```
MyPortfolio/
├── frontend/          # React 19 + Vite 6 SPA (Netlify → nuhdemir.dev)
│   └── src/
│       ├── app/       # App.jsx, providers (context sarmalayıcıları)
│       ├── features/  # Özellik bazlı modüller (about, admin, blog, ...)
│       └── shared/    # Ortak hooks, editorial bileşenler, UI kit, assets
├── backend/           # Express 5 + Mongoose REST API (Render, Oregon)
│   └── src/
│       ├── app/http/  # app.js (middleware zinciri), routes.js (modül kaydı)
│       ├── modules/   # DDD-benzeri: auth, blog, project, comment, about,
│       │              #   resources, newsletter, analytics
│       │              #   her biri: application/domain/infrastructure/interfaces
│       └── shared/    # database, logging (winston), observability
│       │              #   (prometheus, sentry, status monitor)
├── docs/              # Görev promptları + bu doküman
├── start/start.cmd    # Tek tıkla backend (5000) + frontend (5173) dev sunucusu
└── netlify.toml       # Frontend build + güvenlik başlıkları + SPA redirect
```

**Deployment:** Frontend → Netlify (`frontend/dist`), Backend → Render web servisi (Node, `npm start`, Oregon). Backend, Render ücretsiz katmanında uyumayı önlemek için **her 14 dakikada bir** kendi `/api/health` endpoint'ine ping atar (`server.js` içinde node-cron).

**Yerel geliştirme:** `start/start.cmd` iki komut penceresi açar (backend `npm run dev` :5000, frontend `npm run dev` :5173). Vite, `/api` isteklerini `VITE_API_PROXY_TARGET` (default `http://localhost:5000`) hedefine proxy'ler — backend kapalıyken network sekmesinde `ERR_CONNECTION_REFUSED` görülür, bu bir kod hatası değildir.

---

## 2. Teknoloji Yığını & Paketler

### 2.1 Frontend (`frontend/package.json`)

| Paket | Amaç |
|---|---|
| `react` / `react-dom` ^19.0 | UI çalışma zamanı (kurulu 19.1.0; React Compiler için 19.1+ gerekir) |
| `react-router-dom` ^7.5 | Routing (lazy route chunk'ları ile) |
| `motion` ^15.0.3 | Animasyon (`motion/react` importu; eski `framer-motion`'ın resmi devamı) |
| `gsap` ^3.13 + `lenis` ^1.3 | Timeline animasyonları + smooth scroll. Lenis, `gsap.ticker`'a bağlı tek rAF döngüsü (`lagSmoothing(0)`) |
| `three` ^0.180 + `@react-three/fiber` ^9.3 + `@react-three/drei` ^10.7 | 3D sahneler (disc deneyimi, proje galerisi). Viewport dışında `frameloop="never"` |
| `recharts` ^3.9 | Admin analitik grafikleri |
| `react-markdown` + `remark-gfm` + `rehype-raw` + `rehype-sanitize` | Markdown render + ham HTML + **XSS sanitizasyonu** |
| `mermaid` ^11.17 + `@mermaid-js/layout-elk` | Diyagram render (güvenlik: strict mode) |
| `react-syntax-highlighter` ^15.6 | Kod highlight |
| `@tanstack/react-table` ^9.3 | Admin tabloları (event log explorer, revisions) |
| `@sentry/react` ^11 | Frontend hata telemetrisi |
| `posthog-js` ^1.467 | Ürün analitiği (collect endpoint'ine de besler) |
| `web-vitals` ^6.2 | LCP/INP/CLS/FCP/TTFB ölçümü → backend'e `vital` eventi |
| `zod` ^4.6 | Runtime şema doğrulama |
| `dompurify` ^3.5 | İstemci taraflı HTML sanitizasyonu |
| `axios` ^1.10 | HTTP istemcisi (paylaşılan axiosClient üzerinden) |
| `lucide-react` ^0.511 + `react-icons` ^5.5 | İkonlar (react-icons yalnızca Recruiter skills marka logolarında) |
| `@fontsource/caveat` + `@fontsource/instrument-serif` | Editorial tipografi |
| `clsx` | Koşullu class birleştirme |
| `react-console-emulator` ^5.0 | Developer deneyimi sahte terminali |

**devDependencies (öne çıkanlar):** `vite` ^6.3, `@vitejs/plugin-react` ^4.3 (**React Compiler `babel-plugin-react-compiler` 1.0.0 ile**), `vite-plugin-compression2` (gzip+brotli), `rollup-plugin-visualizer`, `vite-plugin-svgr`, `eslint` 9 + `eslint-plugin-react-hooks` / `react-refresh` / **`security`**, `@types/react(-dom)`.

**Kaldırılanlar (2026 temizliği):** MUI + @emotion + styled-components, prop-types, react-helmet-async, webpack loader'ları (css/style/sass-loader), `myportfolio: file:..` öz-bağımlılık, axios-cache-interceptor, react-hot-toast.

### 2.2 Backend (`backend/package.json`)

| Paket | Amaç |
|---|---|
| `express` ^5.1 | HTTP sunucusu |
| `mongoose` ^8.16 | MongoDB ODM (pool: max 10 / min 2, IPv4, 10s seçim timeout) |
| `jsonwebtoken` + `bcryptjs` | JWT auth (default 1h) + şifre hash (10 round) |
| `express-rate-limit` ^8 | Global 1000/15dk; login 5/saat; collect 120/dk limitleri |
| `cors` + `helmet` ^8 | CORS (izinli origin listesi, **preflight cache 24h**) + güvenlik başlıkları |
| `node-cache` | RAM cache: analytics overview (TTL `ANALYTICS_CACHE_TTL_SEC`, default 60s), auth user cache (120s) |
| `node-cron` ^4 | Zamanlanmış işler (analytics scheduler + keep-alive) |
| `prom-client` ^15 | Prometheus metrikleri (prefiks `portfolio_`) |
| `@sentry/node` ^11 + `posthog-node` ^6 | Sunucu taraflı telemetri (opsiyonel, env ile aktif) |
| `winston` ^3.17 | Yapılandırılmış loglama |
| `cloudinary` + `multer` + `multer-storage-cloudinary` | Medya yükleme (blog/project/resource kapak-görselleri) |
| `dayjs` (+tz) | Analitik tarih işlemleri (Europe/Istanbul) |
| `simple-statistics` | Medyan/p95/p75 quantile hesapları (rollup + dwell istatistikleri) |
| `ua-parser-js` + `geoip-lite` + `isbot` + `request-ip` | Analitik enrichment: cihaz/tarayıcı, ülke/şehir, bot filtreleme |
| `@json2csv/plainjs` | CSV export endpoint'leri |
| `zod` ^4 | İstek gövdesi/parametre doğrulaması (`validateRequest` middleware'i) |
| `express-status-monitor` | Admin durum sayfası (public route değil, admin arkasında) |
| `swagger-ui-express` + `yamljs` | Swagger bağımlılığı mevcut (aktif mount yok) |
| `marked` | Sunucu taraflı Markdown (excerpt üretimi vb.) |
| `express-async-handler` | Async route hata yakalama |
| `bcrypt` ^6 | (bcryptjs ile birlikte; ikili kullanım notu → temizlik adayı) |

**devDependencies:** `jest` ^30 + `supertest` (testler `--runInBand`), `eslint` ^9, `husky` + `lint-staged`, `prettier`, `nodemon`.

---

## 3. Veritabanı Yapısı (MongoDB)

Tüm modeller Mongoose default collection adlandırması kullanır (model adı çoğul + küçük harf). Bağlantı: `MONGO_URI` (veya `MONGODB_URI`), `serverSelectionTimeoutMS: 10000`, `family: 4`, `maxPoolSize: 10`.

### 3.1 Koleksiyon Tablosu

| Koleksiyon | Model | Modül | Amaç |
|---|---|---|---|
| `users` | User | auth | Yönetici hesapları (admin/user rolleri, hesap kilidi, tokenVersion, 2FA alanları) |
| `authsessions` | AuthSession | auth | Aktif oturum kayıtları (jti, IP, UA, expiresAt TTL) — token revocation |
| `blogs` | Blog | blog | Blog yazıları (v2 şema: SEO, TOC, gallery, gömülü revisions) |
| `blogrevisions` | BlogRevision | blog | Blog rollback snapshot'ları |
| `projects` | Project | project | Projeler (schemaVersion 4: story/chapters, case study, decisions, timeline) |
| `projectrevisions` | ProjectRevision | project | Proje rollback snapshot'ları |
| `resources` | Resource | resources | Kaynak kütüphanesi (kitap/video/makale/kurs/arac) + curation + link health |
| `resourcerevisions` | ResourceRevision | resources | Kaynak rollback snapshot'ları |
| `abouts` | About | about | Tekil profil dokümanı (slug "main", v2 editoryal şema + v1 uyumluluk alanları) |
| `aboutrevisions` | AboutRevision | about | About rollback snapshot'ları |
| `subscribers` | Subscriber | newsletter | E-bülten abonelikleri |
| `analyticsevents` | AnalyticsEvent | analytics | Ham analitik event'leri (**TTL 180 gün**) |
| `analyticsdailysummaries` | AnalyticsDailySummary | analytics | Günlük özet rollup (date unique) |
| `analyticscronlogs` | AnalyticsCronLog | analytics | Cron denetim kayıtları (**TTL 180 gün**) |
| `comments` (domain: Comment) | Comment | comment | Kaynak bazlı yorumlar (moderasyon state machine) |

### 3.2 Model Detayları

#### User (`users`)
- `username` (unique, min 3), `email` (unique, lowercase, regex), `password` (bcrypt hash, min 6), `role` enum [admin, user]
- `profile` {firstName, lastName, avatar, bio(500), phone, website, location}, `preferences` {theme, language(tr/en), notifications{email,browser}, timezone}
- `lastLogin`, `isActive`, `emailVerified`, `loginAttempts`, `lockUntil`
- **Hesap kilidi:** 5 başarısız deneme → 2 saat kilit (virtual `isLocked`)
- İndeksler: username (unique), email (unique), {role}, {isActive}, {createdAt:-1}

#### Blog (`blogs`)
- Kimlik: `title`(req), `slug`(unique, pre-validate'de title'dan üretilir), `content`(req), `excerpt`(300, otomatik), `author`(ref User)
- Yayın: `status` enum [draft, published, archived, scheduled], `isPublished` (status ile senkron), `publishedAt`, `scheduledFor`, `featured`, `allowComments`, `priority`(1-10)
- İçerik: `tags[]`, `category`, `galleryImages[]`, `contentType` enum [markdown, html, rich-text], `language` enum [tr,en,de,fr,es], `tableOfContents[]`, `readingTime` (otomatik: kelime/200)
- SEO: `seo` {title(60), description(160), keywords[], ogImage, canonicalUrl, focusKeyword, metaRobots}
- Etkileşim: `views`, `likes`, `shares`, `analytics` {avgTimeOnPage, bounceRate, socialShares}
- Gömülü `revisions[]` (v1 kalıntısı) + ayrı `blogrevisions` koleksiyonu
- İndeksler: text {title, content, excerpt}; status/isPublished/featured/publishedAt-/views-/likes- vb.; compound {status,updatedAt-}, {author,status}, {category,status}, {featured,status,publishedAt-}

#### Project (`projects`) — schemaVersion 4
- Kimlik: `title`, `slug`(unique), `tagline`(200), `description`(req), `excerpt`(200), `externalId`(unique, sparse)
- Sınıflama: `category`, `status` enum [active, archived, draft, maintenance], `isFeatured`, `priority`, `tags[]`
- `context` {role, teamSize, platform, duration, difficulty[beginner→expert], repositoryAccess, architecture[monolithic→pwa,ssr,other]}
- `visuals` {thumbnail, hero, og, renkler, diyagram}, `presentation` {frame[browser/phone/terminal/none], theme, cover}
- `technologies[]` {name, category, proficiency, why}, `links` {liveDemo, github, figma, ...}, `galleryImages[]`
- **v4 içerik şeması:** `story` {hook, chapters[] (layout: text/split/full/quote/stat + media)}, `features[]`, `architecture` {layers[], flow[]}, `decisions[]` (ADR), `outcomes[]`, `timeline[]`, `learnings[]`, `roadmap[]`, `team[]`, `testimonials[]`
- `caseStudy` {problem, solution, impact, highlights, challenges, metrics, highlightCode}
- `metrics` {codeLines, commits, contributors, testCoverage, deployments}, `seo`, `client`
- v1-v3 uyumluluk alanları pre-validate hook'u ile migrate edilir
- İndeksler: text {title, description, tagline, excerpt}; compound {order, priority-}, {isFeatured, status, priority-}

#### Resource (`resources`)
- `title`, `slug`(unique), `url`(req), `type` enum [kitap, video, makale, kurs, arac, diger], `tags[]`, `rating`(0-5), `language`, `difficulty`
- **Curation katmanı:** `curation` {status[okudum/okuyorum/referans/sirada], priceModel, estimatedTime, releaseYear, collection, progress(0-100), priority(1-10), verdict(220), isEssential, lastReviewedAt}
- **Link health:** `linkHealth` {status[unknown/ok/broken], statusCode, latencyMs, checkedAt, error} — admin `check-links` job'ı ile güncellenir
- Editoryal: `keyTakeaways[]`, `quotes[]`, `audience` {idealFor[], skipIf[]}, `whyRecommend`, `notes`
- Etkileşim: `views`, `upvotes`, `clicks`, `isActive`, `isFeatured`
- İndeksler: text {title, description}; type/rating-/upvotes-/isActive; compound {type,isActive}, {isFeatured,isActive}

#### About (`abouts`) — tekil doküman, slug "main"
- **v2 editoryal şema:** `profile` {fullName, roles[], availability[open/limited/busy], resumeUrl, ...}, `bio` {short, paragraphs[], manifesto}, `principles[]`, `experiences[]` (kind: work/education/teaching/volunteer/freelance/project), `skills[]` (category + cadence[daily/often/familiar]), `toolbox[]`, `now` {items[]}, `certifications[]`, `awards[]`, `testimonials[]`, `languages[]`, `interests[]`, `facts[]`, `faq[]`, `socials[]`, `cta`, `sections[]` (görünürlük + sıra)
- **v1 uyumluluk:** `header`, `github` {username → profileUrl otomatik}, `stats[]` (valueSource: static|github), `services[]` (modal yapısıyla)
- `seo`, `isActive`, `meta` {version, lastEditedBy, lastEditedAt}
- İndeksler: slug (unique); compound {isActive, updatedAt-}

#### Subscriber (`subscribers`)
- `email` (unique, lowercase, regex), `status` enum [pending, subscribed, unsubscribed], `source` (default "website"), `ipAddress`

#### AnalyticsEvent (`analyticsevents`) — TTL 180 gün
- `type` enum [pageview, duration, vital, event], `sessionId`, `visitorHash` (günlük tuzlanmış hash — **ham IP asla saklanmaz**), `path`, `title`, `referrer` + `referrerHost`, `utm` {source, medium, campaign}
- `durationMs` (0–1h), `scrollDepth` (0–100), `vital` {name[LCP/INP/CLS/FCP/TTFB], value, rating}, `eventName`, `meta`
- Enrichment: `device` {type, browser, os, screen, language}, `geo` {country, region, city}, `isBot`
- İndeksler: type/sessionId/visitorHash/path/isBot tekil; compound {isBot,type,createdAt-}, {isBot,path,createdAt-}; **TTL {createdAt:1} 180 gün**

#### AnalyticsDailySummary (`analyticsdailysummaries`)
- `date` (YYYY-MM-DD, unique), `timezone` (Europe/Istanbul), `views`, `uniqueVisitors`, `sessions`, `bounceRate`, `medianDurationSec`, `p95DurationSec`, `avgDurationSec`, `avgScrollDepth`, `customEvents`, `botHits`
- `topPages[]`, `devices` {desktop,mobile,tablet}, `countries[]`, `webVitalsP75` {LCP,INP,CLS,FCP,TTFB}, `generatedAt`

#### AnalyticsCronLog (`analyticscronlogs`) — TTL 180 gün
- `jobName` enum [daily-rollup, retention-cleanup, weekly-digest], `status` [success|error], `triggeredBy` [cron|manual], `startedAt`, `finishedAt`, `durationMs`, `summary`, `details`

#### Comment (`comments` — domain entity)
- `author` {name, email}, `content`, `status` [pending|approved|rejected|spam], `resourceType` + `resourceId` (Blog/Project), `blogId` (v1 uyumluluk), `parentId` (yanıtlar), `isEdited`, `editedAt`
- İndeksler: {resourceType, resourceId, status, createdAt-}, {blogId, status, createdAt-}, {status, createdAt-}

### 3.3 Revision Sistemi (ortak desen — 4 model)

`aboutrevisions`, `blogrevisions`, `projectrevisions`, `resourcerevisions` aynı kalıbı izler:
- Immutable `snapshot` (Mixed, tam doküman kopyası) + `version` + `reason` enum [update, import, restore, delete(+migrate)] + `note`(200) + `editedBy` (ref User)
- Sadece `createdAt` timestamps; compound `{<entityId>: 1, createdAt: -1}` "en son revizyonlar" sorgusu için
- Her save/import/restore öncesi otomatik snapshot; admin rotaları restore desteği; `prune` ile eski revizyonlar budanır (default 30 tutulur)

---

## 4. API Şeması

Base URL (prod): `https://nuhdemirdev.onrender.com/api` · (dev): `http://localhost:5000/api`

**Auth kalıpları:** 🔓 public · 🔎 `optionalAuth` (token varsa kullanıcıyı ekler) · 🔒 `protect + authorizeAdmin` (Bearer JWT, admin rolü)

**Rate limit'ler:** Global 1000 istek/15dk/IP (tüm rotalar) · Login 5/saat/IP · Analytics collect 120/dk/IP · Yorum oluşturma 5/10dk/IP · Engagement uçları (like/view/upvote/click) `createActionGuard` ile IP bazlı limit + increment-only uçlarda kaynak bazlı dedupe

### 4.1 Auth — `/api/auth`

**Oturum mimarisi (2026-12-20):** Token'lar **HttpOnly + Secure + SameSite** cookie'de taşınır (`portfolio_access` path `/api` — tüm API uçları okur; `portfolio_refresh` path `/api/auth` — yalnız refresh); login yanıtı gövdesinde token **dönmez**. localStorage'da yalnız kimlik olmayan oturum özeti (`{_id, username, email, role}`) durur. Access token payload `{id, v(=tokenVersion), sid(=oturum jti), typ}`; refresh `{id, v, jti, typ}`. Token iptali: `logout` → `authsessions` kaydı silinir; `logout-all` → `tokenVersion` bump. Detay: `docs/security/01-auth-cookie-architecture.md`.

| Metot | Yol | Auth | Açıklama |
|---|---|---|---|
| POST | `/login` | 🔓 | 5 deneme/saat/IP. Yanıt: `{user}` + çerez; 2FA açıksa `{twoFactorRequired, preToken}` (oturum kurulmaz) |
| POST | `/login/2fa` | 🔓 | `{preToken, code}` → tam oturum; 10 deneme/10dk; TOTP veya yedek kod (tek kullanımlık) |
| POST | `/refresh` | 🔓 | Refresh cookie'den yeni access token; 60/saat |
| POST | `/logout` | 🔒 | Aktif oturumu kapat (authsessions kaydı silinir → token anında geçersiz) |
| POST | `/logout-all` | 🔒 | Tüm cihazlardan çık: tokenVersion +1 + tüm oturumlar silinir |
| GET | `/me` | 🔒 | Aktif kullanıcı özeti |
| GET | `/sessions` | 🔒 | Cihaz/IP/tarih listesi (`current` işaretli) |
| DELETE | `/sessions/:jti` | 🔒 | Tek oturumu uzaktan kapatma |
| POST | `/2fa/setup` · `/2fa/enable` · `/2fa/disable` | 🔒 | TOTP kurulum/etkinleştirme/kapatma (enable → 5 yedek kod bir kez gösterilir, bcrypt hash saklanır) |
| POST | `/register` | 🔓 | **Varsayılan kapalı (403).** Açmanın iki yolu: `ALLOW_ADMIN_REGISTER=true` (ilk kurulum, geçici) veya `ADMIN_INVITE_TOKEN` tanımlıyken gövdede doğru `inviteToken` göndermek (tek kullanımlık davet). Ayrıca `npm run seed:admin` script'i var |

JWT: access `JWT_SECRET` + `JWT_EXPIRES_IN` (default 2h); refresh `JWT_REFRESH_SECRET` + `JWT_REFRESH_EXPIRES_IN` (default 30d). Şifreler bcryptjs 10 round. `ADMIN_IP_ALLOWLIST` tanımlıysa protect yalnız o IP'lere izin verir.

### 4.2 Blog — `/api/blog`

| Metot | Yol | Auth | Açıklama |
|---|---|---|---|
| GET | `/` | 🔎 | Liste (sayfalama, filtre; `getForAdmin` admin için $text arama destekler) |
| GET | `/admin/stats` | 🔒 | Yazı/durum/görüntüleme istatistikleri |
| GET | `/admin/export/csv` | 🔒 | CSV export |
| POST | `/admin/media` | 🔒 | multipart `image` → Cloudinary yükleme |
| GET | `/admin/export`, `/admin/export/:idOrSlug` | 🔒 | JSON export (tümü / tek yazı) |
| GET | `/admin/template` | 🔒 | Import şablonu |
| POST | `/admin/import` | 🔒 | JSON import |
| POST | `/admin/bulk` | 🔒 | Toplu aksiyon (publish/archive/delete...) |
| POST | `/admin/:id/duplicate` | 🔒 | Yazı kopyala |
| GET | `/admin/revisions`, `/admin/revisions/:id` | 🔒 | Revizyon listesi/detay |
| POST | `/admin/revisions/:id/restore` | 🔒 | Revizyona geri dön |
| GET | `/:slug` | 🔎 | Tek yazı (slug ile) |
| POST | `/` | 🔒 | Oluştur (zod validateRequest) |
| PUT | `/:id` | 🔒 | Güncelle |
| DELETE | `/:id` | 🔒 | Sil |
| POST | `/:id/like` | 🔓 | Beğeni — 20/saat/IP + kaynak başına 1 saatlik dedupe |

### 4.3 Projects — `/api/projects`

Blog ile aynı admin yüzeyi: `admin/stats`, `admin/export/csv`, `admin/media`, `admin/bulk`, `admin/:id/duplicate`, `admin/export(+/:idOrSlug)`, `admin/template`, `admin/import`, `admin/revisions(+/:id, /:id/restore)`, ek olarak **`POST /admin/migrate`** (v1→v4 şema migrasyonu).

Public: `GET /` (liste), `GET /:id`, `POST /:id/view` (görüntüleme sayacı; 120/10dk + 60s dedupe), `POST /:id/like` (zod ile ±1; 20/saat, toggle olduğundan dedupe yok), admin: `POST /`, `PUT /:id`, `DELETE /:id`.

### 4.4 Comments — `/api/comments`

| Metot | Yol | Auth | Açıklama |
|---|---|---|---|
| GET | `/public` | 🔓 | Onaylı yorumlar (public görünüm) |
| GET | `/:resourceType/:resourceId` | 🔓 | Kaynak bazlı onaylı yorumlar + yanıtlar |
| POST | `/` | 🔓 | Yorum oluştur — **5/10dk/IP**. Gövde alan whitelist'i (status/likes gibi alanlar client'tan SET edilemez; `status` her zaman server'da "pending" zorlanır) + gizli `company` honeypot alanı (dolysa 201 ile sessizce reddedilir) |
| GET | `/` | 🔒 | Tüm yorumlar (sayfalı; resourceId ObjectId ise otomatik populate) |
| GET | `/stats` | 🔒 | Durum bazlı sayılar — **tek `$group` aggregation** (5 countDocuments yerine) |
| GET/PUT/DELETE | `/:id` | 🔒 | Tek yorum CRUD |
| PATCH | `/:id/approve` · `/:id/reject` · `/:id/spam` | 🔒 | Moderasyon |

### 4.5 About — `/api/about`

| Metot | Yol | Auth | Açıklama |
|---|---|---|---|
| GET | `/` | 🔓 | Aktif profil (public editoryal sayfa) |
| GET | `/admin/content` | 🔒 | Yönetim görünümü |
| PUT | `/admin/content` | 🔒 | Güncelle (zod) — her save revizyon snapshot'ı üretir |
| GET | `/admin/export` · `/admin/template` | 🔒 | JSON export / import şablonu |
| POST | `/admin/import` | 🔒 | JSON import |
| GET | `/admin/revisions(+/:id)` | 🔒 | Revizyonlar |
| POST | `/admin/revisions/:id/restore` | 🔒 | Geri yükle |

### 4.6 Resources — `/api/resources`

Admin: `admin/list`, `admin/stats`, `admin/export/csv`, `admin/export(+/:idOrSlug)`, `admin/template`, `admin/import`, `admin/bulk`, **`admin/check-links`** (link health kontrolü), **`admin/fetch-metadata`** (URL metadata çekme), `admin/:id/duplicate`, `admin/revisions(+restore)`, `POST /` + `PUT /:id` (multipart `coverImage` → Cloudinary), `DELETE /:id`.

Public: `GET /`, `GET /:slug`, `POST /:id/view` (120/10dk + 60s dedupe), `POST /:id/upvote` (30/saat; toggle ±1), `POST /:id/click` (60/saat).

### 4.7 Newsletter — `/api/newsletter`

| Metot | Yol | Auth | Açıklama |
|---|---|---|---|
| POST | `/subscribe` | 🔓 | 5 talep/saat/IP. Kayıt `pending` + rastgele onay token'ı (48s ömür); `BREVO_API_KEY` varsa onay e-postası (link: `/bulten-onay?token=…`) |
| POST | `/confirm` | 🔓 | `{token}` → status `subscribed`; kişi ancak bundan sonra Brevo listesine eklenir (double opt-in, KVKK/GDPR) |
| POST | `/unsubscribe` | 🔓 | `{token}` → status `unsubscribed` (e-posta alt bilgi linki: `/bulten-cikis?token=…`) |

### 4.8 Analytics — `/api/analytics`

| Metot | Yol | Auth | Açıklama |
|---|---|---|---|
| POST | `/collect` | 🔓 | Halka açık ingest — **120 istek/dk/IP**. JSON + `text/plain` (sendBeacon, 64kb). Zod doğrulama; isbot filtresi; UA/geo enrichment; visitorHash (günlük tuz) |
| GET | `/admin/overview` | 🔒 | 30+ paralel agregasyon: pageview/tekil/session, canlı ziyaretçi (5dk), önceki dönem karşılaştırması, dwell medyan/p95 (outlier-dirençli), OLS regresyon trendi (simple-statistics), saatlik/haftalık yoğunluk, top sayfa/referrer/cihaz/tarayıcı/OS/ülke/şehir, Web Vitals, custom event'ler, cross-module içerik performansı. **node-cache 60s TTL** |
| GET | `/admin/logs` | 🔒 | Event log explorer (500 satıra kadar, bot filtresi) |
| GET | `/admin/system` | 🔒 | Sistem metrikleri: CPU/RSS/heap, event-loop mean/p99 (monitorEventLoopDelay), RPM, hata sayısı, rolling 10dk snapshot'lar + cache + Sentry durumu |
| GET | `/admin/optimization` | 🔒 | Build snapshot (`build-metrics.json`) + paket sürümleri + ağır chunk (≥250KB gz) split önerileri + performans bütçeleri |
| GET | `/admin/metrics` | 🔒 | **Prometheus text formatı** (scrape için) |
| GET | `/admin/export/csv` | 🔒 | CSV export (dataset=events/daily/topPages/dailySeries, days param) |
| GET | `/admin/cron` | 🔒 | Scheduler durumu + son 30 log + 14 rollup |
| POST | `/admin/cron/:jobName/run` | 🔒 | Manuel cron tetikleme (daily-rollup 7 gün backfill yapar) |
| POST | `/admin/cache/flush` | 🔒 | RAM cache temizleme |
| GET | `/admin/status-page` | 🔒 | express-status-monitor sayfası (public değil) |

### 4.9 Admin Dashboard — `/api/admin/dashboard`

| Metot | Yol | Auth | Açıklama |
|---|---|---|---|
| GET | `/` | 🔒 | `{stats: {projects, blogs, resources, subscribers, messages}, activity: [12 öğe]}` — sayımlar `countDocuments` + aktivite projeksiyonlu sorgu (updatedAt desc, limit 12) |

### 4.10 Health — `/api/health` (🔓)

`{status, timestamp, uptime, environment}` — keep-alive cron'un hedefi; deployment monitoring.

---

## 5. Backend Özellikleri

### 5.1 Middleware Zinciri (sırayla)

0. `trust proxy` (Render arkasında gerçek istemci IP'si req.ip'de)
1. `httpMetricsMiddleware` — Prometheus sayaçları + rolling sistem telemetrisi (path normalizasyonu: `:id`/`:uuid`/`:num` → label kardinalitesi sınırlı)
2. `express-status-monitor` middleware (public route mount edilmez)
3. `cors` — origin allowlist (`CORS_ALLOWED_ORIGINS` + default'lar), credentials, **`maxAge: 86400`** (preflight 24h cache → tekrarlı OPTIONS trafiğini keser)
4. `helmet` (status-page route'unda CSP kapalı)
5. Global rate limit (1000/15dk)
6. `express.json` (1mb) + urlencoded
7. Cookie parse (bağımlılıksız `parseCookies` — auth HttpOnly çerezleri için)
8. **CSRF origin gate** — POST/PUT/PATCH/DELETE'te Origin başlığı CORS allowlist dışındaysa 403 (SameSite=None çerezler için savunma)
9. Rotalar → `notFoundMiddleware` → `errorMiddleware` (Sentry capture + son 40 hata ring buffer'ı)

### 5.2 Cron İşleri (node-cron, TZ: `ANALYTICS_TIMEZONE` default Europe/Istanbul)

| İş | Cron | Ne yapar |
|---|---|---|
| `daily-rollup` | `5 0 * * *` (00:05) | Önceki günün event'lerini AnalyticsDailySummary'e aggrege eder (views, tekil, session, bounce, medyan/p95 süre, scroll, top 10 sayfa/ülke, cihaz split, p75 vitals). Cron 2 gün, manuel tetikleme 7 gün backfill |
| `retention-cleanup` | `30 0 * * *` (00:30) | `ANALYTICS_RETENTION_DAYS`'tan (default 90) eski ham event'leri siler (Atlas kota koruması) |
| `weekly-digest` | `0 9 * * 1` (Pzt 09:00) | 7 günlük trafik özeti (delta %, top sayfa, hata oranı, RSS) → `WEEKLY_DIGEST_WEBHOOK_URL` webhook |
| keep-alive | `*/14 * * * *` | Render ücretsiz katmanı uyutmaz; `/api/health`'e self-ping |

Her koşu AnalyticsCronLog'a denetim kaydı düşer (duration/summary); aynı job'un eşzamanlı koşusu `running` Set'i ile engellenir.

### 5.3 Gözlemlenebilirlik Yığını

- **Prometheus (prom-client):** özel registry, `app="portfolio-backend"` default label, `portfolio_` prefiksi. Özel metrikler: `portfolio_http_requests_total` (Counter; method/route/status_code/status_class), `portfolio_http_request_duration_ms` (Histogram; bucket 5–5000ms), `portfolio_http_in_flight_requests` (Gauge) + tüm standart Node metrikleri (CPU, eventloop lag + percentile'lar, heap space'ler, GC süreleri, aktif handle/resource, versiyon). Scrape: `GET /api/analytics/admin/metrics`
- **Sentry (@sentry/node):** `SENTRY_DSN` varsa aktif; `sendDefaultPii: false`; tracesSampleRate default 0.2. Kapalıyken bile son 40 hata ring buffer'da admin panele akar
- **PostHog (posthog-node):** `POSTHOG_API_KEY` varsa non-bot event'leri `distinctId: visitorHash` ile mirror'lar (EU host, flushAt 10/10s)
- **Winston:** yapılandırılmış log (JSON alanları ile)
- **In-process telemetri:** endpoint başına max 120×300 latency örneği + 10 saniyelik sistem snapshot'ları (son 10 dk) — `/admin/system` ve `/admin/overview`'ın canlı kartları bunları okur

### 5.4 Cache Stratejisi

- Analytics overview: node-cache, TTL `ANALYTICS_CACHE_TTL_SEC` (default 60s), `checkperiod: 90`, admin flush endpoint'i
- Auth `protect`: user dokümanı 120s TTL / 100 key cache (Atlas RTT tasarrufu). Pasif (`isActive: false`) hesap cache'lenmeden reddedilir; şifre/rol değişiminde anında düşürmek için `authModule.middleware.flushUserCache(userId)` çağrılabilir (auth.module'dan export edildi)
- HTTP yanıt cache bilinçli olarak kapalı ("always fresh data" — app.js comment)

### 5.5 Diğer

- **Medya:** Cloudinary (multer-storage-cloudinary) — blog/project/resource görselleri
- **Import/Export:** her içerik modülünde JSON export/import + template + CSV; About/Blog/Project/Resource revision rollback
- **Doğrulama:** zod şemaları + `validateRequest` middleware'i (tüm yazma uçlarında)
- **Keep-alive + graceful shutdown** (`disconnectDatabase`)

---

## 6. Frontend Özellikleri

### 6.1 Routing & Deneyim Modları

Giriş: `main.jsx` → Sentry init (`initClientSentry`, PII scrubbing) → `AppErrorBoundary` → `AppProviders` (`ThemeProvider` → `UserRoleProvider`) → `App` (`BrowserRouter`).

**Rol bazlı deneyim modları** (`UserRoleContext` + `RoleSelectionModal`): rol `developer` veya `recruiter` seçilirse `/` tam ekran deneyim moduna döner (`DeveloperExperience` / `RecruiterExperience`); varsayılan ziyaretçi için editorial ana sayfa.

| Yol | Sayfa | Yükleme |
|---|---|---|
| `/` | `HomePage` → `DiscHome` (3D plak/turntable sahnesi) | eager |
| `/hakkimda` | `AboutPage` (editoryal) | eager |
| `/projects` | `ProjectsListPage` — 3D cam monolit galerisi | lazy |
| `/projects/:slugOrId` | `ProjectDetailPage` (editoryal case study) | lazy |
| `/blog` · `/blog/:slug` | Blog listesi + detay (ReaderStudio okuma modu) | lazy |
| `/kaynaklar` · `/kaynaklar/:slug` | Kaynak rafı + dosya detayı | lazy |
| `/iletisim` | ContactPage (Formspree ile) | eager |
| `/bulten-onay` · `/bulten-cikis` | Bülten double opt-in onay / abonelikten çıkış sayfası | lazy |
| `/admin/*` | Admin paneli (bkz. §7) | lazy (her sayfa ayrıca lazy) |
| `/dmr217cms/*` | → `/admin/*` legacy redirect | — |
| `*` | `/`'ye yönlendir | — |

Layout: `AppLayout` (NavbarV2 + FooterV2 + `PageTransitionWrapper` (GSAP) + ScrollToTop + FloatingPlayer — editorial sayfalarda kendi `EditorialNav`'ları). `AnalyticsTracker` Router içinde: SPA pageview (admin hariç), dwell süresi, scroll derinliği → `navigator.sendBeacon()` ile `/analytics/collect`'a. `useBackendKeepAlive` prod'da 10 dakikada bir API ping (Render uyandırma).

### 6.2 Özellik Modülleri

- **main (ana sayfa 3D):** `DiscHome` — GSAP timeline + Lenis scroll ile 3D turntable/plak sahnesi (`DiscScene`, `Disc` — R3F + drei Environment/Lightformer/PerformanceMonitor). Müzik çalar UI'ı (`DiscPlayer`, `DiscNav`, `DiscIndex`, `DiscMeta`); `audioPort.js` SoundCloud bağlantısını sahneye bağlar (canlı durum + komutlar)
- **projects (3D galeri):** "3D Diasec cam-monolit sergisi" — kavisli Gallery Arc ↔ izometrik Exhibition Table (`V`), odak inspeksiyonu + 180° dosya çevirme (`Space`), canlı 3D filtreleme, klavye navigasyonu, WebGL yoksa 2D fallback. `monolithShader.js` özel shader; `useGalleryScroll/useGalleryKeyboard`. Detay sayfası: editoryal case study (`detailParts`, `DeviceFrame`, `curtain` geçişi)
- **blog:** Editoryal liste + detay; `ReaderStudio` okuma modu; interaktif makale widget'ları: `BlogContentRenderer` (react-markdown + rehype-sanitize), `BlogMermaid` (ELK layout, dinamik import), `BlogChart` (recharts), `BlogTabs`, `BeforeAfterSlider`, `BlogCodePlayground` — block registry ile kayıtlı. `CommentSection`, `HighlightShare`, `NewsletterModal`, `BlogShowcase`
- **about:** Editoryal profil — `AboutHero` + `AboutSections` (Manifesto, Numbers, Principles, Tracklist=deneyim, Credits=skills, Services, Toolbox, Now, Credentials, Testimonials, Facts, FAQ render'ları; `aboutModel.js` sürüklü); GitHub API'den canlı stat'lar (kullanıcı `NuhDemir`)
- **resources:** "Kaynaklar" kütüphanesi — raf metaforuyla liste (`shelfParts`) + dosya detayı (`dossierParts`); yerel okuma listesi (`useReadingList`)
- **contact:** Editoryal iletişim; gönderim Formspree üzerinden (`fetch`, axios değil)
- **developer:** Terminal deneyimi — `react-console-emulator` tabanlı sahte terminal; nav tıklamaları terminal komutlarına çevrilir (`whoami`, `projects`, `contact`); `ProjectPanel`, `CodeViewer`, `ContactPanel`
- **recruiter:** İşe alım deneyimi — tek sayfalık sekmeli özet: `RecruiterHero`, `RecruiterProjectGrid`, `RecruiterSkills` (marka logo ikonları react-icons'tan), `RecruiterContact`
- **navbar/footer:** `NavbarV2` (Ana Sayfa, Hakkımda, Projeler, Blog, Kaynaklar, İletişim) + `FooterV2`

### 6.3 Katmanlar

- **core/**: `ThemeContext`, `UserRoleContext`, `authStorage` + `useAuthGuard`, `ProtectedRoute`, `PageTransitionWrapper` (GSAP sayfa geçişleri), `analytics/` (PostHog + web-vitals attribution + beacon collector), `observability/sentry.jsx`, **`http/axiosClient.js`** — tek axios instance: base URL `VITE_API_BASE_URL` (dev localhost:5000/api, prod Render), request interceptor Bearer token ekler, 401'de stored user temizler + login'e yönlendirir
- **shared/editorial/**: editoryal tasarım sistemi — `EditorialNav`, `LineReveal`, `useLenis` (gsap.ticker'a bağlı), `usePalette`, `imageStore` (artwork prefetch), `motionTokens`, `editorial.css`
- **shared/hooks/**: `useBackendKeepAlive`, `useDominantColor`, `useScrollReveal`, `useSound` (UI ses efektleri), `useSoundCloudPlayer` (SoundCloud widget köprüsü)
- **shared/ui/**: `FloatingPlayer` (ana sayfa dışında müzik çalar), `Lightbox`, `BeforeAfterSlider`, `PageSkeleton` (lazy route fallback), `Reveal`, `PatternBackground`, `Modal`, `RoleSelectionModal`, `ParticleSystem`, `ErrorBoundary`...
- **shared/design-system/**: `tokens.css`, `reset.css`, `typography.css` + Button/Card/Input/Tag bileşenleri
- **shared/contexts/**: `SoundCloudContext` (3D sahneler + FloatingPlayer müzik durumu)

### 6.4 Ağır Kütüphane Kullanım Haritası

| Kütüphane | Nerede |
|---|---|
| three/R3F/drei | `main/discs/scene/*` (ana sayfa) + `projects/gallery3d/scene/*` → `three-vendor` chunk |
| recharts | Admin: `OverviewStatsTab`, `ContentPerformanceTab`, `SystemHealthTab`, `BlogAnalyticsStudio`, `ProjectChartsStudio`, `ResourceAnalyticsStudio`, `ContentChart` + public `BlogChart` |
| mermaid (ELK, dinamik import) | `blog/components/Interactive/BlogMermaid.jsx` |
| react-markdown (+sanitize, dompurify) | `BlogContentRenderer`, `projects/editorial/detailParts`, `resources/editorial/dossierParts` |
| gsap | `PageTransitionWrapper`, `DiscHome`, `Disc`, `useAboutModalGsapAnimation` |
| lenis (+snap) | `useDiscScroll`, `useGalleryScroll`, `useLenis`, editorial sayfalar |
| react-console-emulator | `developer/.../Terminal.jsx` |
| @tanstack/react-table | `admin/components/common/AdminDataTable` (log explorer + stream görünümleri) |
| posthog-js + web-vitals | `core/analytics/analyticsClient.js` → `useAnalyticsTracker` |
| Sentry | `core/observability/sentry.jsx` + root error boundary |

### 6.5 Statik Varlıklar (`public/`)

`robots.txt`, `_redirects` (SPA), `build-metrics.json` (otomatik build telemetrisi), `audio/` (7 parça: intro, arcade, click'ler, 4 şarkı), `fonts/` (self-host woff2), `images/` (10 proje ekran görüntüsü), `logo/`, `me/nuhdemir.png`, `models/desk/` (GLB 3D modeller: masa, sandalye, raf, kitaplar, lamba, bitki, çerçeve), `textures/wall/`, `assets/about/` (statik JSON), `assets/icons/` (bölüm başına SVG setleri).

---

## 7. Admin Yönetim Paneli

Giriş: `/admin/login` → JWT `authStorage`'a yazılır → `ProtectedRoute allowedRoles=["admin"]` → `AdminLayout` (Navbar + BottomNav + **komut paleti** `AdminCommandPalette`, klavye kısayolları `adminNav.js`'te tanımlı; analytics hızlı erişim linkleri).

### 7.1 Sayfalar & Sekmeler

| Sayfa | Sekmeler / Bileşenler | Veri Kaynağı |
|---|---|---|
| **Dashboard** | Genel bakış: `DashboardHero`, `StatCards` (proje/blog/kaynak/abone), `QuickSummary`, `ContentChart` (recharts), `ActivityFeed` (son 12 aktivite) | `GET /admin/dashboard` |
| **Analytics** | 5 sekme: **Overview** (toplam/tekil/session/canlı + web-vitals, recharts) · **Content** (cross-module içerik performansı) · **Logs** (ziyaretçi log explorer, TanStack table) · **System** (Prometheus: CPU/RSS/event-loop + P95/P99 gecikme tablosu) · **Ops** (cron durum + manuel tetikleme, CSV raporlar, cache flush, PostHog/Sentry durumu) | `/analytics/admin/*` (overview, logs, system, optimization, metrics, cron, cache/flush) |
| **Project Yönetimi** | 4 sekme: **Studio** (stream + form + inspector) · **Analytics** (`ProjectChartsStudio`) · **Audit** (revizyonlar) · **JSON** (import/export paneli). `CaseStudyEditor`, `TechStackEditor` | `/projects/admin/*` |
| **Blog Yönetimi** | 4 sekme: **Studio** (`BlogStream`, `BlogForm` — mermaid/grafik şablonlarıyla, `BlogInspector`, `BlogPreviewModal`) · **Analytics** · **Audit** · **JSON** | `/blog/admin/*` |
| **Resource Yönetimi** | 4 sekme: **Studio** · **Analytics** · **Audit** · **JSON** (+ link health check, metadata fetch tetikleme) | `/resources/admin/*` |
| **Comment Moderasyon** | `CommentStream`, `CommentFilters`, `CommentInspector`, `CommentStatsBar`, `DeleteConfirmModal`; approve/reject/spam akışları | `/comments/*` |
| **About CMS** | Sekmeler: **General** · **Services** · **Stats** · **SEO** · **JSON** + `AboutLivePreviewCard`, `AboutSummary` | `/about/admin/*` |
| **Güvenlik** | `AdminSecurityPage` — oturum listesi (cihaz/IP, tek tıkla kapatma, "tüm cihazlardan çık") + TOTP 2FA kurulum/kapatma (secret + otpauth URI, yedek kodlar) | `/auth/sessions`, `/auth/2fa/*`, `/auth/logout-all` |

### 7.2 Ortak Bileşenler

`AdminDataTable` (TanStack, sıralama/filtre), `JsonEditor`, `JsonMediaUploaderPanel` (Cloudinary multipart), `QuickCoverModal`, `adminToast`, `jsonHighlighter`, `dashboardFormatters`.

### 7.3 Optimizasyon Sekmesi (Analytics → Ops)

`GET /analytics/admin/optimization`'dan canlı okur: `build-metrics.json` (her build'de otomatik üretilir) + paket sürümleri + ≥250KB gzip chunk'lar için bölme önerileri (`splitCandidates`) + performans bütçeleri (§8.2). Yani vendor bölme kararları deploy sonrası panelde otomatik görünür — ayrı bir ölçüm altyapısı gerekmez.

---

## 8. Metrikler & Gözlemlenebilirlik

### 8.1 Prometheus Metrik Kataloğu

Backend'in kaydettiği tüm metrikler (`GET /api/analytics/admin/metrics`):

| Metrik | Tip | Etiketler |
|---|---|---|
| `portfolio_http_requests_total` | Counter | method, route, status_code, status_class |
| `portfolio_http_request_duration_ms` | Histogram (5/15/30/60/120/250/500/1000/2500/5000ms) | method, route, status_code |
| `portfolio_http_in_flight_requests` | Gauge | — |
| `portfolio_process_cpu_user_seconds_total` / `_system_` / `_total` | Counter | — |
| `portfolio_process_start_time_seconds` | Gauge | — |
| `portfolio_process_resident_memory_bytes` | Gauge | — |
| `portfolio_nodejs_eventloop_lag_seconds` (+ min/max/mean/stddev/p50/p90/p99) | Gauge | — |
| `portfolio_nodejs_active_resources` / `_total`, `active_handles` / `_total`, `active_requests` / `_total` | Gauge | type |
| `portfolio_nodejs_heap_size_total_bytes` / `_used_bytes`, `external_memory_bytes`, `heap_space_size_{total,used,available}_bytes` | Gauge | space |
| `portfolio_nodejs_version_info` | Gauge | version, major, minor, patch |
| `portfolio_nodejs_gc_duration_seconds` | Histogram | kind (minor/incremental/major/weakcb) |

### 8.2 Build Metrikleri (son production build)

Kaynak: `build-metrics.json` (her build'de `emitBuildMetricsPlugin` otomatik üretir; admin Optimization sekmesi canlı okur).

- **Toplam:** 4061.3 KB gzip · 215 chunk · **Entry (index):** 617.9 KB gzip (1134.3 KB raw)
- **En büyük chunk'lar (gzip):**

| Chunk | gzip KB | Not |
|---|---|---|
| `render-*.js` | 604.8 | Route render chunk — split adayı (bütçe 250) |
| `index-*.js` (entry) | 397.0 | |
| `three-vendor` | 246.0 | 3D sahneler (lazy route'ta) |
| `cynefin-*` (2 chunk) | 157.4 + 151.5 | Deneyim chunk'ları |
| `charts-vendor` (recharts+d3) | 147.2 | Admin analitik |
| `mermaid.core` | 139.5 | Lazy yüklenir |
| `cytoscape.esm` | 139.1 | |
| `telemetry-vendor` (Sentry+PostHog) | 126.1 | |

**Performans bütçeleri** (`/admin/optimization`): entry 220 KB gz · route chunk 180 KB gz · ağır chunk 250 KB gz · LCP 2500ms · INP 200ms · CLS 0.1

### 8.3 Güncel Ölçülmüş Değerler (2026-12-20 snapshot)

Node v24.22.2 · RSS 153 MB · heap 80.5/70.7 MB · external 133 MB
Event-loop lag: mean 15.6ms · p50 15.6ms · p90 16.1ms · p99 22.2ms · **max 299ms** (tek seferlik spike)
GC: 86 minor (top 59ms) · 7 major (36ms) · 6 incremental (3ms)
Aktif handle: 31 (25 TLSSocket — pool bounded, sağlıklı)

**Endpoint gecikmeleri (ortalama, ölçülen):**

| Endpoint | Ort. | Durum |
|---|---|---|
| `GET /api/admin/dashboard` | ~520ms | ❌ tüm koleksiyonu çekiyordu → **düzeltildi** (count + 12'lik projeksiyon) |
| `GET /api/analytics/admin/overview` | ~324ms (soğuk) | ✅ 60s cache ile sıcak path hızlı |
| `GET /api/comments/stats` | ~256ms | ❌ 5 countDocuments → **düzeltildi** (tek aggregation) |
| `GET /api/analytics/admin/system` | ~122ms | Kabul edilebilir (rolling snapshot üretir) |
| OPTIONS preflight'lar | her istekte tekrar | ❌ Access-Control-Max-Age yoktu → **düzeltildi** (24h) |

### 8.4 Analitik Verisi (dailySeries CSV, 2026-12-20)

- Toplama **2026-12-19'da** başladı (5 görüntüleme / 4 tekil) — öncesinde sıfır
- 2026-12-20: **135 görüntüleme / 8 tekil ziyaretçi** — regresyon trendi güçlü biçimde pozitif (+18)
- Özet: yeni canlıya alınan collect pipeline ilk günden veri üretiyor; trafik büyüme eğrisinde

---

## 9. Build & Deploy

### 9.1 Vite Build Stratejisi (`frontend/vite.config.js`)

- **React Compiler** (`babel-plugin-react-compiler` 1.0.0) — derleme zamanı auto-memoization
- **manualChunks vendor bölümlemesi:** react+react-dom+react-router+scheduler+jwt → `react-vendor`; motion/motion-dom/motion-utils → `motion-vendor`; gsap+lenis → `scroll-anim-vendor`; three+R3F+drei → `three-vendor`; recharts+d3 → `charts-vendor`; markdown ekosistemi → `markdown-vendor`; Sentry+PostHog → `telemetry-vendor`
  - **Kritik kural:** Rollup'un sanal `commonjsHelpers` modülü `react-vendor`'a sabitlenir — başka vendor chunk'ına düşerse react-vendor ⇄ o chunk döngüsel bağımlılık oluşur ve React'in CJS init'i yarım kalan binding'lerle koşar (`Cannot set properties of undefined (setting 'Children')` üretim hatasının kök nedeni, 2026-12'de yaşandı ve düzeltildi)
- **Sıkıştırma:** gzip + brotli (2KB eşik, skipIfLargerOrEqual)
- **Source map:** `hidden` (upload amaçlı, public değil)
- **build-metrics.json** her build'de `dist/` + `public/`'a yazılır → backend `/admin/optimization` endpoints'i okur

### 9.2 Netlify (`netlify.toml`)

- Build: `frontend` base, `npm run build`, publish `dist`; `NODE_OPTIONS=--max-old-space-size=4096`
- SPA redirect `/* → /index.html`
- Güvenlik başlıkları: HSTS (2y, preload), nosniff, X-Frame-Options SAMEORIGIN, COOP, Referrer-Policy, Permissions-Policy (kamera/mikrofon/geo kapalı), CSP (default-src self+https, object-src none, frame-ancestors self; YouTube/SoundCloud/CodePen embed frame-src izinli)
- `/assets/*` → `Cache-Control: immutable, 1 yıl`

### 9.3 Render (`backend/render.yaml`)

Web servisi (Oregon), `npm install` + `npm start`; env: MONGO_URI, JWT_SECRET, JWT_REFRESH_SECRET, JWT_EXPIRES_IN=24h, Cloudinary üçlüsü, CORS_ALLOWED_ORIGINS=https://nuhdemir.dev, PORT=10000.

### 9.4 Önemli Ortam Değişkenleri

| Env | Nerede | Amaç |
|---|---|---|
| `MONGO_URI` / `MONGODB_URI` | backend | DB bağlantısı |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | backend | Auth (1h dev / 24h prod) |
| `CORS_ALLOWED_ORIGINS` | backend | Origin allowlist |
| `SENTRY_DSN`, `SENTRY_TRACES_SAMPLE_RATE` | iki taraf | Hata telemetrisi |
| `POSTHOG_API_KEY`, `POSTHOG_HOST` | iki taraf | Analitik mirror |
| `ANALYTICS_CACHE_TTL_SEC`, `ANALYTICS_TIMEZONE`, `ANALYTICS_RETENTION_DAYS` | backend | Analytics tuning |
| `WEEKLY_DIGEST_WEBHOOK_URL` | backend | Haftalık özet webhook |
| `ALLOW_ADMIN_REGISTER` | backend | `true` ise `/api/auth/register` geçici olarak herkese açık (default: kapalı/403) |
| `ADMIN_INVITE_TOKEN` | backend | Tanımlıysa register yalnızca doğru `inviteToken` gövdesi ile çalışır |
| `JWT_REFRESH_SECRET`, `JWT_REFRESH_EXPIRES_IN` | backend | Refresh token imzası + ömrü (default 30d); oturum TTL'i |
| `ADMIN_IP_ALLOWLIST` | backend | Tanımlıysa protect yalnız bu IP'lere izin verir (default: kapalı) |
| `TURNSTILE_SECRET_KEY` | backend | Tanımlıysa yorum oluşturmada Turnstile doğrulaması zorunlu |
| `VITE_TURNSTILE_SITE_KEY` | frontend | Tanımlıysa yorum formunda Turnstile widget'ı görünür |
| `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME` | backend | Double opt-in onay e-postası göndericisi |
| `VITE_API_PROXY_TARGET` | frontend dev | API proxy hedefi |

---

## 10. Performans Notları & Optimizasyon Geçmişi

### 2026-12-20 oturumu (metrik-driven)

1. **Döngüsel chunk bağımlılığı (üretim çöküşü):** `react-vendor` ⇄ `charts-vendor` döngüsü React init'ini kırdı (`Cannot set properties of undefined (setting 'Children')`) → `commonjsHelpers` + `scheduler` `react-vendor`'a sabitlendi; chunk grafiği artık döngüsüz
2. **CORS preflight tekrarları:** metriklerde route başına 6–14 OPTIONS görüldü → `maxAge: 86400` eklendi
3. **`/api/comments/stats` ~256ms:** 5 ayrı countDocuments (5 Atlas RTT) → tek `$group` aggregation (1 RTT)
4. **`/api/admin/dashboard` ~520ms:** tüm project+blog dokümanları tam alanlarla çekiliyordu → `countDocuments` ×2 + 12'lik projeksiyonlu sorgular (`title slug status createdAt updatedAt`)
5. **framer-motion → motion ^15:** 88 dosyada `motion/react` import migrate; `motion-vendor` chunk'ı güncellendi
6. **React Compiler** aktif (React 19.1.0 ile)
7. **Stale artifact temizliği:** `cloudinaryAssetMap.json` (referanssız, Nisan 2026 tarihli) silindi; `NuhDemirCV.pdf` ve 2 README referanssız ama içerik değeri taşıdığında tutuldu (CV, CMS `resumeUrl`'inden Cloudinary'den sunuluyor)

### 2026-12-20 güvenlik sertleştirme oturumu II — auth mimari paketi

Tam dokümantasyon: **`docs/security/`** (README + 5 konu dokümanı). Özet:

1. **HttpOnly cookie oturum mimarisi:** token localStorage'dan kalktı; access (2h default) + refresh (30d) çifti HttpOnly + Secure + SameSite cookie'de; login gövdesinde token dönmez; `axiosClient` 401'de otomatik `/auth/refresh` + retry; CSRF için origin gate; `trust proxy` açık
2. **Token revocation:** yeni `authsessions` koleksiyonu (TTL'li) + `tokenVersion` claim — `logout` tek oturumu, `logout-all` tüm cihazları anında geçersiz kılar
3. **Oturum yönetimi UI:** `/admin/security` sayfası — aktif cihaz/IP listesi, tek tıkla oturum kapatma, tüm cihazlardan çık
4. **TOTP 2FA (RFC 6238):** `otplib` yerine Node `crypto` ile birebir RFC implementasyonu (RFC vektörleri test edildi); secret AES-256-GCM ile şifreli saklanır; 5 tek kullanımlık bcrypt'li yedek kod; login iki adımlı
5. **Bülten double opt-in tamamlandı:** `/newsletter/confirm` + `/unsubscribe` uçları, 48s ömürlü onay token'ı, onaydan SONRA Brevo listesine ekleme; `/bulten-onay` ve `/bulten-cikis` public sayfaları
6. **Cloudflare Turnstile (opsiyonel):** `TURNSTILE_SECRET_KEY` tanımlıysa yorumda zorunlu; frontend widget'ı `VITE_TURNSTILE_SITE_KEY` ile; CSP frame-src güncellendi
7. **Admin IP allowlist (opsiyonel):** `ADMIN_IP_ALLOWLIST` env'i protect içinde kontrol eder
8. **Yan bulgu düzeltmesi:** `/api/admin/dashboard` aktivite id'leri `.lean()` nedeniyle `undefined` üretiyordu (React duplicate key) → `_id`'den string üretildi

### 2026-12-20 güvenlik sertleştirme oturumu I (hızlı kritik paket)

1. **Yorum mass-assignment (kritik):** `POST /api/comments` gövdesindeki `...req.body` yayılımı ile `status: "approved"` enjekte edilebiliyordu (moderasyon bypass). → Controller'da alan whitelist'i + `status` server'da "pending" zorlanıyor (servis katmanında da defense-in-depth); 5/10dk/IP limit; gizli `company` honeypot alanı (frontend'te de render edilir) doluysa 201 ile sessizce reddedilir
2. **Public admin register kapısı:** `/api/auth/register` artık default 403; `ALLOW_ADMIN_REGISTER` veya `ADMIN_INVITE_TOKEN` (gövde `inviteToken` ile) ile açılır
3. **Auth cache iptal kancağı:** `flushUserCache(userId)` auth.module'dan export edildi; pasif hesap (`isActive: false`) cache'lenmeden reddediliyor
4. **Engagement uçları:** yeni `createActionGuard` middleware'i — like/view/click/upvote uçlarına IP bazlı rate limit; increment-only uçlarda (blog like, view'ler) IP+kaynak bazlı dedupe penceresi (toggle uçlarında ±1 semantiği korunarak dedupe yok)

### Bilinen açık kalemler (öneri sırasıyla)

- `render-*.js` 605 KB gz — route içi lazy split adayı (admin Optimization sekmesi splitCandidates'ta otomatik işaretler)
- `react-icons` yalnızca Recruiter skills marka logolarında — lucide-react'ta marka ikonu olmadığından bilinçli tutuldu
- `bcrypt` + `bcryptjs` çift kurulu — tekine düşürülmeli
- `swagger-ui-express` kurulu ama mount edilmiş route yok — ya dokümantasyon mount edilmeli ya kaldırılmalı
- Event-loop max 299ms spike — olası neden: overview soğuk cache'te 30+ paralel sorgu + 12k timestamp dokümanı serileştirmesi; izlenmeli
- PII scrubbing Sentry/PostHog beforeSend'de env bazlı zorunlu kılınmalı

### Bilinen güvenlik açık kalemleri

**Kapandı (2026-12-20, iki pakette):** yorum mass-assignment + honeypot/whitelist, public register kapısı, auth cache iptal kancağı, engagement guard'ları, refresh/revocation, HttpOnly cookie mimarisi, TOTP 2FA, oturum yönetimi UI, opsiyonel IP allowlist, bülten double opt-in + unsubscribe, opsiyonel Turnstile.

**Kalan (ertelenmiş):**
- 2FA kurulumunda QR **görseli** yok (otpauth URI + manuel secret mevcut) — `qrcode` paketi kurulumu ayrıca onaylanmalı; TOTP implementasyonu bağımlılıksız (Node `crypto`, RFC 6238 vektörlü testler)
- WebAuthn/Passkey — TOTP yeterli görüldü
- Geo-IP bazlı admin kısıtlama — Cloudflare Access katmanı önerilir (uygulama kodu değil)
- Refresh token rotation (şu an sabit ömür; iptal `sid` + `tokenVersion` üzerinden)
- Şifre değiştirme ucu yok — eklendiğinde `flushUserCache(id)` + `tokenVersion` bump çağrılmalı (altyapı hazır)
