# 01 — HttpOnly Cookie Oturum Mimarisi (Refresh, Revocation, Oturum Yönetimi)

> Değişiklik tarihi: 2026-12-20 · İlgili modül: `backend/src/modules/auth/*`, `frontend/src/core/*`

## Neden değişti?

**Önceki durum:** Login, `{token}` döndürüyor; frontend bu token'ı `localStorage`'a
(`userInfo` anahtarı) yazıyor ve her istekte `Authorization: Bearer` header'ı ile
taşıyordu. Token ömrü prod'da 24 saatti ve:

1. **XSS riski:** Sayfaya sızan herhangi bir script `localStorage.getItem("userInfo")`
   ile token'ı okuyup kendi sunucusuna gönderebilirdi. HttpOnly cookie'ler JS'ten
   okunamaz — bu saldırı sınıfını kapatmak mimarinin ana gerekçesidir.
2. **İptal edilemezlik:** Token bir kez çalındığında 24 saat boyunca iptal etmenin
   yolu yoktu (`/logout` ucu bile yoktu; "çıkış" yalnızca localStorage silmeydi).
3. **Görünürlük yok:** Hangi cihazlarda açık oturum olduğu bilinmiyordu; "tüm
   cihazlardan çık" mümkün değildi.

## Ne yapıldı?

### 1. Token çifti ve tipleri

`JwtTokenService` ([JwtTokenService.js](../../backend/src/modules/auth/infrastructure/security/JwtTokenService.js)) artık üç tip token üretir:

| Tip | Ömür | Payload | Kullanım |
|---|---|---|---|
| `access` | `JWT_EXPIRES_IN` (default artık **2h**, eski default 1h; prod env'ı 24h'ten düşürülmeli → [05](05-deployment-migration.md)) | `{id, v, sid, typ}` | Tüm API çağrıları (`protect`) |
| `refresh` | `JWT_REFRESH_EXPIRES_IN` (default 30d) | `{id, v, jti=<oturum>, typ}` | Yalnızca `POST /auth/refresh` |
| `pre2fa` | 5 dk | `{id, typ}` | 2FA açıkken login'in ilk adımı (gövdede döner) |

- **`v`** = kullanıcının `tokenVersion`'ı. `logout-all` ve gelecekteki şifre/rol
  değişimleri bu sayıyı artırır → **tüm eski token'lar anında geçersiz**.
- **`sid`** = oturum kaydının `jti`'si. Oturum silinince (tek cihaz logout, admin
  revoke) token anında geçersiz.

### 2. HttpOnly cookie taşımacılığı

- Login/2FA/register/refresh yanıtları token'ı **gövdede değil çerezde** set eder
  ([authCookies.js](../../backend/src/modules/auth/interfaces/http/authCookies.js)
  → `portfolio_access`, `portfolio_refresh`).
- Çerez bayrakları: `HttpOnly` + `Secure` (prod) + `SameSite=None` (prod — Netlify ⇄
  Render cross-site) / `SameSite=Lax` (dev — localhost aynı site).
