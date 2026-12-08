<div align="center">

# 🧾 Receipt (`ai-receipt`)

**Local-only AI usage receipts — works inside any AI chat app AND any terminal CLI.**

[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![Local Only](https://img.shields.io/badge/telemetry-zero-brightgreen.svg)](PRIVACY.md)
[![10 Platforms](https://img.shields.io/badge/platforms-10%20supported-orange.svg)](#-supported-platforms)

_100% private · Zero telemetry · Zero background servers · Shows API-equivalent worth even on free/Pro plans._

</div>

---

## ✨ Pick Your Style: In-Chat OR Terminal CLI

### 💬 Option 1: Inside Any AI Chat _(Zero Terminal)_

1. Paste this repo link to your AI assistant _(or copy-paste a 6-line config in app settings)_.
2. Type **`!receipt`** (or **`!receipt audit week`**) directly in chat.
3. Click the **`file:///` link** in the reply to open your light/dark thermal HTML, PNG, or PDF bill!

### ⌨️ Option 2: Anywhere in Your Terminal CLI _(Works on Any Platform)_

Run directly from any terminal to see a bill right in the CLI **or** save a print-ready PDF & HTML bill:

```bash
# Print a thermal receipt right inside your CLI:
npx -y github:anshulrpandhare/ai-receipt

# Print inside CLI + save print-ready PDF & HTML bills:
npx -y github:anshulrpandhare/ai-receipt print

# Audit this week (or all-time across old projects) + export PDF / CSV / Markdown:
npx -y github:anshulrpandhare/ai-receipt audit week
npx -y github:anshulrpandhare/ai-receipt audit all --pdf
npx -y github:anshulrpandhare/ai-receipt audit week --csv
npx -y github:anshulrpandhare/ai-receipt audit week --md

# Ultra-fast 1-line terminal status bar & self-diagnostics:
npx -y github:anshulrpandhare/ai-receipt statusline
npx -y github:anshulrpandhare/ai-receipt doctor
```

<p align="center">
  <img src="docs/assets/sample-receipt.png" alt="Sample AI Usage Receipt" width="430" />
</p>

---

## 💬 In-Chat Commands (`!receipt functions`)

| What You Type                                      | What It Does                                                           |
| :------------------------------------------------- | :--------------------------------------------------------------------- |
| **`!receipt`**                                     | Bill for **this exact chat** only                                      |
| **`!receipt audit today`**                         | Today's bill for **this app only**                                     |
| **`!receipt audit week`**                          | This week's bill for **this app only**                                 |
| **`!receipt audit week all`**                      | This week's bill **across ALL your AI apps**                           |
| **`!receipt audit all`**                           | **All-time** usage for this app _(includes old & archived projects)_   |
| **`!receipt projects`**                            | List all current & older projects _(add `all` for every app)_          |
| **`!receipt project <name>`**                      | Bill a specific **old or current project**                             |
| **`!receipt html` / `png` / `pdf` / `csv` / `md`** | Render & link your bill as HTML, PNG, PDF, SVG, CSV, Markdown, or JSON |
| **`!receipt functions`**                           | Show all available commands inside chat                                |

> 💡 **Interactive In-Chat Widget & Budgets:** On MCP Apps-compatible hosts (such as Antigravity), `!receipt` and `!receipt audit` also open an interactive inline/side-pane dashboard with clickable `Session / Today / Week / Month / All` tabs, `This App / All Apps` toggle, spend bars, and optional daily/weekly/monthly budget alerts (`~/.receipt/config.json`).
>
> 💡 **Free plan or ChatGPT Pro / Claude Max?** Receipt uses verified public API rates + live catalog cache to show the **API-equivalent retail worth** of the tokens you used.

---

## 🚀 2-Minute Setup

Your AI app starts Receipt automatically when needed and closes it when you exit—**no localhost server or daemon**.

> 📄 Plain-English printable guide: **[Simple Installation Guide (PDF)](docs/INSTALL_GUIDE.pdf)**

### A. Let Your AI Assistant Install It _(Zero Typing)_

Paste this into Antigravity, Claude Code, Codex, Gemini CLI, Cursor, or DeepSeek Harness:

```text
Install the Receipt plugin from https://github.com/anshulrpandhare/ai-receipt
by following INSTALL_FOR_AI_AGENTS.md. Show me the diff before changing any file.
```

### B. Copy-Paste Inside Your App's Settings _(No Terminal)_

<details>
<summary><strong>Antigravity / Claude Desktop / Claude Code / Cursor</strong> (JSON)</summary>

Add `"receipt"` inside `"mcpServers"` (use `"npx.cmd"` instead of `"npx"` on Windows if needed):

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

- **Antigravity:** `...` → **MCP Servers** → **Manage MCP Servers** → **View raw config** (`~/.gemini/config/mcp_config.json`)
- **Claude Desktop:** **Settings** → **Developer** → **Edit Config** (`claude_desktop_config.json`)
- **Claude Code:** `~/.claude.json` (plus `~/.claude/commands/receipt.md`)
- **Cursor:** **Settings** → **Tools & MCP** → **Add Custom MCP** (`~/.cursor/mcp.json`)

</details>

<details>
<summary><strong>DeepSeek Harness</strong> (GUI)</summary>

Open **Settings → Open configuration file** (`~/.dsh/profiles/desktop/cordis.patch.yml`) and append:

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
<summary><strong>One-Command Installer / Codex CLI / Gemini CLI</strong></summary>

```bash
# Auto-detect & register all installed apps (previews diff and backs up originals):
npx -y github:anshulrpandhare/ai-receipt install --dry-run
npx -y github:anshulrpandhare/ai-receipt install

# Or Codex CLI native command:
codex mcp add receipt -- npx -y github:anshulrpandhare/ai-receipt mcp
```

</details>

---

## 📱 Supported Platforms

| Platform             | Transcripts & Token Source                                                           | Status      |
| :------------------- | :----------------------------------------------------------------------------------- | :---------- |
| **Antigravity**      | `~/.gemini/antigravity/brain/<id>/.system_generated/logs/transcript.jsonl` (`EXACT`) | ✅ Verified |
| **Claude Code**      | `~/.claude/projects/<project>/<session>.jsonl` incl. subagents (`EXACT`)             | ✅ Verified |
| **Codex CLI / App**  | `~/.codex/sessions/` & `~/.codex/archived_sessions/` (`EXACT`)                       | ✅ Verified |
| **Gemini CLI**       | `~/.gemini/tmp/<hash>/chats/*.json` / `*.jsonl` incl. `thoughts` (`EXACT`)           | ✅ Verified |
| **DeepSeek Harness** | `~/.dsh/sessions/**/session*.jsonl.zstd` (`EXACT`)                                   | ✅ Verified |
| **Cline / Roo Code** | VS Code & Cursor `globalStorage/*/tasks/*/ui_messages.json` (`EXACT`)                | ✅ Verified |
| **Continue**         | `~/.continue/sessions/*.json` (`EXACT` or offline `ESTIMATED`)                       | ✅ Verified |
| **Aider**            | `.aider.chat.history.md` (`ESTIMATED`)                                               | ✅ Verified |
| **OpenCode**         | `~/.local/share/opencode/storage/` (`EXACT`; Windows path unverified)                | ⚠️ Partial  |
| **Generic Importer** | Any `--file <path>` in `.json`, `.jsonl`, `.md`, `.txt`                              | ✅ Verified |

### ❌ Unsupported Hosts

Browser-only **ChatGPT (`chatgpt.com`)**, **Claude.ai (`claude.ai`)**, **Google Gemini (`gemini.google.com`)**, and **iOS/Android mobile apps** cannot run local plugins or read files on your computer. _(You can still export a conversation as Markdown/JSON and run `receipt --file export.md` or pass `filePath` in a desktop host.)_ _(Claude Desktop's **Code** tab logs tokens locally; plain **Chat** tabs do not.)_

---

## 🔒 Privacy, Pricing & Documentation

- **Private by Design:** Zero prompt uploads and zero telemetry. Receipt only parses metadata on your machine and never sends prompts, file paths, or usage telemetry anywhere.
- **Auto-Updated Model Pricing + Honest Fallback:** Receipt checks [`pricing/prices.json`](pricing/prices.json) first, and if your chat uses a newer/unlisted model (such as `gpt-6.2-astra`, `gemini-4-hydrogen`, or `nvidia/nemotron-3-ultra`), it fetches public model price lists from OpenRouter/LiteLLM into `~/.receipt/price-cache.json` (zero user data sent). Use `--offline` or `"onlinePricing": false` to run 100% offline. Genuinely unpriced private models still show **`PRICE UNKNOWN`** (add custom rates in `~/.receipt/config.json`). See [`DISCLAIMER.md`](DISCLAIMER.md).
- **Docs:** [`INSTALL_GUIDE.pdf`](docs/INSTALL_GUIDE.pdf) · [`INSTALL_FOR_AI_AGENTS.md`](INSTALL_FOR_AI_AGENTS.md) · [`ARCHITECTURE.md`](docs/ARCHITECTURE.md) · [`ADAPTERS.md`](docs/ADAPTERS.md) · [`PRICING.md`](docs/PRICING.md) · [`THEMING.md`](docs/THEMING.md) · [`CONFIGURATION.md`](docs/CONFIGURATION.md) · [`DECISIONS.md`](docs/DECISIONS.md)
