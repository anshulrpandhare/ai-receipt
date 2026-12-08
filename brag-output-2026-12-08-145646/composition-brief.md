# Hyperframes Composition Brief: Receipt (`ai-receipt`)

## Objective
Create a super-dynamic, 30-second (`1920x1080 @ 30fps`) launch film for **Receipt (`ai-receipt`)** combining the kinetic motion-graphics grammar of the two Zelios reference reels (`1_(1).mp4` & `1_(2).mp4`) with Don Toliver's *After Party*, strictly grounded in Receipt's actual codebase, CLI, MCP App widget, and `themes/*.json`.

## Output
- Composition directory: `brag-output-2026-12-08-145646/composition/`
- Rendered video: `brag-output-2026-12-08-145646/brag.mp4`
- Format: landscape — `1920x1080` at `30fps`
- Duration: `30` seconds

## Source Material
- Project root: `c:\Users\anshu\OneDrive\Desktop\Github project`
- Primary files read: `README.md`, `package.json`, `pricing/prices.json`, `themes/default.json`, `themes/antigravity.json`, `themes/claude-code.json`, `themes/codex-cli.json`, `themes/gemini-cli.json`, `src/core/render/html.ts`, `src/adapters/registry.ts`, `ui-src/mcp-app.ts`
- Product name: **Receipt** (`ai-receipt`)
- Tagline / strongest claim: *"See what your tokens are actually worth, even on free, Pro, or subscription plans."*
- Key UI / visual moments to recreate:
  1. `!receipt` chat trigger & `npx -y github:anshulrpandhare/ai-receipt` CLI flow
  2. Tactile serrated `#fdfbf7` **AI RECEIPT** thermal bill (`LOCAL SESSION METERING REGISTER`, `EXACT` pill, SHA-256 barcode) with synthetic model rows grounded in `pricing/prices.json` (`Claude Sonnet 4`, `GPT-5.3 Codex`, `Gemini 3 Pro`, `DeepSeek V4 Pro`, total `$42.15`)
  3. OpenRouter + LiteLLM public pricing sync (`Zero prompts uploaded`)
  4. Interactive MCP App dashboard (`ui://receipt/app.html`: `Session | Today | Week | Month | All Time` tabs, Weekly Budget `$42.15 / $50.00 (84.3%)`, proportional amber spend bars)
  5. 10 supported platforms (`Antigravity`, `Claude Code`, `Codex CLI`, `Gemini CLI`, `DeepSeek Harness`, `Cline`, `Continue`, `Aider`, `OpenCode`, `Generic --file`) + 7 export formats (`PDF`, `HTML`, `PNG`, `SVG`, `CSV`, `MD`, `JSON`) + 4 real theme skins (`themes/*.json`)
- Copy that must appear verbatim (grounded in project):
  - `AI RECEIPT`
  - `LOCAL SESSION METERING REGISTER`
  - `See what your tokens are actually worth.`
  - `Zero telemetry`
  - `github.com/anshulrpandhare/ai-receipt`

## Creative Direction
- Tone preset: `chaotic` / `cinematic` high-energy SaaS motion reel
- Creative direction: Rapid world color flips, 3D card orbits, cursor zoom-throughs, multi-lane marquees, and 4-corner fan-outs driven by 808 drops
- Interpretation: Fast, blur-matched entrances (`0.18-0.38s` with `power4.out` / `expo.out`) followed by crisp readable holds (`>=1.1s` short lines, `>=2.1s` outro), never sacrificing legibility or contrast.
- Angle: You burn millions of tokens on free tiers and $20 plans without ever seeing the tab. Receipt calculates your exact `bigint` pico-dollar bill locally across 10 platforms and 7 export formats.
- Hook (`0.00s - 2.60s`): Electric cobalt stage + `"Free plan? Still racking up a tab."` + 3D cascading usage notification pills.
- Outro (`26.50s - 30.00s`): Monogram unfold into `Receipt` + `"See what your tokens are actually worth."` + typing prompt pill `!receipt · github.com/anshulrpandhare/ai-receipt`.
- Avoid:
  - Generic SaaS buzzwords ("streamline your workflow", "unlock insights")
  - Static slide-show pacing, `oklch()` colors, waveform bars, or any real personal user paths/records.

