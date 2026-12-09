import { join } from 'node:path';
function formatTriggerList(trigger) {
    const unique = Array.from(new Set([trigger, '!receipt', '@receipt', '#receipt']));
    return unique.map((t) => `\`${t}\``).join(', ');
}
function buildAgentSkillContent(host, trigger) {
    const triggers = Array.from(new Set([trigger, '!receipt', '@receipt', '#receipt'])).join(', ');
    const hostRule = host === 'auto'
        ? 'Always pass your own active host app ID (`antigravity`, `codex-cli`, `claude-code`, `deepseek-harness`, `gemini-cli`, `opencode`), or omit `host` so the MCP server uses its `--host` lock.'
        : `Always pass \`host: "${host}"\` by default so only this app is billed.`;
    const hostArg = host === 'auto' ? '<your-host-id>' : host;
    const outputRule = host === 'deepseek-harness'
        ? 'Do NOT print an ASCII or ```text receipt block in chat (unless `terminal` or `text` format was explicitly requested), and do NOT print a bare `file:///` hyperlink. Instead, call your file-presentation tool (`present_files`) with the HTML `File path` returned by the tool so the clickable receipt card opens cleanly on the side, with a concise one-line caption and no duplicate text receipt.'
        : 'Do NOT print an ASCII or ```text receipt block in chat (unless the user explicitly asked for `terminal` or `text` format) and do NOT render an inline image. If the host client provides a file-presentation tool (such as `present_files` in DeepSeek Harness) rather than an inline/side MCP App panel, call `present_files` on the returned `File path`; otherwise let the receipt UI open in the side panel and output only the `[Open ... Receipt](file:///...)` link returned by the tool, with zero intro/outro commentary.';
    return [
        '---',
        'name: receipt',
        'description: >-',
        `  Bill local AI token usage when the user types ${triggers} (or asks for a receipt, token bill, session cost, or audit).`,
        '---',
        '',
        '# Receipt Skill',
        '',
        `1. ${hostRule}`,
        '2. If the user asks for `!receipt functions`, `!receipt help`, or enters an unrecognized short subcommand (like `!receipt full`), call the `functions` MCP tool. If combined with natural language (like `!receipt can you calculate...`), run `receipt` and answer normally.',
        `3. If the user asks for \`!receipt export\` (or \`ui\` / \`dashboard\`), call the \`export\` MCP tool with \`host: "${hostArg}"\` (and \`sessionId\` when known) to open the interactive receipt widget.`,
        '4. If the user asks for `!receipt projects` (or `projects all`), call `projects` (set `allHosts: true` only when `all` is requested).',
        `5. If the user asks for \`!receipt project <name>\`, call \`receipt\` with \`host: "${hostArg}"\` and \`project: "<name>"\`.`,
        `6. If the user asks for \`!receipt audit <window>\`, call \`audit\` with \`host: "${hostArg}"\` and \`window\`. Set \`allHosts: true\` ONLY when the user writes \`all\` at the end (e.g. \`!receipt audit week all\`).`,
        `7. Otherwise call \`receipt\` with \`host: "${hostArg}"\` and pass the current chat \`sessionId\` when available so ONLY this chat is billed.`,
        `8. ${outputRule}`,
        '',
    ].join('\n');
}
export function getSupportFilesForHost(host, homeDir, trigger, serverSpec) {
    switch (host) {
        case 'claude-code':
            return [
                {
                    path: join(homeDir, '.claude', 'commands', 'receipt.md'),
                    description: 'Claude Code custom slash command (/user:receipt)',
                    content: [
                        '---',
                        'description: Print an AI usage receipt, project list, or time-window audit using the local receipt MCP tool',
                        '---',
                        '',
                        `Use the local \`receipt\`, \`audit\`, \`export\`, \`projects\`, or \`functions\` MCP tools (handles ${formatTriggerList(trigger)}).`,
                        '- **Default scoping**: Always pass `host: "claude-code"` so only Claude Code usage is billed.',
                        '- **`functions` / `help` / unknown subcommand**: Call the `functions` MCP tool if followed by `functions`, `help`, or a short unknown subcommand (e.g. `full`). If combined with a natural-language question/request (e.g. `!receipt can you calculate...`), run `receipt` and answer the request.',
                        '- **`export` / `ui` / `dashboard`**: Call the `export` MCP tool (passes `host: "claude-code"`, `sessionId` when known, or `window`/`allHosts`) to launch the full interactive thermal widget.',
                        '- **`projects`**: Call `projects` with `host: "claude-code"` (or `allHosts: true` if `$ARGUMENTS` includes `all`).',
                        '- **`project <name>`**: Call `receipt` with `host: "claude-code"` and `project: "<name>"`.',
                        '- **`audit <window>`**: Call `audit` with `window` (default `"week"`), `host: "claude-code"`, and `allHosts: true` ONLY if `$ARGUMENTS` ends with `all` (e.g. `audit week all`).',
                        '- **Default (`!receipt`)**: Call `receipt` with `host: "claude-code"` and pass the current `sessionId` when known so ONLY this chat is billed.',
                        '- **Output style**: Do NOT print an ASCII or ```text box of the receipt in chat (unless the user explicitly asked for `terminal` or `text` format). Let the visual receipt panel show the bill and reply with only the `[Open ... Receipt](file:///...)` link returned by the tool (with zero intro/outro chatter).',
                        '',
                    ].join('\n'),
                },
                {
                    path: join(homeDir, '.claude', 'skills', 'receipt', 'SKILL.md'),
                    description: 'Claude Code automatic skill for !receipt / @receipt / #receipt triggers',
                    content: buildAgentSkillContent('claude-code', trigger),
                },
            ];
        case 'gemini-cli':
            return [
                {
                    path: join(homeDir, '.gemini', 'commands', 'receipt.toml'),
                    description: 'Gemini CLI custom slash command (/receipt)',
                    content: [
                        'description = "Print a local AI usage receipt, project list, or audit report"',
                        'prompt = """',
                        'Handle "{{args}}" using the receipt MCP server:',
                        '- Always pass host="gemini-cli" by default.',
                        '- If "{{args}}" is "functions", "help", or an unrecognized single command word (like "full"), call the "functions" MCP tool. If combined with a natural-language sentence/question (like "can you calculate..."), run "receipt" and fulfill the question.',
                        '- If "{{args}}" starts with "export", "ui", or "dashboard", call "export" with host="gemini-cli" and pass sessionId when known.',
                        '- If "{{args}}" starts with "projects", call "projects" (set allHosts=true only if "all" is included).',
                        '- If "{{args}}" starts with "project ", call "receipt" with project=<name> and host="gemini-cli".',
                        '- If "{{args}}" starts with "audit", call "audit" with host="gemini-cli"; set allHosts=true ONLY if it ends with "all" (e.g. "audit week all").',
                        '- Otherwise call "receipt" with host="gemini-cli" and pass sessionId when known.',
                        'Do NOT print an ASCII or ```text receipt block in chat (unless the user explicitly asked for terminal/text format). Output only the `[Open ... Receipt](file:///...)` link returned by the tool with zero intro or outro commentary.',
                        '"""',
                        '',
                    ].join('\n'),
                },
            ];
        case 'codex-cli':
            return [
                {
                    path: join(homeDir, '.agents', 'skills', 'receipt', 'SKILL.md'),
                    description: 'Shared Agent Skills trigger skill',
                    content: buildAgentSkillContent('auto', trigger),
                },
                {
                    path: join(homeDir, '.codex', 'skills', 'receipt', 'SKILL.md'),
                    description: 'Codex native skill (~/.codex/skills/receipt/SKILL.md)',
                    content: buildAgentSkillContent('codex-cli', trigger),
                },
                {
                    path: join(homeDir, '.codex', 'skills', 'receipt', 'agents', 'openai.yaml'),
                    description: 'Codex skill invocation policy',
                    content: 'policy:\n  allow_implicit_invocation: true\n',
                },
            ];
        case 'deepseek-harness':
            return [
                {
                    path: join(homeDir, '.dsh', 'skills', 'receipt', 'SKILL.md'),
                    description: 'DeepSeek Harness skill for !receipt / @receipt / #receipt triggers',
                    content: buildAgentSkillContent('deepseek-harness', trigger),
                },
            ];
        case 'antigravity': {
            const pluginRoot = join(homeDir, '.gemini', 'config', 'plugins', 'receipt');
            return [
                {
                    path: join(pluginRoot, 'plugin.json'),
                    description: 'Antigravity plugin manifest',
                    content: JSON.stringify({
                        name: 'receipt',
                        author: 'anshulrpandhare',
                        homepage: 'https://github.com/anshulrpandhare/ai-receipt',
                    }, null, 2) + '\n',
                },
                {
                    path: join(pluginRoot, 'mcp_config.json'),
                    description: 'Antigravity plugin MCP server definition',
                    content: JSON.stringify({
                        mcpServers: {
                            receipt: {
                                command: serverSpec.command,
                                args: serverSpec.args,
                            },
                        },
                    }, null, 2) + '\n',
                },
                {
                    path: join(pluginRoot, 'rules', 'AGENTS.md'),
                    description: 'Antigravity trigger rule for !receipt / @receipt / #receipt',
                    content: [
                        '# Receipt Plugin Trigger Rule',
                        '',
                        `When a user message begins with ${formatTriggerList(trigger)}:`,
                        '- Always scope to `host: "antigravity"` by default.',
                        '- If followed by `functions`, `help`, or an unrecognized short subcommand (e.g. `!receipt full`), call the `functions` MCP tool and show the functions list. If combined with a natural-language sentence or question (e.g. `!receipt can you calculate...`), call `receipt` (or `audit` if asked) and answer the request cleanly.',
                        '- If followed by `export`, `ui`, or `dashboard`, call the `export` MCP tool with `host: "antigravity"` (plus `sessionId`, or `window`/`allHosts` if requested) to open the full interactive widget.',
                        '- If followed by `projects`, call `projects` with `host: "antigravity"` (or `allHosts: true` if `projects all`).',
                        '- If followed by `project <name>`, call `receipt` with `host: "antigravity"` and `project: "<name>"`.',
                        '- If followed by `audit <window>`, call `audit` with `window`, `host: "antigravity"`, and `allHosts: true` ONLY if the user ends with `all` (e.g. `audit week all`).',
                        '- Otherwise call `receipt` with `host: "antigravity"` and pass the current conversation `sessionId` so ONLY this chat is billed.',
                        '- Reply cleanly: do NOT print an ASCII or ```text box version of the receipt in chat (unless the user explicitly asked for `terminal` or `text` format). Let the side-panel receipt widget show the bill, and output only the `[Open ... Receipt](file:///...)` link returned by the tool with zero intro/outro chatter.',
                        '',
                    ].join('\n'),
                },
                {
                    path: join(pluginRoot, 'skills', 'receipt', 'SKILL.md'),
                    description: 'Antigravity skill definition for Receipt',
                    content: [
                        '---',
                        'name: receipt',
                        'description: >-',
                        '  Print a local AI usage receipt, project list, or time-window cost audit using the receipt MCP server.',
                        '---',
                        '',
                        '# Receipt',
                        '',
                        'Call `receipt`, `audit`, `export`, `projects`, or `functions` on the `receipt` MCP server (always scoped to `host: "antigravity"` unless `all` is requested). On invalid short subcommands (like `!receipt full`), call `functions`; if combined with natural language (like `!receipt can you calculate...`), run `receipt` and answer normally. Do NOT print an ASCII or ```text receipt block in chat (unless terminal/text format was requested); let the receipt panel show the bill and output only the clickable receipt link with zero intro/outro chatter.',
                        '',
                    ].join('\n'),
                },
            ];
        }
        case 'cursor':
            return [
                {
                    path: join(homeDir, '.cursor', 'rules', 'receipt.mdc'),
                    description: 'Cursor MDC rule for !receipt / @receipt / #receipt triggers',
                    content: [
                        '---',
                        'description: Bill local AI usage via receipt MCP server on !receipt / @receipt / #receipt',
                        'alwaysApply: false',
                        '---',
                        '',
                        `When the user writes ${formatTriggerList(trigger)}:`,
                        '- For `functions`, `help`, or invalid short subcommands (e.g. `!receipt full`), call `functions`; if combined with a natural-language request (e.g. `!receipt can you calculate...`), call `receipt` and answer normally.',
                        '- Call the `receipt`, `audit`, `export` (for interactive widget), or `projects` MCP tool otherwise.',
                        '- Do NOT print an ASCII or ```text receipt block in chat (unless the user explicitly requested `terminal` or `text` format). Let the receipt panel show the bill and output only the clickable `[Open ... Receipt](file:///...)` link, with zero intro/outro commentary.',
                        '',
                    ].join('\n'),
                },
            ];
        case 'opencode':
            return [
                {
                    path: join(homeDir, '.config', 'opencode', 'skills', 'receipt', 'SKILL.md'),
                    description: 'OpenCode skill for !receipt / @receipt / #receipt triggers',
                    content: buildAgentSkillContent('opencode', trigger),
                },
            ];
        case 'claude-desktop':
            return [];
    }
}
//# sourceMappingURL=templates.js.map