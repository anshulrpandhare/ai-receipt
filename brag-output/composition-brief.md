# Hyperframes Composition Brief: Receipt (`ai-receipt`)

## Objective
Create a 20-second polished launch-style brag video for **Receipt (`ai-receipt`)**, grounded strictly in the repository's UI, thermal receipt styling, CLI commands, MCP App dashboard, and README claims.

## Output
- Composition directory: `brag-output/composition/`
- Rendered video: `brag-output/brag.mp4`
- Format: landscape — `1920x1080` at `30fps`
- Duration: `20` seconds

## Source Material
- Project root: `c:\Users\anshu\OneDrive\Desktop\Github project`
- Primary files read: `README.md`, `themes/default.json`, `src/core/render/html.ts`, `ui-src/mcp-app.ts`, `src/cli.ts`, `package.json`
- Product name: **Receipt** (`ai-receipt`)
- Tagline / strongest claim: *"See what your tokens are actually worth, even on free, Pro, or subscription plans."*
- Key UI / visual moments to recreate:
  1. Terminal prompt typing `!receipt` (`npx -y github:anshulrpandhare/ai-receipt print`)
  2. Thermal serrated paper receipt (`AI RECEIPT // LOCAL SESSION METERING REGISTER`, `#fdfbf7` paper, dashed rules, `EXACT` pill, SHA-256 barcode) with **synthetic demo rows** (`Claude Sonnet 4`, `GPT-6.2 Astra`, `Gemini 4 Hydrogen`, `Nemotron 3 Ultra`, total `$42.15`) — NEVER any real user paths or private session IDs.
  3. Interactive MCP App dashboard (`Session | Today | Week | Month | All Time` tabs, proportional amber spend bars, Budget meter `$42.15 / $50.00`).
- Copy that must appear verbatim (grounded in project):
  - `AI RECEIPT`
  - `LOCAL SESSION METERING REGISTER`
  - `See what your tokens are actually worth`
  - `Zero telemetry`
  - `github.com/anshulrpandhare/ai-receipt`

## Creative Direction
- Tone preset: `default`
- Creative direction: Playful, tactile developer craft (thermal register meets crisp CLI & interactive UI)
- Interpretation: Fast, crisp 0.35-0.5s entrances paired with generous settled holds (at least 1.2s per headline and 2s+ on the outro). Clean morphs, wipes, and crossfades matching 110 BPM beats without hurting text readability.
- Angle: You burn tens of millions of tokens across free tiers and $20 subscriptions without ever seeing the real tab. Receipt computes your exact API-equivalent bill locally across 10 platforms with auto-synced pricing and zero prompt uploads.
- Hook (first 2-3 seconds): Terminal prompt types `!receipt` -> `"48M tokens on a free plan. Want the real bill?"`
- Outro / punchline: `"Receipt"` — `"See what your AI tokens are actually worth."` + `github.com/anshulrpandhare/ai-receipt`
- Avoid:
  - Generic SaaS language ("streamline your workflow", "unlock insights", etc.)
  - Abstract filler visuals or waveform bars
  - Any personal filesystem paths (`C:\Users\...`) or private chat transcripts

## Visual Identity
- LOOK: Thermal register tactile paper (`#fdfbf7`) on obsidian developer stage (`#0c0d10`, card `#17191f`, muted `#a1a1aa`), rationed warm amber (`#f59e0b` / `#b45309`), crisp ink (`#18181b` on paper, `#f4f4f5` on dark), `JetBrains Mono` (monospace display/tabular metrics) + `Inter` (clean headings). BANNED: generic purple/blue neon gradients, floating pulsing badges, equalizer bars, fake personal user data.
- Background: `#0c0d10` (dark stage) / `#e9e5dc` (warm stone inset highlight)
- Paper / Surface: `#fdfbf7` (thermal receipt) & `#17191f` (MCP App panel)
- Text: `#f4f4f5` (dark stage) & `#18181b` (receipt ink)
- Accent: `#f59e0b` / `#b45309`
- Display font: `JetBrains Mono` / `Inter`
- Body font: `JetBrains Mono`

