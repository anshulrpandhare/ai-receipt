# Transcript Adapters & Host Coverage

Receipt uses thin host-specific adapters behind a uniform `TranscriptAdapter` interface. Whenever a detail could not be verified directly on disk or from official documentation, it is marked **Unverified** or **Partially Verified**.

---

## Coverage Matrix

| Adapter ID         | Host                               | Transcript Location                                                                                              | Token Accuracy                                                                                      | Verification Status                                                                             |
| :----------------- | :--------------------------------- | :--------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------- |
| `antigravity`      | Google Antigravity                 | `~/.gemini/antigravity/brain/<conv-id>/.system_generated/logs/transcript.jsonl`                                  | `EXACT` (`input_tokens`, `cache_read_tokens`, `output_tokens`)                                      | **Verified** (observed directly on local workspace host)                                        |
| `claude-code`      | Anthropic Claude Code              | `~/.claude/projects/<encoded-cwd>/<session-id>.jsonl` (incl. `subagents/*.jsonl`)                                | `EXACT` (`input_tokens`, `output_tokens`, `cache_read_input_tokens`, `cache_creation_input_tokens`) | **Verified** via documentation & public schema references; fixture-tested                       |
| `gemini-cli`       | Google Gemini CLI                  | `~/.gemini/tmp/<project_hash>/chats/*.json` and `*.jsonl`                                                        | `EXACT` (`tokens.{input, output, cached, thoughts, tool}`)                                          | **Verified** via `geminicli.com` docs & schema references; fixture-tested                       |
| `codex-cli`        | OpenAI Codex CLI                   | `~/.codex/sessions/YYYY/MM/DD/rollout-*.jsonl` (or `$CODEX_HOME/sessions/`)                                      | `EXACT` (`token_count` `last_token_usage` / `total_token_usage`, `turn_context.model`)              | **Verified** via OpenAI/community docs; fixture-tested                                          |
| `deepseek-harness` | DeepSeek Harness (`dsh`)           | `~/.dsh/sessions/--<workspace>--/session-<uuid>/session.v4.jsonl.zstd` (or `$DSH_HOME`)                          | `EXACT` (`inputTokens`, `outputTokens`, `cacheReadTokens`, `cacheWriteTokens`, `reasoningTokens`)   | **Verified** (observed directly in local `.dsh` Zstd JSONL transcripts; fixture-tested)         |
| `opencode`         | OpenCode                           | `~/.local/share/opencode/storage/message/<session-id>/*.json` & `opencode export` JSON                           | `EXACT` (`tokens.{input, output, reasoning, cache.{read, write}}`)                                  | **Partially Verified** (Linux/macOS XDG layout documented; Windows storage path **unverified**) |
| `cline`            | Cline & Roo Code (VS Code/Cursor)  | `<Code\|Cursor>/User/globalStorage/{saoudrizwan.claude-dev,rooveterinaryinc.roo-cline}/tasks/*/ui_messages.json` | `EXACT` (`api_req_started` JSON `tokensIn`, `tokensOut`, `cacheReads`, `cacheWrites`, `model`)      | **Partially Verified** (standard VS Code extension schema; fixture-tested)                      |
| `continue`         | Continue (VS Code / JetBrains CLI) | `~/.continue/sessions/*.json` (or `$CONTINUE_GLOBAL_DIR/sessions/*.json`)                                        | `EXACT` if `usage` present; `ESTIMATED` via offline BPE otherwise                                   | **Partially Verified** (standard Continue session JSON schema; fixture-tested)                  |
| `aider`            | Aider CLI                          | `.aider.chat.history.md` in the current project directory (`cwd`)                                                | `ESTIMATED` (Markdown prompt/response pairs tokenized offline with `gpt-tokenizer`)                 | **Verified** (standard Aider Markdown history format; unit-tested)                              |
| `generic`          | Any JSON / JSONL / Markdown export | Passed explicitly via `--file <path>`                                                                            | `EXACT` if `usage`/`tokens` present; `ESTIMATED` via offline BPE otherwise                          | **Verified** (built-in)                                                                         |

---

## Deduplication & Billing Subtlety per Host

1. **Claude Code**:
   - Streaming assistant lines repeat the same `requestId` and `message.id` across incremental chunks.
   - `ClaudeCodeAdapter` keys each event by `claude-code:<sessionId>:<requestId || message.id || uuid || line>`, and `deduplicateEvents()` keeps the final/highest-token chunk so streamed responses are never inflated 2x.
   - Sidechain subagent events (`isSidechain: true` or `subagents/*.jsonl`) are included and attributed to `subagentTokens`.
2. **Gemini CLI**:
   - `tokens.thoughts` is reported separately from `tokens.output`. Since Google AI Studio bills thinking tokens at the output rate, `GeminiCliAdapter` sets `reasoningIncludedInOutput: false` so `PricingEngine` bills `output + thoughts` at `outputPerMillion`.
3. **Codex CLI**:
   - `event_msg` (`token_count`) records may emit duplicate cumulative snapshots during UI redraws, and OpenAI's `input_tokens` includes `cached_input_tokens` in telemetry while `output_tokens` already includes `reasoning_output_tokens`.
   - `CodexCliAdapter` skips repeated identical `total_token_usage` snapshots, subtracts `cached_input_tokens` from `input_tokens` when `cached <= input`, and sets `reasoningIncludedInOutput: true` to avoid double-billing.
4. **Antigravity**:
   - Reads lines where `source === "MODEL"` and extracts `input_tokens`, `cache_read_tokens`, `output_tokens`, `model`, `created_at`, and `step_index`.
   - Internal or preview model IDs not published on public pricing pages (for example, internal model codenames) trigger the **`PRICE UNKNOWN`** safeguard and are excluded from currency totals with a visible warning.
5. **Triggers Across Hosts**:
   - **Claude Code**: native custom slash command `~/.claude/commands/receipt.md` (`/user:receipt`).
   - **Gemini CLI**: native TOML slash command `~/.gemini/commands/receipt.toml` (`/receipt`).
   - **Codex CLI**: `~/.agents/skills/receipt/SKILL.md` (Codex uses Agent Skills rather than user-defined slash command macros; documented alternative).
   - **Antigravity**: `~/.gemini/config/plugins/receipt/` with `rules/AGENTS.md` + `skills/receipt/SKILL.md` + `mcp_config.json` (handles `!receipt`, `@receipt`, `#receipt`).
   - **OpenCode**: MCP registration only; native slash-command generator not shipped (unverified command schema).
