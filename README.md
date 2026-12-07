# Receipt (`ai-receipt`)

**A 100% local AI usage receipt plugin that runs inside your AI assistant—no terminal required.**

Type `!receipt` or `!receipt audit week` right inside your AI chat to get a realistic thermal-printer style bill showing which models ran, exact vs. estimated tokens, per-model costs, a SHA-256 integrity barcode, and a clickable link to open your printable HTML, PNG, or PDF receipt.

- **Zero-Terminal Experience**: Install by pasting this GitHub link to your AI assistant (or pasting a short JSON snippet in your app's MCP settings). Everything runs in-chat—no localhost server, no background daemon, no terminal commands needed.
- **100% Local & Offline**: Zero network calls, zero telemetry—enforced by lint rules and runtime isolation tests.
- **Privacy-First**: Never stores or prints prompt or response contents—only metadata (model, token counts, timestamps, cost).
- **Honest Accounting**: Exact `bigint` pico-dollar math, streaming deduplication, and a `PRICE UNKNOWN` safeguard when a model has no verified rate.

> **Simple PDF Guide**: Prefer a plain-English, printable installation walkthrough? Open **[Simple Installation Guide (PDF)](docs/INSTALL_GUIDE.pdf)**.

---

## 60-Second Demo

Inside your AI chat, simply type:

```text
!receipt
```

or bill an entire time window:

```text
!receipt audit week
```

Your assistant runs the local `receipt` / `audit` tool automatically and replies with a compact text receipt plus a clickable link to open the full light/dark thermal bill:

![Sample AI Usage Receipt](docs/assets/sample-receipt.png)

---

## Zero-Terminal Installation

Receipt starts automatically whenever your AI host launches—there is **no background service** to start or manage.

### Option 1: Let Your AI Assistant Install It (Recommended — Zero Typing)

Copy this repository URL, paste it into your AI assistant (Antigravity, Claude Code, Codex CLI, or Gemini CLI), and ask:

> _"Install the Receipt plugin from `<your-github-repo-url>` by following `INSTALL_FOR_AI_AGENTS.md`. Show me the config diff before changing anything."_

Your assistant will inspect your local host config, show you the diff, back up your original file, and register Receipt automatically.

---

### Option 2: Visual GUI Setup (Copy-Paste — No Terminal)

For desktop apps with a graphical MCP settings panel, copy this snippet:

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

#### Step-by-Step GUI Guide

<details>
<summary><strong>Antigravity (GUI)</strong></summary>

1. Click **Additional Options (`...`)** in the top-right panel bar and select **MCP Servers**.
2. Click **Manage MCP Servers** -> **View raw config** (opens `~/.gemini/config/mcp_config.json`).
3. Paste the `"receipt"` block inside `"mcpServers"` and save.
4. _(Optional triggers)_ Copy `integrations/antigravity-plugin/` to `~/.gemini/config/plugins/receipt/` so `!receipt` activates automatically.

```text
┌──────────────────────────────────────────────────────────┐
│  Antigravity UI                                          │
│  [ ... ] ──► [ MCP Servers ] ──► [ Manage MCP Servers ]  │
│                                      └──► [ View raw ]   │
│  Paste "receipt" under "mcpServers" ──► Save             │
└──────────────────────────────────────────────────────────┘
```

</details>

<details>
<summary><strong>Claude Desktop (GUI)</strong></summary>

1. Open **Claude Desktop** -> **Settings** (`Ctrl+,` on Windows, `Cmd+,` on macOS).
2. Click **Developer** in the left sidebar -> **Edit Config** (opens `claude_desktop_config.json`).
3. Paste the `"receipt"` block inside `"mcpServers"`, save, and restart Claude Desktop.

```text
┌──────────────────────────────────────────────────────────┐
│  Claude Desktop                                          │
│  [ Settings ] ──► [ Developer ] ──► [ Edit Config ]      │
│  Paste "receipt" under "mcpServers" ──► Save & Restart   │
└──────────────────────────────────────────────────────────┘
```

</details>

<details>
<summary><strong>Cursor / VS Code MCP UI (GUI)</strong></summary>

1. Open **Settings** -> **Tools & Integrations / MCP** -> **Add New MCP Server** (or open `.vscode/mcp.json`).
2. Choose **Command (stdio)**, enter name `receipt`, command `npx`, args `-y github:<owner>/<repo> mcp`, and save.

</details>

---

### Option 3: Optional Terminal Setup for CLI Hosts (`Codex CLI` & `Gemini CLI`)

If you already use **Codex CLI** or **Gemini CLI** in a terminal, you can register Receipt with one line:

- **Codex CLI** (writes `~/.codex/config.toml`):
  ```bash
  codex mcp add receipt -- npx -y github:<owner>/<repo> mcp
  ```
- **Gemini CLI** (add to `~/.gemini/settings.json` under `mcpServers`, or use the interactive installer):
  ```bash
  npx -y github:<owner>/<repo> install --host gemini-cli --dry-run
  npx -y github:<owner>/<repo> install --host gemini-cli
  ```

---

## In-Chat Usage & Triggers

Everything runs directly inside chat—no separate app or browser tab needed. Every rendered receipt includes a clickable `file:///` link so you can open the HTML, PNG, or PDF receipt in one click.

| What You Type in Chat                             | What It Does                                                                           |
| :------------------------------------------------ | :------------------------------------------------------------------------------------- |
| `!receipt`                                        | Bill the current/latest session (default trigger; `@receipt` and `#receipt` also work) |
| `!receipt html` / `@receipt pdf` / `#receipt png` | Render and link a specific format (`html`, `png`, `pdf`, `svg`, `json`, `terminal`)    |
| `!receipt audit today`                            | Consolidated bill for today (local timezone)                                           |
| `!receipt audit yesterday`                        | Consolidated bill for yesterday                                                        |
| `!receipt audit week`                             | Current week (starts Monday by default; configurable to Sunday)                        |
| `!receipt audit month`                            | Current calendar month                                                                 |
| `!receipt audit last 7 days`                      | Rolling N-day audit                                                                    |
| `!receipt audit 2026-12-01..2026-12-07`           | Custom inclusive date range                                                            |

---

## Supported Hosts & Honest Accuracy Limits

| Host                 | Adapter Status                                                        | Token Source                                                                    | Trigger Integration                                                 |
| :------------------- | :-------------------------------------------------------------------- | :------------------------------------------------------------------------------ | :------------------------------------------------------------------ |
| **Antigravity**      | **Verified** (local & docs)                                           | `EXACT` from `transcript.jsonl`                                                 | Plugin bundle (`rules/AGENTS.md` + `skills/receipt/SKILL.md` + MCP) |
| **Claude Code**      | **Verified** (docs + fixtures)                                        | `EXACT` from `~/.claude/projects/*.jsonl` (deduped by `requestId`/`message.id`) | Custom slash command (`/user:receipt`) + MCP                        |
| **Gemini CLI**       | **Verified** (docs + fixtures)                                        | `EXACT` from `~/.gemini/tmp/<hash>/chats/*.json\|jsonl` (incl. `thoughts`)      | Custom slash command (`/receipt`) + MCP                             |
| **Codex CLI**        | **Verified** (docs + fixtures)                                        | `EXACT` from `~/.codex/sessions/**/rollout-*.jsonl`                             | Agent Skill (`~/.agents/skills/receipt/SKILL.md`) + MCP             |
| **OpenCode**         | **Partially Verified** (Linux/macOS XDG; Windows path **unverified**) | `EXACT` from XDG storage / `opencode export`                                    | MCP registration (`~/.config/opencode/opencode.json`)               |
| **Generic Importer** | **Verified**                                                          | `EXACT` if usage fields present; `ESTIMATED` via offline BPE otherwise          | MCP `filePath` parameter / CLI `--file`                             |

### Unsupported Hosts

The following apps **cannot** load local stdio MCP plugins or read local transcript directories on your machine, so Receipt **will not work** directly inside them:

- **Browser-only ChatGPT** (`chatgpt.com`)
- **Browser-only Claude.ai** (`claude.ai`)
- **Browser-only Google Gemini** (`gemini.google.com`)
- **Mobile AI apps** (iOS / Android ChatGPT, Claude, Gemini)
- **Hosted / cloud-sandboxed web assistants** that lack local MCP stdio support and local filesystem access

_(Workaround if you use a web app: export a conversation to Markdown/JSON manually and open it via an MCP-enabled desktop host using `receipt` with `filePath`—Receipt will estimate token counts offline and label them `ESTIMATED`.)_

### Accuracy Limits

Receipts are **estimates for personal bookkeeping only**, not official invoices or tax documents. Provider billing may differ due to subscription plans, free tiers, batch API discounts, prompt-caching TTL rules, long-context tier thresholds (e.g., Gemini >200k prompts), or custom enterprise pricing. See [`DISCLAIMER.md`](DISCLAIMER.md).

---

## Documentation

- [`docs/INSTALL_GUIDE.pdf`](docs/INSTALL_GUIDE.pdf) — Standalone plain-English PDF installation guide
- [`INSTALL_FOR_AI_AGENTS.md`](INSTALL_FOR_AI_AGENTS.md) — Autonomous setup guide for AI assistants
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — System design, Mermaid diagrams, and file-by-file code guide
- [`docs/ADAPTERS.md`](docs/ADAPTERS.md) — Host transcript locations, deduplication, verified vs. unverified details
- [`docs/PRICING.md`](docs/PRICING.md) — Verified pricing table, exact pico-dollar math, manual updates
- [`docs/THEMING.md`](docs/THEMING.md) — Drop-in JSON themes & trademark notice
- [`docs/CONFIGURATION.md`](docs/CONFIGURATION.md) — `~/.receipt/config.json` options
- [`docs/DECISIONS.md`](docs/DECISIONS.md) — Architecture Decision Records
- [`docs/REQUIREMENTS_TRACEABILITY.md`](docs/REQUIREMENTS_TRACEABILITY.md) — Requirement-to-test traceability matrix

---

## Developer Reference (Optional CLI)

End users never need these commands—they exist solely for developers contributing to or testing Receipt locally:

```bash
npm ci && npm run build
npm run lint && npm run typecheck && npm test
node ./bin/receipt.js --host claude-code --file ./fixtures/claude-code-session.jsonl
node ./bin/receipt.js audit week --format html
node ./bin/receipt.js install --dry-run
```

---

## FAQ

- **Do I have to keep a terminal or localhost server running?** No. Your AI host launches Receipt's stdio MCP process on demand and closes it automatically.
- **Does Receipt send my chat logs anywhere?** No. Network modules are banned by ESLint and verified disabled at runtime in `test/network-isolation.test.ts`.
- **Why does a model say `PRICE UNKNOWN`?** Receipt never guesses rates for unlisted or private preview models. Add an override in `~/.receipt/config.json` if you know your rate.
- **Why does `audit week` start on Monday?** ISO-8601 Monday is the default. Set `"weekStartsOn": "sunday"` in `~/.receipt/config.json` to start on Sunday.
- **How do I add a custom theme?** Drop one JSON file into `~/.receipt/themes/`—see [`docs/THEMING.md`](docs/THEMING.md).
