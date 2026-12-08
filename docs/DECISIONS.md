# Engineering & Architectural Decisions

All autonomous engineering decisions made while building **Receipt** (`ai-receipt`) are recorded here in chronological order.

---

## ADR-001: TypeScript + Node 20+ ESM Strict Mode

- **Decision**: Use TypeScript 5.8 targeting `NodeNext` ESM with `strict`, `exactOptionalPropertyTypes`, and `noUncheckedIndexedAccess` enabled.
- **Rationale**: Catches optional property and indexed lookup bugs at compile time and aligns with modern Node 20+ native ESM packages such as `@modelcontextprotocol/sdk`.

## ADR-002: Integer Pico-Dollar (`bigint`) Money Arithmetic

- **Decision**: Represent all USD monetary values internally as `bigint` pico-dollars ($1\text{ USD} = 10^{12}\text{ pico-dollars}$).
- **Rationale**: Provider prices per million tokens include sub-cent fractional values (e.g., `$0.005 / 1M` or `$0.075 / 1M`). In pico-dollars, `$0.000001 / 1M` equals `1n` pico-dollar per token, eliminating floating-point drift and external decimal library dependencies. Half-up rounding occurs solely during display formatting.

## ADR-003: Zero-Network & Zero-Telemetry Enforcement

- **Decision**: Prohibit all runtime network imports (`http`, `https`, `http2`, `net`, `tls`, `dgram`, `dns`) and `fetch` / `WebSocket` usage via both ESLint `no-restricted-imports` and an automated Vitest isolation suite (`test/network-isolation.test.ts`).
- **Rationale**: Users point Receipt at sensitive local AI session transcripts; strict offline execution guarantees transcripts never leave the machine.

## ADR-004: Stdio-Only MCP Integration + Host-Specific Trigger Files

- **Decision**: Expose `receipt` and `audit` tools over `StdioServerTransport` in `@modelcontextprotocol/sdk`, paired with an interactive/dry-run installer that patches host MCP configs and writes host-native command/skill/plugin definitions.
- **Rationale**: MCP stdio is supported across Claude Code, Gemini CLI, Codex CLI, Antigravity, and OpenCode without opening local HTTP ports. Where a host lacks custom slash command macros (e.g., Codex CLI), the installer emits an Agent Skill (`SKILL.md`) instead and documents the difference honestly.

## ADR-005: Offline Rendering Stack (SVG + `@resvg/resvg-js` + `pdfkit`)

- **Decision**: Build a pure-TS vector SVG generator, rasterize PNGs with `@resvg/resvg-js`, and draw vector PDFs with `pdfkit`.
- **Rationale**: Avoids launching or downloading a headless Chromium binary while still producing crisp, printable thermal-style PNG and PDF receipts offline across Linux, macOS, and Windows.

## ADR-006: `Apache-2.0` License Selection

- **Decision**: License the project under the Apache License, Version 2.0 (`LICENSE`) with accompanying `NOTICE` and `THIRD_PARTY_NOTICES.md`.
- **Rationale**: Provides permissive open-source reuse alongside an explicit patent grant and clear attribution/trademark separation (`Section 6` trademarks), aligning well with enterprise and OSS AI tooling ecosystems.

## ADR-007: Verified-Only Pricing Table + `PRICE UNKNOWN` Safeguard

- **Decision**: Populate `pricing/prices.json` exclusively with rates observed from official Anthropic, OpenAI, and Google Gemini pricing documentation on `2026-12-07`, carrying `source_url` and `retrieved_on`. Unknown models display `PRICE UNKNOWN`, are excluded from totals, and emit a visible warning.
- **Rationale**: Silently guessing rates produces misleading financial figures. Users can supply custom rates locally in `~/.receipt/config.json`.

## ADR-008: Streaming JSONL Ingestion

- **Decision**: Parse JSONL logs line-by-line via `fs.createReadStream` + `readline.createInterface` and deduplicate events via stable `dedupeKey`s.
- **Rationale**: Prevents out-of-memory failures on multi-hundred-MB agent log directories and avoids 2x inflation from streaming duplicate lines in Claude Code or cumulative snapshots in Codex CLI.

