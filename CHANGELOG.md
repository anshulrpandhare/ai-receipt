# Changelog

All notable changes to **Receipt** (`ai-receipt`) are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/2.0.0.html).

## [Unreleased]

### Added

- Per-model unit rate cards (`rate/1M: in/out/cache`) beneath each model name across receipt/audit renderers and the interactive MCP App widget, plus machine-readable component costs in JSON and CSV.
- Prompt Cache Savings tracking (`cacheSavingsPico` / `Cache Saved`) in exact pico-dollars when cached read tokens cost less than standard input tokens.
- Terminal commands and flags: `receipt models [query]`, `receipt estimate --in <N> --output <N> --cache <N>`, `receipt watch`, shorthand windows (`today`, `yesterday`, `week`, `month`, `all`), `receipt config set <key> <value>`, `--open`, `--width`, TTY auto-width, and `--json` support.
- Smart `!receipt` trigger fallback: short unrecognized subcommands or flags (such as `!receipt full`) display the full functions reference, while conversational prompts (such as `!receipt can you calculate...`) continue billing normally.
- Interactive `export` MCP tool vs clean `billOnly` HTML receipt mode with per-platform theme palettes (`themes/*.json` light/dark tokens), cross-host `Open HTML Receipt` launcher, OpenAI/Codex `thread` side-panel metadata, and zero duplicate ASCII text blocks in chat.
- Hardened multi-host installer (`src/installer/`): `--install-links` guidance, automatic `_npx` cache avoidance, Codex `startup_timeout_sec = 60` + `~/.codex/skills/receipt/`, Claude Code auto-skill (`~/.claude/skills/receipt/`), OpenCode skill, DeepSeek Harness structural YAML patching + `~/.dsh/skills/receipt/`, stale-path checks in `receipt doctor`, and `-xhigh` pricing suffix support.
- Automated npm release workflow (`.github/workflows/release.yml`), weekly `pricing/prices.json` refresh workflow (`.github/workflows/refresh-prices.yml`), and `scripts/refresh-bundled-prices.mjs`.
- Project media showcase in `docs/assets/` (`receipt-demo.mp4`, `receipt-demo.gif`, `receipt-cards.jpg`, updated `sample-receipt.png`).

## [0.1.0] - 2026-12-08

### Added

- Host-agnostic core library (`src/core/`): exact `bigint` pico-dollar math, offline `gpt-tokenizer` fallback, streaming-chunk deduplication, versioned `pricing/prices.json` + cached public price catalog sync (`src/core/online-pricing.ts`, `--offline` opt-out) with `PRICE UNKNOWN` safeguard, SHA-256 integrity hash/barcode, and DST-safe audit windowing.
- Eight renderers: Terminal ASCII/ANSI, Light/Dark printable HTML, vector SVG, offline PNG (`@resvg/resvg-js`), offline PDF (`pdfkit`), metadata-only JSON, CSV (`--csv`), and Markdown (`--md`).
- Interactive MCP App widget (`ui://receipt/app.html`, `ui/receipt-app.html`) with Session/Today/Week/Month/All tabs, This App / All Apps toggle, spend bars, budget indicator, and CSV/Markdown copy buttons.
- Optional spend budgets (`budget.dailyUsd`, `weeklyUsd`, `monthlyUsd`), `receipt statusline`, `receipt doctor`, canonical model row consolidation, `--host <id>` isolation on `receipt mcp`, and native `node:zlib` Zstd fast-path.
- Ten transcript adapters: Antigravity, Claude Code, Gemini CLI, Codex CLI, DeepSeek Harness (`.jsonl.zstd`), OpenCode, Cline/Roo Code, Continue, Aider, and Generic (`--file`).
- Stdio MCP server (`receipt`, `audit`, `export`, `projects`, `functions`, `sync_prices`, `receipt_app_query`), standalone CLI, trigger parser, and host installer across 8 targets with `.receipt-bak-*` backups.
- Ten JSON theme packs under `themes/`.
- Vitest test suite covering network isolation, golden snapshots, adapters, and cross-OS CI.
