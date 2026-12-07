import { pathToFileURL } from 'node:url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { generateAuditReport, generateSessionReceipt, renderReceiptFormat } from '../service.js';
const HOST_ENUM = z.enum([
    'claude-code',
    'gemini-cli',
    'codex-cli',
    'antigravity',
    'opencode',
    'generic',
]);
const FORMAT_ENUM = z.enum(['html', 'svg', 'png', 'pdf', 'json', 'terminal']);
function formatChatReceiptReply(terminalText, format, filePath) {
    if (!filePath) {
        return terminalText;
    }
    const fileUri = pathToFileURL(filePath).href;
    return `${terminalText}\n\n[Open ${format.toUpperCase()} Receipt](${fileUri})\nFile path: ${filePath}`;
}
export function createReceiptMcpServer() {
    const server = new McpServer({
        name: 'ai-receipt',
        version: '0.1.0',
    });
    server.registerTool('receipt', {
        description: 'Generate a local-only AI usage receipt for the current or specified session/transcript file. Triggered by !receipt, @receipt, or #receipt. Never sends data over the network and never prints message contents.',
        inputSchema: {
            host: HOST_ENUM.optional().describe('Target host adapter (auto-detected if omitted).'),
            filePath: z.string().optional().describe('Explicit path to a transcript or export file.'),
            sessionId: z.string().optional().describe('Specific session ID to bill.'),
            projectName: z.string().optional().describe('Optional project display name override.'),
            format: FORMAT_ENUM.optional()
                .default('html')
                .describe('Rendered artifact format saved alongside the compact text receipt.'),
            theme: z.string().optional().describe('Theme pack ID (defaults to detected host theme).'),
        },
    }, async (args) => {
        const data = await generateSessionReceipt({
            ...(args.host ? { host: args.host } : {}),
            ...(args.filePath ? { filePath: args.filePath } : {}),
            ...(args.sessionId ? { sessionId: args.sessionId } : {}),
            ...(args.projectName ? { projectName: args.projectName } : {}),
            ...(args.theme ? { theme: args.theme } : {}),
        });
        const format = args.format ?? 'html';
        const rendered = await renderReceiptFormat(data, format, { color: false });
        return {
            content: [
                {
                    type: 'text',
                    text: formatChatReceiptReply(rendered.terminalText, format, rendered.filePath),
                },
            ],
        };
    });
    server.registerTool('audit', {
        description: 'Bill AI usage across a local time window ("today", "yesterday", "week", "month", "last N days", or "YYYY-MM-DD..YYYY-MM-DD"). Triggered by !receipt audit <window>.',
        inputSchema: {
            window: z
                .string()
                .default('week')
                .describe('Time window: today, yesterday, week, month, "last N days", or YYYY-MM-DD..YYYY-MM-DD'),
            host: z
                .union([HOST_ENUM, z.literal('all')])
                .optional()
                .default('all')
                .describe('Filter by host or aggregate across all detected hosts.'),
            format: FORMAT_ENUM.optional()
                .default('html')
                .describe('Rendered artifact format saved alongside the compact text receipt.'),
            theme: z.string().optional().describe('Theme pack ID.'),
            timezone: z.string().optional().describe('IANA timezone override (defaults to local TZ).'),
        },
    }, async (args) => {
        const data = await generateAuditReport({
            windowExpr: args.window,
            host: args.host ?? 'all',
            ...(args.theme ? { theme: args.theme } : {}),
            ...(args.timezone ? { timezone: args.timezone } : {}),
        });
        const format = args.format ?? 'html';
        const rendered = await renderReceiptFormat(data, format, { color: false });
        return {
            content: [
                {
                    type: 'text',
                    text: formatChatReceiptReply(rendered.terminalText, format, rendered.filePath),
                },
            ],
        };
    });
    return server;
}
export async function startMcpStdioServer() {
    const server = createReceiptMcpServer();
    const transport = new StdioServerTransport();
    await server.connect(transport);
}
//# sourceMappingURL=server.js.map