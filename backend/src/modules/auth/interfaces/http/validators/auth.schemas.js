import { z } from "zod";

/** Yeni belirlenen şifreler (giriş şeması eski kısa şifreleri kabul etmeyi sürdürür). */
const newPassword = z.string().min(12, "Şifre en az 12 karakter olmalıdır.").max(72, "Şifre en fazla 72 karakter olabilir.");

export const loginSchema = z
  .object({
    identity: z.string().optional(),
    username: z.string().min(3, "Kullanıcı adı en az 3 karakter olmalıdır.").optional(),
    email: z.string().email("Geçerli bir email adresi giriniz.").optional(),
    password: z.string().min(6, "Şifre en az 6 karakter olmalıdır."),
  })
  .refine((data) => data.identity || data.username || data.email, {
    message: "Kullanıcı adı veya email belirtilmelidir.",
    path: ["identity"],
  });

export const registerSchema = z.object({
  username: z.string().min(3, "Kullanıcı adı en az 3 karakter olmalıdır."),
  email: z.string().email("Geçerli bir email adresi giriniz."),
  password: newPassword,
  // ADMIN_INVITE_TOKEN ile kayıt açıldığında zorunlu; şema seviyesinde opsiyonel
  // (zorunluluk env yapılandırmasına bağlı olduğundan route gate'de kontrol edilir)
  inviteToken: z.string().optional(),
});

export const twoFactorSchema = z.object({
  preToken: z.string().min(1, "Doğrulama token'ı gereklidir."),
  code: z.string().min(4, "Doğrulama kodu gereklidir."),
});

export const codeSchema = z.object({ code: z.string().min(4, "Doğrulama kodu gereklidir.").max(40) });
export const passwordSchema = z.object({ currentPassword: z.string().min(1).max(200), newPassword });
export const sudoSchema = z.object({ password: z.string().max(200).optional(), code: z.string().max(40).optional() });

export default {
  loginSchema,
  registerSchema,
};
