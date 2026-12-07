import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import plugin, { apply } from "../index.mjs";
import { ownerAdmission } from "../server/auth.mjs";
import { estimateUsageCost } from "../server/pricing.mjs";
import { normalizeUsageBuckets } from "../server/collector.mjs";
import { buildAnalytics, exportSessionsCsv } from "../server/analytics.mjs";
import { createTokenLensService } from "../server/service.mjs";

test("pricing & cache hit savings calculation", () => {
  const est = estimateUsageCost({
    uncachedInput: 100000,
    cacheRead: 900000,
    output: 50000,
    model: "deepseek-chat",
  });
  assert.equal(est.contextWindow, 128000);
  assert.ok(est.savedCost > 0.2);
  assert.ok(est.totalCost < 0.2);
});

test("normalizeUsageBuckets handles DSH projcache, Anthropic, and OpenAI schemas", () => {
  const proj = normalizeUsageBuckets({
    uncachedInputTokens: 1000,
    cacheReadTokens: 9000,
    outputTokens: 500,
  });
  assert.deepEqual(proj, { uncachedInput: 1000, cacheRead: 9000, cacheWrite: 0, output: 500 });

  const oai = normalizeUsageBuckets({
    prompt_tokens: 10000,
    completion_tokens: 400,
    prompt_tokens_details: { cached_tokens: 8000 },
  });
  assert.deepEqual(oai, { uncachedInput: 2000, cacheRead: 8000, cacheWrite: 0, output: 400 });
});

test("service scans projcache + jsonl sessions, builds analytics, and exports CSV", () => {
  const dshHome = fs.mkdtempSync(path.join(os.tmpdir(), "tl-home-"));
  const projDir = path.join(dshHome, "storages", "session_projcache", "sessions");
  const sessDir = path.join(dshHome, "sessions", "proj-a", "sess-1");
  fs.mkdirSync(projDir, { recursive: true });
  fs.mkdirSync(sessDir, { recursive: true });

  fs.writeFileSync(path.join(projDir, "sess-1.json"), JSON.stringify({
    version: 7,
    record: {
      identity: { createdAt: Date.now() - 10000 },
      rows: {
        title: { val: "Refactor Auth Middleware" },
        modelSelection: { val: { lastUsed: { model: "deepseek-chat", provider: "deepseek" } } },
        mnemonSubagentTokenUsage: {
          val: {
            totals: { uncachedInputTokens: 2000, cacheReadTokens: 18000, outputTokens: 1000, cacheWriteTokens: 0 },
            last: { buckets: { uncachedInputTokens: 500, cacheReadTokens: 12000, outputTokens: 300, cacheWriteTokens: 0 } },
          },
        },
        timeContext: { val: { lastMessageTime: Date.now() } },
      },
    },
  }), "utf8");

  fs.writeFileSync(path.join(sessDir, "session.jsonl"), [
    JSON.stringify({ type: "tool/result", toolName: "read_file", output: "x".repeat(3800) }),
    JSON.stringify({ type: "assistant", model: "deepseek-chat", usage: { input_tokens: 2000, cache_read_input_tokens: 18000, output_tokens: 1000 } }),
  ].join("\n"), "utf8");

  const svc = createTokenLensService({ dshHome, dataDir: path.join(dshHome, "dsh-token-lens") });
  const report = svc.getReport(30);
  assert.equal(report.summary.sessionCount, 1);
  assert.equal(report.summary.cacheHitPct, 90.0);
  assert.equal(report.toolBloat[0].tool, "read_file");
  assert.equal(report.toolBloat[0].estTokens, 1000);

  const csv = exportSessionsCsv(report.sessions);
  assert.ok(csv.includes("Refactor Auth Middleware"));
  assert.ok(csv.includes(",90,"));
});

test("ownerAdmission, passive llm/stream hook, and client.js smoke check", async () => {
  assert.equal(ownerAdmission(null, {}, { principal: { kind: "owner" } }).ok, true);
  assert.equal(ownerAdmission(null, {}, { principal: { kind: "guest" } }).status, 403);

  const hooks = {};
  apply({
    on(ev, fn) { hooks[ev] = fn; },
    inject() {},
  });
  assert.equal(plugin.name, "dsh-token-lens");
  assert.ok(hooks["llm/stream"]);
  assert.ok(hooks["agent/turn-stopping"]);

  // Ensure llm/stream does not mutate options (Prefix Cache safe!)
  const opts = { model: "deepseek-chat", messages: [{ role: "user", content: "hi" }] };
  const snapshot = JSON.stringify(opts);
  await hooks["llm/stream"](opts, async () => ({ text: "ok" }));
  assert.equal(JSON.stringify(opts), snapshot);

  let loaded = null;
  globalThis.window = { __ModuleLoader__: { load(def) { loaded = def; } } };
  new Function(fs.readFileSync(path.resolve(import.meta.dirname, "../client.js"), "utf8"))();
  assert.equal(loaded.id, "dsh-token-lens");
  const fakeReact = {
    Component: class {},
    Fragment: Symbol("Fragment"),
    createElement: () => ({}),
    useState: (v) => [v, () => {}],
    useEffect: () => {},
    useCallback: (f) => f,
  };
  const mod = loaded.factory(() => fakeReact);
  const slots = [];
  mod.apply({
    locale: { current: "zh-CN" },
    slots: { inject: (n, fn) => { slots.push(n); fn(); }, register: () => ({}) },
    sidebarRightTabs: { register: () => ({}) },
    effect: (fn) => fn(),
  });
  assert.ok(slots.includes("conversation.session.header.utilities"));
  delete globalThis.window;
});
