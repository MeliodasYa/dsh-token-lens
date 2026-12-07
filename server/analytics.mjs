/**
 * Aggregation, Prefix Cache hit-rate, daily histogram, context fill %, and CSV/JSON export.
 */
import { estimateUsageCost } from "./pricing.mjs";

export function formatDayKey(ts) {
  const d = new Date(ts || Date.now());
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function buildAnalytics({ sessions, toolBloat = [], liveCalls = [], config = {}, days = 30 }) {
  const cutoff = days === "all" ? 0 : Date.now() - Number(days || 30) * 86400000;
  const pricingOverrides = config.pricing || {};
  const filtered = sessions.filter((s) => (s.updatedAt || s.createdAt || 0) >= cutoff);

  let uncachedInput = 0;
  let cacheRead = 0;
  let cacheWrite = 0;
  let output = 0;
  let totalCostUsd = 0;
  let savedCostUsd = 0;
  const dailyMap = new Map();

  const enrichedSessions = filtered.map((s) => {
    const t = s.totals || { uncachedInput: 0, cacheRead: 0, cacheWrite: 0, output: 0 };
    const totalInput = t.uncachedInput + t.cacheRead;
    const hitRate = totalInput > 0 ? (t.cacheRead / totalInput) * 100 : 0;
    const est = estimateUsageCost({
      uncachedInput: t.uncachedInput,
      cacheRead: t.cacheRead,
      output: t.output,
      model: s.model,
      pricingOverrides,
    });

    const lastStepTokens = s.lastStep
      ? s.lastStep.uncachedInput + s.lastStep.cacheRead + s.lastStep.output
      : s.lastContextTokens || 0;
    const contextFillPct = est.contextWindow > 0 ? Math.min(100, (lastStepTokens / est.contextWindow) * 100) : 0;

    uncachedInput += t.uncachedInput;
    cacheRead += t.cacheRead;
    cacheWrite += t.cacheWrite;
    output += t.output;
    totalCostUsd += est.totalCost;
    savedCostUsd += est.savedCost;

    const day = formatDayKey(s.updatedAt || s.createdAt);
    const prevDay = dailyMap.get(day) || { day, uncachedInput: 0, cacheRead: 0, output: 0, costUsd: 0 };
    prevDay.uncachedInput += t.uncachedInput;
    prevDay.cacheRead += t.cacheRead;
    prevDay.output += t.output;
    prevDay.costUsd += est.totalCost;
    dailyMap.set(day, prevDay);

    return {
      id: s.id,
      title: s.title,
      model: s.model,
      provider: s.provider || "deepseek",
      updatedAt: s.updatedAt,
      totals: t,
      totalTokens: t.uncachedInput + t.cacheRead + t.output,
      cacheHitPct: Number(hitRate.toFixed(1)),
      contextFillPct: Number(contextFillPct.toFixed(1)),
      lastStepTokens,
      contextWindow: est.contextWindow,
      estimatedCostUsd: Number(est.totalCost.toFixed(4)),
      estimatedSavedUsd: Number(est.savedCost.toFixed(4)),
      turnsCount: s.turns?.length || 0,
    };
  });

  const totalInput = uncachedInput + cacheRead;
  const globalHitPct = totalInput > 0 ? (cacheRead / totalInput) * 100 : 0;
  const daily = Array.from(dailyMap.values()).sort((a, b) => a.day.localeCompare(b.day)).slice(-14);

  const avgLatencyMs = liveCalls.length > 0
    ? Math.round(liveCalls.reduce((sum, c) => sum + (c.latencyMs || 0), 0) / liveCalls.length)
    : 0;

  const todayKey = formatDayKey(Date.now());
  const todayCostUsd = dailyMap.get(todayKey)?.costUsd || 0;
  const dailyBudgetUsd = Number(config.dailyBudgetUsd || 0);

  return {
    summary: {
      sessionCount: enrichedSessions.length,
      uncachedInput,
      cacheRead,
      cacheWrite,
      output,
      totalTokens: uncachedInput + cacheRead + output,
      cacheHitPct: Number(globalHitPct.toFixed(1)),
      estimatedCostUsd: Number(totalCostUsd.toFixed(4)),
      estimatedSavedUsd: Number(savedCostUsd.toFixed(4)),
      avgLatencyMs,
      todayCostUsd: Number(todayCostUsd.toFixed(4)),
      dailyBudgetUsd,
      budgetExceeded: dailyBudgetUsd > 0 && todayCostUsd >= dailyBudgetUsd,
    },
    daily,
    sessions: enrichedSessions.slice(0, 60),
    toolBloat,
    latestSession: enrichedSessions[0] || null,
  };
}

export function exportSessionsCsv(sessions) {
  const header = "id,title,model,updatedAt,uncachedInput,cacheRead,output,cacheHitPct,estimatedCostUsd,estimatedSavedUsd";
  const rows = sessions.map((s) => [
    JSON.stringify(s.id),
    JSON.stringify(s.title),
    JSON.stringify(s.model),
    new Date(s.updatedAt || Date.now()).toISOString(),
    s.totals.uncachedInput,
    s.totals.cacheRead,
    s.totals.output,
    s.cacheHitPct,
    s.estimatedCostUsd,
    s.estimatedSavedUsd,
  ].join(","));
  return [header, ...rows].join("\n");
}
