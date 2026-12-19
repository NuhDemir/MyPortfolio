import asyncHandler from "express-async-handler";

/**
 * Safely parses payloads from both JSON fetch and `navigator.sendBeacon()`
 * (which may arrive as text/plain JSON string).
 */
const parseBeaconBody = (body) => {
  if (!body) return {};
  if (typeof body === "string") {
    try {
      return JSON.parse(body);
    } catch {
      return {};
    }
  }
  return body;
};

export const createAnalyticsController = ({ analyticsService }) => {
  const collect = asyncHandler(async (req, res) => {
    const body = parseBeaconBody(req.body);
    const events = Array.isArray(body?.events)
      ? body.events
      : Array.isArray(body)
        ? body
        : body && Object.keys(body).length
          ? [body]
          : [];

    const result = await analyticsService.collect({ events, req });
    res.status(202).json(result);
  });

  const overview = asyncHandler(async (req, res) => {
    const days = Number(req.query.days) || 30;
    const data = await analyticsService.getOverview({ days });
    res.json(data);
  });

  return {
    collect,
    overview,
  };
};

export default createAnalyticsController;