- **Path kapsamı:** access çerezi `path: "/api"` (tüm API uçları okumalı — dar
  path'e indirirsen login sonrası her admin çağrısı 401 döner); refresh çerezi
  `path: "/api/auth"` (yalnız `/auth/refresh` okur, gereksiz ağ trafiğini keser).
- Cookie okuma için `cookie-parser` paketi **kurulmadı**; 20 satırlık bağımlılıksız
  `parseCookies` ([cookies.js](../../backend/src/shared/interfaces/http/cookies.js))
  middleware'i `app.js`'e eklendi.

### 3. Oturum kayıtları — yeni `authsessions` koleksiyonu

[AuthSessionModel.js](../../backend/src/modules/auth/infrastructure/persistence/mongoose/AuthSessionModel.js):

```
{ userId, jti (unique), ip, userAgent, createdAt, lastSeenAt, expiresAt (TTL) }
```

- Her başarılı login bir kayıt üretir; `expiresAt` TTL indeksiyle MongoDB süresi
  dolan oturumları kendisi temizler (Atlas kotasına ek yük yok).
- `protect` her istekte `sid`'nin varlığını kontrol eder (tek küçük indeksli sorgu).
- `POST /auth/logout` → oturum silinir → **anında iptal**.
- `POST /auth/logout-all` → `tokenVersion` +1 ve tüm oturumlar silinir.

### 4. Yeni API uçları

| Uç | Açıklama |
|---|---|
| `POST /auth/login` | Yanıt: `{user}` + çerez; 2FA açıksa `{twoFactorRequired, preToken}` |
| `POST /auth/login/2fa` | `preToken` + `code` → tam oturum (10 deneme/10dk limit) |
| `POST /auth/refresh` | Refresh çerezinden yeni access token (60/saat limit) |
| `POST /auth/logout` | Aktif oturumu kapatır, çerezleri temizler |
| `POST /auth/logout-all` | Tüm cihazlardan çık (tokenVersion bump) |
| `GET /auth/me` | Aktif kullanıcı özeti |
| `GET /auth/sessions` | Cihaz/IP/tarih listesi (`current` işaretli) |
| `DELETE /auth/sessions/:jti` | Tek oturumu uzaktan kapatma |

### 5. CSRF savunması

`SameSite=None` çerezler cross-site isteklerle taşınabilir olduğundan, `app.js`'e
güvensiz metotlar (POST/PUT/PATCH/DELETE) için **Origin allowlist kontrolü** eklendi:
`Origin` başlığı var ve CORS listesinde yoksa → 403. (Curl/sunucu-sunucu istemciler
Origin göndermez, etkilenmez.) Ayrıca `app.set("trust proxy", 1)` eklendi — Render
arkasında `req.ip` gerçek istemci IP'si olur (rate limit + yorum IP kaydı + allowlist).

### 6. Opsiyonel admin IP allowlist

`ADMIN_IP_ALLOWLIST=ip1,ip2` env'i tanımlıysa `protect` bu listede olmayan IP'lere
403 döner. Boş/tanımsız → özellik kapalı (davranış değişmez).

## Frontend'de ne değişti?

| Dosya | Değişiklik | Neden |
|---|---|---|
| [authStorage.js](../../frontend/src/core/auth/authStorage.js) | Token depolanmıyor; yalnız `{_id, username, email, role, twoFactorEnabled}` oturum özeti | XSS token çalamasın; ProtectedRoute/rol özeti çalışmaya devam etsin |
| [axiosClient.js](../../frontend/src/core/http/axiosClient.js) | `withCredentials: true`; Bearer interceptor kaldırıldı; 401'de otomatik `/auth/refresh` + tek yeniden deneme | Çerez tabanlı taşıma + access token süresi dolduğunda kullanıcı fark etmeden yenileme |
| [ProtectedRoute.jsx](../../frontend/src/core/routing/ProtectedRoute.jsx) | `user?.token` yerine `user?._id && role` kontrolü | Token localStorage'da yok artık; gerçek doğrulama backend'de |
| [authService.js](../../frontend/src/features/admin/services/authService.js) | login/2fa/logout/logoutAll/sessions/2FA uçları | Yeni API sözleşmesi |
| [AdminLoginPage.jsx](../../frontend/src/features/admin/pages/AdminLoginPage.jsx) | 2FA kod adımı | 2FA açıksa ikinci adım |
| [analyticsService.js](../../frontend/src/features/admin/services/analyticsService.js) | Status-page URL'inden `?token=` kaldırıldı | Sekme backend alanına açılınca tarayıcı çerezi otomatik gönderir |

## Neyi etkiliyor?

- **Kırıcı değişiklik:** Login yanıtı gövdesi artık token içermiyor. Token'ı gövdeden
  okuyan üçüncü araç/script varsa cookie akışına geçmeli. (Seed script'i etkilenmez —
  doğrudan DB yazar.)
- **Eski tokenlar:** `v` claim'i olmayan eski Bearer token'lar geçiş döneminde kabul
  edilir (24 saat sonra kendiliğinden ölür); yenileri istenince çerezden gelir.
- **Performans:** `protect` başına +1 küçük sorgu (authsessions, indeksli). Yorumlanan
  etkisi düşük; Prometheus'tan `portfolio_http_request_duration_ms` ile izlenebilir.
- **Render/Netlify env:** Deploy notları → [05](05-deployment-migration.md).

## Nasıl test edilir?

- Backend: `tests/unit/modules/auth/AuthService.test.js` (login/2FA/logout-all/register
  sözleşmeleri) — `npm test`.
- Elle: login → `document.cookie`'de token görünmez, `userInfo` localStorage'da token
  içermez; `POST /auth/logout` sonrası aynı token ile `GET /auth/me` → 401.
