import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { collectEventsForSessions, discoverAllSessions, getAdapter } from './adapters/registry.js';
import { getReceiptHomeDir, loadUserConfig } from './config/config.js';
import { aggregateAuditReport, aggregateSessionReceipt } from './core/aggregate.js';
import { PricingEngine } from './core/pricing.js';
import { renderHtmlReceipt } from './core/render/html.js';
import { renderJsonReceipt } from './core/render/json.js';
import { renderPdfReceipt } from './core/render/pdf.js';
import { renderPngReceipt } from './core/render/png.js';
import { renderSvgReceipt } from './core/render/svg.js';
import { renderTerminalReceipt } from './core/render/terminal.js';
import { loadTheme } from './core/themes.js';
function buildCurrency(config, opts) {
    return {
        code: opts.currencyCode ?? config.currency.code,
        symbol: opts.currencySymbol ?? config.currency.symbol,
        exchangeRate: opts.exchangeRate ?? config.currency.exchangeRate,
        decimals: config.currency.decimals ?? 2,
    };
}
function inferAdapterForFile(filePath, explicitHost) {
    if (explicitHost)
        return explicitHost;
    const norm = filePath.replace(/\\/g, '/').toLowerCase();
    if (norm.includes('/.claude/projects/'))
        return 'claude-code';
    if (norm.includes('/.gemini/tmp/'))
        return 'gemini-cli';
    if (norm.includes('/.codex/sessions/') || norm.includes('/rollout-'))
        return 'codex-cli';
    if (norm.includes('/.gemini/antigravity/brain/') || norm.endsWith('/transcript.jsonl')) {
        return 'antigravity';
    }
    if (norm.includes('/opencode/storage/'))
        return 'opencode';
    return 'generic';
}
export async function generateSessionReceipt(options = {}) {
    const homeDir = options.homeDir ?? homedir();
    const config = loadUserConfig(homeDir);
    const pricing = new PricingEngine({ overrides: config.priceOverrides });
    const currency = buildCurrency(config, options);
    const ctx = { homeDir };
    let targetSession;
    let host = options.host ?? 'generic';
    if (options.filePath) {
        if (!existsSync(options.filePath)) {
            throw new Error(`Transcript file not found: ${options.filePath}`);
        }
        host = inferAdapterForFile(options.filePath, options.host);
        targetSession = {
            host,
            sessionId: options.sessionId ?? basename(options.filePath).replace(/\.(jsonl|json|md|txt)$/, ''),
            projectName: options.projectName ?? 'session',
            filePath: options.filePath,
            modifiedAt: new Date(),
            sizeBytes: 0,
        };
    }
    else {
        const discovered = await discoverAllSessions(options.host ?? 'all', ctx);
        if (options.sessionId) {
            targetSession = discovered.find((s) => s.sessionId === options.sessionId);
            if (!targetSession) {
                throw new Error(`Session "${options.sessionId}" not found${options.host ? ` for host ${options.host}` : ''}.`);
            }
        }
        else {
            targetSession = discovered[0];
        }
        if (!targetSession) {
            throw new Error('No AI session logs found on this machine. Pass --file <path> to import a JSON, JSONL, or Markdown transcript.');
        }
        host = targetSession.host;
    }
    const adapter = getAdapter(host);
    const events = [];
    for await (const ev of adapter.parseFile(targetSession.filePath, {
        sessionId: targetSession.sessionId,
        projectName: options.projectName ?? targetSession.projectName,
    })) {
        events.push(ev);
    }
    const themeId = options.theme ?? config.defaultTheme ?? host;
    return aggregateSessionReceipt(events, {
        host,
        themeId,
        projectName: options.projectName ?? targetSession.projectName,
        sessionId: targetSession.sessionId,
        currency,
        pricing,
        ...(options.timezone ? { timezone: options.timezone } : {}),
        ...(options.now ? { generatedAt: options.now } : {}),
    });
}
export async function generateAuditReport(options) {
    const homeDir = options.homeDir ?? homedir();
    const config = loadUserConfig(homeDir);
    const pricing = new PricingEngine({ overrides: config.priceOverrides });
    const currency = buildCurrency(config, options);
    const ctx = { homeDir };
    const hostFilter = options.host ?? 'all';
    const sessions = await discoverAllSessions(hostFilter, ctx);
    const events = await collectEventsForSessions(sessions);
    const themeId = options.theme ?? config.defaultTheme ?? (hostFilter === 'all' ? 'default' : hostFilter);
    return aggregateAuditReport(events, {
        host: hostFilter,
        themeId,
        windowExpr: options.windowExpr,
        weekStartsOn: options.weekStartsOn ?? config.weekStartsOn,
        currency,
        pricing,
        ...(options.timezone ? { timezone: options.timezone } : {}),
        ...(options.now ? { now: options.now } : {}),
    });
}
export async function renderReceiptFormat(data, format, options = {}) {
    const homeDir = options.homeDir ?? homedir();
    const extraThemesDir = join(getReceiptHomeDir(homeDir), 'themes');
    const theme = loadTheme(data.themeId, extraThemesDir);
    const terminalText = renderTerminalReceipt(data, { color: options.color ?? false, theme });
    let content;
    switch (format) {
        case 'terminal':
            content = terminalText;
            break;
        case 'html':
            content = renderHtmlReceipt(data, { theme, initialMode: options.mode ?? 'auto' });
            break;
        case 'svg':
            content = renderSvgReceipt(data, {
                theme,
                mode: options.mode === 'dark' ? 'dark' : 'light',
            });
            break;
        case 'png':
            content = renderPngReceipt(data, {
                theme,
                mode: options.mode === 'dark' ? 'dark' : 'light',
            });
            break;
        case 'pdf':
            content = await renderPdfReceipt(data, { theme });
            break;
        case 'json':
            content = renderJsonReceipt(data);
            break;
    }
    let filePath;
    if (options.outPath) {
        const extDir = join(options.outPath, '..');
        mkdirSync(extDir, { recursive: true });
        writeFileSync(options.outPath, content);
        filePath = options.outPath;
    }
    else if (format !== 'terminal') {
        const config = loadUserConfig(homeDir);
        mkdirSync(config.outputDir, { recursive: true });
        const fileName = `${data.receiptNumber.toLowerCase()}.${format}`;
        filePath = join(config.outputDir, fileName);
        writeFileSync(filePath, content);
    }
    return {
        format,
        content,
        terminalText,
        ...(filePath ? { filePath } : {}),
    };
}
//# sourceMappingURL=service.js.map