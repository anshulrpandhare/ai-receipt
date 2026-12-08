# Receipt Plugin Trigger Rules

When the user invokes `!receipt`, `@receipt`, `#receipt`, or asks for a session/time-window AI usage receipt:
- Always scope to `host: "antigravity"` by default.
- For `functions` or `help`, call the `functions` MCP tool.
- For `export`, `ui`, or `dashboard` (`!receipt export`, `!receipt export week`, `!receipt export all`), call the `export` MCP tool with `host: "antigravity"` to open the interactive thermal receipt widget.
- For `projects` (or `projects all`), call `projects` with `host: "antigravity"` (or `allHosts: true`).
- For `project <name>`, call `receipt` with `host: "antigravity"` and `project: "<name>"`.
- For `audit <window>` (`today`, `yesterday`, `week`, `month`, `all`, `last N days`, `YYYY-MM-DD..YYYY-MM-DD`), call `audit` with `host: "antigravity"`. Pass `allHosts: true` ONLY if the user adds `all` (e.g., `!receipt audit week all`).
- For `!receipt`, call `receipt` with `host: "antigravity"` and pass the current conversation `sessionId` so only this chat is billed.
- Return the compact text receipt and the clickable `file:///` link returned by the tool.
