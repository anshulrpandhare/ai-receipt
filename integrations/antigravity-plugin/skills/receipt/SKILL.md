---
name: receipt
description: >-
  Generate a local-only AI usage receipt, project list, or time-window audit (today, week, month, all) right inside chat.
---

# Receipt Skill

1. Always pass `host: "antigravity"` by default unless the user explicitly adds `all` (`!receipt audit week all`).
2. Call `receipt` (bill only), `audit` (time-window bill), `export` (`!receipt export` interactive thermal widget), `projects`, or `functions` on the `receipt` MCP server (local stdio, zero network).
3. Present the compact text receipt and share the clickable `file:///` link returned by the tool.