## Visual Identity
- LOOK: Multi-world contrast flips pairing Electric Cobalt (`#1448ff` / `#1d4ed8`), Midnight Navy (`#080d1a` / `#0c0d10`), Warm Stone (`#e9e5dc`), and Thermal Ivory (`#fdfbf7` / `#f8fcfe`), accented by Thermal Amber (`#f59e0b` / `#b45309`) and authentic theme pack accents (`#0369a1`, `#9a3412`, `#047857`, `#1d4ed8`). Display face: `Inter` (weights 300/400/700/800/900); Tabular/CLI face: `JetBrains Mono`. BANNED: `oklch()`, low-contrast subtle text `<4.5:1`, waveform bars, unmotivated slow drifts.

## Storyboard Summary (30.0s total)
1. `scene-hook` (`0.00s - 2.60s`): Cobalt split hook + 3D notification cascade.
2. `scene-escalation` (`2.60s - 8.00s`): Midnight slot-word escalation (`2.60s` Drop 1) -> studio unfold + `!receipt` cursor zoom-through (`7.40s`).
3. `scene-receipt` (`8.00s - 14.35s`): Serrated `#fdfbf7` thermal receipt print (`$42.15` at `11.415s`) -> 4-host radial orbit (`12.15s-14.35s`).
4. `scene-sync-done` (`14.35s - 17.35s`): Beat dropout price-sync sweep (`OpenRouter + LiteLLM`) -> `success-check` burst (`Zero prompts uploaded.`).
5. `scene-dashboard` (`17.35s - 22.80s`): Drop 2 (`17.35s`) 3D MCP App dashboard + overlapping floating pills + `Week` tab click -> 4-lane 10-platform marquee (`20.15s-22.80s`).
6. `scene-fanout` (`22.80s - 26.50s`): 4-corner tilted theme fan-out (`Claude Code`, `Antigravity`, `Codex CLI`, `Gemini CLI`) -> `npx` button click zoom (`25.045s`).
7. `scene-outro` (`26.50s - 30.00s`): Monogram unfold into `Receipt` + tagline + typing `!receipt` pill (`>2.0s` rock-steady hold).

## Audio
- Audio role: Music-driven 30s edit synced to Don Toliver — *After Party* (`assets/music/don-toliver-after-party-30s.mp3`).
- Music cue source: `npx hyperframes beats` (`109.1 BPM`, 56 beat timestamps) + 30fps PCM/lowpass RMS bands (`assets/music/audio-data.js`).
- Music treatment: `data-volume="0.44"`, `data-fade-in="0.15"`, `data-fade-out="2.0"`.
- Audio-reactive treatment: Expressive build-time GSAP modulation from `window.__AFTERPARTY_AUDIO` (900 frames of normalized `rms` and `<160 Hz` `bass`): pulses backdrop halos, subtle grid luminance, and 3D stage elevation on bass hits without animating text scale.
- SFX selection (`assets/sfx/`): low/medium HF-risk picks (`impactSoft_medium_001.ogg`, `impactSoft_medium_004.ogg`, `click_003.ogg`, `switch_007.ogg`, `drop_001.ogg`, `bong_001.ogg`, `card-slide-1.ogg`, `card-place-1.ogg`, `impactBell_heavy_000.ogg`, `keyboard/keypress-001..008.wav`) placed on non-overlapping tracks (`data-track-index="11"` / `"12"`).

## Hyperframes Requirements
- Follow `hyperframes` (`SKILL.md`, `format.md`, `motion.md`, `look.md`) & `hyperframes-cli`.
- Every scene inside `compositions/*.html` wrapped in `<template>`, root styled via `#root`, timelines registered at end of script, `gsap.fromTo` everywhere, no `display`/`visibility`/`autoAlpha` on `.clip`, no `oklch()`, relative `assets/...` paths everywhere, unique `id` on every `<audio>`.
- Gate with `npx hyperframes check --json` + `npx hyperframes snapshot --review`, fix any findings, render `brag-output-2026-12-08-145646/brag.mp4` (`--quality delivery`), extract settled poster `brag.jpg`, bake frame 0, and write `share-copy.txt`.
