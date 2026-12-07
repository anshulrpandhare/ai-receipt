# Changelog

All notable changes to **Receipt** (`ai-receipt`) will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-12-07

### Added

- Host-agnostic core library (`src/core/`): exact `bigint` pico-dollar math, offline `gpt-tokenizer` fallback, streaming-chunk deduplication, versioned `pricing/prices.json` with `PRICE UNKNOWN` safeguard, SHA-256 integrity hash/barcode, and DST-aware audit windowing (`today`, `yesterday`, `week`, `month`, `last N days`, `YYYY-MM-DD..YYYY-MM-DD`).
- Six thermal-receipt renderers: Terminal ASCII/ANSI, self-contained Light/Dark printable HTML, vector SVG, offline PNG (`@resvg/resvg-js`), offline PDF (`pdfkit`), and metadata-only JSON.
- Streaming transcript adapters for Antigravity, Claude Code, Gemini CLI, Codex CLI, OpenCode, and Generic (JSON/JSONL/Markdown).
- Stdio MCP server (`receipt` and `audit` tools), standalone CLI, trigger parser (`!receipt`, `@receipt`, `#receipt`), and interactive/dry-run config installer with `.receipt-bak-*` backups.
- Six drop-in JSON theme packs under `themes/`.
- Comprehensive Vitest suite (45 tests, >97% core coverage) including runtime network-isolation verification, golden snapshots, and cross-OS GitHub Actions CI.
