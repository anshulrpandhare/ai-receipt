# Brag Plan: Receipt (`ai-receipt`)

## What is this app?
**Receipt** (`ai-receipt`) turns local AI sessions across 10 AI apps and CLIs into itemized thermal bills showing real tokens and API-equivalent dollar worth—even on free or Pro plans.

## The angle
We pay $20/month (or nothing on free tiers) and burn tens of millions of tokens without ever seeing the real tab. Receipt prints the actual itemized thermal receipt you racked up, right inside your chat or terminal, with zero prompt uploads.

## Hook (first 2-3 seconds)
**Scene 1 (0.0s - 3.0s):** On a dark terminal surface (`#0c0d10`), a single prompt line appears and types out: **`!receipt`** — hit with key clicks, followed by the deadpan hook: *"You burned 48M tokens on a free plan. Want to see the bill?"*

## Key moments (the middle)
- **Scene 2 — Terminal Entry -> Serrated Receipt Print (3.0s - 8.0s):** Terminal switches cleanly into the signature serrated zigzag **AI RECEIPT** thermal paper (`#fdfbf7` paper, monospace tabular rows) printing itemized models (`Claude Sonnet 4`, `GPT-6.2 Astra`, `Gemini 4 Hydrogen`, `Nemotron 3 Ultra`), rolling up the grand total (`$42.15`) and stamping the SHA-256 barcode.
- **Scene 3 — Auto-Updated Pricing + Interactive MCP App UI (8.0s - 13.0s):** The MCP App dashboard (`ui://receipt/app.html`) comes alive: tabs switch **Session -> Today -> Week**, proportional spend bars animate in for each model, and the **Budget** meter ticks cleanly (`$42.15 / $50.00`).
- **Scene 4 — 10 Platforms + Export Anywhere (13.0s - 17.0s):** Rapid, readable grid of supported platforms (**Antigravity · Claude Code · Codex · Gemini CLI · DeepSeek Harness · Cline · Continue · Aider · OpenCode**) alongside export badges (**PDF · HTML · PNG · SVG · CSV · Markdown**) and `ZERO TELEMETRY`.

## Outro / punchline
**Scene 5 (17.0s - 20.0s):** Thermal paper cuts clean onto the **Receipt** wordmark:  
**"Receipt"**  
*"See what your AI tokens are actually worth."*  
`github.com/anshulrpandhare/ai-receipt`

## User flow worth showing
1. User types **`!receipt`** (or runs `npx -y github:anshulrpandhare/ai-receipt print`).
2. Receipt parses local transcripts + syncs public pricing catalogs (`5,459+` models, zero user data sent).
3. Itemized serrated bill + interactive **Session / Week / Budget** dashboard renders instantly.

## Tone
- **Preset:** `default`
- **Creative direction:** Playful, tactile developer craft—part thermal cash register, part fast terminal tool.
- **Interpretation:** Fast, punchy entrances (`0.3-0.5s`) followed by generous dead-still holds (`>=1.2s`) on readable text, clean crossfades and morph cuts, restrained humor without gimmicks.

## Format: landscape — 1920x1080 (30fps)
## Duration: 20s

## Visual identity (from the project)
- **Background:** `#0c0d10` (dark register stage) / `#e9e5dc` (warm stone paper backdrop)
- **Paper / Card surface:** `#fdfbf7` (thermal paper) & `#17191f` (dark dashboard card)
- **Accent:** `#b45309` (warm amber) / `#f59e0b` (amber highlight on dark)
- **Text:** `#18181b` (on thermal paper) / `#f4f4f5` (on dark stage)
- **Display font:** `JetBrains Mono` / `Inter`
- **Body font:** `JetBrains Mono`
- **Strongest visual element:** Serrated zigzag `#fdfbf7` thermal receipt paper with dashed dividers, `EXACT` pill badge, itemized costs, and vector SHA-256 barcode.

## Share copy (draft)
Built Receipt (`ai-receipt`): turn your local AI sessions across 10 apps and CLIs into itemized thermal bills—and see the real API-equivalent dollar worth even on free or Pro plans. Zero prompts leave your machine.

## Audio direction
- **Role:** Punchy upbeat background bed with crisp tactile key/click/card SFX matched to thermal printing and tab switches.
- **Music:** `happy-beats-business-moves-vol-10-by-ende-dot-app.mp3` (109.96 BPM, compact 60s upbeat track)
- **Music treatment:** Starts at `0.0s` at `0.30` volume, fades down smoothly to `0.08` across `17.5s-20.0s` so the final bell and wordmark land cleanly.
- **Music cue guidance:**
  - Preset file read: `assets/music/cues/happy-beats-business-moves-vol-10-by-ende-dot-app.music-cues.md` (`109.96 BPM`)
  - Strong cue targets: `3.01s` (Receipt paper reveal), `13.11s` / `18.01s` (Platform/Outro hit)
  - Beat grid windows: `3.55, 4.10, 4.64, 5.19` (model line items); `8.73, 9.29, 9.83` (dashboard tabs/bars); `13.64, 14.20, 14.73, 15.28` (platform & export chips)
