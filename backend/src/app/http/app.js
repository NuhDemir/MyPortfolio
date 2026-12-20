import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import {
  errorMiddleware,
  notFoundMiddleware,
} from "../../shared/interfaces/http/middleware/error.middleware.js";
import { cacheMiddleware } from "../../shared/interfaces/http/middleware/cache.middleware.js";
import { initSentry } from "../../shared/infrastructure/observability/sentry.js";
import { httpMetricsMiddleware } from "../../shared/infrastructure/observability/metrics.js";
import { getStatusMonitor } from "../../shared/infrastructure/observability/statusMonitor.js";
import { registerRoutes } from "./routes.js";

const DEFAULT_ALLOWED_ORIGINS = [
  "http://localhost:5173",
  "http://localhost:3000",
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
  enableStatic = false, // Disable static file serving by default
} = {}) => {
  initSentry();
  const app = express();
  const statusMonitor = getStatusMonitor();

  app.use(httpMetricsMiddleware);
  app.use(statusMonitor.middleware);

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
      allowedHeaders: ["Content-Type", "Authorization"],
      credentials: true,
      // Cache preflight responses for 24h so browsers stop re-sending an
      // OPTIONS request before every single API call (was visible as
      // duplicate OPTIONS counts per route in Prometheus metrics).
      maxAge: 86400,
    })
  );

  app.use((req, res, next) => {
    if (req.path.startsWith("/api/analytics/admin/status-page")) {
      return helmet({ contentSecurityPolicy: false })(req, res, next);
    }
    return helmet()(req, res, next);
  });

  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 1000,
      standardHeaders: true,
      legacyHeaders: false,
      message: "Too many requests, please try again later.",
    })
  );

  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: false }));

  // Cache removed to ensure always fresh data
  // app.use(cacheMiddleware(300));

  // Ignore favicon requests
  app.get("/favicon.ico", (req, res) => res.status(204).end());

  registerRoutes(app);

  // Simple root endpoint for API-only mode
  app.get("/", (_req, res) => {
    res.status(200).json({
      message: "Portfolio API",
      version: "1.0.0",
      status: "running",
      endpoints: {
        health: "/api/health",
        auth: "/api/auth",
        blog: "/api/blog",
        projects: "/api/projects",
        about: "/api/about",
        admin: "/api/admin/dashboard",
      },
    });
  });

  app.use(notFoundMiddleware);
  app.use(errorMiddleware);

  return app;
};

export default createHttpApp;
