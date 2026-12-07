import { join } from 'node:path';
export function getSupportFilesForHost(host, homeDir, trigger, serverSpec) {
    switch (host) {
        case 'claude-code':
            return [
                {
                    path: join(homeDir, '.claude', 'commands', 'receipt.md'),
                    description: 'Claude Code custom slash command (/user:receipt)',
                    content: [
                        '---',
                        'description: Print an AI usage receipt or time-window audit using the local receipt MCP tool',
                        '---',
                        '',
                        `Use the \`receipt\` or \`audit\` MCP tool (or handle triggers \`${trigger}\`, \`@receipt\`, \`#receipt\`, \`!receipt\`).`,
                        '- If the user passed `$ARGUMENTS` starting with `audit`, call the `audit` MCP tool with `window` set to the remaining arguments (e.g., `today`, `week`, `month`, `last 7 days`, `2026-12-01..2026-12-07`).',
                        '- Otherwise, call the `receipt` MCP tool for host `claude-code`.',
                        '- Return the compact text receipt and the rendered file path.',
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
                        'description = "Print a local AI usage receipt or audit report"',
                        'prompt = """',
                        `If "{{args}}" starts with "audit", call the MCP tool "audit" with window equal to the remainder (default "week") and host="gemini-cli".`,
                        'Otherwise, call the MCP tool "receipt" with host="gemini-cli".',
                        'Display the compact text receipt and the rendered file path to the user.',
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
                        `  Generate a local AI usage receipt or audit report when the user types ${trigger}, @receipt, #receipt, !receipt, or asks for token usage / session cost.`,
                        '---',
                        '',
                        '# Receipt Skill',
                        '',
                        '1. If the user asks for a time window (`audit today`, `audit week`, `audit month`, `audit last N days`, `audit YYYY-MM-DD..YYYY-MM-DD`), call the `audit` MCP tool.',
                        '2. Otherwise call the `receipt` MCP tool with `host: "codex-cli"`.',
                        '3. Always return the compact text receipt and the path to the rendered HTML/PNG/PDF file.',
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
                        author: 'ai-receipt contributors',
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
                        `When a user message begins with \`${trigger}\`, \`!receipt\`, \`@receipt\`, or \`#receipt\`:`,
                        '- If followed by `audit <window>`, invoke the `audit` MCP tool with `window` and `host: "antigravity"`.',
                        '- Otherwise invoke the `receipt` MCP tool with `host: "antigravity"`.',
                        '- Present the compact text receipt and the rendered output path.',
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
                        '  Print a local AI usage receipt or time-window cost audit using the receipt MCP server.',
                        '---',
                        '',
                        '# Receipt',
                        '',
                        'Call the `receipt` or `audit` MCP tool and display the compact text receipt along with the rendered file path.',
                        '',
                    ].join('\n'),
                },
            ];
        }
        case 'claude-desktop':
        case 'opencode':
            return [];
    }
}
//# sourceMappingURL=templates.js.map