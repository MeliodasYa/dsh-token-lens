/**
 * Passive telemetry collector & read-only historical session scanner (projcache + JSONL + JSONL.zstd).
 * Zero modification to llm/stream requests so Prefix Cache stays 100% intact.
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

export function normalizeUsageBuckets(raw) {
  if (!raw || typeof raw !== "object") return null;
  const cacheRead = Number(
    raw.cacheReadTokens ?? raw.cache_read_input_tokens ?? raw.cached_tokens ?? raw.prompt_tokens_details?.cached_tokens ?? 0,
  ) || 0;
  const cacheWrite = Number(raw.cacheWriteTokens ?? raw.cache_creation_input_tokens ?? 0) || 0;

  let uncachedInput = Number(raw.uncachedInputTokens ?? 0);
  if (!Number.isFinite(uncachedInput) || uncachedInput === 0) {
    const inputTotal = Number(raw.input_tokens ?? raw.prompt_tokens ?? raw.inputTokens ?? 0) || 0;
    // OpenAI prompt_tokens includes cached_tokens; Anthropic input_tokens excludes cache_read
    if (raw.prompt_tokens !== undefined && raw.prompt_tokens_details?.cached_tokens !== undefined) {
      uncachedInput = Math.max(0, inputTotal - cacheRead);
    } else if (raw.input_tokens !== undefined && raw.cached_tokens !== undefined && raw.cache_read_input_tokens === undefined) {
      uncachedInput = Math.max(0, inputTotal - cacheRead);
    } else {
      uncachedInput = inputTotal;
    }
  }

  const output = Number(raw.outputTokens ?? raw.output_tokens ?? raw.completion_tokens ?? 0) || 0;
  if (uncachedInput + cacheRead + cacheWrite + output === 0) return null;
  return { uncachedInput, cacheRead, cacheWrite, output };
}

function readJsonlText(filePath) {
  if (filePath.endsWith(".zstd") && typeof zlib.zstdDecompressSync === "function") {
    const compressed = fs.readFileSync(filePath);
    return zlib.zstdDecompressSync(compressed).toString("utf8");
  }
  return fs.readFileSync(filePath, "utf8");
}

export function scanProjcacheSessions(dshHome) {
  const dir = path.join(dshHome, "storages", "session_projcache", "sessions");
  if (!fs.existsSync(dir)) return [];

  const sessions = [];
  for (const name of fs.readdirSync(dir)) {
    if (!name.endsWith(".json")) continue;
    const full = path.join(dir, name);
    try {
      const parsed = JSON.parse(fs.readFileSync(full, "utf8"));
      const rec = parsed?.record;
      const rows = rec?.rows || {};
      const usageVal = rows.mnemonSubagentTokenUsage?.val || rows.tokenUsage?.val;
      const totals = normalizeUsageBuckets(usageVal?.totals || usageVal);
      if (!totals) continue;

      const lastBuckets = normalizeUsageBuckets(usageVal?.last?.buckets);
      const model = rows.modelSelection?.val?.lastUsed?.model || "deepseek-chat";
      const provider = rows.modelSelection?.val?.lastUsed?.provider || "deepseek";
      const createdAt = rec?.identity?.createdAt || fs.statSync(full).mtimeMs;
      const lastMessageTime = rows.timeContext?.val?.lastMessageTime || createdAt;

      sessions.push({
        id: name.replace(/\.json$/, ""),
        title: String(rows.title?.val || name.replace(/\.json$/, "")).slice(0, 80),
        cwd: rec?.identity?.cwd || "",
        model,
        provider,
        createdAt,
        updatedAt: lastMessageTime,
        totals,
        lastStep: lastBuckets,
        source: "projcache",
      });
    } catch {
      /* ignore malformed file */
    }
  }
  return sessions;
}

