# Install Instructions for AI Assistants (Zero-Terminal Guide)

When a user hands you this GitHub repository URL (`https://github.com/anshulrpandhare/ai-receipt`) and asks you to install **Receipt** (`ai-receipt`), **do not ask the user to open a terminal**. Complete the installation yourself using your file/config tools while keeping the user in control of every edit.

> **Important**: Always show the user the exact config diff in chat and ask for confirmation before modifying any host config file. Always create a `.receipt-bak` backup first.

---

## Step 1: Detect Installed Hosts on the Machine

Check which of these configuration files or folders exist on the user's machine:

| Host                 | Config File Path                                                                                                                                                                             | Format | Top-Level Key                               |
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

## Step 2: Register the Stdio MCP Server (Auto-Starts With Host)

Receipt ships pre-compiled in `dist/` so `npx` can launch its **stdio MCP server** directly from GitHub with no build step and no background daemon. _(On Windows, use `"npx.cmd"` so hosts spawning without a shell find Node cleanly.)_

### For JSON Hosts (`Antigravity`, `Claude Code`, `Claude Desktop`, `Gemini CLI`)

Add `"receipt"` inside `"mcpServers"` (preserving all existing servers):

```json
{
  "mcpServers": {
    "receipt": {
      "command": "npx",
      "args": ["-y", "github:anshulrpandhare/ai-receipt", "mcp"]
    }
  }
}
```

### For Codex CLI (`~/.codex/config.toml`)

```toml
[mcp_servers.receipt]
command = "npx"
args = ["-y", "github:anshulrpandhare/ai-receipt", "mcp"]
```

### For DeepSeek Harness (`~/.dsh/profiles/desktop/cordis.patch.yml`)

```yaml
- insert:
    - id: mcp-receipt
      name: '@deepseek-ai/dsh-mcp-client'
      config:
        serverName: receipt
        transport: stdio
        command: npx
        args: ['-y', 'github:anshulrpandhare/ai-receipt', 'mcp']
```

### For OpenCode (`~/.config/opencode/opencode.json`)

```json
{
  "mcp": {
    "receipt": {
      "type": "local",
      "command": ["npx", "-y", "github:anshulrpandhare/ai-receipt", "mcp"],
      "enabled": true
    }
  }
}
```

---

## Step 3: Add In-Chat Triggers & App-Scoping Rules

Always register each host with `--host <host-id>` in `args` so it stays strictly scoped even if an LLM omits the `host` argument, and configure triggers so:

1. **`!receipt`** bills ONLY the current chat (pass `host` + current `sessionId` when known).
2. **`!receipt audit <window>`** bills ONLY the current app (`host: "<this-host>"`) unless the user adds `all` (`!receipt audit week all` -> `allHosts: true`).
3. **`!receipt projects`** lists current and older/archived projects (`projects` MCP tool).
4. **`!receipt project <name>`** bills a specific old or current project (`receipt` with `project`).
5. **`!receipt functions`** prints all available commands (`functions` MCP tool).

Target trigger files:

- **Antigravity**: Copy `integrations/antigravity-plugin/` into `~/.gemini/config/plugins/receipt/`.
- **Claude Code**: Write `~/.claude/commands/receipt.md` (see `src/installer/templates.ts`).
- **Gemini CLI**: Write `~/.gemini/commands/receipt.toml` (see `src/installer/templates.ts`).
- **Codex CLI**: Write `~/.agents/skills/receipt/SKILL.md` (see `src/installer/templates.ts`).

---

## Step 4: Verify Installation & Respond to the User

1. Tell the user which hosts were configured and where `.receipt-bak` backups were saved.
2. Remind the user to reload/restart each app once so it connects to the new MCP tools (`receipt`, `audit`, `projects`, `functions`).
3. Always present both the compact text receipt **and** the clickable `file:///` link returned by the tool.
