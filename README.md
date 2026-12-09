<div align="center">

# Receipt

**Itemized bills for local AI sessions. Zero telemetry.**

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache_2.0-111827?style=flat-square" alt="Apache-2.0 License" /></a>
  <a href="PRIVACY.md"><img src="https://img.shields.io/badge/telemetry-none-111827?style=flat-square" alt="Zero Telemetry" /></a>
  <a href="#supported-hosts"><img src="https://img.shields.io/badge/hosts-10-111827?style=flat-square" alt="10 Supported Hosts" /></a>
  <a href="package.json"><img src="https://img.shields.io/badge/node-%3E%3D20-111827?style=flat-square" alt="Node 20+" /></a>
</p>

See real API-equivalent cost, per-1M token rates, and cache savings across your local AI tools, even on free or flat-rate plans.

<br />

<p align="center">
  <a href="docs/assets/receipt-demo.mp4">
    <img src="docs/assets/receipt-demo.gif" alt="Receipt demo video preview" width="840" />
  </a>
</p>

<sub><a href="docs/assets/receipt-demo.mp4">Watch full 1080p video with audio</a></sub>

</div>

<br />

<table align="center">
  <tr>
    <td align="center" width="46%">
      <img src="docs/assets/sample-receipt.png" alt="Thermal PNG Receipt Sample" width="320" />
      <br />
      <sub><b>Session Receipt</b> · Unit rates, cache savings, SHA-256 barcode</sub>
    </td>
    <td align="center" width="54%">
      <img src="docs/assets/receipt-cards.jpg" alt="Receipt Host Cards" width="440" />
      <br />
      <sub><b>Host Themes</b> · 10 built-in skins, light and dark HTML</sub>
    </td>
  </tr>
</table>

---

## Install

### Inside AI Chat

Paste this message into **Antigravity**, **Claude Code**, **Codex**, **Gemini CLI**, **Cursor**, or **DeepSeek Harness**:

```text
Install Receipt from https://github.com/anshulrpandhare/ai-receipt following INSTALL_FOR_AI_AGENTS.md
```

Then type **`!receipt`** in chat and open the receipt link.

### From Terminal

```bash
npm install -g --install-links github:anshulrpandhare/ai-receipt
receipt install
```

_(If running on Windows without a global install, `npx -y github:anshulrpandhare/ai-receipt install` also works.)_

<details>
<summary>Manual MCP config (6 lines, no terminal needed)</summary>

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

Step-by-step screenshots for desktop apps are in the **[Install Guide PDF](docs/INSTALL_GUIDE.pdf)**.

</details>

---

## Chat Commands

| Command                                    | Action                                                                         |
| :----------------------------------------- | :----------------------------------------------------------------------------- |
| **`!receipt`**                             | Bill the current chat and open its HTML receipt                                |
| **`!receipt export`**                      | Open the interactive widget (Session, Today, Week, Month, All)                 |
| **`!receipt audit week`**                  | Bill this app for the current week (`today`, `yesterday`, `month`, `all`)      |
| **`!receipt audit week all`**              | Bill across all installed AI apps                                              |
| **`!receipt projects`**                    | List current and archived projects (`project <name>` bills one)                |
| **`!receipt pdf`** / **`png`** / **`csv`** | Export the current bill (`html`, `svg`, `md`, `json` also work)                |
| **`!receipt functions`**                   | Show every command (`!receipt full` or any short unknown flag prints this too) |

`@receipt` and `#receipt` work the same as `!receipt`. Combining `!receipt` with a normal question (such as `!receipt can you calculate this?`) still bills your session and answers normally.

---

## Terminal CLI

```bash
npx -y github:anshulrpandhare/ai-receipt                        # Print latest session bill
npx -y github:anshulrpandhare/ai-receipt print --open           # Print and open HTML in browser
npx -y github:anshulrpandhare/ai-receipt week --pdf             # Export this week as PDF
npx -y github:anshulrpandhare/ai-receipt watch                  # Live cost monitor (3s refresh)
npx -y github:anshulrpandhare/ai-receipt models claude          # Search per-1M model rates
npx -y github:anshulrpandhare/ai-receipt estimate --in 500k --output 50k --cache 1m
npx -y github:anshulrpandhare/ai-receipt statusline             # One-line shell prompt summary
npx -y github:anshulrpandhare/ai-receipt doctor                 # Check local setup
```

---

## Design Guarantees

| Principle            | Details                                                                                                                                                                |
| :------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Exact math**       | Computes token costs using integer `bigint` pico-dollars (`1 USD = 10^12`), rounded half-up only when displayed.                                                       |
| **Eight outputs**    | Terminal ASCII, Light/Dark HTML, SVG, PNG, PDF, CSV, Markdown, and metadata-only JSON.                                                                                 |
| **Verified pricing** | Uses bundled `pricing/prices.json` + local cache from OpenRouter/LiteLLM (`--offline` disables all lookups). Unlisted models show `PRICE UNKNOWN` instead of guessing. |
| **Local only**       | Prompts, assistant replies, and code never appear in receipts or leave your machine.                                                                                   |

---

## Supported Hosts

`Antigravity` · `Claude Code` · `Codex CLI` · `Gemini CLI` · `Cursor` · `DeepSeek Harness` · `Cline / Roo Code` · `Continue` · `Aider` · `OpenCode` _(macOS/Linux verified)_

You can also bill any `.json`, `.jsonl`, `.md`, or `.txt` chat export directly:

```bash
npx -y github:anshulrpandhare/ai-receipt --file export.md
```

Browser-only web chats (`chatgpt.com`, `claude.ai`, `gemini.google.com`) and mobile apps cannot run local MCP tools; export the chat first and pass `--file`.

---

<div align="center">

[Install Guide PDF](docs/INSTALL_GUIDE.pdf) · [AI Agent Setup](INSTALL_FOR_AI_AGENTS.md) · [Pricing](docs/PRICING.md) · [Configuration](docs/CONFIGURATION.md) · [Themes](docs/THEMING.md) · [Architecture](docs/ARCHITECTURE.md) · [Privacy](PRIVACY.md) · [Disclaimer](DISCLAIMER.md)

</div>
