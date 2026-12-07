/**
 * dsh-token-lens — Browser UI (Apple HIG Telemetry Microscope, zero external deps).
 */
window.__ModuleLoader__.load({
  id: "dsh-token-lens",
  factory: (require) => {
    const React = require("react");
    const { useState, useEffect, useCallback } = React;
    const h = React.createElement;

    const PANEL_ID = "dsh-token-lens-panel";
    const SIDE_ID = "dsh-token-lens-side";
    const API_BASE = "/dsh-token-lens/api";
    const STYLE_ID = "dsh-token-lens-style";

    const I18N = {
      en: {
        title: "Token Lens",
        subtitle: "Live Token Microscope, Prefix Cache Hit Rate & Context Bloat Profiler",
        overview: "Overview",
        sessions: "Sessions",
        settings: "Pricing & Budget",
        totalTokens: "Total Tokens",
        cacheHit: "Prefix Cache Hit",
        estSavings: "Est. Cache Savings",
        estSpend: "Est. Spend (Local)",
        dailyTitle: "Daily Cache vs Uncached Input (14d)",
        toolBloatTitle: "Context Bloat Attribution by Tool",
        noToolBloat: "No large tool outputs recorded in recent session archives.",
        exportCsv: "Export CSV",
        refresh: "Refresh",
        save: "Save",
        saved: "Saved",
        dailyBudget: "Daily Soft Budget (USD)",
        currency: "Display Currency",
        contextFill: "Context",
        cached: "Cached",
        uncached: "Uncached",
        output: "Output",
        disclaimer: "Note: Cost figures are local estimates based on editable per-model token rates.",
      },
      zh: {
        title: "Token Lens 消耗显微镜",
        subtitle: "Prefix Cache 命中率 · 上下文水位监控 · 工具膨胀归因",
        overview: "总览分析",
        sessions: "会话明细",
        settings: "费率与预算",
        totalTokens: "累计 Token",
        cacheHit: "Prefix 缓存命中率",
        estSavings: "缓存预估节省",
        estSpend: "本地估算花费",
        dailyTitle: "近 14 天缓存命中 vs 未命中输入分布",
        toolBloatTitle: "工具返回膨胀排行（Top Context Bloat）",
        noToolBloat: "近期会话归档中暂无显著的工具上下文膨胀。",
        exportCsv: "导出 CSV",
        refresh: "刷新",
        save: "保存设置",
        saved: "已保存",
        dailyBudget: "每日软预算阈值 (USD)",
        currency: "显示币种",
        contextFill: "上下文",
        cached: "缓存命中",
        uncached: "新输入",
        output: "输出",
        disclaimer: "提示：费用为基于本地可编辑费率表的估算值，非账单实扣金额。",
      },
    };

    const CSS = `
.tl-root {
  --tl-bg: #f5f5f7; --tl-surface: #ffffff; --tl-surface-2: rgba(255,255,255,0.78);
  --tl-fill: rgba(118,118,128,0.12); --tl-border: rgba(60,60,67,0.12);
  --tl-text: #1d1d1f; --tl-text-2: rgba(29,29,31,0.68); --tl-text-3: rgba(29,29,31,0.45);
  --tl-green: #248a3d; --tl-green-tint: rgba(52,199,89,0.15);
  --tl-blue: #0071e3; --tl-blue-tint: rgba(0,113,227,0.12);
  --tl-orange: #c96a00; --tl-orange-tint: rgba(255,149,0,0.15);
  --tl-red: #d70015; --tl-red-tint: rgba(255,59,48,0.14);
  --tl-font: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "PingFang SC", sans-serif;
  --tl-mono: ui-monospace, "SF Mono", Menlo, Consolas, monospace;
  font-family: var(--tl-font); color: var(--tl-text); background: var(--tl-bg);
  height: 100%; display: flex; flex-direction: column; overflow: hidden;
  -webkit-font-smoothing: antialiased;
}
html.dark .tl-root, [data-theme="dark"] .tl-root, [data-color-mode="dark"] .tl-root {
  --tl-bg: #000000; --tl-surface: #1c1c1e; --tl-surface-2: rgba(28,28,30,0.78);
  --tl-fill: rgba(118,118,128,0.24); --tl-border: rgba(255,255,255,0.12);
  --tl-text: #f5f5f7; --tl-text-2: rgba(245,245,247,0.72); --tl-text-3: rgba(245,245,247,0.45);
  --tl-green: #30d158; --tl-green-tint: rgba(48,209,88,0.18);
  --tl-blue: #0a84ff; --tl-blue-tint: rgba(10,132,255,0.18);
  --tl-orange: #ff9f0a; --tl-orange-tint: rgba(255,159,10,0.18);
  --tl-red: #ff453a; --tl-red-tint: rgba(255,69,58,0.18);
}
@media (prefers-color-scheme: dark) {
  .tl-root {
    --tl-bg: #000000; --tl-surface: #1c1c1e; --tl-surface-2: rgba(28,28,30,0.78);
    --tl-fill: rgba(118,118,128,0.24); --tl-border: rgba(255,255,255,0.12);
    --tl-text: #f5f5f7; --tl-text-2: rgba(245,245,247,0.72); --tl-text-3: rgba(245,245,247,0.45);
    --tl-green: #30d158; --tl-green-tint: rgba(48,209,88,0.18);
    --tl-blue: #0a84ff; --tl-blue-tint: rgba(10,132,255,0.18);
    --tl-orange: #ff9f0a; --tl-orange-tint: rgba(255,159,10,0.18);
    --tl-red: #ff453a; --tl-red-tint: rgba(255,69,58,0.18);
  }
}
.tl-num { font-variant-numeric: tabular-nums; }
.tl-bar {
  display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 12px 16px;
  background: var(--tl-surface-2); backdrop-filter: blur(20px) saturate(180%); -webkit-backdrop-filter: blur(20px) saturate(180%);
  border-bottom: 1px solid var(--tl-border); flex-wrap: wrap;
}
.tl-seg { display: inline-flex; padding: 2px; gap: 2px; background: var(--tl-fill); border-radius: 10px; }
.tl-seg button { border: 0; background: transparent; color: var(--tl-text-2); font-size: 12px; font-weight: 500; padding: 4px 10px; border-radius: 8px; cursor: pointer; }
.tl-seg button[aria-selected="true"] { background: var(--tl-surface); color: var(--tl-text); box-shadow: 0 1px 3px rgba(0,0,0,0.12); }
.tl-btn { border: 0; border-radius: 9999px; font-size: 12px; font-weight: 500; padding: 5px 12px; cursor: pointer; background: var(--tl-fill); color: var(--tl-text); }
.tl-btn-primary { background: var(--tl-blue); color: #fff; }
.tl-body { flex: 1; overflow-y: auto; padding: 14px 16px; display: flex; flex-direction: column; gap: 12px; }
.tl-bento { display: grid; grid-template-columns: repeat(auto-fit, minmax(145px, 1fr)); gap: 10px; }
.tl-card { background: var(--tl-surface); border: 1px solid var(--tl-border); border-radius: 14px; padding: 13px 15px; }
.tl-kpi-label { font-size: 11px; color: var(--tl-text-2); font-weight: 500; }
.tl-kpi-val { font-size: 21px; font-weight: 600; letter-spacing: -0.02em; margin-top: 3px; }
.tl-pill {
  display: inline-flex; align-items: center; gap: 6px; padding: 3px 9px; border-radius: 9999px;
  font-size: 11px; font-weight: 600; border: 1px solid var(--tl-border); background: var(--tl-fill); cursor: pointer;
}
.tl-input { background: var(--tl-fill); border: 1px solid transparent; border-radius: 10px; padding: 6px 10px; font-size: 13px; color: var(--tl-text); outline: none; }
.tl-progress-track { height: 7px; border-radius: 9999px; background: var(--tl-fill); overflow: hidden; margin-top: 6px; }
.tl-progress-fill { height: 100%; border-radius: 9999px; transition: width 260ms ease; }
`;

    function ensureStyle() {
      if (typeof document === "undefined" || document.getElementById(STYLE_ID)) return;
      const el = document.createElement("style");
      el.id = STYLE_ID;
      el.textContent = CSS;
      document.head.appendChild(el);
    }

    function LensIcon({ size = 18 }) {
      return h("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.75, strokeLinecap: "round", strokeLinejoin: "round" },
        h("circle", { cx: 12, cy: 12, r: 9 }),
        h("path", { d: "M9 15v-3M12 15V9M15 15v-5" })
      );
    }

    function fmtNum(n) {
      const v = Number(n || 0);
      if (v >= 1e6) return `${(v / 1e6).toFixed(2)}M`;
      if (v >= 1e3) return `${(v / 1e3).toFixed(1)}K`;
      return String(Math.round(v));
    }

    function fmtMoney(usd, currency = "USD") {
      const v = currency === "CNY" ? Number(usd || 0) * 7.2 : Number(usd || 0);
      const sym = currency === "CNY" ? "¥" : "$";
      return `${sym}${v.toFixed(v < 1 ? 3 : 2)}`;
    }

    async function apiFetch(path, opts = {}) {
      const res = await fetch(`${API_BASE}${path}`, {
        headers: { "Content-Type": "application/json", ...(opts.headers || {}) },
        ...opts,
      });
      return res.json();
    }

    class ErrorBoundary extends React.Component {
      constructor(props) { super(props); this.state = { error: null }; }
      static getDerivedStateFromError(error) { return { error }; }
      render() {
        if (this.state.error) return h("div", { className: "tl-root", style: { padding: 16 } }, String(this.state.error.message || this.state.error));
        return this.props.children;
      }
    }

    function RingGauge({ pct }) {
      const r = 18;
      const c = 2 * Math.PI * r;
      const offset = c * (1 - Math.max(0, Math.min(100, pct)) / 100);
      return h("svg", { width: 46, height: 46, viewBox: "0 0 46 46" },
        h("circle", { cx: 23, cy: 23, r, fill: "none", stroke: "var(--tl-fill)", strokeWidth: 5 }),
        h("circle", {
          cx: 23, cy: 23, r, fill: "none", stroke: "var(--tl-green)", strokeWidth: 5,
          strokeDasharray: c, strokeDashoffset: offset, strokeLinecap: "round", transform: "rotate(-90 23 23)",
        })
      );
    }

    function DailyChart({ daily }) {
      if (!daily?.length) return null;
      const maxVal = Math.max(1, ...daily.map((d) => d.cacheRead + d.uncachedInput));
      const w = 560;
      const chartH = 110;
      const barW = Math.max(10, Math.floor((w - 24) / daily.length) - 6);
      return h("svg", { viewBox: `0 0 ${w} ${chartH + 22}`, style: { width: "100%", height: "auto" } },
        [0.25, 0.5, 0.75].map((f) =>
          h("line", { key: f, x1: 0, x2: w, y1: chartH * f, y2: chartH * f, stroke: "var(--tl-border)", strokeOpacity: 0.6, strokeDasharray: "3 3" })
        ),
        daily.map((d, idx) => {
          const x = 12 + idx * (barW + 6);
          const totalH = ((d.cacheRead + d.uncachedInput) / maxVal) * (chartH - 8);
          const cachedH = (d.cacheRead / Math.max(1, d.cacheRead + d.uncachedInput)) * totalH;
          const uncachedH = Math.max(0, totalH - cachedH);
          return h("g", { key: d.day },
            h("rect", { x, y: chartH - totalH, width: barW, height: uncachedH, rx: 3, fill: "var(--tl-blue)", opacity: 0.85 }),
            h("rect", { x, y: chartH - cachedH, width: barW, height: cachedH, rx: 3, fill: "var(--tl-green)" }),
            h("text", { x: x + barW / 2, y: chartH + 15, textAnchor: "middle", fontSize: 9.5, fill: "var(--tl-text-3)" }, d.day.slice(5))
          );
        })
      );
    }

    function TokenLensPanel({ defaultLang = "zh", compact = false }) {
      const [lang, setLang] = useState(defaultLang);
      const t = I18N[lang] || I18N.en;
      const [tab, setTab] = useState("overview");
      const [report, setReport] = useState(null);
      const [budgetInput, setBudgetInput] = useState("0");
      const [currency, setCurrency] = useState("USD");
      const [toast, setToast] = useState("");

      useEffect(() => { ensureStyle(); }, []);

      const refresh = useCallback(async () => {
        try {
          const res = await apiFetch("/summary?days=30");
          if (res?.ok) {
            setReport(res);
            setBudgetInput(String(res.config?.dailyBudgetUsd ?? 0));
            setCurrency(res.config?.currency || "USD");
          }
        } catch { /* ignore */ }
      }, []);

      useEffect(() => {
        refresh();
        const timer = setInterval(refresh, 10000);
        return () => clearInterval(timer);
      }, [refresh]);

      const saveConfig = async (e) => {
        e.preventDefault();
        const res = await apiFetch("/config", {
          method: "POST",
          body: JSON.stringify({ dailyBudgetUsd: Number(budgetInput) || 0, currency }),
        });
        if (res?.ok) {
          setToast(t.saved);
          setTimeout(() => setToast(""), 2000);
          refresh();
        }
      };

      const s = report?.summary || { totalTokens: 0, cacheHitPct: 0, estimatedCostUsd: 0, estimatedSavedUsd: 0, sessionCount: 0 };

      return h("div", { className: "tl-root" },
        h("div", { className: "tl-bar" },
          h("div", { style: { display: "flex", alignItems: "center", gap: 10 } },
            h("div", { style: { width: 32, height: 32, borderRadius: 9, background: "var(--tl-green-tint)", color: "var(--tl-green)", display: "inline-flex", alignItems: "center", justifyContent: "center" } }, h(LensIcon, { size: 17 })),
            h("div", null,
              h("div", { style: { fontSize: 15, fontWeight: 600 } }, t.title),
              !compact && h("div", { style: { fontSize: 11, color: "var(--tl-text-2)" } }, t.subtitle)
            )
          ),
          h("div", { style: { display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" } },
            h("div", { className: "tl-seg", role: "tablist" },
              ["overview", "sessions", "settings"].map((k) =>
                h("button", { key: k, "aria-selected": String(tab === k), onClick: () => setTab(k) }, t[k])
              )
            ),
            h("a", { className: "tl-btn", href: `${API_BASE}/export?format=csv`, download: "token-lens.csv", style: { textDecoration: "none" } }, t.exportCsv),
            h("button", { className: "tl-btn", onClick: () => setLang(lang === "zh" ? "en" : "zh") }, lang === "zh" ? "EN" : "中文"),
            h("button", { className: "tl-btn", onClick: refresh }, t.refresh)
          )
        ),
        h("div", { className: "tl-body" },
          h("div", { className: "tl-bento" },
            h("div", { className: "tl-card" },
              h("div", { className: "tl-kpi-label" }, t.totalTokens),
              h("div", { className: "tl-kpi-val tl-num" }, fmtNum(s.totalTokens))
            ),
            h("div", { className: "tl-card", style: { display: "flex", justifyContent: "space-between", alignItems: "center" } },
              h("div", null,
                h("div", { className: "tl-kpi-label" }, t.cacheHit),
                h("div", { className: "tl-kpi-val tl-num", style: { color: "var(--tl-green)" } }, `${s.cacheHitPct}%`)
              ),
              h(RingGauge, { pct: s.cacheHitPct })
            ),
            h("div", { className: "tl-card" },
              h("div", { className: "tl-kpi-label" }, t.estSavings),
              h("div", { className: "tl-kpi-val tl-num", style: { color: "var(--tl-green)" } }, fmtMoney(s.estimatedSavedUsd, currency))
            ),
            h("div", { className: "tl-card" },
              h("div", { className: "tl-kpi-label" }, t.estSpend),
              h("div", { className: "tl-kpi-val tl-num" }, fmtMoney(s.estimatedCostUsd, currency))
            )
          ),

          tab === "overview" && h(React.Fragment, null,
            h("div", { className: "tl-card" },
              h("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 } },
                h("strong", { style: { fontSize: 13 } }, t.dailyTitle),
                h("div", { style: { display: "flex", gap: 10, fontSize: 11, color: "var(--tl-text-2)" } },
                  h("span", null, "● ", t.cached),
                  h("span", { style: { color: "var(--tl-blue)" } }, "● ", t.uncached)
                )
              ),
              h(DailyChart, { daily: report?.daily || [] })
            ),
            h("div", { className: "tl-card" },
              h("strong", { style: { fontSize: 13 } }, t.toolBloatTitle),
              (report?.toolBloat || []).length === 0
                ? h("div", { style: { fontSize: 12, color: "var(--tl-text-2)", marginTop: 8 } }, t.noToolBloat)
                : report.toolBloat.map((tb) =>
                    h("div", { key: tb.tool, style: { display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid var(--tl-border)", fontSize: 12.5 } },
                      h("span", { style: { fontFamily: "var(--tl-mono)" } }, tb.tool),
                      h("span", { className: "tl-num", style: { color: "var(--tl-text-2)" } }, `~${fmtNum(tb.estTokens)} tok (${fmtNum(tb.bytes)} B)`)
                    )
                  )
            ),
            h("div", { style: { fontSize: 11, color: "var(--tl-text-3)" } }, t.disclaimer)
          ),

          tab === "sessions" && (report?.sessions || []).map((sess) => {
            const fillColor = sess.contextFillPct >= 85 ? "var(--tl-red)" : sess.contextFillPct >= 70 ? "var(--tl-orange)" : "var(--tl-green)";
            return h("div", { key: sess.id, className: "tl-card" },
              h("div", { style: { display: "flex", justifyContent: "space-between", gap: 8 } },
                h("strong", { style: { fontSize: 13 } }, sess.title || sess.id),
                h("span", { className: "tl-num", style: { fontSize: 12, color: "var(--tl-text-2)" } }, `${sess.model} · ${fmtMoney(sess.estimatedCostUsd, currency)}`)
              ),
              h("div", { className: "tl-num", style: { display: "flex", gap: 12, marginTop: 6, fontSize: 11.5, color: "var(--tl-text-2)", flexWrap: "wrap" } },
                h("span", null, `${t.cached}: ${fmtNum(sess.totals.cacheRead)} (${sess.cacheHitPct}%)`),
                h("span", null, `${t.uncached}: ${fmtNum(sess.totals.uncachedInput)}`),
                h("span", null, `${t.output}: ${fmtNum(sess.totals.output)}`),
                h("span", null, `${t.contextFill}: ${sess.contextFillPct}%`)
              ),
              h("div", { className: "tl-progress-track" },
                h("div", { className: "tl-progress-fill", style: { width: `${sess.contextFillPct}%`, background: fillColor } })
              )
            );
          }),

          tab === "settings" && h("form", { className: "tl-card", onSubmit: saveConfig, style: { display: "flex", flexDirection: "column", gap: 10 } },
            h("label", { style: { fontSize: 12, color: "var(--tl-text-2)" } }, t.currency),
            h("div", { className: "tl-seg", style: { alignSelf: "flex-start" } },
              ["USD", "CNY"].map((c) =>
                h("button", { key: c, type: "button", "aria-selected": String(currency === c), onClick: () => setCurrency(c) }, c)
              )
            ),
            h("label", { style: { fontSize: 12, color: "var(--tl-text-2)" } }, t.dailyBudget),
            h("input", { className: "tl-input", type: "number", step: "0.1", min: "0", value: budgetInput, onChange: (e) => setBudgetInput(e.target.value) }),
            h("div", { style: { display: "flex", gap: 8, alignItems: "center" } },
              h("button", { type: "submit", className: "tl-btn tl-btn-primary" }, t.save),
              toast && h("span", { style: { fontSize: 12, color: "var(--tl-green)" } }, toast)
            )
          )
        )
      );
    }

    function HeaderPill({ onClick }) {
      const [info, setInfo] = useState(null);
      useEffect(() => {
        ensureStyle();
        let active = true;
        const load = async () => {
          try {
            const res = await apiFetch("/summary?days=7");
            if (active && res?.ok) setInfo(res);
          } catch { /* ignore */ }
        };
        load();
        const timer = setInterval(load, 15000);
        return () => { active = false; clearInterval(timer); };
      }, []);
      const hit = info?.summary?.cacheHitPct ?? 0;
      const fill = info?.latestSession?.contextFillPct ?? 0;
      const dotColor = fill >= 85 ? "#ff3b30" : fill >= 70 ? "#ff9500" : "#34c759";
      return h("button", { className: "tl-pill tl-num", onClick, title: "Open Token Lens" },
        h("span", { style: { width: 7, height: 7, borderRadius: "50%", background: dotColor, display: "inline-block" } }),
        h("span", null, `${fill}% ctx · ${hit}% cache`)
      );
    }

    function apply(ctx) {
      const lang = String(ctx?.locale?.current || (typeof navigator !== "undefined" ? navigator.language : "zh")).toLowerCase().startsWith("zh") ? "zh" : "en";
      const wrap = (compact) => () => h(ErrorBoundary, null, h(TokenLensPanel, { defaultLang: lang, compact }));

      try {
        ctx.slots?.inject?.("main", function* () {
          yield ctx.slots.register({ name: "main", key: PANEL_ID }, wrap(false));
        });
        ctx.slots?.inject?.("sidebar.panellist", () =>
          ctx.slots.register({ name: "sidebar.panellist", id: PANEL_ID, order: 43, label: () => "Token Lens" }, () => h(LensIcon, { size: 18 }))
        );
      } catch { /* ignore */ }

      try {
        ctx.effect?.(() =>
          ctx.sidebarRightTabs?.register?.({
            id: SIDE_ID,
            kind: SIDE_ID,
            priority: "extension",
            title: () => "Token Lens",
            guide: [{ id: "tokenlens", order: 33, title: () => "Token Lens", description: () => "Prefix Cache & Token Microscope" }],
          }), "dsh-token-lens: side tab"
        );
        ctx.slots?.inject?.("sidebar.right.pane.tab", () =>
          ctx.slots.register({ name: "sidebar.right.pane.tab", key: SIDE_ID }, wrap(true))
        );
        ctx.slots?.inject?.("conversation.session.header.utilities", () =>
          ctx.slots.register({ name: "conversation.session.header.utilities", id: "dsh-token-lens-hdr", order: 15 }, () =>
            h(HeaderPill, { onClick: () => ctx.sidebarRight?.open?.({ kind: SIDE_ID }) || ctx.layout?.openPanel?.(PANEL_ID) })
          )
        );
      } catch { /* ignore */ }
    }

    return { apply, inject: ["slots", "locale", "sidebarRightTabs", "sidebarRight", "layout"] };
  },
});
