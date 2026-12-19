import statusMonitorFactory from "express-status-monitor";
import logger from "../logging/logger.js";

let monitorInstance = null;

/**
 * Configures express-status-monitor with `path: ""` so it does NOT mount an
 * unprotected public route. Its `pageRoute` is instead mounted behind admin auth.
 */
export const getStatusMonitor = () => {
  if (monitorInstance) return monitorInstance;

  try {
    monitorInstance = statusMonitorFactory({
      title: "Portfolio API — Canlı Sunucu Durumu",
      path: "",
      spans: [
        { interval: 1, retention: 60 },
        { interval: 5, retention: 60 },
        { interval: 15, retention: 60 },
      ],
      chartVisibility: {
        cpu: true,
        mem: true,
        load: true,
        eventLoop: true,
        heap: true,
        responseTime: true,
        rps: true,
        statusCodes: true,
      },
      ignoreStartsWith: "/api/analytics/admin/status-page",
    });
  } catch (err) {
    logger.warn("express-status-monitor initialization fallback", {
      error: err.message,
    });
    monitorInstance = {
      middleware: (_req, _res, next) => next(),
      pageRoute: (_req, res) =>
        res.status(503).json({ message: "Status monitor devre dışı." }),
    };
  }

  return monitorInstance;
};

export default getStatusMonitor;