- **Audio-reactive treatment:** Subtle—ambient stage glow behind the receipt and MCP card breathes gently (`3-5%` scale/opacity) using extracted RMS/bass data (no waveform or equalizer visuals).
- **SFX posture:** Moderate, clean low/medium HF-risk UI/impact sounds (`keyboard/keypress-*.wav`, `interface/click_003.ogg`, `interface/switch_007.ogg`, `impact/impactSoft_medium_001.ogg`, `casino/card-slide-1.ogg`, `impact/impactBell_heavy_000.ogg`).
- **Audio-coupled moments:** Typing `!receipt` (`0.2s`), serrated receipt paper printing in (`3.0s`), line item arrivals (`3.55-5.2s`), clicking `Week` tab (`8.7s`), outro bell stamp (`17.5s`).
- **Restraint rule:** Never stack bright high-HF clicks continuously; keep music <= 0.30 so SFX remain crisp.

## Storyboard

### Scene 1 — Hook & Command — 3.0s (0.0s - 3.0s)
Dark register stage (`#0c0d10`). A clean terminal pill opens center frame; cursor types **`!receipt`** with randomized subtle key ticks, followed immediately by the punchy hook headline: **"48M tokens on a free plan. Want the real bill?"** (settled hold >= 1.5s).
- Sequential/interaction: Simulated typing (`!receipt`), then headline blurs in cleanly and holds still.
- Audio intent: Intimate, sharp setup.
- Audio-coupled idea: Typing key ticks (`keyboard/keypress-*.wav`) on `!receipt` letters + soft drop on terminal card.
- Music: `happy-beats-business-moves-vol-10-by-ende-dot-app.mp3`
- Transition mood: Clean expand/morph -> Scene 2 (3.0s aligned near beat `3.01s`)

### Scene 2 — The Thermal Bill — 5.0s (3.0s - 8.0s)
Warm thermal receipt paper (`#fdfbf7` with serrated zigzag edges) slides smoothly into view beside its live CLI output. Synthetic demo items reveal one by one on consecutive beats: `Claude Sonnet 4 — $18.40`, `GPT-6.2 Astra — $16.25`, `Gemini 4 Hydrogen — $5.80`, `Nemotron 3 Ultra — $1.70`, counting up to **`TOTAL (USD) $42.15`** + SHA-256 barcode.
- Sequential/interaction: Yes — 4 model rows stagger in cleanly and hold while total locks in.
- Audio intent: Tactile mechanical satisfaction of a bill tallying up.
- Audio-coupled idea: Beat-grid row arrivals (`3.55s, 4.10s, 4.64s, 5.19s`) with subtle `card-slide-1.ogg` / `click_003.ogg` and soft impact on `$42.15`.
- Transition mood: Clean wipe -> Scene 3 (8.0s)

### Scene 3 — Live MCP App Dashboard — 5.0s (8.0s - 13.0s)
The in-chat **MCP App Widget** (`ui://receipt/app.html`) takes center stage (`#17191f` panel, `#f59e0b` amber total). Cursor clicks **Week** tab (`8.73s` beat), proportional spend bars grow smoothly for each model, and the **Budget** meter tracks `$42.15 / $50.00 (84.3%)` with **5,459+ Catalog Prices Auto-Synced**.
- Sequential/interaction: Yes — simulated cursor tap switching `Session` -> `Week` tab, spend bars animating sequentially.
- Audio intent: Modern interactive product demo polish.
- Audio-coupled idea: UI switch (`interface/switch_007.ogg`) on tab click + soft drop accents on bar fills.
- Transition mood: Slide -> Scene 4 (13.0s)

### Scene 4 — 10 Platforms, CLI & Exports — 4.0s (13.0s - 17.0s)
Split showcase: left shows **`npx -y github:anshulrpandhare/ai-receipt print`** -> **1-line `statusline`**; right reveals 10 supported platforms (**Antigravity · Claude Code · Codex · Gemini CLI · DeepSeek Harness · Cline · Continue · Aider · OpenCode · Generic**) and format chips (**PDF · HTML · PNG · CSV · MD**) + **ZERO TELEMETRY**.
- Sequential/interaction: Yes — platform groups & export pills pop in across `13.6s-15.3s` and hold >= 1.5s cleanly.
- Audio intent: Confident breadth without clutter.
- Audio-coupled idea: Subtle pop/drop cues on platform & export blocks.
- Transition mood: Clean fade/cut -> Scene 5 (17.0s)

### Scene 5 — Wordmark & Outro — 3.0s (17.0s - 20.0s)
Full-bleed `#0c0d10` stage with subtle warm amber glow. Serrated mini **AI RECEIPT** stamp locks center with bold **`Receipt`** title, tagline **"See what your AI tokens are actually worth."**, and repo URL `github.com/anshulrpandhare/ai-receipt`, holding steady for the last 2+ seconds as music fades out cleanly.
- Sequential/interaction: Yes — wordmark lands cleanly near strong cue (`17.47s / 18.01s`), tagline reveals, holds dead still.
- Audio intent: Crisp resolution and memorable punchline.
- Audio-coupled idea: Resonant bell (`impact/impactBell_heavy_000.ogg`) on final stamp + music fade-out.

**Music mood for this video:** upbeat
**Audio summary:** Tight 110 BPM upbeat rhythm with tactile typing and receipt-printing SFX, subtle RMS/bass ambient glow reactivity, and a clean bell stamp + music fade on the final lockup.
