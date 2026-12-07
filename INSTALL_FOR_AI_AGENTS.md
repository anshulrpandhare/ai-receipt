# Install Instructions for AI Assistants (Zero-Terminal Guide)

When a user hands you this GitHub repository URL and asks you to install **Receipt** (`ai-receipt`), **do not ask the user to open a terminal**. Complete the installation yourself using your file/config tools while keeping the user in control of every edit.

> **Important**: Always show the user the exact config diff in chat and ask for confirmation before modifying any host config file. Always create a `.receipt-bak-<timestamp>` backup first.

---

## Step 1: Detect Installed Hosts on the Machine

Check which of these configuration files or folders exist on the user's machine:

| Host               | Config File Path                                                                                                                                                                             | Format | Top-Level Key           |
| :----------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----- | :---------------------- |
| **Antigravity**    | `~/.gemini/config/mcp_config.json`                                                                                                                                                           | JSON   | `mcpServers.receipt`    |
| **Claude Code**    | `~/.claude.json`                                                                                                                                                                             | JSON   | `mcpServers.receipt`    |
| **Claude Desktop** | Windows: `%APPDATA%\Claude\claude_desktop_config.json`<br/>macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`<br/>Linux: `~/.config/Claude/claude_desktop_config.json` | JSON   | `mcpServers.receipt`    |
| **Gemini CLI**     | `~/.gemini/settings.json`                                                                                                                                                                    | JSON   | `mcpServers.receipt`    |
| **Codex CLI**      | `~/.codex/config.toml`                                                                                                                                                                       | TOML   | `[mcp_servers.receipt]` |
| **OpenCode**       | `~/.config/opencode/opencode.json`                                                                                                                                                           | JSON   | `mcp.receipt`           |

---

## Step 2: Register the Stdio MCP Server (Auto-Starts With Host)

Receipt ships pre-compiled in `dist/` so `npx` can launch its **stdio MCP server** directly from the GitHub URL with no build step and no background daemon.

### For JSON Hosts (`Antigravity`, `Claude Code`, `Claude Desktop`, `Gemini CLI`)

Add `"receipt"` inside `"mcpServers"` (preserving all existing servers):

```json
{
  "mcpServers": {
    "receipt": {
      "command": "npx",
      "args": ["-y", "github:<owner>/<repo>", "mcp"]
    }
  }
}
```

### For Codex CLI (`~/.codex/config.toml`)

Add (preserving existing config):

```toml
[mcp_servers.receipt]
command = "npx"
args = ["-y", "github:<owner>/<repo>", "mcp"]
```

### For OpenCode (`~/.config/opencode/opencode.json`)

Add inside `"mcp"`:

```json
{
  "mcp": {
    "receipt": {
      "type": "local",
      "command": ["npx", "-y", "github:<owner>/<repo>", "mcp"],
      "enabled": true
    }
  }
}
```

_(If you have shell tool access and prefer the automated installer, run `npx -y github:<owner>/<repo> install --dry-run`, show the diff to the user, and then run `npx -y github:<owner>/<repo> install --yes` once confirmed.)_

---

## Step 3: Add In-Chat Triggers (Where Supported)

Create the native trigger file for the user's host so `!receipt`, `@receipt`, `#receipt`, or `/receipt` works seamlessly in chat:

- **Antigravity**: Copy `integrations/antigravity-plugin/` into `~/.gemini/config/plugins/receipt/` (updating `mcp_config.json` with the repo URL).
- **Claude Code**: Write `~/.claude/commands/receipt.md` instructing Claude to call the `receipt` or `audit` MCP tool on `/user:receipt` or `!receipt`.
- **Gemini CLI**: Write `~/.gemini/commands/receipt.toml` mapping `/receipt` to the `receipt` / `audit` MCP tools.
- **Codex CLI**: Write `~/.agents/skills/receipt/SKILL.md` so `!receipt` / `@receipt` / `#receipt` triggers the MCP tools.

---

## Step 4: Verify Installation & Respond to the User

1. Tell the user which hosts were configured and where backups were saved.
2. Remind the user to reload/restart the host once if the host does not hot-reload `mcpServers`.
3. Test by calling the `receipt` MCP tool (or instruct the user to type `!receipt` in chat).
4. Always present both the compact text receipt **and** the clickable `file:///` link returned by the tool.

---

## Uninstalling

Remove the `receipt` entry from the host MCP config (or restore the `.receipt-bak-*` backup) and delete the trigger/plugin files created in Step 3.
