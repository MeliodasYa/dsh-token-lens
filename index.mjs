/**
 * dsh-token-lens — Host Entry (Cordis plugin).
 * Passively observes llm/stream latency & agent/turn-stopping usage without mutating prompts or breaking Prefix Cache.
 */
import { ownerAdmission, sendJson } from "./server/auth.mjs";
import { createTokenLensService } from "./server/service.mjs";

export const name = "dsh-token-lens";

const API_PREFIX = "/dsh-token-lens/api";

export function apply(ctx) {
  const service = createTokenLensService({ ctx });

  // Passively wrap llm/stream only to time latency without touching options
  ctx.on("llm/stream", async (options, next) => {
    const startedAt = Date.now();
    const res = await next();
    const elapsed = Date.now() - startedAt;
    if (res && typeof res === "object" && res.usage) {
      service.collector.recordLiveCall({
        sessionId: options?.sessionId || "live",
        model: options?.model || "deepseek-chat",
        latencyMs: elapsed,
        usage: res.usage,
      });
    }
    return res;
  });

  ctx.on("agent/turn-stopping", (payload) => {
    try {
      service.observeTurnStopping(payload || {});
    } catch {
      /* never disrupt turn lifecycle */
    }
  });

  ctx.inject?.(["connection", "webServer"], (webCtx) => {
    const registerFn = () =>
      webCtx.webServer.register({
        kind: "prefix",
        path: API_PREFIX,
        auth: "required",
        handler: async (req, res, peer) => {
          const admission = ownerAdmission(webCtx.connection, req, peer);
          if (!admission.ok) {
            sendJson(res, admission.status, { ok: false, error: "unauthorized" });
            return;
          }
          let url;
          try {
            url = new URL(req.url || "/", "http://localhost");
          } catch {
            sendJson(res, 400, { ok: false, error: "invalid-url" });
            return;
          }
          const route = url.pathname.slice(API_PREFIX.length) || "/";
          try {
            await service.handleHttp(req, res, { route, url, method: req.method || "GET" });
          } catch (error) {
            ctx.logger?.warn?.(`[dsh-token-lens] API error: ${String(error?.message || error)}`);
            sendJson(res, 500, { ok: false, error: "internal", message: String(error?.message || error) });
          }
        },
      });
    if (typeof webCtx.effect === "function") {
      webCtx.effect(registerFn, "dsh-token-lens: API routes");
    } else {
      registerFn();
    }
  });
}

export default { name, apply };
