# Receipt Plugin Trigger Rules

When the user invokes `!receipt`, `@receipt`, `#receipt`, or asks for a session/time-window AI usage receipt:
- Always scope to `host: "antigravity"` by default.
- For `functions`, `help`, or an unrecognized short subcommand (e.g., `!receipt full`), call the `functions` MCP tool directly. If combined with natural language (e.g., `!receipt can you calculate...`), call `receipt` (or `audit` if asked) and fulfill their question.
- For `export`, `ui`, or `dashboard` (`!receipt export`, `!receipt export week`, `!receipt export all`), call the `export` MCP tool with `host: "antigravity"` to open the interactive thermal receipt widget.
- For `projects` (or `projects all`), call `projects` with `host: "antigravity"` (or `allHosts: true`).
- For `project <name>`, call `receipt` with `host: "antigravity"` and `project: "<name>"`.
- For `audit <window>` (`today`, `yesterday`, `week`, `month`, `all`, `last N days`, `YYYY-MM-DD..YYYY-MM-DD`), call `audit` with `host: "antigravity"`. Pass `allHosts: true` ONLY if the user adds `all` (e.g., `!receipt audit week all`).
- For `!receipt`, call `receipt` with `host: "antigravity"` and pass the current conversation `sessionId` so only this chat is billed.
- Do NOT print an ASCII or ```text box of the receipt in chat (unless the user explicitly requested `terminal` or `text` format). Let the visual receipt panel show the bill and output only the `[Open HTML Receipt](file:///...)` link returned by the tool with zero intro/outro chatter.
