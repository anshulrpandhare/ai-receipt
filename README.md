<div align="center">

# 🧾 Receipt (`ai-receipt`)

**Type `!receipt` in your AI chat to print a realistic, local-only token & cost bill.**

[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![Local Only](https://img.shields.io/badge/network-zero%20calls-brightgreen.svg)](PRIVACY.md)
[![Zero Terminal](https://img.shields.io/badge/setup-zero%20terminal-orange.svg)](#-2-minute-setup-no-terminal-needed)

_Works inside Antigravity, Claude Code, Codex, Gemini CLI, DeepSeek Harness, Claude Desktop & Cursor._  
_100% private · Zero telemetry · Zero background servers · Shows API-equivalent worth even on free/Pro plans._

</div>

---

## ✨ How It Works (3 Simple Steps)

1. **Paste this repo link into your AI assistant** _(or paste a 6-line config in your app settings)_.
2. **Type `!receipt`** right inside any chat—no terminal, no extra app, no localhost server.
3. **Click the link in chat** to open your printable light/dark HTML, PNG, or PDF thermal receipt!

<p align="center">
  <img src="docs/assets/sample-receipt.png" alt="Sample AI Usage Receipt" width="430" />
</p>

---

## 💬 What You Can Type in Chat (`!receipt functions`)

| Command                             | What It Gives You                                                   |
| :---------------------------------- | :------------------------------------------------------------------ |
| **`!receipt`**                      | Bill for **this exact chat** only                                   |
| **`!receipt audit today`**          | Today's bill for **this app only**                                  |
| **`!receipt audit week`**           | This week's bill for **this app only**                              |
| **`!receipt audit week all`**       | This week's bill **across ALL your AI apps combined**               |
| **`!receipt audit all`**            | **All-time** usage for this app _(great for checking old projects)_ |
| **`!receipt projects`**             | List all current & old projects _(add `all` for every app)_         |
| **`!receipt project <name>`**       | Bill a specific **old or current project** by name                  |
| **`!receipt html` / `png` / `pdf`** | Save & link your bill as HTML, PNG, PDF, SVG, or JSON               |
| **`!receipt functions`**            | Show this full list of commands right inside chat                   |

> 💡 **Using a free plan or ChatGPT Pro / Claude Max?** Receipt looks up standard API prices to show you the **API-equivalent retail worth** of the tokens you used!

---

## 🚀 2-Minute Setup (No Terminal Needed)

Your AI app launches Receipt automatically when needed and closes it when you exit.

> 📄 Prefer a printable plain-English walkthrough? Open **[Simple Installation Guide (PDF)](docs/INSTALL_GUIDE.pdf)**.

### Option A: Let Your AI Assistant Install It _(Fastest)_

Open your AI assistant, paste this link, and send:

```text
Install the Receipt plugin from https://github.com/anshulrpandhare/ai-receipt
by following INSTALL_FOR_AI_AGENTS.md. Show me the diff before changing any file.
```

---

### Option B: Copy-Paste Inside Your App's Settings _(No Terminal)_

<details>
<summary><strong>Antigravity</strong> (GUI)</summary>

1. Click **`...` (Additional Options)** → **MCP Servers** → **Manage MCP Servers** → **View raw config** (`~/.gemini/config/mcp_config.json`).
2. Paste this inside `"mcpServers"` and save:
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
   _(On Windows, use `"npx.cmd"` instead of `"npx"` if your app prefers `.cmd`.)_
3. _(Optional triggers)_ Copy `integrations/antigravity-plugin/` to `~/.gemini/config/plugins/receipt/`.

</details>

<details>
<summary><strong>Claude Desktop / Claude Code</strong></summary>

- **Claude Desktop (GUI):** Open **Settings → Developer → Edit Config** (`claude_desktop_config.json`), paste the `"receipt"` block above under `"mcpServers"`, save, and restart.
- **Claude Code:** Add the `"receipt"` block to `~/.claude.json` under `"mcpServers"`, and copy our slash command to `~/.claude/commands/receipt.md`.
- _Note:_ Claude Desktop's **Code** tab / Claude Code logs full token usage locally in `~/.claude/projects/`; the plain **Chat** tab does not write local token counts.

</details>

<details>
<summary><strong>DeepSeek Harness</strong> (GUI)</summary>

1. Go to **Settings → Open configuration file** (`cordis.patch.yml`).
2. Add at the bottom and save:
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

</details>

<details>
<summary><strong>Cursor / VS Code</strong> (GUI)</summary>

Open **Settings → Tools & Integrations / MCP → Add New MCP Server**, pick **Command (stdio)**, set command to `npx` and args to `-y github:anshulrpandhare/ai-receipt mcp`.

</details>

<details>
<summary><strong>Codex CLI & Gemini CLI</strong> (Optional 1-Line Terminal Setup)</summary>

- **Codex CLI:**
  ```bash
  codex mcp add receipt -- npx -y github:anshulrpandhare/ai-receipt mcp
  ```
- **Gemini CLI:**
  ```bash
  npx -y github:anshulrpandhare/ai-receipt install --host gemini-cli
  ```

</details>

---

## 📱 Supported & Unsupported Apps

| App                                                                                      |       Works?       | Notes                                                                                                                                                                   |
| :--------------------------------------------------------------------------------------- | :----------------: | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Antigravity**                                                                          |       ✅ Yes       | Exact token counts + auto-triggers (`!receipt`)                                                                                                                         |
| **Claude Code**                                                                          |       ✅ Yes       | Exact token counts (incl. subagents) + `/user:receipt`                                                                                                                  |
| **Codex CLI / App**                                                                      |       ✅ Yes       | Exact token counts (incl. old `archived_sessions`)                                                                                                                      |
| **Gemini CLI**                                                                           |       ✅ Yes       | Exact token counts (incl. `thoughts`) + `/receipt`                                                                                                                      |
| **OpenCode**                                                                             |     ⚠️ Partial     | Linux/macOS XDG storage verified; Windows path unverified                                                                                                               |
| **DeepSeek Harness / Claude Desktop**                                                    |    ⚠️ MCP Tool     | Runs Receipt MCP inside chat to bill supported logs or `--file` exports; plain Desktop Chat tab & `~/.dsh/` native logs are not parsed yet                              |
| **Browser Web & Mobile Apps** _(chatgpt.com, claude.ai, gemini.google.com, iOS/Android)_ | ❌ **Unsupported** | Web/mobile apps cannot run local stdio MCP plugins or read files on your computer _(work-around: export a chat as JSON/Markdown and pass `filePath` in a desktop host)_ |

---

## 🔒 Privacy, Pricing & Accuracy

- **Zero Network & Zero Content Leakage:** Receipt never connects to the internet (enforced by ESLint + runtime tests) and never prints or saves your prompts or code—only token counts, models, timestamps, and costs.
- **Standard Price Library + `PRICE UNKNOWN` Safety:** [`pricing/prices.json`](pricing/prices.json) includes verified official rates for Claude, OpenAI/Codex, Gemini, and DeepSeek models. If a private/preview model has no verified public rate, Receipt marks it **`PRICE UNKNOWN`** and excludes it from totals instead of guessing—you can add custom rates anytime in `~/.receipt/config.json`.
- **Estimates Only:** Receipts show API-equivalent estimates for personal bookkeeping, not official invoices or tax documents. See [`DISCLAIMER.md`](DISCLAIMER.md).

---

## 📚 Full Documentation & Developer CLI

- **Guides:** [`docs/INSTALL_GUIDE.pdf`](docs/INSTALL_GUIDE.pdf) · [`INSTALL_FOR_AI_AGENTS.md`](INSTALL_FOR_AI_AGENTS.md) · [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) · [`docs/PRICING.md`](docs/PRICING.md) · [`docs/THEMING.md`](docs/THEMING.md) · [`docs/CONFIGURATION.md`](docs/CONFIGURATION.md) · [`docs/ADAPTERS.md`](docs/ADAPTERS.md)

<details>
<summary><strong>Developer Reference (Optional CLI — End Users Never Need This)</strong></summary>

```bash
npm ci && npm run build
npm run lint && npm run typecheck && npm test
node ./bin/receipt.js --host claude-code --file ./fixtures/claude-code-session.jsonl
node ./bin/receipt.js audit week all --format html
node ./bin/receipt.js projects --all
node ./bin/receipt.js functions
```

</details>