## Storyboard Summary (20.0s total)
1. **Scene 1 (`scene-hook`, 0.0s - 3.0s):** Dark terminal prompt types `!receipt`, then slams in crisp headline: *"48M tokens on a free plan. Want the real bill?"*
2. **Scene 2 (`scene-receipt`, 3.0s - 8.0s):** Serrated `#fdfbf7` thermal `AI RECEIPT` bill enters cleanly; 4 synthetic model rows stagger onto consecutive beats (`3.55, 4.10, 4.64, 5.19s`), counting up `$42.15` + SHA-256 barcode.
3. **Scene 3 (`scene-dashboard`, 8.0s - 13.0s):** Interactive MCP App dashboard card with cursor switching `Session -> Week` tab, animated spend bars, budget progress bar (`84.3%`), and badge `5,459+ Catalog Prices Synced`.
4. **Scene 4 (`scene-platforms`, 13.0s - 17.0s):** `npx -y github:anshulrpandhare/ai-receipt print` + 10 supported platforms + export chips (`PDF · HTML · PNG · CSV · MD`) + `Zero telemetry`.
5. **Scene 5 (`scene-outro`, 17.0s - 20.0s):** Wordmark `Receipt`, *"See what your tokens are actually worth."*, `github.com/anshulrpandhare/ai-receipt`, subtle warm amber glow, steady 2s+ hold.

## Audio
- Audio role: Upbeat 110 BPM rhythmic bed + tactile typing/click/card/bell SFX.
- Music: `happy-beats-business-moves-vol-10-by-ende-dot-app.mp3` (copied to `brag-output/composition/assets/music/`)
- Music cue source: `C:\Users\anshu\.gemini\config\plugins\brag\skills\brag\assets\music\cues\happy-beats-business-moves-vol-10-by-ende-dot-app.music-cues.json` (109.96 BPM)
- Music treatment: Volume `0.30` across `0.0s-17.2s`, fading smoothly down to `0.06` by `20.0s`.
- Audio-reactive treatment: Subtle — `extract-audio-data.py` skipped (`numpy` unavailable locally); modulated ambient amber radial glow (`#ambient-glow`) gently using the bundled preset `music-cues.json` beat/energy points instead, never waveforms or text scale jitter.
- SFX guidance (`assets/sfx/sfx-analysis.md`, copied to `brag-output/composition/assets/sfx/`):
  - Key ticks (`keyboard/keypress-001.wav`..`008.wav`) on `!receipt` typing
  - `casino/card-slide-1.ogg` / `interface/click_003.ogg` on receipt arrival & row ticks
  - `interface/switch_007.ogg` on dashboard `Week` tab switch
  - `impact/impactSoft_medium_001.ogg` on major scene transitions (`3.0s`, `13.0s`)
  - `impact/impactBell_heavy_000.ogg` on final `Receipt` lockup (`17.4s`)
- Tracks: `bg-music` on `data-track-index="10"`; SFX clips non-overlapping across `data-track-index="11"` / `"12"` (unique `id` on every `<audio>`).

## Hyperframes Requirements
- Follow `hyperframes` (`format.md`, `motion.md`, `look.md`) & `hyperframes-cli`.
- Check HyperFrames registry (`catalog`) for reusable transitions/effects before hand-building complex transitions (`npx hyperframes catalog --tag transition --json`).
- Keep all relative asset paths (`assets/...`), every timed `<audio>` with unique `id`, every `.clip` wrapping animated child elements (never GSAP-tweening the `.clip` itself cleanly, using `fromTo`), and zero `oklch()` colors so WCAG contrast checking checks 100% of DOM text accurately.
- Run `npx hyperframes check --json` before rendering; render `brag-output/brag.mp4` (`--quality delivery` or clean local render using FFmpeg on `PATH`), pick settled poster `brag-output/brag.jpg`, bake frame 0, and write `brag-output/share-copy.txt`.
