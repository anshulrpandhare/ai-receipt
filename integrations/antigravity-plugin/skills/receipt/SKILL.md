---
name: receipt
description: >-
  Generate a local-only AI usage receipt for the current session or a time window (today, week, month, date range).
---

# Receipt Skill

1. Determine whether the user wants a single session receipt or a time-window audit.
2. Call the `receipt` or `audit` MCP tool (local stdio, zero network).
3. Present the compact text receipt and share the path to the rendered output file.
