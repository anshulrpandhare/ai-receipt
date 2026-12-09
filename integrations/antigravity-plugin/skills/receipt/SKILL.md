---
name: receipt
description: >-
  Generate a local-only AI usage receipt, project list, or time-window audit (today, week, month, all) right inside chat.
---

# Receipt Skill

1. Always pass `host: "antigravity"` by default unless the user explicitly adds `all` (`!receipt audit week all`).
2. Call `receipt` (html bill + thermal card), `audit` (time-window bill), `export` (`!receipt export` interactive thermal widget), `projects`, or `functions` (for `functions`/`help` or invalid short subcommands like `!receipt full`; if combined with natural language like `!receipt can you calculate...`, run `receipt` and answer normally).
3. Do NOT print an ASCII or ```text box of the receipt in chat (unless `terminal` or `text` format was explicitly requested). Let the visual receipt panel display the bill and output only the clickable `[Open HTML Receipt](file:///...)` link with zero intro/outro chatter.
