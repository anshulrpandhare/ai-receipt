# Theming & Brand Skins

Receipt supports drop-in JSON theme packs under `themes/` (built-in) and `~/.receipt/themes/` (user custom themes).

---

## Built-In Themes

- `default` — Thermal Neutral
- `claude-code` — Warm terracotta/amber accent skin
- `gemini-cli` — Cool slate/cobalt accent skin
- `codex-cli` — Crisp emerald/graphite accent skin
- `antigravity` — Deep ocean/cyan accent skin
- `deepseek-harness` — Deep indigo/navy accent skin
- `opencode` — Violet/slate accent skin
- `cline` — Teal/slate accent skin
- `continue` — Warm amber/slate accent skin
- `aider` — Forest/emerald accent skin

By default, Receipt selects the theme matching the detected host (`--theme` or `defaultTheme` in `~/.receipt/config.json` overrides this).

---

## Adding a Custom Theme (One JSON File)

Drop a `.json` file into `~/.receipt/themes/<id>.json` following this schema:

```json
{
  "id": "my-studio",
  "name": "My Studio Paper",
  "wordmark": "MY STUDIO // RECEIPT",
  "tagline": "LOCAL SESSION METERING",
  "fontFamily": "'JetBrains Mono', monospace",
  "light": {
    "backdrop": "#eae6df",
    "paper": "#fdfbf7",
    "ink": "#18181b",
    "muted": "#52525b",
    "accent": "#0f766e",
    "divider": "#a1a1aa",
    "badgeBg": "#ccfbf1",
    "warningBg": "#fef3c7",
    "warningInk": "#78350f",
    "shadow": "rgba(24, 24, 27, 0.16)"
  },
  "dark": {
    "backdrop": "#0b0e12",
    "paper": "#151a22",
    "ink": "#f4f4f5",
    "muted": "#94a3b8",
    "accent": "#2dd4bf",
    "divider": "#334155",
    "badgeBg": "#134e4a",
    "warningBg": "#3b2608",
    "warningInk": "#fde68a",
    "shadow": "rgba(0, 0, 0, 0.55)"
  },
  "ansiAccent": "\u001b[1;36m"
}
```

Then run `receipt --theme my-studio --format html`.

---

## Trademark Notice

Built-in host themes use **plain text wordmarks and color palettes only**. Receipt does **not** embed, bundle, or imitate trademarked logos, icons, or brand marks of Anthropic, Google, OpenAI, or any other provider. All product names and trademarks belong to their respective owners.
