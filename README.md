# dsh-token-lens

<p align="center">
  <img src="./assets/icon-180.png" width="96" height="96" alt="dsh-token-lens icon" />
</p>

<h3 align="center">Live Token Microscope &amp; Prefix Cache Dashboard for DeepSeek Harness (DSH)</h3>

<p align="center">
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="MIT License" /></a>
  <img src="https://img.shields.io/badge/DSH-Plugin-34C759.svg" alt="DSH Plugin" />
  <img src="https://img.shields.io/badge/dependencies-0-34C759.svg" alt="Zero Dependencies" />
  <img src="https://img.shields.io/badge/prefix_cache-100%25_preserved-0071E3.svg" alt="Prefix Cache Safe" />
</p>

<p align="center">
  <img src="./assets/preview.svg" alt="dsh-token-lens dashboard preview" width="100%" />
</p>

---

## English

**`dsh-token-lens`** gives you full visibility into where every token goes in **DeepSeek Harness (DSH)** without touching prompts or breaking Prefix Cache:

- **Zero-Interference Observation**: Passively observes `llm/stream` latency and `agent/turn-stopping` usage, plus reads existing `$DSH_HOME/storages/session_projcache/` and `$DSH_HOME/sessions/` (`.jsonl` & `.jsonl.zstd`) files read-only so you get rich analytics immediately on install.
- **Prefix Cache Hit Rate & Savings**: Visualizes cached vs. uncached input tokens across the last 14 days, calculates hit percentage, and estimates local savings from Prefix Cache hits.
- **Context Bloat Attribution**: Ranks tools (`read_file`, `bash_exec`, etc.) by estimated tokens injected into conversation context so you know immediately what caused a session to bloat.
- **Header Context & Cache Pill**: Live frosted capsule in the conversation header showing current context window fill `%` (green -> orange at 70% -> red at 85%) and Prefix Cache hit `%`.
- **Editable Local Rates & CSV Export**: Customize per-model token prices, toggle `USD` / `CNY`, set a daily soft budget alert, and export session usage as CSV or JSON.

### Installation

```bash
dsh plugin --profile web add github:MeliodasYa/dsh-token-lens
```

**Or tell your DSH assistant:**
> Install the plugin `github:MeliodasYa/dsh-token-lens` into my current profile.

### Architecture

| Component | Path / Endpoint | Description |
| :--- | :--- | :--- |
| Host Plugin | `index.mjs` | Passively hooks `llm/stream` & `agent/turn-stopping`, mounts `/dsh-token-lens/api` |
| Collector | `server/collector.mjs` | Reads `session_projcache`, `.jsonl`, `.jsonl.zstd`, and live events (read-only) |
| Analytics | `server/analytics.mjs` | Aggregates 14-day stacked series, cache hit %, context fill %, tool bloat, CSV export |
| Pricing Catalog | `server/pricing.mjs` | Editable per-model token rates & context window lookup |
| Client UI | `client.js` | Full-page & right-sidebar Apple HIG dashboard + header live pill (`Light`/`Dark`, EN/中文) |

---

## 简体中文

**`dsh-token-lens`** 是专为 **DeepSeek Harness (DSH)** 打造的 **Token 与 Prefix Cache 显微镜仪表盘**：

- **绝对不破坏 Prefix Cache**：纯旁路被动观测，绝不修改任何 System Prompt 或请求体；装上即可自动解析本机已有的 `session_projcache` 与 `.jsonl` / `.jsonl.zstd` 历史会话，开箱即有数据图表。
- **Prefix Cache 命中率与省钱估算**：直观展示近 14 天缓存命中 vs 新输入堆叠柱状图、实时命中率仪表盘以及本地估算节省金额。
- **工具膨胀归因（Tool Bloat）**：自动统计哪些工具调用（如 `read_file`、`bash_exec`）往上下文里塞了最多内容，一眼揪出 Token 暴涨元凶。
- **对话顶栏实时小胶囊**：常驻显示当前上下文窗口占用百分比（70% 橙色预警 / 85% 红色预警）与缓存命中率。
- **自定义费率与 CSV 导出**：支持切换 `USD` / `CNY`、编辑各模型费率、配置每日预算提醒与导出 CSV。

### 安装方式

```bash
dsh plugin --profile web add github:MeliodasYa/dsh-token-lens
```

### 本地验证

```bash
npm run check
```

## License

MIT © 2026 MeliodasYa
