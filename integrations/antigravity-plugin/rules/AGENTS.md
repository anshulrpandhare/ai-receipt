# Receipt Plugin Trigger Rules

When the user invokes `!receipt`, `@receipt`, `#receipt`, or asks for a session/time-window AI usage receipt:
- For a session receipt, call the `receipt` MCP tool (`host: "antigravity"`).
- For an audit window (`audit today`, `audit yesterday`, `audit week`, `audit month`, `audit last N days`, `audit YYYY-MM-DD..YYYY-MM-DD`), call the `audit` MCP tool.
- Return the compact text receipt and the path to the rendered HTML/PNG/PDF file.
