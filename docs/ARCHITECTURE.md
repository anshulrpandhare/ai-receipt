# Architecture & How the Code Works

**Receipt** (`ai-receipt`) is split into a strictly host-agnostic **core library** (`src/core/`), thin streaming **transcript adapters** (`src/adapters/`), a **service orchestrator** (`src/service.ts`), and delivery surfaces (**stdio MCP server**, **config installer**, and **optional developer CLI**).

---

## High-Level Data Flow

```mermaid
flowchart LR
  Host["AI Host (Claude / Gemini / Codex / Antigravity)"] -->|Stdio MCP tool call| MCP["Stdio MCP Server<br/>(src/mcp/server.ts)"]
  MCP --> Service["Service Orchestrator<br/>(src/service.ts)"]
  Logs["Local Host Logs<br/>(JSONL / JSON / MD)"] -->|Streaming Read| Adapters["Transcript Adapters<br/>(src/adapters/)"]
  Adapters -->|Metadata-only UsageEvent[]| Dedupe["Deduplicator<br/>(src/core/dedupe.ts)"]
  Dedupe --> Agg["Aggregator & Windowing<br/>(src/core/aggregate.ts)"]
  Prices["pricing/prices.json<br/>+ ~/.receipt/config.json"] --> Pricing["Pricing Engine<br/>(bigint pico-dollars)"]
  Pricing --> Agg
  Agg -->|ReceiptData / AuditData| Hash["SHA-256 Integrity Hash<br/>(src/core/integrity.ts)"]
  Themes["themes/*.json<br/>+ ~/.receipt/themes/"] --> Renderers["Renderers<br/>(Terminal / HTML / SVG / PNG / PDF / JSON)"]
  Hash --> Renderers
  Renderers -->|Text receipt + file:/// link| MCP
```

---

## How the Code Works (Module-by-Module Guide)

### 1. Core Library (`src/core/`): 100% Host-Agnostic

- [`src/core/types.ts`](../src/core/types.ts): Defines canonical types (`UsageEvent`, `ModelUsageLine`, `ReceiptData`, `AuditData`, `ThemePack`, `PricingTable`). Crucially, `UsageEvent` has **no** prompt or message text fields: privacy is enforced at the type level.
- [`src/core/money.ts`](../src/core/money.ts): Implements exact integer monetary arithmetic in **pico-dollars** ($1\text{ USD} = 10^{12}\text{ pico-dollars}$). `parseDecimalToScaledInt()` parses rate strings into `bigint`, `computeTokenCostPico()` multiplies integer token counts by pico-dollar-per-token rates, and `formatMoney()` applies half-up rounding only at display time.
- [`src/core/tokenizer.ts`](../src/core/tokenizer.ts): Wraps `gpt-tokenizer` for offline BPE token estimation (`ESTIMATED` mode) when a generic export lacks host-reported token counts.
- [`src/core/dedupe.ts`](../src/core/dedupe.ts): Deduplicates `UsageEvent`s by `dedupeKey` using highest-token/last-write-wins semantics so streamed partial chunks and retries never inflate counts.
- [`src/core/pricing.ts`](../src/core/pricing.ts): Loads `pricing/prices.json`, merges user overrides from `~/.receipt/config.json`, resolves aliases and dated model suffixes, and returns `UNKNOWN` for unverified models (excluding them from currency totals).
- [`src/core/aggregate.ts`](../src/core/aggregate.ts):
  - `resolveAuditWindow()` converts `"today"`, `"yesterday"`, `"week"`, `"month"`, `"last N days"`, and `"YYYY-MM-DD..YYYY-MM-DD"` into inclusive local calendar dates using `Intl.DateTimeFormat` (DST-safe and year/month-rollover-safe).
  - `aggregateSessionReceipt()` and `aggregateAuditReport()` compute per-model, per-day, and per-project breakdowns, track `EXACT` / `ESTIMATED` / `MIXED` accuracy, attach warnings, and compute the SHA-256 integrity hash.
- [`src/core/integrity.ts`](../src/core/integrity.ts): Computes the SHA-256 digest of canonical receipt metadata and maps nibbles into deterministic barcode module widths.
- [`src/core/themes.ts`](../src/core/themes.ts): Loads built-in `themes/*.json` and optional user `~/.receipt/themes/*.json` skins.
- [`src/core/render/`](../src/core/render/helpers.ts):
  - `helpers.ts`: Shared `getModelsList()`, `formatModelExtras()`, and `wrapTextLines()` helpers.
  - `terminal.ts`: Thermal-paper ASCII/ANSI receipt with zig-zag edges and barcode.
  - `html.ts`: Self-contained light/dark printable HTML5 receipt using CSS `clip-path` zig-zag serrations, inline SVG noise grain, tabular numerals, and `@media print` rules.
  - `svg.ts` & `png.ts`: Pure vector SVG receipt + offline `@resvg/resvg-js` rasterization to PNG.
  - `pdf.ts`: Offline vector thermal-width PDF generation via `pdfkit`.
  - `json.ts`: Deterministic metadata-only JSON output.