## ADR-009: Plain-Text Wordmarks Only in Theme Packs

- **Decision**: Host theme skins customize color palettes, monospace font stacks, and plain-text wordmarks only (never embedding or imitating provider logos).
- **Rationale**: Respects provider trademarks and avoids shipping binary logo assets.

## ADR-010: Prebuilt `dist/` Committed for Zero-Terminal `npx github:` Execution

- **Decision**: Track compiled `dist/` alongside `src/` and ship a standalone plain-English `docs/INSTALL_GUIDE.pdf`.
- **Rationale**: When an AI host spawns `npx -y github:<owner>/<repo> mcp`, npm installs only runtime `dependencies` (not `devDependencies` such as `typescript`). Shipping prebuilt `dist/` lets hosts auto-start the stdio MCP server straight from the GitHub URL with zero manual terminal build steps.

## ADR-011: App-Scoped Audits by Default, Lifetime `all` Window, and Standard Model Library

- **Decision**: Default `!receipt audit <window>` to the calling host app (`host`) unless the user explicitly asks for `all` (`!receipt audit week all`). Add `audit all` (lifetime window), `projects` discovery (including Codex `archived_sessions`), `functions` command reference, and expand `pricing/prices.json` with verified Anthropic, OpenAI/Codex, Gemini, and DeepSeek models as API-equivalent retail worth.
- **Rationale**: Users running Receipt inside multiple AI apps expect per-app bills by default, want to see the dollar worth of tokens even on free/flat-rate plans, and need to inspect older/archived projects.

## ADR-012: Universal Platform Adapters (`deepseek-harness`, `cline`, `continue`, `aider`) & CLI `print` Bundle

- **Decision**: Add native adapters for DeepSeek Harness (`~/.dsh/sessions/**/session*.jsonl.zstd` using pure-JS `fzstd` for Node 20+ compatibility), Cline / Roo Code (`ui_messages.json`), Continue (`~/.continue/sessions/*.json`), and Aider (`.aider.chat.history.md`), add `deepseek-harness` & `cursor` to the installer, and add `receipt print` / `--pdf` / `--html` CLI shortcuts.
- **Rationale**: Makes Receipt work out-of-the-box across 10+ AI editors, harnesses, and CLIs while providing both in-CLI terminal bills and one-command printable PDF/HTML outputs.

## ADR-013: Privacy-Safe Cached Online Catalog Sync (`src/core/online-pricing.ts`)

- **Decision**: When a transcript contains a model missing from `~/.receipt/config.json` overrides and `pricing/prices.json`, automatically fetch the read-only public OpenRouter (fallback LiteLLM) model pricing JSON catalog into `~/.receipt/price-cache.json` (24h TTL) via a single isolated module (`src/core/online-pricing.ts`), using zero user/session/model query parameters. Provide `--offline`, `RECEIPT_OFFLINE=1`, and `"onlinePricing": false` to enforce zero network calls whenever requested.
- **Rationale**: Keeps up automatically with new Frontier and OpenRouter/NIM models (`gpt-6.2-astra`, `gemini-4-hydrogen-tiered-high`, `nvidia/nemotron-3-ultra-550b-a55b`, etc.) without transmitting prompts or per-model telemetry.

## ADR-014: Interactive MCP App UI (SEP-1865), Spend Budgets, Exports & Host-Locked MCP

- **Decision**: Bundle an offline self-contained MCP App UI (`ui/receipt-app.html` using `@modelcontextprotocol/ext-apps` at build time) wired via `ui://receipt/app.html` with `aux_pane` entrypoint, add optional spend budgets (`dailyUsd`/`weeklyUsd`/`monthlyUsd`), CSV/Markdown exporters (`--csv`, `--md`), fast `receipt statusline`, `receipt doctor`, canonical model row consolidation, and `--host <id>` locking on `receipt mcp`.
- **Rationale**: Prevents cross-app misattribution when hosts omit caller metadata, cuts multi-GB log parsing latency using native `zlib.zstdDecompressSync` + line pre-filtering + cached `Intl.DateTimeFormat` + lazy imports, and upgrades in-chat UX from static links to an interactive widget alongside full CLI/terminal support.
