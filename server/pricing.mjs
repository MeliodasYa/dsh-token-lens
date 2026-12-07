/**
 * Editable local model pricing catalog & cost/savings estimator (per 1M tokens in USD).
 * Values are local estimates configurable by the user.
 */

export const DEFAULT_PRICING = {
  "deepseek-chat": { inputPer1M: 0.27, cachedInputPer1M: 0.028, outputPer1M: 1.10, contextWindow: 128000 },
  "deepseek-reasoner": { inputPer1M: 0.55, cachedInputPer1M: 0.055, outputPer1M: 2.19, contextWindow: 128000 },
  "deepseek-flash": { inputPer1M: 0.14, cachedInputPer1M: 0.014, outputPer1M: 0.42, contextWindow: 128000 },
  "deepseek-v4": { inputPer1M: 0.28, cachedInputPer1M: 0.028, outputPer1M: 1.10, contextWindow: 256000 },
  "claude-sonnet": { inputPer1M: 3.00, cachedInputPer1M: 0.30, outputPer1M: 15.00, contextWindow: 200000 },
  "claude-opus": { inputPer1M: 15.00, cachedInputPer1M: 1.50, outputPer1M: 75.00, contextWindow: 200000 },
  "gpt-5": { inputPer1M: 2.50, cachedInputPer1M: 0.25, outputPer1M: 10.00, contextWindow: 256000 },
  "gemini-flash": { inputPer1M: 0.15, cachedInputPer1M: 0.0375, outputPer1M: 0.60, contextWindow: 1000000 },
  "gemini-pro": { inputPer1M: 1.25, cachedInputPer1M: 0.31, outputPer1M: 10.00, contextWindow: 1000000 },
  "kimi": { inputPer1M: 0.40, cachedInputPer1M: 0.08, outputPer1M: 1.60, contextWindow: 256000 },
  "glm": { inputPer1M: 0.50, cachedInputPer1M: 0.10, outputPer1M: 2.00, contextWindow: 200000 },
  "qwen": { inputPer1M: 0.30, cachedInputPer1M: 0.06, outputPer1M: 1.20, contextWindow: 256000 },
  "default": { inputPer1M: 0.30, cachedInputPer1M: 0.03, outputPer1M: 1.20, contextWindow: 128000 },
};

export function matchPricing(modelName, customOverrides = {}) {
  const raw = String(modelName || "").toLowerCase();
  if (customOverrides[modelName]) return customOverrides[modelName];
  for (const [k, v] of Object.entries(customOverrides)) {
    if (k && raw.includes(k.toLowerCase())) return v;
  }
  if (raw.includes("reasoner") || raw.includes("r1")) return DEFAULT_PRICING["deepseek-reasoner"];
  if (raw.includes("flash") && raw.includes("deepseek")) return DEFAULT_PRICING["deepseek-flash"];
  if (raw.includes("deepseek-v4")) return DEFAULT_PRICING["deepseek-v4"];
  if (raw.includes("deepseek")) return DEFAULT_PRICING["deepseek-chat"];
  if (raw.includes("opus")) return DEFAULT_PRICING["claude-opus"];
  if (raw.includes("claude") || raw.includes("sonnet")) return DEFAULT_PRICING["claude-sonnet"];
  if (raw.includes("gpt")) return DEFAULT_PRICING["gpt-5"];
  if (raw.includes("gemini") && raw.includes("pro")) return DEFAULT_PRICING["gemini-pro"];
  if (raw.includes("gemini")) return DEFAULT_PRICING["gemini-flash"];
  if (raw.includes("kimi")) return DEFAULT_PRICING["kimi"];
  if (raw.includes("glm")) return DEFAULT_PRICING["glm"];
  if (raw.includes("qwen")) return DEFAULT_PRICING["qwen"];
  return DEFAULT_PRICING.default;
}

export function estimateUsageCost({ uncachedInput = 0, cacheRead = 0, output = 0, model = "", pricingOverrides = {} }) {
  const p = matchPricing(model, pricingOverrides);
  const uncachedCost = (uncachedInput / 1e6) * p.inputPer1M;
  const cachedCost = (cacheRead / 1e6) * p.cachedInputPer1M;
  const outputCost = (output / 1e6) * p.outputPer1M;
  const totalCost = uncachedCost + cachedCost + outputCost;
  const withoutCacheInputCost = (cacheRead / 1e6) * p.inputPer1M;
  const savedCost = Math.max(0, withoutCacheInputCost - cachedCost);
  return {
    totalCost,
    savedCost,
    contextWindow: p.contextWindow,
  };
}
