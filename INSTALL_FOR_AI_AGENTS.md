# Install Guide for AI Assistants

When a user gives you this repository (`https://github.com/anshulrpandhare/ai-receipt`) and asks to install **Receipt** (`ai-receipt`), follow the steps below so every installed AI app on their machine gets configured reliably.

> Always show planned changes (or `--dry-run` diff) and get user confirmation before editing host config files unless the user explicitly asked for automatic install. `receipt install` automatically writes timestamped `.receipt-bak-*` backups.

---

## Method 1: Recommended (2 Commands via Shell Tool)

If you have terminal/shell access, run:

```bash
npm install -g --install-links github:anshulrpandhare/ai-receipt
receipt install --yes
receipt doctor
```

Notes for Windows:

- If PowerShell blocks `.ps1` shims, run `npm.cmd install -g --install-links github:anshulrpandhare/ai-receipt`, `receipt.cmd install --yes`, and `receipt.cmd doctor`.
- Why `--install-links` matters: npm 11 on Windows otherwise creates a temporary symlink to `_cacache` that breaks later with `MODULE_NOT_FOUND`. Installing permanently lets `receipt install` point every app straight to `node .../bin/receipt.js`, booting in ~120ms (avoiding Codex and DeepSeek Harness startup timeouts).
- If installing to specific hosts only, pass `--host antigravity,claude-code,codex-cli,deepseek-harness`.

---

## Method 2: Zero-Terminal Manual Setup (File Edits Only)

If you have file-editing tools without shell access, apply both the MCP server entry and the host trigger/skill files below.

On **Windows**, replace `"npx"` with `"npx.cmd"` when configuring stdio MCP commands (hosts without a shell fail to spawn bare `"npx"` or `.cmd` resolution otherwise). Replace `<host-id>` with the matching host name.

### 1. Check Installed Hosts

| Host                 | Config File Path                                                                                                                                                                             | Format | Key                                         |
| :------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----- | :------------------------------------------ |
| **Antigravity**      | `~/.gemini/config/mcp_config.json`                                                                                                                                                           | JSON   | `mcpServers.receipt`                        |
| **Claude Code**      | `~/.claude.json`                                                                                                                                                                             | JSON   | `mcpServers.receipt`                        |
| **Claude Desktop**   | Windows: `%APPDATA%\Claude\claude_desktop_config.json`<br/>macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`<br/>Linux: `~/.config/Claude/claude_desktop_config.json` | JSON   | `mcpServers.receipt`                        |
| **Gemini CLI**       | `~/.gemini/settings.json`                                                                                                                                                                    | JSON   | `mcpServers.receipt`                        |
| **Codex CLI / App**  | `~/.codex/config.toml`                                                                                                                                                                       | TOML   | `[mcp_servers.receipt]`                     |
| **DeepSeek Harness** | `~/.dsh/profiles/<profile>/cordis.patch.yml`                                                                                                                                                 | YAML   | `- insert:` (`@deepseek-ai/dsh-mcp-client`) |
| **Cursor**           | `~/.cursor/mcp.json`                                                                                                                                                                         | JSON   | `mcpServers.receipt`                        |
| **OpenCode**         | `~/.config/opencode/opencode.json`                                                                                                                                                           | JSON   | `mcp.receipt`                               |

### 2. Add the MCP Server Config

#### JSON Hosts (Antigravity, Claude Code, Claude Desktop, Gemini CLI, Cursor)

Add `"receipt"` inside `"mcpServers"` while keeping existing servers intact (omit `--host` for `cursor`, use `claude-code` for Claude Desktop):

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

#### Codex CLI / App (`~/.codex/config.toml`)

Include `startup_timeout_sec = 60` so Codex does not time out after its 10s default when `npx` downloads packages:

```toml
[mcp_servers.receipt]
command = "npx"
args = ["-y", "github:anshulrpandhare/ai-receipt", "mcp", "--host", "codex-cli"]
startup_timeout_sec = 60
tool_timeout_sec = 120
```

#### DeepSeek Harness (`~/.dsh/profiles/desktop/cordis.patch.yml`)

Append this top-level entry (replace any existing `id: mcp-receipt` block):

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

#### OpenCode (`~/.config/opencode/opencode.json`)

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

### 3. Install Chat Triggers & Skills (`src/installer/templates.ts`)

Write the matching trigger files for every configured host so `!receipt`, `@receipt`, and `#receipt` work natively:

- **Antigravity**: Copy `integrations/antigravity-plugin/` to `~/.gemini/config/plugins/receipt/`
- **Claude Code**: Write `~/.claude/commands/receipt.md` and `~/.claude/skills/receipt/SKILL.md`
- **Codex CLI / App**: Write `~/.codex/skills/receipt/SKILL.md`, `~/.codex/skills/receipt/agents/openai.yaml` (`policy:\n  allow_implicit_invocation: true\n`), and `~/.agents/skills/receipt/SKILL.md`
- **DeepSeek Harness**: Write `~/.dsh/skills/receipt/SKILL.md`
- **Gemini CLI**: Write `~/.gemini/commands/receipt.toml`
- **Cursor**: Write `~/.cursor/rules/receipt.mdc`
- **OpenCode**: Write `~/.config/opencode/skills/receipt/SKILL.md`

Trigger rules across all hosts:

1. `!receipt` bills only the current chat (`receipt` with `host` and `sessionId`).
2. `!receipt export` opens the interactive widget (`export`).
3. `!receipt audit <window>` bills only the current app unless `all` is appended (`!receipt audit week all`).
4. `!receipt projects` lists current and older projects; `!receipt project <name>` bills one project.
5. `!receipt functions` (or short unknown options like `!receipt full`) prints the command list (`functions`).
6. Natural-language questions after `!receipt` (like `!receipt can you calculate...`) still run `receipt` normally.
7. Do NOT print an ASCII or ```text receipt block in chat (unless `terminal` or `text` format was requested); on DeepSeek Harness call `present_files` on the returned `File path` so the clickable HTML card opens on the side, and on other hosts let the UI panel display the bill with only the `[Open ... Receipt](file:///...)` link.

---

## Step 4: Verify & Finish

1. Run `receipt doctor` (if shell access is available) or verify each modified config parses as valid JSON/TOML/YAML.
2. Report which hosts were configured and where `.receipt-bak-*` backups were saved.
3. Ask the user to reload or restart each modified app once so the new MCP server and skills load.