export function scanSessionLogs(dshHome, maxFiles = 60) {
  const root = path.join(dshHome, "sessions");
  if (!fs.existsSync(root)) return { sessions: [], toolBloat: [] };

  const files = [];
  const walk = (dir, depth = 0) => {
    if (depth > 3) return;
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(p, depth + 1);
      else if (ent.name.endsWith(".jsonl") || ent.name.endsWith(".jsonl.zstd")) {
        files.push({ path: p, mtime: fs.statSync(p).mtimeMs, dirName: path.basename(dir) });
      }
    }
  };
  walk(root);
  files.sort((a, b) => b.mtime - a.mtime);

  const sessions = [];
  const toolBytes = new Map();

  for (const f of files.slice(0, maxFiles)) {
    try {
      const text = readJsonlText(f.path);
      const lines = text.split("\n").filter(Boolean);
      let uncachedInput = 0;
      let cacheRead = 0;
      let cacheWrite = 0;
      let output = 0;
      let lastContextTokens = 0;
      let model = "";
      let createdAt = f.mtime;
      const turns = [];

      for (const line of lines) {
        let ev;
        try { ev = JSON.parse(line); } catch { continue; }
        if (ev.type === "session/header" && ev.createdAt) createdAt = ev.createdAt;
        if (ev.model && typeof ev.model === "string") model = ev.model;

        const u = normalizeUsageBuckets(ev.usage || ev.message?.usage || ev.payload?.usage);
        if (u) {
          uncachedInput += u.uncachedInput;
          cacheRead += u.cacheRead;
          cacheWrite += u.cacheWrite;
          output += u.output;
          lastContextTokens = u.uncachedInput + u.cacheRead + u.output;
          turns.push({ ts: ev.timestamp || f.mtime, ...u });
        }

        if (ev.type === "tool/result" || ev.toolName || ev.name) {
          const tName = ev.toolName || ev.name;
          if (tName && (ev.output !== undefined || ev.content !== undefined || ev.result !== undefined)) {
            const rawStr = typeof ev.output === "string" ? ev.output : JSON.stringify(ev.output ?? ev.content ?? ev.result ?? "");
            toolBytes.set(tName, (toolBytes.get(tName) || 0) + Buffer.byteLength(rawStr, "utf8"));
          }
        }
      }

      if (uncachedInput + cacheRead + output > 0) {
        sessions.push({
          id: f.dirName,
          title: f.dirName,
          model: model || "deepseek-chat",
          createdAt,
          updatedAt: f.mtime,
          totals: { uncachedInput, cacheRead, cacheWrite, output },
          lastContextTokens,
          turns,
          source: "jsonl",
        });
      }
    } catch {
      /* ignore unreadable/corrupt archive */
    }
  }

  const toolBloat = Array.from(toolBytes.entries())
    .map(([tool, bytes]) => ({ tool, bytes, estTokens: Math.round(bytes / 3.8) }))
    .sort((a, b) => b.estTokens - a.estTokens)
    .slice(0, 12);

  return { sessions, toolBloat };
}

export function createCollector({ dshHome, dataDir }) {
  fs.mkdirSync(dataDir, { recursive: true });
  const livePath = path.join(dataDir, "live-events.jsonl");

  function recordLiveCall(entry) {
    try {
      fs.appendFileSync(livePath, `${JSON.stringify({ ts: Date.now(), ...entry })}\n`, "utf8");
    } catch {
      /* ignore */
    }
  }

  function readLiveCalls() {
    if (!fs.existsSync(livePath)) return [];
    const out = [];
    for (const line of fs.readFileSync(livePath, "utf8").split("\n").filter(Boolean)) {
      try { out.push(JSON.parse(line)); } catch { /* ignore */ }
    }
    return out;
  }

  function collectAll() {
    const proj = scanProjcacheSessions(dshHome);
    const logs = scanSessionLogs(dshHome);
    const live = readLiveCalls();

    // Merge sessions by id (prefer projcache totals when present, enrich with jsonl turns)
    const map = new Map();
    for (const s of logs.sessions) map.set(s.id, s);
    for (const s of proj) {
      const prev = map.get(s.id);
      map.set(s.id, prev ? { ...prev, ...s, turns: prev.turns || [] } : s);
    }

    // Also aggregate live calls into their sessions
    for (const c of live) {
      const sid = c.sessionId || "live-session";
      const existing = map.get(sid) || {
        id: sid,
        title: sid,
        model: c.model || "deepseek-chat",
        createdAt: c.ts,
        updatedAt: c.ts,
        totals: { uncachedInput: 0, cacheRead: 0, cacheWrite: 0, output: 0 },
        turns: [],
        source: "live",
      };
      if (c.usage) {
        existing.totals.uncachedInput += c.usage.uncachedInput || 0;
        existing.totals.cacheRead += c.usage.cacheRead || 0;
        existing.totals.output += c.usage.output || 0;
        existing.turns.push({ ts: c.ts, latencyMs: c.latencyMs || 0, ...c.usage });
      }
      existing.updatedAt = Math.max(existing.updatedAt || 0, c.ts);
      map.set(sid, existing);
    }

    const sessions = Array.from(map.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    return {
      sessions,
      toolBloat: logs.toolBloat,
      liveCalls: live.slice(-100),
    };
  }

  return {
    recordLiveCall,
    collectAll,
  };
}
