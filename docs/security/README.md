# Güvenlik Dokümantasyonu — 2026-12 Sertleştirme Programı

> Bu klasör, 2026-12-20 tarihli iki aşamalı güvenlik sertleştirmesinin **neden-sonuç
> dokümantasyonunu** içerir: ne değişti, neden değişti, neyi etkiliyor.
>
> Genel mimari referansı için: [../../PROJECT_DOCUMENTATION.md](../PROJECT_DOCUMENTATION.md)

## Dizin

| Doküman | Konu |
|---|---|
| [01-auth-cookie-architecture.md](01-auth-cookie-architecture.md) | HttpOnly cookie oturum mimarisi, refresh/revocation, oturum yönetimi, IP allowlist, CSRF |
| [02-two-factor-authentication.md](02-two-factor-authentication.md) | TOTP 2FA (RFC 6238), yedek kodlar, secret şifrelemesi |
| [03-newsletter-double-opt-in.md](03-newsletter-double-opt-in.md) | Bülten double opt-in (KVKK/GDPR uyumlu), onay/çıkış akışı |
| [04-anti-spam-and-engagement-guards.md](04-anti-spam-and-engagement-guards.md) | Yorum mass-assignment fix, honeypot, Turnstile, engagement guard'ları |
| [05-deployment-migration.md](05-deployment-migration.md) | Deploy sırası, env değişiklikleri, kırıcı değişiklikler, geri alma planı |

## Program özeti

**1. Aşama — hızlı kritik paket** (aynı gün): yorum mass-assignment açığı (liste dışı
bulgu), public admin register kapısı, auth cache iptal kancağı, engagement uçlarına
rate limit + dedupe. → [04](04-anti-spam-and-engagement-guards.md)

**2. Aşama — auth mimari paketi** (bu dokümantasyonun ana konusu): localStorage'daki
JWT'yi HttpOnly cookie oturumuna taşıyan, token iptalini (revocation) oturum
tabanlı hale getiren, TOTP 2FA'yı ekleyen, bülteni tam double opt-in yapan ve
opsiyonel Turnstile + IP allowlist katmanlarını getiren yeniden yapılanma.

## Aşama 2'de kapanan bulgu listesi

| Bulgu | Çözüm | Doküman |
|---|---|---|
| Refresh token + revocation yok — 24h'lik token çalınırsa iptal edilemez | Access/refresh token ayrımı + `authsessions` koleksiyonu + `tokenVersion` bump | [01](01-auth-cookie-architecture.md) |
| Token localStorage'da — XSS'te çalınabilir | HttpOnly + Secure + SameSite cookie; localStorage'da yalnız kimlik olmayan oturum özeti | [01](01-auth-cookie-architecture.md) |
| 2FA yok | RFC 6238 uyumlu TOTP + tek kullanımlık yedek kodlar | [02](02-two-factor-authentication.md) |
| Oturum yönetimi yok — hangi cihazlarda açık oturum var bilinmiyor | `/auth/sessions` ucu + admin panelde Güvenlik sayfası (cihaz/IP listesi, tek tıkla kapatma) | [01](01-auth-cookie-architecture.md) |
| Admin uçlarında IP kısıtlama yok | `ADMIN_IP_ALLOWLIST` env'i ile opsiyonel IP gate (`protect` içinde) | [01](01-auth-cookie-architecture.md) |
| Bülten double opt-in tamamlanmamış — DB doğrulanmış onayı yansıtmıyor | Token tabanlı `/newsletter/confirm` + onay e-postası + `/newsletter/unsubscribe` | [03](03-newsletter-double-opt-in.md) |
| Yorumlarda Turnstile yok | `TURNSTILE_SECRET_KEY` env'i ile opsiyonlu zorunlu doğrulama | [04](04-anti-spam-and-engagement-guards.md) |

## Bilinen kalan sınırlar (kasıtlı erteleme)

- **QR görseli:** 2FA kurulumunda otpauth URI + manuel secret gösterilir; QR PNG için
  `qrcode` paketi kurulumu ayrıca onaylanmalı (auto mode `npm install`'u engelledi;
  bağımlılık eklenmeden RFC 6238 Node `crypto` ile kendi implementasyonumuzla yazıldı).
- **WebAuthn/Passkey:** TOTP yeterli görüldü; passkey ileride eklenebilir.
- **Geo-IP kısıtlama:** IP allowlist vardır; ülke bazlı kısıtlama Cloudflare Access
  katmanıyla daha uygundur (uygulama koduna gerek yok).
- **Token rotation:** Refresh token sabit ömürlüdür (rotasyon yok); oturum `sid`
  kontrolü + `tokenVersion` iptali güvenlik hedefini karşılıyor.
- **In-memory session check yok:** her protect çağrısında tek küçük indeksli
  `authsessions` sorgusu atılır (~1 RTT). Admin trafiği düşük olduğundan kabul edildi.

- [06 — Sızan anahtarlar ve 2FA anahtarı](06-secret-rotation-and-2fa-key.md)
