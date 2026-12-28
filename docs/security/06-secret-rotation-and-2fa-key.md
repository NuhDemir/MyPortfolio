# Sızan anahtarlar ve 2FA anahtarı (28 Aralık 2026)

Bu belgede hiçbir gizli değer yazmaz.

## Ne sızmıştı
Herkese açık depo geçmişinde bulunanlar: Cloudinary API anahtarı ve gizli anahtarı, eski bir MongoDB Atlas kullanıcı parolası, panel yönetici parolaları.
Dosyaların güncel hallerinde yoklar. Geçmişten silinmiş olsalar bile **sızmış sayılırlar ve yenilenmeleri gerekir**.

## Yenileme sırası
1. Panel yönetici parolasını değiştirin, ardından tüm oturumları kapatın (`/admin/security`).
2. Cloudinary'de yeni API anahtarı üretin, Render'a ve `backend/.env` dosyasına yazın, sonra eskisini silin.
3. Atlas'ta eski veritabanı kullanıcısını silin; kullanımdaysa parolasını değiştirip `MONGO_URI` değerini güncelleyin.

## 2FA neden doğru kodu reddediyordu
TOTP sırrı, onu kaydeden sunucunun `JWT_SECRET` değerinden türetilen anahtarla şifreleniyordu. Yerelde kurulan 2FA, başka `JWT_SECRET` kullanan Render'da çözülemiyordu.

- `TWO_FACTOR_ENCRYPTION_KEY`: yerelde ve Render'da **aynı** uzun rastgele değer olmalı.
- `TWO_FACTOR_PREVIOUS_KEYS`: eski kayıt açılabilsin diye 2FA'nın kurulduğu ortamın eski `JWT_SECRET` değeri.
- Alternatif: bir yedek kodla girip 2FA'yı yeniden kurmak.

Yedek kodlar tek kullanımlıktır; kullanım veritabanında atomik olarak işaretlenir.

## Node sürümü
Render sürümü `backend/.node-version` dosyasından okur (22). CI da aynı dosyayı kullanır. Dosya eskiden 20 yazdığı için `Map.groupBy` canlıda yoktu; yorumlar ve site haritası 500 dönüyordu.
