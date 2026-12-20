# 05 — Deployment & Migration Rehberi

> 2026-12-20 güvenlik paketlerinin canlıya alınması için adım adım rehber.

## 0. Ön koşullar (kod zaten hazır)

- Backend: 61/61 test geçiyor (`npm test`), tüm dosyalar syntax-temiz.
- Frontend: production build geçiyor (`npm run build`).
- Yeni npm bağımlılığı **yok** (cookie-parser/otplib/qrcode elle implement edildi —
  bakınız [README](README.md) "Bilinen kalan sınırlar").

## 1. Deploy sırası

**Backend önce** (frontend eski davranışla backend'e bağlı):

1. **Render env güncellemeleri** (deploy ile birlikte):
   - `JWT_EXPIRES_IN`: `24h` → **`2h`** önerilir (refresh akışı var; access token
     kısa ömürlü olmalı). Zorunlu değil — eski değerle de çalışır, güvenlik kazancı azalır.
   - `JWT_REFRESH_SECRET`: zaten tanımlı; artık gerçekten kullanılıyor (refresh token imzası).
   - `JWT_REFRESH_EXPIRES_IN` (default `30d`) ve `JWT_REFRESH_EXPIRES_IN_DAYS` (default 30):
     oturum ömrü + `authsessions` TTL.
   - **Asla tanımlama** (register kapalı kalsın): `ALLOW_ADMIN_REGISTER`, `ADMIN_INVITE_TOKEN`.
   - Opsiyonel: `ADMIN_IP_ALLOWLIST=evIp,officeIp` (tanımsız = kapalı).
   - Opsiyonel: `TURNSTILE_SECRET_KEY` + Netlify env `VITE_TURNSTILE_SITE_KEY`
     (ikisi birlikte tanımlanmalı; tek başına biri anlamsız).
   - Bülten: `BREVO_SENDER_EMAIL` (Brevo'da doğrulanmış gönderici), `BREVO_SENDER_NAME`.
2. Render deploy → `/api/health` 200 döndürmeli.
3. **Mevcut admin oturumları:** eski Bearer token'lar (v-claim'siz) geçiş döneminde
   kabul edilir ve `JWT_EXPIRES_IN` süresince yaşar. Kullanıcılar yeniden login
   yaptıkça cookie akışına geçerler.
4. **Netlify deploy** (frontend). Netlify env eklemesi: yalnız Turnstile açılıyorsa
   `VITE_TURNSTILE_SITE_KEY`.

## 2. Doğrulama (canlıda, deploy sonrası)

```bash
# Register kapalı mı?
curl -s -X POST https://nuhdemirdev.onrender.com/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"attacker","email":"a@b.com","password":"secret123"}'
# → 403 "Yönetici kaydı şu anda devre dışı."

# Login → çerez set ediliyor mu, gövdede token yok mu?
curl -si -X POST https://nuhdemirdev.onrender.com/api/auth/login \
  -H "Content-Type: application/json" \
  -H "Origin: https://nuhdemir.dev" \
  -d '{"identity":"<admin>","password":"<şifre>"}'
# → Set-Cookie: portfolio_access=...; HttpOnly; Secure; SameSite=None
#   Gövde: {"user":{...}} — token YOK
```

Panelde (`/admin/security`):

- Oturumlar listesi görünüyor; "Bu cihaz" işaretli.
- 2FA kurulumu: secret elle authenticator'a girilir → kod doğrulanır → yedek kodlar
  gösterilir → çıkıp tekrar login → kod adımı istenir.
- "Tüm Cihazlardan Çık" → tüm sekmelerde 401/login.

## 3. Kırıcı değişiklikler (dikkat)

| Değişiklik | Etkilenen |
|---|---|
| Login yanıtı gövdesi token içermez | Token'ı gövdeden okuyan harici script'ler (repo içinde yok) |
| Newsletter subscribe artık Brevo listesine **onaydan sonra** ekler | Eski akışta anında listeye ekleniyordu — listede onaysız kişi birikmesi durur |
| `/auth/register` default 403 | Yeni admin açmak için env ile geçici açma veya `npm run seed:admin` |
| Auth cookie path kapsamı | ACCESS çerezi `path=/api` (tüm API uçları okur); REFRESH çerezi `path=/api/auth` (yalnız `/auth/refresh`). Bearer yolu da açık kalır |

## 4. Geri alma planı

Her değişiklik geri alınabilir:

- **Cookie → Bearer geri dönüşü:** `protect` hâlâ Bearer header'ı da kabul eder
  (geçiş dönemi uyumluluğu). Tek `git revert` yeterli; DB şema değişiklikleri geri
  uyumludur (yeni alanların hepsi default'lu).
- **`authsessions` koleksiyonu:** kullanılmazsa TTL kendini temizler; elle
  `db.authsessions.drop()` opsionel.
- **`twoFactor` alanı:** default kapalı; hiçbir kullanıcı etkilenmez.

## 5. Render.yaml notu

`render.yaml` env listesine şunlar eklenmeli: `JWT_REFRESH_EXPIRES_IN=30d`,
`JWT_REFRESH_EXPIRES_IN_DAYS=30`; opsiyonel olarak `ADMIN_IP_ALLOWLIST`,
`TURNSTILE_SECRET_KEY`, `BREVO_SENDER_EMAIL`. (`ALLOW_ADMIN_REGISTER` /
`ADMIN_INVITE_TOKEN` bilinçli olarak tanımlanmamalı.)

## 6. Bilinen açık kalemler (güncellenmiş durum)

Kapandı: refresh/revocation, HttpOnly cookie, 2FA (TOTP), oturum yönetimi, IP
allowlist (opsiyonel), bülten DOI + unsubscribe, Turnstile (opsiyonel), yorum
mass-assignment, register kapısı, engagement guard'lar.

Açık/kasıtlı ertelenen: QR görseli (`qrcode` paketi onayı bekliyor), WebAuthn
passkey, geo-IP kısıtlama (Cloudflare Access katmanı önerilir), refresh token
rotation (sliding yerine), şifre değiştirme ucu (eklenince `flushUserCache` +
`tokenVersion` bump çağrılmalı — altyapı hazır).
