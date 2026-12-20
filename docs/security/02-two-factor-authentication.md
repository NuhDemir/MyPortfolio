# 02 — İki Adımlı Doğrulama (TOTP / RFC 6238)

> Değişiklik tarihi: 2026-12-20 · İlgili dosyalar: `auth/infrastructure/security/{TotpService,SecretBox}.js`, `AuthService.js`, `AdminSecurityPage.jsx`

## Neden eklendi?

Tek yönetici hesabının ele geçirilmesi tüm portfolyo + analitik + yorum moderasyonu
verisini açığa çıkarıyor. Şifre tek faktör; sızıntı/phishing/keylogger senaryolarında
hesap düşer. TOTP (Time-based One-Time Password, RFC 6238) ikinci faktör olarak
Google Authenticator / 1Password / Aegis vb. standart authenticator'larla çalışır.

## Bağımlılık notu (bilinçli karar)

`otplib` paketi **kurulmadı** — auto mode üçüncü parti paket kurulumunu onaysız
engelledi ve bağımlılık eklemek yerine daha güvenli yol seçildi: TOTP, Node
`crypto` ile sıfırdan, RFC 6238/4226'ya birebir uyumlu yazıldı
([TotpService.js](../../backend/src/modules/auth/infrastructure/security/TotpService.js)):
base32 çözümleme, HMAC-SHA1 counter imzası, dynamic truncation, ±1 adım toleranslı,
timing-safe karşılaştırmalı doğrulama.

**Doğruluk kanıtı:** `tests/unit/modules/auth/TotpService.test.js` RFC 6238'ün resmi
test vektörlerini (T=59 → `94287082`, T=1111111109 → `07081804`, T=1234567890 →
`89005924`) ve SecretBox kurcalama dayanıklılığını içerir.

## Akış

### Kurulum (admin panel → Güvenlik sayfası → `/admin/security`)

1. **`POST /auth/2fa/setup`** (🔒): 20 baytlık (160 bit) rastgele base32 secret üretilir,
   **şifrelenmiş** olarak `twoFactor.pendingSecret` alanında saklanır (henüz etkin değil).
   Yanıt: `{secret, otpauthUrl}` — sayfa ikisini de kopyalanabilir gösterir.
   *(QR PNG yerine manuel girişe izin verilir; QR için `qrcode` paketi ileride
   onaylanabilir.)*
2. Kullanıcı authenticator'a secret'i girer.
3. **`POST /auth/2fa/enable`** (🔒, `code`): kod doğrulanırsa 2FA etkinleşir ve
   **5 tek kullanımlık yedek kod** üretilir → düz metin bir kez gösterilir, DB'de
   bcrypt hash olarak tutulur (`twoFactor.recoveryCodes`).

### Kapatma

**`POST /auth/2fa/disable`** (🔒, güncel `code`) — kod doğrulanınca secret ve yedek
kodlar silinir. (Kod kaybedildiyse: yedek kodla login ol → kapat/yeniden kur;
yedek kodlar da bittiyse DB'den `twoFactor` alanı elle sıfırlanır — tek admin için
kabul edilebilir acil yol.)

### Login (2FA açıkken)

1. `POST /auth/login` → şifre doğruysa **oturum kurulmaz**; `{twoFactorRequired: true, preToken}` döner
   (preToken 5 dakikalık, oturum bilgisi taşımaz).
2. `POST /auth/login/2fa` → `code`: TOTP doğrulanır; olmazsa yedek kod eşleşirse
   **tüketilir** ve login tamamlanır (oturum + çerez). 10 deneme/10dk IP limiti.

## Secret'in şifrelenmesi

2FA secret'ı DB'de düz metin durmaz — [SecretBox.js](../../backend/src/modules/auth/infrastructure/security/SecretBox.js)
AES-256-GCM ile şifreler; anahtar `JWT_SECRET`'ten scrypt ile türetilir (ayrı env
gerekmez). Format: `iv.tag.ciphertext` (base64). Kurcalanmış payload → `null` →
doğrulama reddi.

## Neyi etkiliyor?

- `users` koleksiyonuna `twoFactor: {enabled, secret, pendingSecret, recoveryCodes}` alt
  dokümanı eklendi (mevcut dokümanlarda default `enabled:false` — davranış değişmez
  ta ki admin panele gidip açana kadar).
- Login UX: 2FA açıkken ikinci adım görünür; kapalıyken hiçbir fark yok.
- User entity + repo'ya (`updateTwoFactor`, `findById` ile twoFactor okuma) alanlar
  eklendi; `protect` cache'ine `twoFactorEnabled` bayrağı eklendi (yalnız bilgi).
