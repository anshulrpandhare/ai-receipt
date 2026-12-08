> NOTE: This document is a good-faith template and should be reviewed by a qualified lawyer before the project is published or relied upon.

# Privacy Policy & Data-Handling Statement

**Receipt** (`ai-receipt`) processes all transcripts **locally** on your machine with **zero telemetry**.

## 1. Zero Telemetry & Optional Public Price Catalog Sync

- Receipt collects **zero analytics, crash reports, telemetry, or usage metrics**, and **never** sends prompts, transcripts, session IDs, or file paths over the network.
- Raw network modules (`http`, `https`, `http2`, `net`, `tls`, `dgram`, `dns`) are banned across all files by ESLint.
- Only [`src/core/online-pricing.ts`](src/core/online-pricing.ts) may perform an unauthenticated read-only HTTPS `GET` to public model pricing catalogs (`https://openrouter.ai/api/v1/models` and LiteLLM's public JSON) when an unlisted model is encountered (sending zero user or query parameters) and caches the result locally in `~/.receipt/price-cache.json` (24-hour TTL).
- Pass `--offline`, set `RECEIPT_OFFLINE=1`, or set `"onlinePricing": false` in `~/.receipt/config.json` to run with **zero network requests** (enforced and verified by automated tests in `test/network-isolation.test.ts`).

## 2. What Receipt Reads

- Local AI tool session files on your disk (such as `~/.claude/projects/`, `~/.gemini/tmp/`, `~/.codex/sessions/`, `~/.gemini/antigravity/brain/`, `~/.local/share/opencode/storage/`, or a file you pass via `--file`).
- Your optional local configuration (`~/.receipt/config.json` or `~/.receipt/config`) and custom themes (`~/.receipt/themes/`).

## 3. What Receipt Never Stores or Prints

- Receipt **never** stores, logs, or prints your prompts, assistant responses, code snippets, or file contents on any receipt (terminal, HTML, SVG, PNG, PDF, or JSON).
- Only session metadata is extracted: model ID, call count, token counts, timestamps, project/session identifiers, and calculated cost estimates.
- When estimating tokens for plain-text/Markdown exports lacking usage metadata, text is tokenized transiently in memory and immediately discarded.

## 4. What Receipt Writes

- When rendering to a file (`--format html|svg|png|pdf|json` or via MCP), Receipt writes the receipt artifact to `~/.receipt/output/` (or your specified `--out` path).
- When resolving unlisted model prices online (unless `--offline` is set), Receipt caches public catalog rates locally at `~/.receipt/price-cache.json`.
- When running `receipt install` or `receipt uninstall` (only after showing a diff and receiving confirmation), Receipt updates the selected host MCP/command config files and writes a timestamped `.receipt-bak-*` backup alongside each modified file.
