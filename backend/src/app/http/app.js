import crypto from "node:crypto";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "../../shared/interfaces/http/rateLimiter.js";
import {
  errorMiddleware,
  notFoundMiddleware,
} from "../../shared/interfaces/http/middleware/error.middleware.js";
import { parseCookies } from "../../shared/interfaces/http/cookies.js";
import { initSentry } from "../../shared/infrastructure/observability/sentry.js";
import { httpMetricsMiddleware } from "../../shared/infrastructure/observability/metrics.js";
import { trackActiveRequest } from "../../modules/ops/services/observability.service.js";
import { refreshSettings } from "../../modules/ops/services/settings.service.js";
import { registerRoutes } from "./routes.js";

const DEFAULT_ALLOWED_ORIGINS = [
  "http://localhost:5173",
  "http://localhost:3000",
  "https://nuhdemir.me",
  "https://www.nuhdemir.me",
  "https://nuhdemir.netlify.app",
  "https://nuhdemirdev.onrender.com",
];

const resolveAllowedOrigins = () => {
  const rawOrigins = process.env.CORS_ALLOWED_ORIGINS;
  if (!rawOrigins) {
    return DEFAULT_ALLOWED_ORIGINS;
  }

  return Array.from(new Set([
    ...DEFAULT_ALLOWED_ORIGINS,
    ...rawOrigins.split(",").map((origin) => origin.trim()).filter(Boolean)
  ]));
};

export const createHttpApp = ({
  allowedOrigins = resolveAllowedOrigins(),
} = {}) => {
  initSentry();
  const app = express();

  // Render/Netlify arkasında gerçek istemci IP'si req.ip'ye insin
  // (rate limit'ler, yorum IP kaydı ve ADMIN_IP_ALLOWLIST bunu kullanır)
  app.set("trust proxy", 1);

  // Yanıt, log ve istemci hatası aynı kimlikle izlenir
  app.use((req, res, next) => {
    const incoming = req.get("x-request-id");
    req.id = /^[\w-]{8,64}$/.test(incoming ?? "") ? incoming : crypto.randomUUID();
    res.set("X-Request-Id", req.id);
    next();
  });
  app.use(trackActiveRequest);
  app.use(httpMetricsMiddleware);

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(new Error("Origin not allowed by CORS"));
        }
      },
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization", "If-Match", "Idempotency-Key", "X-Request-Id", "Prefer"],
      exposedHeaders: ["X-Request-Id", "X-Export-Rows", "Idempotency-Replayed", "Content-Disposition"],
      credentials: true,
      // Cache preflight responses for 24h so browsers stop re-sending an
      // OPTIONS request before every single API call (was visible as
      // duplicate OPTIONS counts per route in Prometheus metrics).
      maxAge: 86400,
    })
  );

  // API başka origin'den (nuhdemir.me) okunur; varsayılan "same-origin" CORP yanıtı engelliyordu
  const crossOriginResourcePolicy = { policy: "cross-origin" };
  const apiHelmet = helmet({
    crossOriginResourcePolicy,
    contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
  });
  const pageHelmet = helmet({ crossOriginResourcePolicy, contentSecurityPolicy: false });
  app.use((req, res, next) => (/\/ops\/docs(\/|$)/.test(req.path) ? pageHelmet : apiHelmet)(req, res, next));

  app.use(
    rateLimit({ name: "global",
      windowMs: 15 * 60 * 1000,
      max: 1000,
      standardHeaders: true,
      legacyHeaders: false,
      skip: (req) => /\/health(\/|$)/.test(req.path),
    })
  );

  // Uç bazlı gövde sınırı: public 16–64 KB, yalnız yönetim içe aktarma/düzenleme geniş
  const jsonSmall = express.json({ limit: "32kb" });
  const jsonEditor = express.json({ limit: "2mb" });
  const jsonImport = express.json({ limit: "12mb" });
  const EDITOR_PATHS = /^\/api\/(v1\/)?(blog|projects|resources|about|ops)(\/|$)/;
  app.use((req, res, next) => {
    if (/\/admin\/import$|\/ops\/backup\/restore$/.test(req.path)) return jsonImport(req, res, next);
    // Büyük gövde yalnız oturum/anahtar taşıyan isteklere açılır
    const hasCredential = /portfolio_access=/.test(req.headers.cookie ?? "") || req.headers.authorization || req.headers["x-api-key"];
    return (hasCredential && EDITOR_PATHS.test(req.path) ? jsonEditor : jsonSmall)(req, res, next);
  });
  app.use(express.urlencoded({ extended: false, limit: "16kb" }));

  // Auth çerezlerini ayrıştır (cookie-parser bağımlılığı yerine minimal yardımcı)
  app.use((req, _res, next) => {
    req.cookies = parseCookies(req.headers.cookie);
    next();
  });

  // CSRF savunması: HttpOnly + SameSite=None çerezler cross-site form POST'larıyla
  // gönderilebilir; tarayıcı kaynaklı güvensiz metotlarda Origin allowlist dışındaysa reddet.
  // (Origin başlığı olmayan istemciler — curl, sunucu-sunucu — etkilenmez.)
  const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
  app.use((req, res, next) => {
    if (UNSAFE_METHODS.has(req.method) && req.headers.origin && !allowedOrigins.includes(req.headers.origin)) {
      return res.status(403).json({
        success: false,
        message: "Origin not allowed.",
      });
    }
    return next();
  });

  // Varsayılan: saklama yok. Herkese açık okumalar publicCache ile bunu gevşetir.
  app.use("/api", (_req, res, next) => {
    res.set("Cache-Control", "no-store");
    refreshSettings().catch(() => {});
    next();
  });

  // Sürümleme: /api/v1/* kalıcı sözleşme, /api/* aynı uçların takma adı
  app.use((req, _res, next) => {
    if (req.url.startsWith("/api/v1/")) req.url = `/api/${req.url.slice(8)}`;
    next();
  });

  // Ignore favicon requests
  app.get("/favicon.ico", (req, res) => res.status(204).end());

  registerRoutes(app);

  app.get("/", (_req, res) => {
    res.json({ message: "Portfolio API", status: "running", version: "v1", health: "/api/health" });
  });

  app.use(notFoundMiddleware);
  app.use(errorMiddleware);

  return app;
};

export default createHttpApp;
