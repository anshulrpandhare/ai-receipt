# Install Guide for AI Assistants

When a user gives you this repository (`https://github.com/anshulrpandhare/ai-receipt`) and asks to install **Receipt** (`ai-receipt`), complete the setup using your config/file tools without asking the user to open a terminal.

> Show the config diff in chat and wait for user confirmation before modifying any host file. Create a `.receipt-bak` backup before editing.

---

## 1. Check Installed Hosts

| Host                 | Config File Path                                                                                                                                                                             | Format | Key                                         |
| :------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----- | :------------------------------------------ |
| **Antigravity**      | `~/.gemini/config/mcp_config.json`                                                                                                                                                           | JSON   | `mcpServers.receipt`                        |
| **Claude Code**      | `~/.claude.json`                                                                                                                                                                             | JSON   | `mcpServers.receipt`                        |
| **Claude Desktop**   | Windows: `%APPDATA%\Claude\claude_desktop_config.json`<br/>macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`<br/>Linux: `~/.config/Claude/claude_desktop_config.json` | JSON   | `mcpServers.receipt`                        |
| **Gemini CLI**       | `~/.gemini/settings.json`                                                                                                                                                                    | JSON   | `mcpServers.receipt`                        |
| **Codex CLI**        | `~/.codex/config.toml`                                                                                                                                                                       | TOML   | `[mcp_servers.receipt]`                     |
| **DeepSeek Harness** | `~/.dsh/profiles/<profile>/cordis.patch.yml`                                                                                                                                                 | YAML   | `- insert:` (`@deepseek-ai/dsh-mcp-client`) |
| **Cursor**           | `~/.cursor/mcp.json`                                                                                                                                                                         | JSON   | `mcpServers.receipt`                        |
| **OpenCode**         | `~/.config/opencode/opencode.json`                                                                                                                                                           | JSON   | `mcp.receipt`                               |

---

## 2. Register the Stdio MCP Server

`dist/` is prebuilt so `npx` starts the stdio MCP server directly from GitHub with no build step. On Windows, use `"npx.cmd"` so hosts spawning without a shell find Node cleanly. Replace `<host-id>` with the matching host name (`antigravity`, `claude-code`, `gemini-cli`, `codex-cli`, `deepseek-harness`, `cursor`, `opencode`).

### JSON Hosts (Antigravity, Claude Code, Claude Desktop, Gemini CLI, Cursor)

Add `"receipt"` inside `"mcpServers"` while keeping existing servers intact:

```json
{
  "mcpServers": {
    "receipt": {
      "command": "npx",
      "args": ["-y", "github:anshulrpandhare/ai-receipt", "mcp", "--host", "<host-id>"]
    }
  }
}
```

### Codex CLI (`~/.codex/config.toml`)

```toml
[mcp_servers.receipt]
command = "npx"
args = ["-y", "github:anshulrpandhare/ai-receipt", "mcp", "--host", "codex-cli"]
```

### DeepSeek Harness (`~/.dsh/profiles/desktop/cordis.patch.yml`)

```yaml
- insert:
    - id: mcp-receipt
      name: '@deepseek-ai/dsh-mcp-client'
      config:
        serverName: receipt
        transport: stdio
        command: npx
        args: ['-y', 'github:anshulrpandhare/ai-receipt', 'mcp', '--host', 'deepseek-harness']
```

### OpenCode (`~/.config/opencode/opencode.json`)

```json
{
  "mcp": {
    "receipt": {
      "type": "local",
      "command": ["npx", "-y", "github:anshulrpandhare/ai-receipt", "mcp", "--host", "opencode"],
      "enabled": true
    }
  }
}
```

---

## 3. Install Chat Triggers & Scoping Rules

Pass `--host <host-id>` in `args` so every bill defaults to the calling app, and install the matching trigger file:

- **Antigravity**: Copy `integrations/antigravity-plugin/` to `~/.gemini/config/plugins/receipt/`
- **Claude Code**: Write `~/.claude/commands/receipt.md` (see `src/installer/templates.ts`)
- **Gemini CLI**: Write `~/.gemini/commands/receipt.toml` (see `src/installer/templates.ts`)
- **Codex CLI**: Write `~/.agents/skills/receipt/SKILL.md` (see `src/installer/templates.ts`)
- **Cursor**: Write `.cursor/rules/receipt.mdc` in the workspace (see `src/installer/templates.ts`)

Trigger behavior across all hosts:

1. `!receipt` bills only the current chat (`receipt` with `host` and `sessionId`).
2. `!receipt export` opens the interactive thermal widget (`export`).
3. `!receipt audit <window>` bills only the current app unless `all` is appended (`!receipt audit week all`).
4. `!receipt projects` lists current and older projects; `!receipt project <name>` bills one project.
5. `!receipt functions` (or any short unknown option like `!receipt full`) prints the command reference (`functions`).
6. Natural-language questions after `!receipt` (like `!receipt can you calculate...`) still run `receipt` normally.
7. Do NOT print an ASCII or ```text receipt block in chat (unless `terminal` or `text` format was requested); let the UI panel display the bill and output only the clickable `[Open ... Receipt](file:///...)` link returned by the tool.

---

## 4. Verify & Finish

1. Report which hosts were configured and where `.receipt-bak` backups were saved.
2. Ask the user to reload or restart each modified app so the updated MCP server and rules load.
