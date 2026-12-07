> NOTE: This document is a good-faith template and should be reviewed by a qualified lawyer before the project is published or relied upon.

# Privacy Policy & Data-Handling Statement

**Receipt** (`ai-receipt`) runs **100% locally** on your machine.

## 1. Zero Network Calls & Zero Telemetry

- Receipt makes **zero outbound or inbound network requests**.
- Receipt collects **zero analytics, crash reports, telemetry, or usage metrics**.
- Network modules (`http`, `https`, `http2`, `net`, `tls`, `dgram`, `dns`, `fetch`) are forbidden by lint rules and verified disabled by automated runtime tests.

## 2. What Receipt Reads

- Local AI tool session files on your disk (such as `~/.claude/projects/`, `~/.gemini/tmp/`, `~/.codex/sessions/`, `~/.gemini/antigravity/brain/`, `~/.local/share/opencode/storage/`, or a file you pass via `--file`).
- Your optional local configuration (`~/.receipt/config.json` or `~/.receipt/config`) and custom themes (`~/.receipt/themes/`).

## 3. What Receipt Never Stores or Prints

- Receipt **never** stores, logs, or prints your prompts, assistant responses, code snippets, or file contents on any receipt (terminal, HTML, SVG, PNG, PDF, or JSON).
- Only session metadata is extracted: model ID, call count, token counts, timestamps, project/session identifiers, and calculated cost estimates.
- When estimating tokens for plain-text/Markdown exports lacking usage metadata, text is tokenized transiently in memory and immediately discarded.

## 4. What Receipt Writes

- When rendering to a file (`--format html|svg|png|pdf|json` or via MCP), Receipt writes the receipt artifact to `~/.receipt/output/` (or your specified `--out` path).
- When running `receipt install` or `receipt uninstall` (only after showing a diff and receiving confirmation), Receipt updates the selected host MCP/command config files and writes a timestamped `.receipt-bak-*` backup alongside each modified file.
