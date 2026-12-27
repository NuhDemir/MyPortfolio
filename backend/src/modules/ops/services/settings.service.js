import { z } from "zod";
import { HttpError } from "../../../shared/errors/HttpError.js";
import { RuntimeSettingModel } from "../models/index.js";

/** Redeploy gerektirmeyen ayarlar + özellik bayrakları. `public` olanlar siteye açılır. */
const hosts = z.array(z.string().trim().toLowerCase().min(3).max(120)).max(200);
const envNumber = (name, fallback) => Number(process.env[name]) || fallback;

export const SETTING_DEFS = {
  maintenanceMode: { group: "flag", public: true, label: "Bakım modu", schema: z.boolean(), fallback: false },
  scenes3dEnabled: { group: "flag", public: true, label: "3D sahneler", schema: z.boolean(), fallback: true },
  commentsEnabled: { group: "flag", public: true, label: "Yorum alımı", schema: z.boolean(), fallback: true },
  newsletterEnabled: { group: "flag", public: true, label: "Bülten kaydı", schema: z.boolean(), fallback: true },
  contactEnabled: { group: "flag", public: true, label: "İletişim formu", schema: z.boolean(), fallback: true },
  roleModalEnabled: { group: "flag", public: true, label: "Rol seçim modalı", schema: z.boolean(), fallback: true },
  demoAdminEnabled: { group: "flag", public: true, label: "Demo admin (salt okunur)", schema: z.boolean(), fallback: false },
  analyticsRetentionDays: { group: "analytics", label: "Ham olay saklama (gün)", schema: z.number().int().min(7).max(180), fallback: () => envNumber("ANALYTICS_RETENTION_DAYS", 90) },
  analyticsCacheTtlSec: { group: "analytics", label: "Analitik cache (sn)", schema: z.number().int().min(5).max(3600), fallback: () => envNumber("ANALYTICS_CACHE_TTL_SEC", 60) },
  referrerBlocklist: { group: "analytics", label: "Engelli referrer alan adları", schema: hosts, fallback: () => [] },
  excludedIpHashes: { group: "internal", label: "İstatistik dışı IP özetleri", schema: z.array(z.string().regex(/^[a-f0-9]{32}$/)).max(20), fallback: () => [] },
  slowQueryMs: { group: "ops", label: "Yavaş sorgu eşiği (ms)", schema: z.number().int().min(20).max(10_000), fallback: 150 },
  eventLoopSpikeMs: { group: "ops", label: "Event-loop spike eşiği (ms)", schema: z.number().int().min(30).max(5000), fallback: 100 },
  alertErrorRatePct: { group: "alert", label: "5xx oranı alarmı (%)", schema: z.number().min(0.1).max(100), fallback: 2 },
  alertEventLoopP99Ms: { group: "alert", label: "Event-loop p99 alarmı (ms)", schema: z.number().min(20).max(5000), fallback: 100 },
  alertRssMb: { group: "alert", label: "Bellek alarmı (MB)", schema: z.number().min(100).max(16_000), fallback: 450 },
};

const fallbackOf = (def) => (typeof def.fallback === "function" ? def.fallback() : def.fallback);
const REFRESH_MS = 30_000;
let overrides = {};
let loadedAt = 0;

export const refreshSettings = async (force = false) => {
  if (!force && Date.now() - loadedAt < REFRESH_MS) return;
  loadedAt = Date.now();
  const rows = await RuntimeSettingModel.find().lean();
  overrides = Object.fromEntries(rows.filter((row) => SETTING_DEFS[row.key]).map((row) => [row.key, row.value]));
};

/** Senkron okuma (sıcak yollar için); arka planda 30 sn'de bir tazelenir. */
export const getSetting = (key) => overrides[key] ?? fallbackOf(SETTING_DEFS[key]);

export const getPublicFlags = () =>
  Object.fromEntries(Object.entries(SETTING_DEFS).filter(([, def]) => def.public).map(([key]) => [key, getSetting(key)]));

export const listSettings = () =>
  Object.entries(SETTING_DEFS).map(([key, def]) => ({
    key,
    label: def.label,
    group: def.group,
    public: Boolean(def.public),
    value: getSetting(key),
    defaultValue: fallbackOf(def),
    overridden: key in overrides,
  }));

export const updateSetting = async (key, value, updatedBy = "") => {
  const def = SETTING_DEFS[key];
  if (!def) throw new HttpError(404, "Bilinmeyen ayar.");
  if (value === null) {
    await RuntimeSettingModel.deleteOne({ key });
  } else {
    const parsed = def.schema.safeParse(value);
    if (!parsed.success) throw new HttpError(400, `Geçersiz değer: ${parsed.error.issues[0].message}`);
    await RuntimeSettingModel.updateOne({ key }, { $set: { value: parsed.data, updatedBy } }, { upsert: true });
  }
  await refreshSettings(true);
  return listSettings().find((item) => item.key === key);
};
