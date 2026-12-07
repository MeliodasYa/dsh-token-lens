/**
 * HTTP API service for dsh-token-lens.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { readJsonBody, sendJson, sendText } from "./auth.mjs";
import { createCollector, normalizeUsageBuckets } from "./collector.mjs";
import { buildAnalytics, exportSessionsCsv } from "./analytics.mjs";
import { DEFAULT_PRICING } from "./pricing.mjs";

export function resolveDshHome() {
  return process.env.DSH_HOME || path.join(os.homedir(), ".dsh");
}

export function resolveDataDir(customDir) {
  if (customDir) return customDir;
  return path.join(resolveDshHome(), "dsh-token-lens");
}

export function createTokenLensService({ dataDir, dshHome } = {}) {
  const home = dshHome || resolveDshHome();
  const dir = resolveDataDir(dataDir);
  fs.mkdirSync(dir, { recursive: true });
  const configPath = path.join(dir, "config.json");
  const collector = createCollector({ dshHome: home, dataDir: dir });

  function loadConfig() {
    try {
      if (fs.existsSync(configPath)) {
        return {
          currency: "USD",
          dailyBudgetUsd: 0,
          pricing: {},
          ...JSON.parse(fs.readFileSync(configPath, "utf8")),
        };
      }
    } catch {
      /* fallback */
    }
    return { currency: "USD", dailyBudgetUsd: 0, pricing: {} };
  }

  function saveConfig(cfg) {
    fs.writeFileSync(configPath, JSON.stringify(cfg, null, 2), "utf8");
  }

  function observeTurnStopping({ agent, turn }) {
    const sid = agent?.session?.header?.id || "live";
    const usage = normalizeUsageBuckets(turn?.usage || agent?.lastUsage);
    if (!usage) return;
    collector.recordLiveCall({
      sessionId: sid,
      model: agent?.model || turn?.model || "deepseek-chat",
      usage,
      latencyMs: turn?.latencyMs || 0,
    });
  }

  function getReport(days = 30) {
    const cfg = loadConfig();
    const collected = collector.collectAll();
    const analytics = buildAnalytics({ ...collected, config: cfg, days });
    return { ok: true, config: cfg, defaultPricing: DEFAULT_PRICING, ...analytics };
  }

  async function handleHttp(req, res, { route, url, method }) {
    if (method === "GET" && (route === "/summary" || route === "/")) {
      const daysParam = url.searchParams.get("days") || "30";
      const days = daysParam === "all" ? "all" : Number(daysParam) || 30;
      sendJson(res, 200, getReport(days));
      return;
    }

    if (method === "GET" && route === "/sessions") {
      const report = getReport("all");
      sendJson(res, 200, { ok: true, sessions: report.sessions });
      return;
    }

    if (method === "GET" && route === "/session") {
      const id = url.searchParams.get("id") || "";
      const collected = collector.collectAll();
      const s = collected.sessions.find((x) => x.id === id);
      sendJson(res, s ? 200 : 404, s ? { ok: true, session: s } : { ok: false, error: "not-found" });
      return;
    }

    if (method === "GET" && route === "/config") {
      sendJson(res, 200, { ok: true, config: loadConfig(), defaultPricing: DEFAULT_PRICING });
      return;
    }

    if (method === "POST" && route === "/config") {
      const body = await readJsonBody(req);
      const cfg = loadConfig();
      if (body.currency && ["USD", "CNY"].includes(body.currency)) cfg.currency = body.currency;
      if (body.dailyBudgetUsd !== undefined) cfg.dailyBudgetUsd = Math.max(0, Number(body.dailyBudgetUsd) || 0);
      if (body.pricing && typeof body.pricing === "object") cfg.pricing = body.pricing;
      saveConfig(cfg);
      sendJson(res, 200, { ok: true, config: cfg });
      return;
    }

    if (method === "GET" && route === "/export") {
      const format = url.searchParams.get("format") || "json";
      const report = getReport("all");
      if (format === "csv") {
        sendText(res, 200, exportSessionsCsv(report.sessions), "text/csv; charset=utf-8");
        return;
      }
      sendJson(res, 200, report);
      return;
    }

    sendJson(res, 404, { ok: false, error: "not-found", route });
  }

  return {
    dataDir: dir,
    collector,
    observeTurnStopping,
    getReport,
    handleHttp,
  };
}
