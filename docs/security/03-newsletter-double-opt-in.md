# 03 — Bülten Double Opt-In (KVKK/GDPR Uyumlu Abonelik)

> Değişiklik tarihi: 2026-12-20 · İlgili dosyalar: `newsletter/interfaces/http/controllers/newsletter.controller.js`, `SubscriberModel.js`, `newsletter.routes.js`, `features/newsletter/pages/NewsletterConfirmPage.jsx`

## Neden değişti?

**Önceki durum:** `POST /newsletter/subscribe` kaydı anında `pending` yazıyor ve
Brevo'nun varsa kendi DOI şablonunu tetikliyordu; ama onay sonrası DB'yi `subscribed`'a
çeviren **hiçbir uç yoktu**. Sonuç:

1. **DB gerçekliği:** "Bu e-posta gerçekten onayladı mı?" sorusu veritabanından
   cevaplanamıyordu — KVKK/GDPR'de onayın *ispatlanabilir* olması gerekir.
2. **E-posta bombalaması:** Herkes herhangi bir adresle abonelik talebi açabilir;
   doğrulama olmadan Brevo listesine ekleme (eski kodda DOI şablonu yoksa doğrudan
   `contacts` API'sine ekliyordu) üçüncü kişilerin adresine istenmeyen posta gönderirdi.
3. **Çıkış mekanizması yoktu.**

## Yeni akış

```
POST /newsletter/subscribe  (5 talep/saat/IP limiti)
  ├─ Kayıt "pending" + rastgele confirmationToken (48 saat ömür) + unsubscribeToken
  ├─ BREVO_API_KEY varsa → onay e-postası (kendi transactional şablonumuz, link:
  │    FRONTEND_URL/bulten-onay?token=... + alt bilgide çıkış linki)
  └─ BREVO_DOI_TEMPLATE_ID kuruluysa eski Brevo-managed DOI da tetiklenir (geriye uyumluluk)

POST /newsletter/confirm { token }      ← e-postadaki linkin vardığı sayfa
  ├─ Token bulunur + süresi dolmamışsa → status "subscribed", token temizlenir
  └─ Kişi ancak BUNDAN SONRA Brevo listesine eklenir (BREVO_LIST_ID varsa)

POST /newsletter/unsubscribe { token } ← e-posta alt bilgi linki (/bulten-cikis sayfası)
  └─ status "unsubscribed"
```

**Önemli davranış değişikliği:** eski kod subscribe anında `contacts` API'sine
ekliyordu (DOI şablonu yoksa); yeni kod **yalnızca onaydan sonra** ekler. Bu,
liste yönetiminde standart ve mevzuata uygun sıralamadır.

**Yeniden talep:** Aynı e-posta tekrar abone olursa (pending/unsubscribed) yeni
token üretilir — eski bağlantılar otomatik geçersizleşir. Süresi dolmuş bağlantı →
anlaşılır hata mesajı + "yeniden abone ol" yönlendirmesi.

## Neyi etkiliyor?

- `subscribers` şemasına `confirmationToken` (indexli), `confirmationExpires`,
  `unsubscribeToken` (indexli) eklendi. Eski kayıtlar token'sız kalır: yeni akışa
  ancak yeniden abone olarak girerler (bu istenen — eski "pending" kayıtlarının
  onayı zaten ispatlanamaz).
- Frontend'e iki yeni public rota: `/bulten-onay` ve `/bulten-cikis`
  ([App.jsx](../../frontend/src/app/App.jsx)) — tek bileşen
  ([NewsletterConfirmPage.jsx](../../frontend/src/features/newsletter/pages/NewsletterConfirmPage.jsx)),
  token'ı okuyup ilgili uca POST atar, sonucu editoryal bir kartta gösterir.
- Yeni env'ler (opsiyonel, tanımsızsa e-posta gitmez ama DB akışı çalışır):
  `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME`. Mevcut `BREVO_API_KEY`, `BREVO_LIST_ID`,
  `BREVO_DOI_TEMPLATE_ID`, `FRONTEND_URL` korunuyor.

## Sınırlar

- Brevo DOI şablonu kuruluysa çift e-posta riski vardır (bizimki + Brevo'nunki);
  şablonu Brevo'da kapatıp yalnız bizim transactional mailimizi kullanmak daha temiz.
- E-posta gönderimi SMTP API üzerinden; teslimat raporlama Brevo panelinde.