### 2. Streaming Transcript Adapters (`src/adapters/`)

- [`src/adapters/interface.ts`](../src/adapters/interface.ts): Defines `TranscriptAdapter` and `streamLines()`, which uses `fs.createReadStream` + `readline.createInterface` so multi-hundred-MB directories stream with constant memory.
- [`claude-code.ts`](../src/adapters/claude-code.ts), [`gemini-cli.ts`](../src/adapters/gemini-cli.ts), [`codex-cli.ts`](../src/adapters/codex-cli.ts), [`antigravity.ts`](../src/adapters/antigravity.ts), [`opencode.ts`](../src/adapters/opencode.ts), [`generic.ts`](../src/adapters/generic.ts): Host parsers normalized into `UsageEvent`s.
- [`registry.ts`](../src/adapters/registry.ts): Discovers sessions across all installed hosts and streams events for single-session or multi-host audits.

### 3. Delivery Surfaces (`src/service.ts`, `src/mcp/`, `src/installer/`, `src/cli.ts`)

- [`src/service.ts`](../src/service.ts): Orchestrates bounded parallel discovery, streaming/Zstd parsing, cached pricing resolution, aggregation, `statusline`, `doctor`, rendering (`terminal`, `html`, `svg`, `png`, `pdf`, `json`, `csv`, `md`), and artifact output under `~/.receipt/output/`.
- [`src/mcp/server.ts`](../src/mcp/server.ts) & [`ui-src/mcp-app.ts`](../ui-src/mcp-app.ts): Stdio MCP server (`receipt`, `audit`, `export`, `projects`, `functions`, `sync_prices`) + self-contained interactive MCP App widget (`ui://receipt/app.html` -> `ui/receipt-app.html`) with app-only `receipt_app_query` refresh.
- [`src/triggers/parser.ts`](../src/triggers/parser.ts): Parses `!receipt`, `@receipt`, and `#receipt` triggers, audit windows, short unknown-command fallback (`functions`), and natural-language pass-through.
- [`src/installer/`](../src/installer/installer.ts): Detects 8 host targets, computes line diffs, creates `.receipt-bak-*` backups, patches JSON/TOML/YAML configs with `--host <id>` isolation locks, and writes host command/skill/rule/plugin templates.
- [`src/cli.ts`](../src/cli.ts) & [`bin/receipt.js`](../bin/receipt.js): Developer & user CLI (`receipt`, `receipt print`, `receipt audit`, `receipt statusline`, `receipt doctor`, `receipt pricing sync`) and `npx` entrypoint.

---

## Core Design Guarantees

1. **Zero Telemetry & Offline-First Design**: Enforced at lint time (`no-restricted-imports` bans raw network modules in `eslint.config.mjs`) and verified at runtime (`test/network-isolation.test.ts`). Only [`src/core/online-pricing.ts`](../src/core/online-pricing.ts) may fetch public read-only OpenRouter/LiteLLM pricing JSONs into `~/.receipt/price-cache.json` (can be disabled anytime via `--offline` or `RECEIPT_OFFLINE=1`).
2. **Metadata-Only Output**: Message contents are never stored in `UsageEvent`, `ReceiptData`, `AuditData`, or rendered outputs.
3. **Zero-Terminal Auto-Start**: Prebuilt `dist/` enables hosts to spawn `npx -y github:<owner>/<repo> mcp` over stdio on demand without manual servers or build steps.

---

## Dependencies & Justifications

| Package                     | Version Range | Justification                                                                                           | License      |
| :-------------------------- | :------------ | :------------------------------------------------------------------------------------------------------ | :----------- |
| `@modelcontextprotocol/sdk` | `^1.11.0`     | Official stdio MCP server (`McpServer`, `StdioServerTransport`); only stdio subpaths imported.          | MIT          |
| `zod`                       | `^3.24.2`     | Required peer/schema validation library for `@modelcontextprotocol/sdk` tool input schemas.             | MIT          |
| `smol-toml`                 | `^1.3.3`      | Pure JS zero-dependency TOML parser/serializer for Codex CLI `config.toml` and Gemini `.toml` commands. | BSD-3-Clause |
| `fzstd`                     | `^0.1.1`      | Pure JS offline Zstandard decompressor for `.jsonl.zstd` session files (e.g. DeepSeek Harness).         | MIT          |
| `gpt-tokenizer`             | `^2.9.0`      | Pure ESM offline BPE tokenizer used only when transcripts lack native usage counts (`ESTIMATED` mode).  | MIT          |
| `@resvg/resvg-js`           | `^2.6.2`      | Offline Rust SVG-to-PNG rasterizer; avoids shipping or downloading headless Chromium.                   | MPL-2.0      |
| `pdfkit`                    | `^0.16.0`     | Pure JS offline vector PDF generator for thermal-width PDF receipts and the installation guide PDF.     | MIT          |
