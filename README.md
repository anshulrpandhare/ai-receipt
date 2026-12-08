<div align="center">

# Receipt

**Turn your local AI sessions into real, itemized bills inside any AI chat or terminal.**

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-blue.svg" alt="License" /></a>
  <a href="PRIVACY.md"><img src="https://img.shields.io/badge/telemetry-zero-brightgreen.svg" alt="Zero Telemetry" /></a>
  <a href="#supported-platforms"><img src="https://img.shields.io/badge/platforms-10%20supported-orange.svg" alt="10 Platforms Supported" /></a>
</p>

_See what your tokens are actually worth, even on free, Pro, or subscription plans._

<br />

<img src="docs/assets/sample-receipt.png" alt="Receipt Sample Bill" width="420" />

</div>

---

## Features

| Feature                          | What You Get                                                                                                                         |
| :------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------- |
| **Real Worth & Rate Cards**      | Exact API-equivalent cost (`bigint` pico-dollars) with bold per-model unit rates (`rate/1M: in/out/cache`) & cache savings.          |
| **Auto-Updated Prices**          | Syncs public OpenRouter & LiteLLM pricing catalogs automatically into `~/.receipt/price-cache.json` (`--offline` disables anytime).  |
| **Interactive Chat UI**          | Opens an inline / side-pane dashboard in MCP Apps hosts with **Session / Today / Week / Month / All** tabs & spend bars.             |
| **Terminal-First CLI**           | `receipt watch` live ticker, `receipt models` & `receipt estimate` calculator, shorthand `today`/`week`/`month`, `--open`, `--json`. |
| **Print & Export Anywhere**      | Print crisp bills in terminal **or** export Light/Dark **HTML**, **PDF**, **PNG**, **SVG**, **CSV**, **Markdown**, and **JSON**.     |
| **App-Scoped + Cross-App**       | `!receipt` bills only this chat; `!receipt audit week` bills only this app; add `all` for a cross-app bill across every tool.        |
| **Budgets, Status Bar & Doctor** | CLI `receipt config set`, daily/weekly/monthly spend alerts, 1-line `receipt statusline`, and `receipt doctor` health checks.        |
| **Private by Design**            | Zero prompt uploads, zero telemetry, and zero background daemons: only local metadata and token counts are read.                     |

---

## How to Use

### 1. Inside Any AI Chat _(No Terminal Needed)_

Paste this into **Antigravity**, **Claude Code**, **Codex**, **Gemini CLI**, **Cursor**, or **DeepSeek Harness**:

```text
Install Receipt from https://github.com/anshulrpandhare/ai-receipt following INSTALL_FOR_AI_AGENTS.md
```

Then type **`!receipt`** or **`!receipt audit week`** right inside chat and click the link in the reply.

<details>
<summary><strong>Or paste 6 lines manually in your app's MCP settings</strong></summary>

```json
{
  "mcpServers": {
    "receipt": {
      "command": "npx",
      "args": ["-y", "github:anshulrpandhare/ai-receipt", "mcp", "--host", "<your-app>"]
    }
  }
}
```

> Full GUI steps for Antigravity, Claude Desktop, DeepSeek Harness, Cursor & Codex: **[Simple Install Guide (PDF)](docs/INSTALL_GUIDE.pdf)**

</details>

---

### 2. From Any Terminal CLI

```bash
# Print a bill right in your terminal (with component costs + per-1M model rates)
npx -y github:anshulrpandhare/ai-receipt

# Print in terminal + open HTML/PDF bill directly in your browser/viewer
npx -y github:anshulrpandhare/ai-receipt print --open

# Shorthand time-window audits (today | yesterday | week | month | all)
npx -y github:anshulrpandhare/ai-receipt week --pdf
npx -y github:anshulrpandhare/ai-receipt audit all --csv

# Live terminal cost monitor (refreshes every 3s while an agent works)
npx -y github:anshulrpandhare/ai-receipt watch

# Search model pricing rates & compare cost before running a workload
npx -y github:anshulrpandhare/ai-receipt models claude
npx -y github:anshulrpandhare/ai-receipt estimate --in 500k --output 50k --cache 1m

# 1-line shell status bar, setup check & CLI config updates
npx -y github:anshulrpandhare/ai-receipt statusline
npx -y github:anshulrpandhare/ai-receipt doctor --json
npx -y github:anshulrpandhare/ai-receipt config set budget.dailyUsd 10.00

# Auto-install across all detected apps on your PC
npx -y github:anshulrpandhare/ai-receipt install
```

---

### 3. In-Chat Command Cheat Sheet

| Type This                                              | What It Does                                          |
| :----------------------------------------------------- | :---------------------------------------------------- |
| **`!receipt`**                                         | Bill **this chat** only                               |
| **`!receipt export`** / **`export week`**              | Open the interactive serrated thermal receipt widget  |
| **`!receipt audit today`** / **`week`** / **`all`**    | Bill **this app** for today, this week, or all-time   |
| **`!receipt audit week all`**                          | Bill **across ALL installed AI apps**                 |
| **`!receipt projects`** / **`project <name>`**         | List & bill any **current or old project**            |
| **`!receipt pdf`** / **`html`** / **`csv`** / **`md`** | Export as PDF, HTML, PNG, SVG, CSV, Markdown, or JSON |
| **`!receipt functions`**                               | Show every command inside chat                        |

---

## Supported Platforms

**Works automatically with:** **Antigravity** · **Claude Code** · **Codex CLI / App** · **Gemini CLI** · **DeepSeek Harness** · **Cline / Roo Code** · **Continue** · **Aider** · **OpenCode** _(macOS/Linux verified)_ · **Generic `--file`** (`.json`, `.jsonl`, `.md`, `.txt`)

> **Not supported:** Browser-only web chats (`chatgpt.com`, `claude.ai`, `gemini.google.com`) and mobile apps cannot run local plugins or access files on your computer (export the chat as Markdown/JSON and run `receipt --file export.md` instead).

---

<div align="center">

**[Install PDF](docs/INSTALL_GUIDE.pdf)** · **[AI Agent Guide](INSTALL_FOR_AI_AGENTS.md)** · **[Pricing & Overrides](docs/PRICING.md)** · **[Configuration](docs/CONFIGURATION.md)** · **[Privacy](PRIVACY.md)** · **[Disclaimer](DISCLAIMER.md)**

</div>
