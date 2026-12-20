# 04 — Yorum Sertleştirmesi + Anti-Spam + Engagement Guard'ları

> Değişiklik tarihi: 2026-12-20 (1. aşama) · İlgili dosyalar: `comment/interfaces/http/CommentController.js`, `comment/application/CommentService.js`, `comment/infrastructure/security/turnstile.js`, `shared/interfaces/http/middleware/actionGuard.middleware.js`, blog/project/resource rotaları, `CommentSection.jsx`, `TurnstileWidget.jsx`

## A. Yorum mass-assignment (listede olmayan, en kritik bulgu)

**Neden:** Controller `...req.body` yayılımıyla ham gövdeyi servise veriyordu; şema
`status` alanını kabul ediyordu. Sonuç: `POST /api/comments` gövdesine
`"status": "approved"` koyan **herhangi biri** moderasyonu bypass edip yorumu anında
yayınlayabiliyordu (`likes`, `isEdited` da enjekte edilebilirdi).

**Çözüm ([CommentController.js](../../backend/src/modules/comment/interfaces/http/CommentController.js)):**
- Alan whitelist'i: yalnız `author{name,email,website}`, `content`, `resourceType`,
  `resourceId`, `blogId`, `parentId` kabul; `status` **server'da "pending" zorlanır**
  ([CommentService.js](../../backend/src/modules/comment/application/CommentService.js)'te de
  defense-in-depth olarak ikinci kez).
- `ipAddress`/`userAgent` yalnız server üretir.

**Etki:** Yorum API sözleşmesi daraldı; frontend zaten whitelisted alanları
gönderiyordu → görünür davranış değişikliği yok.

## B. Honeypot + rate limit (yorum spam'i)

- **Honeypot:** Formda ekran okuyuculardan ve kullanıcıdan gizli `company` alanı
  ([CommentSection.jsx](../../frontend/src/features/blog/components/CommentSection.jsx) +
  CSS). Bot doldurursa backend **201 ile sessizce reddeder** — bot'a "yakalandın"
  sinyali verilmez, tekrar deneme eğilimi azaltılır.
- **Rate limit:** yorum oluşturma IP başına **5/10dk** (global 1000/15dk'nın içinde
  ayrı, daha dar pencere).

## C. Cloudflare Turnstile (opsiyonel, env ile açılır)

- **Backend:** `TURNSTILE_SECRET_KEY` tanımlıysa yorum oluşturma zorunlu olarak geçerli
  widget token'ı ister ve `challenges.cloudflare.com/siteverify` ile doğrular
  ([turnstile.js](../../backend/src/modules/comment/infrastructure/security/turnstile.js)
  — Node `fetch`, yeni bağımlılık yok; Cloudfire erişilemezse güvenli tarafta kalır → reddet).
- **Frontend:** `VITE_TURNSTILE_SITE_KEY` tanımlıysa yorum formunda widget render olur
  ([TurnstileWidget.jsx](../../frontend/src/shared/ui/TurnstileWidget.jsx)) ve token
  `cfTurnstileResponse` olarak gider. İki env de tanımsızsa **hiçbir şey değişmez**.
- **CSP:** [netlify.toml](../../netlify.toml) `frame-src`'ine `challenges.cloudflare.com` eklendi.

## D. Engagement guard'ları (like/view/upvote/click manipülasyonu)

**Neden:** `/blog/:id/like`, `/projects/:id/view`, `/resources/:id/upvote` vb. uçlar
sayaçları koşulsuz artırıyordu; tek IP'den döngüyle binlerce artış mümkündü ve
frontend'deki localStorage tekilleştirmesi sunucu tarafında hiçbir şey kanıtlamaz.

**Çözüm — yeni paylaşılan middleware**
([actionGuard.middleware.js](../../backend/src/shared/interfaces/http/middleware/actionGuard.middleware.js)):

| Uç | Limit (IP) | Dedupe (IP+kaynak) | Neden dedupe var/yok |
|---|---|---|---|
| `POST /blog/:id/like` | 20/saat | 1 saat | Sayaç tek yönlü (+1) |
| `POST /projects/:id/view` | 120/10dk | 60 sn | Sayaç tek yönlü; kısa pencere sayfa yenilemeyi tolere eder |
| `POST /projects/:id/like` | 20/saat | — | Toggle (±1); dedupe geri almayı bozar |
| `POST /resources/:id/view` | 120/10dk | 60 sn | Tek yönlü |
| `POST /resources/:id/upvote` | 30/saat | — | Toggle |
| `POST /resources/:id/click` | 60/saat | — | Meşru tekrar tıklamalar olabilir |

Dedupe state'i in-memory Map (tek instance Render); restart'ta sıfırlanır — kişisel
portfolyo ölçeğinde kabul edildi, davranışsal engelleme amacına yeterli.

**Etki:** Frontend'in optimistic like akışı (`useLikeBlog`) değişmedi; 429 yanıtları
optimistic update'in geri alınmasına yol açar. Turnstile'lı formda kullanıcıya anlaşılır
Türkçe mesaj döner.

## E. Ayrıca (aynı oturumda tespit edilen yan bulgu)

`GET /api/admin/dashboard` aktivite listesinde `.lean()` dokümanlarından `blog.id`
okunuyordu → `id` her zaman `undefined` → React duplicate key uyarısı
(`blog-undefined`). [admin-dashboard.routes.js](../../backend/src/app/http/routes/admin-dashboard.routes.js)
artık `_id`'den string üretir (`docId`) — dashboard "Son İşlemler" key hatası giderildi.
