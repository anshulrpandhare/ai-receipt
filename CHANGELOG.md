# Changelog

All notable changes to **Receipt** (`ai-receipt`) will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-12-08

### Added

- Host-agnostic core library (`src/core/`): exact `bigint` pico-dollar math, offline `gpt-tokenizer` fallback, streaming-chunk deduplication, versioned `pricing/prices.json` + automatic cached online pricing catalog sync (`src/core/online-pricing.ts`, `--offline` opt-out) with `PRICE UNKNOWN` safeguard, SHA-256 integrity hash/barcode, and DST-aware audit windowing (`today`, `yesterday`, `week`, `month`, `last N days`, `YYYY-MM-DD..YYYY-MM-DD`).
- Six thermal-receipt renderers: Terminal ASCII/ANSI, self-contained Light/Dark printable HTML, vector SVG, offline PNG (`@resvg/resvg-js`), offline PDF (`pdfkit`), and metadata-only JSON.
- Ten transcript adapters: Antigravity, Claude Code, Gemini CLI, Codex CLI, DeepSeek Harness (`.jsonl.zstd` via offline `fzstd`), OpenCode, Cline/Roo Code, Continue, Aider, and Generic (JSON/JSONL/Markdown).
- Stdio MCP server (`receipt`, `audit`, `projects`, `functions` tools), standalone CLI (including `receipt print` / `--print` / `--pdf` / `--html` to print bills straight from any terminal), trigger parser (`!receipt`, `@receipt`, `#receipt`), and interactive/dry-run config installer across 8 host targets (including Cursor & DeepSeek Harness) with `.receipt-bak-*` backups.
- Ten drop-in JSON theme packs under `themes/` covering every built-in host.
- Comprehensive Vitest suite including runtime network-isolation verification, golden snapshots, and cross-OS GitHub Actions CI.
