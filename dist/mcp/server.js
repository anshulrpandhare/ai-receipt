import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { renderCsvReceipt } from '../core/render/csv.js';
import { renderJsonReceipt } from '../core/render/json.js';
import { renderMarkdownReceipt } from '../core/render/markdown.js';
import { loadTheme } from '../core/themes.js';
import { generateAuditReport, generateSessionReceipt, getFunctionsGuideText, listTrackedProjects, renderReceiptFormat, syncPricingCatalog, } from '../service.js';
export const RECEIPT_APP_URI = 'ui://receipt/app.html';
export const RECEIPT_APP_MIME = 'text/html;profile=mcp-app';
const APP_TOOL_META = {
    ui: { resourceUri: RECEIPT_APP_URI },
    'com.google.antigravity/ui': {
        entrypoints: [{ type: 'aux_pane', title: 'Receipt' }],
    },
    'openai/ui': {
        entrypoints: [{ type: 'thread' }],
    },
};
const HOST_ENUM = z.enum([
    'claude-code',
    'gemini-cli',
    'codex-cli',
    'antigravity',
    'deepseek-harness',
    'opencode',
    'cline',
    'continue',
    'aider',
    'generic',
]);
const FORMAT_ENUM = z.enum(['html', 'svg', 'png', 'pdf', 'json', 'csv', 'md', 'terminal']);
function loadMcpAppHtml() {
    const __dirname = dirname(fileURLToPath(import.meta.url));
    const uiPath = join(__dirname, '..', '..', 'ui', 'receipt-app.html');
    if (existsSync(uiPath)) {
        return readFileSync(uiPath, 'utf8');
    }
    return '<!DOCTYPE html><html><body><pre>Receipt UI bundle not built. Run npm run build:ui.</pre></body></html>';
}
function buildAppStructuredPayload(data, options = {}) {
    const base = JSON.parse(renderJsonReceipt(data));
    const theme = loadTheme(data.themeId);
    const csvText = renderCsvReceipt(data);
    const markdownText = renderMarkdownReceipt(data);
    base['wordmark'] = theme.wordmark;
    base['tagline'] = theme.tagline;
    base['themeId'] = theme.id;
    base['theme'] = {
        id: theme.id,
        fontFamily: theme.fontFamily,
        light: theme.light,
        dark: theme.dark,
    };
    base['billOnly'] = options.billOnly ?? false;
    if (options.filePath)
        base['filePath'] = options.filePath;
    if (csvText.length + markdownText.length < 100_000) {
        base['csvText'] = csvText;
        base['markdownText'] = markdownText;
    }
    return base;
}
function formatChatReceiptReply(terminalText, format, filePath, callerHost) {
    if (!filePath || format === 'terminal') {
        return terminalText;
    }
    if (callerHost === 'deepseek-harness') {
        return `File path: ${filePath}`;
    }
    const fileUri = pathToFileURL(filePath).href;
    return `[Open ${format.toUpperCase()} Receipt](${fileUri})`;
}
function detectImplicitHost(defaultHost) {
    if (defaultHost)
        return defaultHost;
    const envHost = process.env['RECEIPT_HOST']?.trim();
    if (envHost) {
        const parsed = HOST_ENUM.safeParse(envHost);
        if (parsed.success)
            return parsed.data;
    }
    if (process.env['CODEX_HOME'] ||
        process.env['CODEX_CI'] ||
        process.env['CODEX_THREAD_ID'] ||
        process.env['CODEX_SANDBOX']) {
        return 'codex-cli';
    }
    if (process.env['CLAUDECODE'] ||
        process.env['CLAUDE_CODE_ENTRYPOINT'] ||
        process.env['CLAUDE_CODE_SESSION']) {
        return 'claude-code';
    }
    if (process.env['GEMINI_CLI'])
        return 'gemini-cli';
    if (process.env['ANTIGRAVITY_AGENT'] || process.env['AGY_SESSION_ID'])
        return 'antigravity';
    if (process.env['DSH_HOME'] || process.env['DSH_PROFILE'] || process.env['DSH_SESSION_ID']) {
        return 'deepseek-harness';
    }
    if (process.env['OPENCODE_HOME'])
        return 'opencode';
    return undefined;
}
export function createReceiptMcpServer(options = {}) {
    const server = new McpServer({
        name: 'ai-receipt',
        version: '0.1.0',
    });
    server.registerResource('Receipt Dashboard', RECEIPT_APP_URI, {
        description: 'Interactive local AI usage receipt and cost breakdown UI.',
        mimeType: RECEIPT_APP_MIME,
        _meta: { ui: { prefersBorder: false } },
    }, () => ({
        contents: [
            {
                uri: RECEIPT_APP_URI,
                mimeType: RECEIPT_APP_MIME,
                text: loadMcpAppHtml(),
            },
        ],
    }));
    server.registerTool('receipt', {
        title: 'Receipt',
        description: 'Generate a local AI usage receipt (serrated thermal HTML bill opened in the UI panel) for ONLY the current chat (pass host + sessionId when known) or a specific/old project (pass project). Never sends prompts or transcripts; do not repeat an ASCII text receipt block in chat unless format="terminal" is requested. If the host client uses a file-presentation tool (such as present_files in DeepSeek Harness), call that tool with the returned File path so the clickable receipt card opens on the side. Use `export` for the interactive tabbed widget.',
        _meta: APP_TOOL_META,
        inputSchema: {
            host: HOST_ENUM.optional().describe('Caller host app (always pass your own host: antigravity, claude-code, codex-cli, deepseek-harness, gemini-cli, or opencode).'),
            sessionId: z
                .string()
                .optional()
                .describe('Current conversation/session ID so only this chat is billed.'),
            project: z
                .string()
                .optional()
                .describe('Bill the latest session of a specific or old project by name.'),
            filePath: z.string().optional().describe('Explicit path to a transcript or export file.'),
            format: FORMAT_ENUM.optional()
                .default('html')
                .describe('Rendered artifact format saved alongside the compact text receipt.'),
            theme: z.string().optional().describe('Theme pack ID (defaults to detected host theme).'),
            offline: z
                .boolean()
                .optional()
                .default(false)
                .describe('Disable automatic online lookup for unknown model prices.'),
        },
    }, async (args) => {
        const resolvedHost = args.host ?? detectImplicitHost(options.defaultHost);
        const data = await generateSessionReceipt({
            ...(resolvedHost ? { host: resolvedHost } : {}),
            ...(args.filePath ? { filePath: args.filePath } : {}),
            ...(args.sessionId ? { sessionId: args.sessionId } : {}),
            ...(args.project ? { projectName: args.project } : {}),
            ...(args.theme ? { theme: args.theme } : {}),
            ...(args.offline ? { offline: true } : {}),
        });
        const format = args.format ?? 'html';
        const rendered = await renderReceiptFormat(data, format, { color: false });
        const callerHost = detectImplicitHost(options.defaultHost) ?? args.host ?? data.host;
        return {
            content: [
                {
                    type: 'text',
                    text: formatChatReceiptReply(rendered.terminalText, format, rendered.filePath, callerHost),
                },
            ],
            structuredContent: buildAppStructuredPayload(data, {
                ...(rendered.filePath ? { filePath: rendered.filePath } : {}),
                billOnly: true,
            }),
        };
    });
    server.registerTool('audit', {
        title: 'Usage Audit',
        description: 'Bill AI usage across a time window ("today", "yesterday", "week", "month", "all", "last N days", or "YYYY-MM-DD..YYYY-MM-DD") returning a host-themed HTML receipt bill opened in the UI panel. Scoped to ONLY the calling host by default; set allHosts=true ONLY when the user explicitly asks for "all". Do not repeat an ASCII text receipt block in chat unless format="terminal". If the host client uses a file-presentation tool (such as present_files in DeepSeek Harness), present the returned File path so the clickable receipt card opens on the side.',
        _meta: APP_TOOL_META,
        inputSchema: {
            window: z
                .string()
                .default('week')
                .describe('Time window: today, yesterday, week, month, all (lifetime incl. old projects), "last N days", or YYYY-MM-DD..YYYY-MM-DD'),
            host: z
                .union([HOST_ENUM, z.literal('all')])
                .optional()
                .describe('Caller host app (always pass your own host unless the user asked for "all").'),
            allHosts: z
                .boolean()
                .optional()
                .default(false)
                .describe('Set true ONLY when the user asks to aggregate across all installed AI apps.'),
            project: z
                .string()
                .optional()
                .describe('Optional project name filter (works for old projects too).'),
            format: FORMAT_ENUM.optional()
                .default('html')
                .describe('Rendered artifact format saved alongside the compact text receipt.'),
            theme: z.string().optional().describe('Theme pack ID.'),
            timezone: z.string().optional().describe('IANA timezone override (defaults to local TZ).'),
            offline: z
                .boolean()
                .optional()
                .default(false)
                .describe('Disable automatic online lookup for unknown model prices.'),
        },
    }, async (args) => {
        const implicitHost = detectImplicitHost(options.defaultHost);
        const targetHost = args.allHosts
            ? 'all'
            : (args.host ?? implicitHost ?? 'all');
        const data = await generateAuditReport({
            windowExpr: args.window,
            host: targetHost,
            ...(args.project ? { projectFilter: args.project } : {}),
            ...(args.theme ? { theme: args.theme } : {}),
            ...(args.timezone ? { timezone: args.timezone } : {}),
            ...(args.offline ? { offline: true } : {}),
        });
        const format = args.format ?? 'html';
        const rendered = await renderReceiptFormat(data, format, { color: false });
        const callerHost = implicitHost ?? (args.host && args.host !== 'all' ? args.host : undefined);
        return {
            content: [
                {
                    type: 'text',
                    text: formatChatReceiptReply(rendered.terminalText, format, rendered.filePath, callerHost),
                },
            ],
            structuredContent: buildAppStructuredPayload(data, {
                ...(rendered.filePath ? { filePath: rendered.filePath } : {}),
                billOnly: true,
            }),
        };
    });
    server.registerTool('export', {
        title: 'Receipt Export',
        description: 'Open the interactive thermal receipt widget (`!receipt export`, `!receipt ui`, or `!receipt dashboard`) with clickable Session/Today/Week/Month/All tabs, This App / All Apps toggle, Light/Dark thermal paper toggle, and Markdown/CSV/HTML export buttons. Do not repeat an ASCII text receipt block in chat.',
        _meta: APP_TOOL_META,
        inputSchema: {
            window: z
                .enum(['session', 'today', 'yesterday', 'week', 'month', 'all'])
                .optional()
                .default('session')
                .describe('Initial view tab in the interactive receipt widget (defaults to session).'),
            host: z
                .union([HOST_ENUM, z.literal('all')])
                .optional()
                .describe('Caller host app (pass your own host unless allHosts=true).'),
            allHosts: z
                .boolean()
                .optional()
                .default(false)
                .describe('Set true to aggregate across all installed AI apps.'),
            sessionId: z
                .string()
                .optional()
                .describe('Current conversation/session ID when opening the session view.'),
            project: z.string().optional().describe('Optional project name filter.'),
            format: FORMAT_ENUM.optional()
                .default('html')
                .describe('Rendered artifact format saved on disk for the Open button.'),
            theme: z.string().optional().describe('Theme pack ID.'),
            offline: z
                .boolean()
                .optional()
                .default(false)
                .describe('Disable automatic online lookup for unknown model prices.'),
        },
    }, async (args) => {
        const implicitHost = detectImplicitHost(options.defaultHost);
        const format = args.format ?? 'html';
        const win = args.window ?? 'session';
        if (win === 'session' && !args.allHosts) {
            const resolvedHost = args.host === 'all' ? undefined : (args.host ?? implicitHost);
            const data = await generateSessionReceipt({
                ...(resolvedHost ? { host: resolvedHost } : {}),
                ...(args.sessionId ? { sessionId: args.sessionId } : {}),
                ...(args.project ? { projectName: args.project } : {}),
                ...(args.theme ? { theme: args.theme } : {}),
                ...(args.offline ? { offline: true } : {}),
            });
            const rendered = await renderReceiptFormat(data, format, { color: false });
            const callerHost = implicitHost ?? (args.host && args.host !== 'all' ? args.host : data.host);
            return {
                content: [
                    {
                        type: 'text',
                        text: formatChatReceiptReply(rendered.terminalText, format, rendered.filePath, callerHost),
                    },
                ],
                structuredContent: buildAppStructuredPayload(data, {
                    ...(rendered.filePath ? { filePath: rendered.filePath } : {}),
                    billOnly: false,
                }),
            };
        }
        const targetHost = args.allHosts
            ? 'all'
            : (args.host ?? implicitHost ?? 'all');
        const data = await generateAuditReport({
            windowExpr: win === 'session' ? 'all' : win,
            host: targetHost,
            ...(args.project ? { projectFilter: args.project } : {}),
            ...(args.theme ? { theme: args.theme } : {}),
            ...(args.offline ? { offline: true } : {}),
        });
        const rendered = await renderReceiptFormat(data, format, { color: false });
        const callerHost = implicitHost ?? (args.host && args.host !== 'all' ? args.host : undefined);
        return {
            content: [
                {
                    type: 'text',
                    text: formatChatReceiptReply(rendered.terminalText, format, rendered.filePath, callerHost),
                },
            ],
            structuredContent: buildAppStructuredPayload(data, {
                ...(rendered.filePath ? { filePath: rendered.filePath } : {}),
                billOnly: false,
            }),
        };
    });
    server.registerTool('receipt_app_query', {
        description: 'App-only interactive refresh endpoint for the Receipt UI widget.',
        _meta: { ui: { visibility: ['app'] } },
        inputSchema: {
            window: z.enum(['session', 'today', 'week', 'month', 'all']).default('week'),
            host: HOST_ENUM.optional(),
            allHosts: z.boolean().optional().default(false),
            sessionId: z.string().optional(),
        },
    }, async (args) => {
        const implicitHost = detectImplicitHost(options.defaultHost);
        if (args.window === 'session') {
            const resolvedHost = args.allHosts ? undefined : (args.host ?? implicitHost);
            const data = await generateSessionReceipt({
                ...(resolvedHost ? { host: resolvedHost } : {}),
                ...(args.sessionId ? { sessionId: args.sessionId } : {}),
            });
            const rendered = await renderReceiptFormat(data, 'html', { color: false });
            return {
                content: [{ type: 'text', text: rendered.terminalText }],
                structuredContent: buildAppStructuredPayload(data, {
                    ...(rendered.filePath ? { filePath: rendered.filePath } : {}),
                    billOnly: false,
                }),
            };
        }
        const targetHost = args.allHosts
            ? 'all'
            : (args.host ?? implicitHost ?? 'all');
        const data = await generateAuditReport({
            windowExpr: args.window,
            host: targetHost,
        });
        const rendered = await renderReceiptFormat(data, 'html', { color: false });
        return {
            content: [{ type: 'text', text: rendered.terminalText }],
            structuredContent: buildAppStructuredPayload(data, {
                ...(rendered.filePath ? { filePath: rendered.filePath } : {}),
                billOnly: false,
            }),
        };
    });
    server.registerTool('projects', {
        description: 'List all current and older/archived AI projects and sessions stored locally so the user can inspect or bill any old project.',
        inputSchema: {
            host: z
                .union([HOST_ENUM, z.literal('all')])
                .optional()
                .describe('Filter to a specific host app (pass your own host by default).'),
            allHosts: z
                .boolean()
                .optional()
                .default(false)
                .describe('Set true to list projects across all installed AI apps.'),
        },
    }, async (args) => {
        const targetHost = args.allHosts
            ? 'all'
            : (args.host ?? detectImplicitHost(options.defaultHost) ?? 'all');
        const items = await listTrackedProjects({ host: targetHost });
        if (items.length === 0) {
            return {
                content: [
                    {
                        type: 'text',
                        text: `No local AI sessions found for host "${targetHost}".`,
                    },
                ],
            };
        }
        const lines = [
            `TRACKED PROJECTS (${targetHost === 'all' ? 'ALL HOSTS' : targetHost}) — ${items.length} project(s):`,
            ...items
                .slice(0, 40)
                .map((p) => `- ${p.projectName} [${p.host}] · ${p.sessionsCount} session(s) · last ${p.latestModifiedAt.slice(0, 10)} · id: ${p.latestSessionId}`),
            '',
            'Tip: Ask `!receipt project <name>` or `!receipt audit all` to bill any old project.',
        ];
        return {
            content: [{ type: 'text', text: lines.join('\n') }],
        };
    });
    server.registerTool('functions', {
        description: 'List all available !receipt functions, audit windows, project commands, and output formats when the user asks "!receipt functions", "!receipt help", or passes an unrecognized short command (e.g. "!receipt full").',
        inputSchema: {},
    }, () => ({
        content: [{ type: 'text', text: getFunctionsGuideText() }],
    }));
    server.registerTool('sync_prices', {
        description: 'Refresh local ~/.receipt/price-cache.json from public OpenRouter/LiteLLM model price catalogs (no prompt/session telemetry sent).',
        inputSchema: {
            includeLiteLLM: z
                .boolean()
                .optional()
                .default(false)
                .describe('Also merge the broader LiteLLM public pricing catalog.'),
        },
    }, async (args) => {
        const { cache, cachePath } = await syncPricingCatalog({
            includeLiteLLM: Boolean(args.includeLiteLLM),
        });
        const count = Object.keys(cache.models).length;
        const text = count > 0
            ? `Synced ${count} public model price entries from ${cache.sources.join(', ')} into ${cachePath}.`
            : 'Online pricing catalog sync returned 0 entries (check internet connectivity).';
        return {
            content: [{ type: 'text', text }],
        };
    });
    return server;
}
export async function startMcpStdioServer(options = {}) {
    const server = createReceiptMcpServer(options);
    const transport = new StdioServerTransport();
    await server.connect(transport);
}
//# sourceMappingURL=server.js.map