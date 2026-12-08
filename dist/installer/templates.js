import { join } from 'node:path';
function formatTriggerList(trigger) {
    const unique = Array.from(new Set([trigger, '!receipt', '@receipt', '#receipt']));
    return unique.map((t) => `\`${t}\``).join(', ');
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
                        '- **`functions` / `help`**: Call the `functions` MCP tool.',
                        '- **`export` / `ui` / `dashboard`**: Call the `export` MCP tool (passes `host: "claude-code"`, `sessionId` when known, or `window`/`allHosts`) to launch the interactive thermal receipt widget.',
                        '- **`projects`**: Call `projects` with `host: "claude-code"` (or `allHosts: true` if `$ARGUMENTS` includes `all`).',
                        '- **`project <name>`**: Call `receipt` with `host: "claude-code"` and `project: "<name>"`.',
                        '- **`audit <window>`**: Call `audit` with `window` (default `"week"`), `host: "claude-code"`, and `allHosts: true` ONLY if `$ARGUMENTS` ends with `all` (e.g. `audit week all`).',
                        '- **Default (`!receipt`)**: Call `receipt` with `host: "claude-code"` and pass the current `sessionId` when known so ONLY this chat is billed.',
                        '- Return the compact text receipt and the clickable `file:///` link returned by the tool.',
                        '',
                    ].join('\n'),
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
                        '- If "{{args}}" is "functions" or "help", call the "functions" MCP tool.',
                        '- If "{{args}}" starts with "export", "ui", or "dashboard", call "export" with host="gemini-cli" and pass sessionId when known.',
                        '- If "{{args}}" starts with "projects", call "projects" (set allHosts=true only if "all" is included).',
                        '- If "{{args}}" starts with "project ", call "receipt" with project=<name> and host="gemini-cli".',
                        '- If "{{args}}" starts with "audit", call "audit" with host="gemini-cli"; set allHosts=true ONLY if it ends with "all" (e.g. "audit week all").',
                        '- Otherwise call "receipt" with host="gemini-cli" and pass the current sessionId when known.',
                        'Display the compact text receipt and the clickable file link returned by the tool.',
                        '"""',
                        '',
                    ].join('\n'),
                },
            ];
        case 'codex-cli':
            return [
                {
                    path: join(homeDir, '.agents', 'skills', 'receipt', 'SKILL.md'),
                    description: 'Codex CLI / Agent Skills trigger skill',
                    content: [
                        '---',
                        'name: receipt',
                        'description: >-',
                        `  Generate a local AI usage receipt, project list, or audit report when the user types ${Array.from(new Set([trigger, '!receipt', '@receipt', '#receipt'])).join(', ')}, or asks for token usage / session cost.`,
                        '---',
                        '',
                        '# Receipt Skill',
                        '',
                        '1. Always pass `host: "codex-cli"` by default so only Codex usage is billed.',
                        '2. If the user asks for `!receipt functions` or `!receipt help`, call the `functions` MCP tool.',
                        '3. If the user asks for `!receipt export` (or `ui` / `dashboard`), call the `export` MCP tool with `host: "codex-cli"` (and `sessionId` when known) to open the interactive receipt widget.',
                        '4. If the user asks for `!receipt projects` (or `projects all`), call `projects` (set `allHosts: true` only when `all` is requested).',
                        '5. If the user asks for `!receipt project <name>`, call `receipt` with `host: "codex-cli"` and `project: "<name>"`.',
                        '6. If the user asks for `!receipt audit <window>`, call `audit` with `host: "codex-cli"` and `window`. Set `allHosts: true` ONLY when the user writes `all` at the end (e.g. `!receipt audit week all`).',
                        '7. Otherwise call `receipt` with `host: "codex-cli"` and pass the current chat `sessionId` when available so ONLY this chat is billed.',
                        '8. Always return the compact text receipt and the clickable `file:///` link returned by the tool.',
                        '',
                    ].join('\n'),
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
                        '- If followed by `functions` or `help`, call the `functions` MCP tool.',
                        '- If followed by `export`, `ui`, or `dashboard`, call the `export` MCP tool with `host: "antigravity"` (plus `sessionId`, or `window`/`allHosts` if requested) to open the interactive widget.',
                        '- If followed by `projects`, call `projects` with `host: "antigravity"` (or `allHosts: true` if `projects all`).',
                        '- If followed by `project <name>`, call `receipt` with `host: "antigravity"` and `project: "<name>"`.',
                        '- If followed by `audit <window>`, call `audit` with `window`, `host: "antigravity"`, and `allHosts: true` ONLY if the user ends with `all` (e.g. `audit week all`).',
                        '- Otherwise call `receipt` with `host: "antigravity"` and pass the current conversation `sessionId` so ONLY this chat is billed.',
                        '- Present the compact text receipt and the clickable `file:///` link returned by the tool.',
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
                        'Call `receipt`, `audit`, `export`, `projects`, or `functions` on the `receipt` MCP server (always scoped to `host: "antigravity"` unless `all` is requested) and display the compact text receipt along with the clickable file link.',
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
                        '- Call the `receipt`, `audit`, `export` (for interactive widget), `projects`, or `functions` MCP tool.',
                        '- Return the compact receipt and clickable `file:///` link.',
                        '',
                    ].join('\n'),
                },
            ];
        case 'claude-desktop':
        case 'deepseek-harness':
        case 'opencode':
            return [];
    }
}
//# sourceMappingURL=templates.js.map