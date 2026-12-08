# Changelog

All notable changes to **Receipt** (`ai-receipt`) will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Per-model bold unit rate cards (`rate/1M: in/out/cache`) directly beneath each model name across all receipt/audit renderers and the interactive MCP App dashboard (plus machine-readable component costs in JSON and CSV).
- Prompt Cache Savings tracking (`cacheSavingsPico` / `Cache Saved`) computed in exact pico-dollars whenever cached read tokens are billed below uncached input rates.
- Terminal UX commands and flags: `receipt models [query]`, `receipt estimate --in <N> --output <N> --cache <N>`, `receipt watch` live monitor, shorthand time windows (`receipt today|yesterday|week|month|all`), `receipt config set <key> <value>`, `--open`, `--width`, TTY auto-width, and `--json` output across `doctor`, `projects`, `sessions`, `models`, and `estimate`.
- Distribution and pricing automation: npm release workflow with provenance (`.github/workflows/release.yml`), weekly automated `pricing/prices.json` refresh workflow (`.github/workflows/refresh-prices.yml`), `scripts/refresh-bundled-prices.mjs`, and `publishConfig` / `format:check` + `npm pack --dry-run` in CI.

## [0.1.0] - 2026-12-08

### Added

- Host-agnostic core library (`src/core/`): exact `bigint` pico-dollar math, offline `gpt-tokenizer` fallback, streaming-chunk deduplication, versioned `pricing/prices.json` + automatic cached online pricing catalog sync (`src/core/online-pricing.ts`, `--offline` opt-out) with `PRICE UNKNOWN` safeguard, SHA-256 integrity hash/barcode, and DST-aware audit windowing (`today`, `yesterday`, `week`, `month`, `last N days`, `YYYY-MM-DD..YYYY-MM-DD`).
- Eight receipt renderers: Terminal ASCII/ANSI, self-contained Light/Dark printable HTML, vector SVG, offline PNG (`@resvg/resvg-js`), offline PDF (`pdfkit`), metadata-only JSON, RFC 4180 CSV (`--csv`), and GitHub-Flavored Markdown (`--md`).
- Interactive MCP App UI widget (`ui://receipt/app.html`, `ui/receipt-app.html`) with live Session/Today/Week/Month/All tabs, This App / All Apps scope toggle, visual model spend bars, budget meter, and one-click CSV/Markdown copy.
- Optional spend budgets (`budget.dailyUsd`, `weeklyUsd`, `monthlyUsd`), fast 1-line `receipt statusline`, self-diagnostic `receipt doctor`, canonical model row merging, `--host <id>` isolation on `receipt mcp`, and native `node:zlib` Zstd fast-path.
- Ten transcript adapters: Antigravity, Claude Code, Gemini CLI, Codex CLI, DeepSeek Harness (`.jsonl.zstd`), OpenCode, Cline/Roo Code, Continue, Aider, and Generic (JSON/JSONL/Markdown).
- Stdio MCP server (`receipt`, `audit`, `projects`, `functions`, `sync_prices`, app-only `receipt_app_query`), standalone CLI (`receipt print`), trigger parser (`!receipt`, `@receipt`, `#receipt`), and installer across 8 host targets (incl. Cursor `.cursor/rules/receipt.mdc` & DeepSeek Harness) with `.receipt-bak-*` backups.
- Ten drop-in JSON theme packs under `themes/` covering every built-in host.
- Comprehensive Vitest suite including runtime network-isolation verification, golden snapshots, and cross-OS GitHub Actions CI.
