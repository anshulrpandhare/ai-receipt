> NOTE: This document is a good-faith template and should be reviewed by a qualified lawyer before the project is published or relied upon.

# Security Policy

## Threat Model & Guarantees

1. **Local Data Exfiltration**: Because Receipt reads local session histories, it enforces strict network isolation. All Node network modules and `fetch` are prohibited at lint time and tested at runtime (`test/network-isolation.test.ts`).
2. **Prompt / Secret Leakage**: Message contents are never stored on receipts or included in JSON/HTML/PNG/PDF outputs.
3. **Config-Editing Safety**: `receipt install` / `uninstall`:
   - Never overwrites user configuration silently without showing a full line-by-line diff and requesting confirmation (unless `--yes` is explicitly passed).
   - Preserves existing `mcpServers` / TOML tables and unrelated keys.
   - Always creates a timestamped backup (`.receipt-bak-<timestamp>`) before editing any existing file.
   - Supports `--dry-run` to inspect changes safely.
4. **Supply Chain**:
   - Minimal runtime dependency tree (6 direct packages, pinned via `package-lock.json`).
   - CI runs `npm ci`, `npm run lint`, `npm run typecheck`, `npm run build`, and `npm run test:coverage` across Linux, macOS, and Windows with `contents: read` permissions and zero publish steps.
5. **HTML/SVG Injection Safety**:
   - All dynamic strings rendered in HTML and SVG outputs (`projectName`, `sessionId`, `model`, warnings) are strictly XML/HTML-escaped (`<`, `>`, `&`, `"`, `'`).

## Reporting a Vulnerability

If you discover a security vulnerability, please **do not** open a public GitHub issue with exploit details. Instead, contact the repository maintainer privately via GitHub Security Advisories ("Report a vulnerability" in the repository's Security tab) with steps to reproduce. We aim to acknowledge reports within 72 hours.
