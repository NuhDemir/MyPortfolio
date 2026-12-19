import * as ss from "simple-statistics";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc.js";
import timezone from "dayjs/plugin/timezone.js";

dayjs.extend(utc);
dayjs.extend(timezone);

export const ANALYTICS_TZ = process.env.ANALYTICS_TIMEZONE || "Europe/Istanbul";

export const WEEKDAY_LABELS = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];

/**
 * Computes period-over-period growth delta cleanly (handles zero baselines).
 */
export const computeGrowthDelta = (current, previous, { invertTrend = false } = {}) => {
  const cur = Number(current) || 0;
  const prev = Number(previous) || 0;

  let deltaPct = 0;
  if (prev === 0 && cur > 0) deltaPct = 100;
  else if (prev === 0 && cur === 0) deltaPct = 0;
  else deltaPct = Number((((cur - prev) / prev) * 100).toFixed(1));

  let trend = "flat";
  if (deltaPct > 1) trend = "up";
  else if (deltaPct < -1) trend = "down";

  const positive = invertTrend ? trend === "down" : trend === "up";
  return {
    current: cur,
    previous: prev,
    deltaPct,
    trend,
    positive,
  };
};

/**
 * Uses simple-statistics to compute outlier-resistant dwell time metrics
 * (filtering tabs left open in background via Tukey IQR fence Q3 + 1.5*IQR).
 */
export const computeDwellStatistics = (durationMsList = []) => {
  const secs = durationMsList
    .map((ms) => Number(ms) / 1000)
    .filter((v) => Number.isFinite(v) && v > 0);

  if (!secs.length) {
    return {
      samples: 0,
      medianSec: 0,
      meanSec: 0,
      trimmedMeanSec: 0,
      p75Sec: 0,
      p95Sec: 0,
      p99Sec: 0,
      q1Sec: 0,
      q3Sec: 0,
      iqrSec: 0,
      stdDevSec: 0,
      outlierCount: 0,
      outlierThresholdSec: 0,
      maxSec: 0,
    };
  }

  const medianSec = Math.round(ss.median(secs));
  const meanSec = Math.round(ss.mean(secs));
  const q1Sec = Math.round(ss.quantile(secs, 0.25));
  const q3Sec = Math.round(ss.quantile(secs, 0.75));
  const iqrSec = Math.max(0, q3Sec - q1Sec);
  const p75Sec = q3Sec;
  const p95Sec = Math.round(ss.quantile(secs, 0.95));
  const p99Sec = Math.round(ss.quantile(secs, 0.99));
  const stdDevSec = Math.round(ss.standardDeviation(secs));
  const maxSec = Math.round(ss.max(secs));

  // Tukey upper fence (minimum 180s so normal 2-min readers aren't marked as outliers)
  const outlierThresholdSec = Math.max(180, Math.round(q3Sec + 1.5 * iqrSec));
  const clean = secs.filter((v) => v <= outlierThresholdSec);
  const outlierCount = secs.length - clean.length;
  const trimmedMeanSec = clean.length ? Math.round(ss.mean(clean)) : medianSec;

  return {
    samples: secs.length,
    medianSec,
    meanSec,
    trimmedMeanSec,
    p75Sec,
    p95Sec,
    p99Sec,
    q1Sec,
    q3Sec,
    iqrSec,
    stdDevSec,
    outlierCount,
    outlierThresholdSec,
    maxSec,
  };
};

/**
 * Fits an ordinary least squares (OLS) linear regression over daily view counts,
 * attaches `trendViews` to each day, and projects a 7-day traffic forecast.
 */
export const computeTrafficRegression = (dailySeries = []) => {
  if (dailySeries.length < 2) {
    return {
      seriesWithTrend: dailySeries.map((d) => ({ ...d, trendViews: d.views })),
      forecast: [],
      summary: {
        slopePerDay: 0,
        intercept: 0,
        rSquared: 0,
        direction: "flat",
        projected7dTotal: 0,
      },
    };
  }

  const pairs = dailySeries.map((d, idx) => [idx, Number(d.views) || 0]);
  const lr = ss.linearRegression(pairs);
  const line = ss.linearRegressionLine(lr);
  const r2Raw = ss.rSquared(pairs, line);
  const rSquared = Number.isFinite(r2Raw) ? Number(Math.max(0, Math.min(1, r2Raw)).toFixed(3)) : 0;
  const slopePerDay = Number((lr.m || 0).toFixed(2));
  const intercept = Number((lr.b || 0).toFixed(2));

  const seriesWithTrend = dailySeries.map((d, idx) => ({
    ...d,
    trendViews: Math.max(0, Math.round(line(idx))),
  }));

  const lastDate = dailySeries[dailySeries.length - 1]?.date || dayjs().tz(ANALYTICS_TZ).format("YYYY-MM-DD");
  const forecast = [];
  let projected7dTotal = 0;
  for (let step = 1; step <= 7; step += 1) {
    const idx = dailySeries.length - 1 + step;
    const predicted = Math.max(0, Math.round(line(idx)));
    projected7dTotal += predicted;
    const dateKey = dayjs.tz(`${lastDate} 12:00:00`, ANALYTICS_TZ).add(step, "day").format("YYYY-MM-DD");
    forecast.push({
      date: dateKey,
      label: dateKey.slice(5),
      predictedViews: predicted,
    });
  }

  const direction = slopePerDay > 0.15 ? "up" : slopePerDay < -0.15 ? "down" : "flat";

  return {
    seriesWithTrend,
    forecast,
    summary: {
      slopePerDay,
      intercept,
      rSquared,
      direction,
      projected7dTotal,
    },
  };
};

/**
 * Builds 24-hour intensity profile and 7x24 weekday-by-hour heatmap in Europe/Istanbul timezone.
 */
export const computeTemporalBreakdowns = (timestamps = []) => {
  const hourlyCounts = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    label: `${String(hour).padStart(2, "0")}:00`,
    views: 0,
  }));

  // Weekday index: 0 = Monday (Pzt) ... 6 = Sunday (Paz)
  const heatmap = WEEKDAY_LABELS.map((dayLabel, dayIdx) => ({
    dayIdx,
    dayLabel,
    hours: Array.from({ length: 24 }, () => 0),
    total: 0,
  }));

  for (const ts of timestamps) {
    const d = dayjs(ts).tz(ANALYTICS_TZ);
    const hour = d.hour();
    // dayjs().day() is 0=Sunday..6=Saturday -> convert to 0=Monday..6=Sunday
    const dayIdx = (d.day() + 6) % 7;
    if (hourlyCounts[hour]) hourlyCounts[hour].views += 1;
    if (heatmap[dayIdx]) {
      heatmap[dayIdx].hours[hour] += 1;
      heatmap[dayIdx].total += 1;
    }
  }

  const peakHourObj = hourlyCounts.reduce(
    (best, cur) => (cur.views > best.views ? cur : best),
    hourlyCounts[0],
  );
  const peakDayObj = heatmap.reduce(
    (best, cur) => (cur.total > best.total ? cur : best),
    heatmap[0],
  );

  return {
    timezone: ANALYTICS_TZ,
    hourlyDistribution: hourlyCounts,
    weeklyHeatmap: heatmap,
    peakHour: peakHourObj?.label || "00:00",
    peakDay: peakDayObj?.dayLabel || "Pzt",
  };
};

export default {
  ANALYTICS_TZ,
  computeGrowthDelta,
  computeDwellStatistics,
  computeTrafficRegression,
  computeTemporalBreakdowns,
};
