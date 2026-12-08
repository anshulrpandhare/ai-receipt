import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { discoverAllSessions } from './adapters/registry.js';
import { getDefaultConfig, loadUserConfig, saveUserConfig, setUserConfigKey, } from './config/config.js';
import { formatMoney } from './core/money.js';
import { renderEstimateTable, renderModelCatalogTable } from './core/render/terminal.js';
import { listAvailableThemes } from './core/themes.js';
import { detectInstallableHosts } from './installer/hosts.js';
import { executeInstallPlan, formatHostDetectionTable } from './installer/installer.js';
import { estimateModelCosts, generateAuditReport, generateSessionReceipt, generateStatusLine, getFunctionsGuideText, listCatalogModels, listTrackedProjects, parseTokenQuantity, renderReceiptFormat, runReceiptDoctor, syncPricingCatalog, } from './service.js';
import { parseTriggerInput } from './triggers/parser.js';
function parseCliArgs(argv) {
    const positional = [];
    const flags = {};
    for (let i = 0; i < argv.length; i++) {
        const arg = argv[i];
        if (arg.startsWith('--')) {
            const eq = arg.indexOf('=');
            if (eq !== -1) {
                flags[arg.slice(2, eq)] = arg.slice(eq + 1);
            }
            else {
                const key = arg.slice(2);
                const next = argv[i + 1];
                if (next !== undefined &&
                    !next.startsWith('-') &&
                    key !== 'dry-run' &&
                    key !== 'yes' &&
                    key !== 'no-color' &&
                    key !== 'no-commands' &&
                    key !== 'all' &&
                    key !== 'print' &&
                    key !== 'offline' &&
                    key !== 'refresh-pricing' &&
                    key !== 'open' &&
                    key !== 'pdf' &&
                    key !== 'html' &&
                    key !== 'png' &&
                    key !== 'svg' &&
                    key !== 'json' &&
                    key !== 'csv' &&
                    key !== 'md' &&
                    key !== 'help' &&
                    key !== 'version') {
                    flags[key] = next;
                    i++;
                }
                else {
                    flags[key] = true;
                }
            }
        }
        else if (arg === '-h') {
            flags['help'] = true;
        }
        else if (arg === '-v') {
            flags['version'] = true;
        }
        else if (arg === '-y') {
            flags['yes'] = true;
        }
        else if (arg === '-f' && argv[i + 1]) {
            flags['format'] = argv[i + 1];
            i++;
        }
        else {
            positional.push(arg);
        }
    }
    return { positional, flags };
}
function printHelp() {
    console.log(`receipt — local-only AI usage receipt CLI & MCP server

Usage:
  receipt [options]                      Print receipt right inside CLI (add --pdf/--html/--print/--open)
  receipt print [options]                Print terminal bill AND save print-ready PDF + HTML bills
  receipt audit <window> [all] [options] Bill a time window (today|yesterday|week|month|all|last N days|YYYY-MM-DD..YYYY-MM-DD)
  receipt today|yesterday|week|month     Shorthand for "receipt audit <window>"
  receipt watch [options]                Live terminal cost & token monitor (refreshes every 3s, Ctrl+C to stop)
  receipt models [query] [options]       Search & display per-1M model pricing (input/output/cached rates)
  receipt estimate [query] --in <N>      Estimate & compare token cost across models (supports 50k / 1.5m shorthand)
  receipt statusline [options]           Fast 1-line summary (Today + Week) for shell/status bars
  receipt doctor [--json]                Diagnose Node, configs, price cache, and host registrations
  receipt trigger "<text>" [options]     Evaluate a chat trigger (!receipt / @receipt / #receipt)
  receipt projects [--host <id> | --all] List tracked current and older projects (--json)
  receipt sessions [--host <id>]         List discovered local sessions (--json)
  receipt functions                      Show all available triggers and commands
  receipt themes                         List available receipt theme packs
  receipt pricing sync [--all]           Fetch public model prices online into ~/.receipt/price-cache.json
  receipt install [options]              Register MCP server + commands in detected AI hosts
  receipt uninstall [options]            Remove MCP server + commands from AI hosts
  receipt mcp [--host <id>]              Start stdio MCP server (optionally locked to one host)
  receipt config [init | set <k> <v>]    Show, initialize, or update ~/.receipt/config.json

Options:
  -f, --format <fmt>   terminal | html | svg | png | pdf | json | csv | md (default: terminal)
  --pdf / --html / --png / --svg / --json / --csv / --md   Shorthand output format flags
  --print              Save both print-ready PDF and HTML alongside the CLI receipt
  --open               Open the saved HTML/PDF/PNG/SVG receipt in the default desktop viewer
  --width <cols>       Terminal receipt box width (default: auto up to 64 cols on TTY, 52 piped)
  --in / --output / --cache   Token counts for "receipt estimate" (e.g. --in 500k --output 50k --cache 1m)
  --provider <name>    Filter models/estimate by provider (anthropic, openai, google, etc.)
  --limit <n>          Max rows to print for models, estimate, or sessions
  --interval <sec>     Refresh interval in seconds for "receipt watch" (default: 3)
  --host <id>          claude-code | gemini-cli | codex-cli | antigravity | deepseek-harness | cline | continue | aider | opencode | generic | all
  --file <path>        Explicit transcript file (JSON, JSONL, .jsonl.zstd, or Markdown)
  --session <id>       Specific session ID
  --project <name>     Override project display name
  --theme <id>         Theme pack ID (default: auto from host)
  --mode <m>           auto | light | dark (for html/svg/png)
  --out <path>         Write rendered output to explicit file path
  --currency <code>    Currency code (e.g. EUR)
  --symbol <sym>       Currency symbol (e.g. EUR / €)
  --rate <decimal>     Exchange rate relative to USD (e.g. 0.92)
  --tz <iana>          IANA timezone override (default: local timezone)
  --home <dir>         Override home directory (useful for testing/sandboxes)
  --dry-run            Preview installer diff without modifying files
  -y, --yes            Skip confirmation prompt in installer
  --no-commands        Only edit MCP configs during install (skip slash commands/skills)
  --offline            Disable automatic online price lookup for unknown models
  --refresh-pricing    Force refresh online price cache before generating the receipt
  --no-color           Disable ANSI colors in terminal output
  -h, --help           Show help
  -v, --version        Show version
`);
}
function asString(v) {
    return typeof v === 'string' ? v : undefined;
}
function validateFormat(raw) {
    const fmt = (raw ?? 'terminal').toLowerCase();
    if (fmt === 'terminal' ||
        fmt === 'html' ||
        fmt === 'svg' ||
        fmt === 'png' ||
        fmt === 'pdf' ||
        fmt === 'json' ||
        fmt === 'csv' ||
        fmt === 'md') {
        return fmt;
    }
    throw new Error(`Unsupported output format "${raw}". Use: terminal, html, svg, png, pdf, json, csv, md.`);
}
function resolveCliFormat(flags) {
    const explicit = asString(flags['format']);
    if (explicit)
        return validateFormat(explicit);
    for (const fmt of ['pdf', 'html', 'png', 'svg', 'json', 'csv', 'md']) {
        if (flags[fmt])
            return fmt;
    }
    return 'terminal';
}
function openInDefaultApp(filePath) {
    try {
        if (process.platform === 'win32') {
            const child = spawn('cmd', ['/c', 'start', '', filePath], {
                detached: true,
                stdio: 'ignore',
            });
            child.unref();
        }
        else if (process.platform === 'darwin') {
            const child = spawn('open', [filePath], { detached: true, stdio: 'ignore' });
            child.unref();
        }
        else {
            const child = spawn('xdg-open', [filePath], { detached: true, stdio: 'ignore' });
            child.unref();
        }
    }
    catch {
        // Non-fatal in headless shells
    }
}
function resolveTerminalWidth(flags) {
    const rawWidth = asString(flags['width']);
    if (rawWidth) {
        const parsed = Number.parseInt(rawWidth, 10);
        if (Number.isFinite(parsed) && parsed >= 46)
            return parsed;
    }
    if (process.stdout.isTTY && typeof process.stdout.columns === 'number') {
        return Math.min(64, Math.max(52, process.stdout.columns - 4));
    }
    return undefined;
}
async function emitRenderedOutputs(data, format, opts) {
    const res = await renderReceiptFormat(data, format, {
        color: !opts.noColor,
        ...(opts.width !== undefined ? { width: opts.width } : {}),
        mode: opts.mode,
        ...(opts.homeDir ? { homeDir: opts.homeDir } : {}),
        ...(opts.outPath ? { outPath: opts.outPath } : {}),
    });
    if (format === 'json' || format === 'csv' || format === 'md') {
        if (!opts.outPath) {
            console.log(typeof res.content === 'string' ? res.content : res.terminalText);
        }
        else {
            console.log(res.terminalText);
        }
    }
    else {
        console.log(res.terminalText);
    }
    if (res.filePath) {
        console.log(`\nSaved ${format.toUpperCase()}: ${res.filePath}`);
    }
    let openTarget = res.filePath;
    if (opts.wantsPrintBundle) {
        const pdfRes = await renderReceiptFormat(data, 'pdf', {
            ...(opts.homeDir ? { homeDir: opts.homeDir } : {}),
        });
        const htmlRes = await renderReceiptFormat(data, 'html', {
            mode: opts.mode,
            ...(opts.homeDir ? { homeDir: opts.homeDir } : {}),
        });
        console.log(`\nPrintable PDF:  ${pdfRes.filePath}`);
        console.log(`Printable HTML: ${htmlRes.filePath}`);
        openTarget = htmlRes.filePath ?? pdfRes.filePath ?? openTarget;
    }
    if (opts.openAfter && openTarget) {
        openInDefaultApp(openTarget);
        console.log(`Opened: ${openTarget}`);
    }
}
export async function runCli(argv) {
    const { positional, flags } = parseCliArgs(argv);
    if (flags['help']) {
        printHelp();
        return 0;
    }
    if (flags['version']) {
        console.log('ai-receipt 0.1.0');
        return 0;
    }
    const sub = positional[0]?.toLowerCase();
    const homeDir = asString(flags['home']);
    const noColor = Boolean(flags['no-color']) || Boolean(process.env['NO_COLOR']);
    if (sub === 'mcp') {
        const defaultHost = asString(flags['host']);
        const { startMcpStdioServer } = await import('./mcp/server.js');
        await startMcpStdioServer({ ...(defaultHost ? { defaultHost } : {}) });
        return 0;
    }
    if (sub === 'statusline') {
        const hostArg = asString(flags['host']) ?? 'all';
        const offline = Boolean(flags['offline']);
        const timezone = asString(flags['tz']);
        const st = await generateStatusLine({
            host: hostArg,
            ...(homeDir ? { homeDir } : {}),
            ...(offline ? { offline: true } : {}),
            ...(timezone ? { timezone } : {}),
        });
        if (flags['json']) {
            console.log(JSON.stringify(st));
        }
        else {
            console.log(st.text);
        }
        return 0;
    }
    if (sub === 'doctor') {
        const report = runReceiptDoctor({ ...(homeDir ? { homeDir } : {}) });
        if (flags['json']) {
            console.log(JSON.stringify({ ok: report.ok, checks: report.checks }, null, 2));
        }
        else {
            console.log(report.formatted);
        }
        return report.ok ? 0 : 1;
    }
    if (sub === 'models' || sub === 'prices') {
        const query = positional.slice(1).join(' ').trim() || undefined;
        const provider = asString(flags['provider']);
        const limitRaw = asString(flags['limit']);
        const limit = limitRaw ? Number.parseInt(limitRaw, 10) : 40;
        const offline = Boolean(flags['offline']);
        const items = listCatalogModels({
            ...(query ? { query } : {}),
            ...(provider ? { provider } : {}),
            ...(homeDir ? { homeDir } : {}),
            ...(offline ? { offline: true } : {}),
        });
        if (flags['json']) {
            console.log(JSON.stringify(items.map((x) => ({
                id: x.id,
                provider: x.entry.provider,
                displayName: x.entry.displayName,
                inputPerMillion: x.entry.inputPerMillion,
                outputPerMillion: x.entry.outputPerMillion,
                cachedReadPerMillion: x.entry.cachedReadPerMillion ?? null,
                cachedWritePerMillion: x.entry.cachedWritePerMillion ?? null,
                isOverride: x.isOverride,
            })), null, 2));
        }
        else {
            console.log(renderModelCatalogTable(items, {
                color: !noColor,
                ...(Number.isFinite(limit) && limit > 0 ? { limit } : {}),
            }));
        }
        return 0;
    }
    if (sub === 'estimate') {
        const query = positional.slice(1).join(' ').trim() || undefined;
        const inRaw = asString(flags['in']) ?? asString(flags['input']);
        const outRaw = asString(flags['output']) ?? asString(flags['out-tokens']) ?? asString(flags['out']);
        const cacheRaw = asString(flags['cache']) ?? asString(flags['cached']);
        const inputTokens = inRaw ? parseTokenQuantity(inRaw) : 100_000;
        const outputTokens = outRaw ? parseTokenQuantity(outRaw) : 20_000;
        const cachedReadTokens = cacheRaw ? parseTokenQuantity(cacheRaw) : 0;
        const provider = asString(flags['provider']);
        const limitRaw = asString(flags['limit']);
        const limit = limitRaw ? Number.parseInt(limitRaw, 10) : 20;
        const currencyCode = asString(flags['currency']);
        const currencySymbol = asString(flags['symbol']);
        const exchangeRate = asString(flags['rate']);
        const { currency, rows } = estimateModelCosts({
            ...(query ? { query } : {}),
            ...(provider ? { provider } : {}),
            inputTokens,
            outputTokens,
            cachedReadTokens,
            ...(homeDir ? { homeDir } : {}),
            ...(flags['offline'] ? { offline: true } : {}),
            ...(currencyCode ? { currencyCode } : {}),
            ...(currencySymbol ? { currencySymbol } : {}),
            ...(exchangeRate ? { exchangeRate } : {}),
        });
        if (flags['json']) {
            console.log(JSON.stringify({
                inputTokens,
                outputTokens,
                cachedReadTokens,
                currency,
                models: rows.slice(0, Number.isFinite(limit) && limit > 0 ? limit : 20).map((r) => ({
                    id: r.id,
                    displayName: r.displayName,
                    provider: r.provider,
                    ratesPerMillion: {
                        inputPerMillion: r.rates.inputPerMillion,
                        outputPerMillion: r.rates.outputPerMillion,
                        cachedReadPerMillion: r.rates.cachedReadPerMillion ?? null,
                    },
                    inputCostFormatted: formatMoney(r.inputCostPico, currency),
                    outputCostFormatted: formatMoney(r.outputCostPico, currency),
                    cachedCostFormatted: formatMoney(r.cachedCostPico, currency),
                    totalCostFormatted: formatMoney(r.totalCostPico, currency),
                })),
            }, null, 2));
        }
        else {
            console.log(renderEstimateTable(rows, {
                inputTokens,
                outputTokens,
                cachedReadTokens,
                currency,
                color: !noColor,
                ...(Number.isFinite(limit) && limit > 0 ? { limit } : {}),
            }));
        }
        return 0;
    }
    if (sub === 'watch') {
        const host = asString(flags['host']);
        const projectName = asString(flags['project']);
        const theme = asString(flags['theme']);
        const offline = Boolean(flags['offline']);
        const intervalSec = Math.max(1, Number.parseFloat(asString(flags['interval']) ?? '3') || 3);
        const width = resolveTerminalWidth(flags);
        let stopped = false;
        const onStop = () => {
            stopped = true;
        };
        process.once('SIGINT', onStop);
        process.once('SIGTERM', onStop);
        while (!stopped) {
            const data = await generateSessionReceipt({
                ...(host ? { host } : {}),
                ...(projectName ? { projectName } : {}),
                ...(theme ? { theme } : {}),
                ...(homeDir ? { homeDir } : {}),
                ...(offline ? { offline: true } : {}),
            });
            const res = await renderReceiptFormat(data, 'terminal', {
                color: !noColor,
                ...(width !== undefined ? { width } : {}),
                ...(homeDir ? { homeDir } : {}),
            });
            if (process.stdout.isTTY) {
                process.stdout.write('\u001b[2J\u001b[H');
            }
            console.log(res.terminalText);
            console.log(`\nLive watch (every ${intervalSec}s) · updated ${new Date().toLocaleTimeString()} · Press Ctrl+C to exit`);
            await new Promise((r) => setTimeout(r, intervalSec * 1000));
        }
        process.removeListener('SIGINT', onStop);
        process.removeListener('SIGTERM', onStop);
        return 0;
    }
    if (sub === 'functions' || sub === 'funcions' || sub === 'commands') {
        console.log(getFunctionsGuideText());
        return 0;
    }
    if (sub === 'projects') {
        const hostArg = flags['all']
            ? 'all'
            : (asString(flags['host']) ?? 'all');
        const projects = await listTrackedProjects({
            host: hostArg,
            ...(homeDir ? { homeDir } : {}),
        });
        if (flags['json']) {
            console.log(JSON.stringify(projects, null, 2));
            return 0;
        }
        if (projects.length === 0) {
            console.log('No local AI projects found.');
            return 0;
        }
        for (const p of projects) {
            console.log(`${p.latestModifiedAt.slice(0, 10)}  ${p.host.padEnd(12)}  ${String(p.sessionsCount).padStart(3)}s  ${p.projectName}  (${p.latestSessionId})`);
        }
        return 0;
    }
    if (sub === 'themes') {
        for (const t of listAvailableThemes()) {
            console.log(t);
        }
        return 0;
    }
    if (sub === 'sessions') {
        const hostArg = asString(flags['host']) ?? 'all';
        const limitRaw = asString(flags['limit']);
        const limit = limitRaw ? Number.parseInt(limitRaw, 10) : 30;
        const sessions = await discoverAllSessions(hostArg, homeDir ? { homeDir } : undefined);
        if (flags['json']) {
            console.log(JSON.stringify(sessions.slice(0, Number.isFinite(limit) && limit > 0 ? limit : 30), null, 2));
            return 0;
        }
        if (sessions.length === 0) {
            console.log('No local AI session logs detected.');
            return 0;
        }
        for (const s of sessions.slice(0, Number.isFinite(limit) && limit > 0 ? limit : 30)) {
            console.log(`${s.modifiedAt.toISOString().slice(0, 19)}Z  ${s.host.padEnd(12)}  ${s.projectName.padEnd(20)}  ${s.sessionId}  ${s.filePath}`);
        }
        return 0;
    }
    if (sub === 'config') {
        const action = positional[1]?.toLowerCase() ?? 'show';
        if (action === 'init') {
            const cfg = getDefaultConfig(homeDir);
            const saved = saveUserConfig(cfg, homeDir);
            console.log(`Initialized config at ${saved}`);
            return 0;
        }
        if (action === 'set') {
            const key = positional[2];
            const val = positional[3];
            if (!key || val === undefined) {
                throw new Error('Usage: receipt config set <key> <value>');
            }
            const { path, config } = setUserConfigKey(key, val, homeDir);
            console.log(`Updated ${key} in ${path}`);
            if (flags['json']) {
                console.log(JSON.stringify(config, null, 2));
            }
            return 0;
        }
        console.log(JSON.stringify(loadUserConfig(homeDir), null, 2));
        return 0;
    }
    if (sub === 'pricing') {
        const action = positional[1]?.toLowerCase() ?? 'sync';
        if (action === 'list' || action === 'search') {
            const query = positional.slice(2).join(' ').trim() || undefined;
            const items = listCatalogModels({
                ...(query ? { query } : {}),
                ...(homeDir ? { homeDir } : {}),
            });
            console.log(renderModelCatalogTable(items, { color: !noColor, limit: 40 }));
            return 0;
        }
        if (action === 'sync') {
            const { cache, cachePath } = await syncPricingCatalog({
                ...(homeDir ? { homeDir } : {}),
                includeLiteLLM: Boolean(flags['all']),
            });
            const count = Object.keys(cache.models).length;
            if (count === 0) {
                console.error('Could not fetch online pricing catalogs (check internet access or configure priceOverrides).');
                return 1;
            }
            console.log(`Synced ${count} model price entries (${cache.sources.join(', ')}) -> ${cachePath}`);
            return 0;
        }
        console.log('Usage: receipt pricing <sync [--all] | list [query]>');
        return 0;
    }
    if (sub === 'install' || sub === 'uninstall') {
        const hostsArg = asString(flags['host']);
        const hosts = hostsArg
            ? hostsArg.split(',').map((s) => s.trim())
            : undefined;
        const detected = detectInstallableHosts(homeDir);
        console.log('Host detection:');
        console.log(formatHostDetectionTable(detected));
        console.log('');
        const trigger = asString(flags['trigger']);
        await executeInstallPlan(sub, {
            ...(homeDir ? { homeDir } : {}),
            ...(hosts ? { hosts } : {}),
            ...(trigger ? { trigger } : {}),
            withCommands: !flags['no-commands'],
            dryRun: Boolean(flags['dry-run']),
            yes: Boolean(flags['yes']),
        });
        return 0;
    }
    // Trigger command evaluation
    if (sub === 'trigger') {
        const rawTrigger = positional.slice(1).join(' ');
        const cfg = loadUserConfig(homeDir);
        const parsed = parseTriggerInput(rawTrigger);
        if (!parsed.matched) {
            console.error(`Unrecognized trigger "${rawTrigger}". Configured default: ${cfg.trigger}`);
            return 1;
        }
        if (parsed.mode === 'functions') {
            if (parsed.unrecognizedCommand) {
                console.log(`Unrecognized option "${parsed.unrecognizedCommand}". Available functions:\n`);
            }
            console.log(getFunctionsGuideText());
            return 0;
        }
        if (parsed.mode === 'projects') {
            const hostArg = parsed.allHosts
                ? 'all'
                : (asString(flags['host']) ?? 'all');
            const projects = await listTrackedProjects({
                host: hostArg,
                ...(homeDir ? { homeDir } : {}),
            });
            for (const p of projects) {
                console.log(`${p.latestModifiedAt.slice(0, 10)}  ${p.host.padEnd(12)}  ${String(p.sessionsCount).padStart(3)}s  ${p.projectName}`);
            }
            return 0;
        }
        const format = validateFormat(asString(flags['format']) ?? parsed.format ?? 'terminal');
        if (parsed.mode === 'audit' || parsed.mode === 'export') {
            const targetHost = parsed.allHosts
                ? 'all'
                : (asString(flags['host']) ?? 'all');
            if (parsed.mode === 'export' &&
                (!parsed.windowExpr || parsed.windowExpr === 'session') &&
                !parsed.allHosts) {
                const data = await generateSessionReceipt({
                    ...(asString(flags['host']) ? { host: asString(flags['host']) } : {}),
                    ...(asString(flags['file']) ? { filePath: asString(flags['file']) } : {}),
                    ...(homeDir ? { homeDir } : {}),
                });
                const res = await renderReceiptFormat(data, format, {
                    color: !noColor,
                    ...(homeDir ? { homeDir } : {}),
                    ...(asString(flags['out']) ? { outPath: asString(flags['out']) } : {}),
                });
                console.log(res.terminalText);
                if (res.filePath)
                    console.log(`\nSaved ${format.toUpperCase()}: ${res.filePath}`);
                return 0;
            }
            const data = await generateAuditReport({
                windowExpr: parsed.windowExpr ?? 'today',
                host: targetHost,
                ...(asString(flags['project']) ? { projectFilter: asString(flags['project']) } : {}),
                ...(homeDir ? { homeDir } : {}),
            });
            const res = await renderReceiptFormat(data, format, {
                color: !noColor,
                ...(homeDir ? { homeDir } : {}),
                ...(asString(flags['out']) ? { outPath: asString(flags['out']) } : {}),
            });
            console.log(res.terminalText);
            if (res.filePath)
                console.log(`\nSaved ${format.toUpperCase()}: ${res.filePath}`);
            return 0;
        }
        const data = await generateSessionReceipt({
            ...(asString(flags['host']) ? { host: asString(flags['host']) } : {}),
            ...(asString(flags['file']) ? { filePath: asString(flags['file']) } : {}),
            ...(parsed.projectName ? { projectName: parsed.projectName } : {}),
            ...(homeDir ? { homeDir } : {}),
        });
        const res = await renderReceiptFormat(data, format, {
            color: !noColor,
            ...(homeDir ? { homeDir } : {}),
            ...(asString(flags['out']) ? { outPath: asString(flags['out']) } : {}),
        });
        console.log(res.terminalText);
        if (res.filePath)
            console.log(`\nSaved ${format.toUpperCase()}: ${res.filePath}`);
        return 0;
    }
    const SHORTHAND_WINDOWS = new Set(['today', 'yesterday', 'week', 'month', 'all']);
    const isShorthandWindow = sub !== undefined && SHORTHAND_WINDOWS.has(sub);
    const isPrintCmd = sub === 'print';
    const wantsPrintBundle = isPrintCmd || Boolean(flags['print']);
    const openAfter = Boolean(flags['open']);
    const width = resolveTerminalWidth(flags);
    const format = resolveCliFormat(flags);
    const modeArg = asString(flags['mode']);
    const mode = modeArg === 'light' || modeArg === 'dark' ? modeArg : 'auto';
    const currencyCode = asString(flags['currency']);
    const currencySymbol = asString(flags['symbol']);
    const exchangeRate = asString(flags['rate']);
    const theme = asString(flags['theme']);
    const timezone = asString(flags['tz']);
    const outPath = asString(flags['out']);
    const offline = Boolean(flags['offline']);
    const refreshPricing = Boolean(flags['refresh-pricing']);
    const effectiveSub = isPrintCmd && positional[1]?.toLowerCase() === 'audit'
        ? 'audit'
        : isShorthandWindow
            ? 'audit'
            : sub;
    const auditArgsOffset = isShorthandWindow ? 0 : isPrintCmd && effectiveSub === 'audit' ? 2 : 1;
    if (effectiveSub === 'audit') {
        const rawParts = positional.slice(auditArgsOffset);
        const trailingAll = rawParts.length >= 2 && rawParts[rawParts.length - 1]?.toLowerCase() === 'all';
        if (trailingAll)
            rawParts.pop();
        const windowExpr = rawParts.join(' ').trim() || 'today';
        const host = trailingAll || flags['all']
            ? 'all'
            : (asString(flags['host']) ?? 'all');
        const projectFilter = asString(flags['project']);
        const data = await generateAuditReport({
            windowExpr,
            host,
            ...(projectFilter ? { projectFilter } : {}),
            ...(theme ? { theme } : {}),
            ...(currencyCode ? { currencyCode } : {}),
            ...(currencySymbol ? { currencySymbol } : {}),
            ...(exchangeRate ? { exchangeRate } : {}),
            ...(timezone ? { timezone } : {}),
            ...(homeDir ? { homeDir } : {}),
            ...(offline ? { offline: true } : {}),
            ...(refreshPricing ? { refreshPricing: true } : {}),
        });
        await emitRenderedOutputs(data, format, {
            noColor,
            ...(width !== undefined ? { width } : {}),
            mode,
            wantsPrintBundle,
            openAfter,
            ...(homeDir ? { homeDir } : {}),
            ...(outPath ? { outPath } : {}),
        });
        return 0;
    }
    // Default: single session receipt
    const host = asString(flags['host']);
    const filePath = asString(flags['file']);
    const sessionId = asString(flags['session']);
    const projectName = asString(flags['project']);
    const data = await generateSessionReceipt({
        ...(host ? { host } : {}),
        ...(filePath ? { filePath } : {}),
        ...(sessionId ? { sessionId } : {}),
        ...(projectName ? { projectName } : {}),
        ...(theme ? { theme } : {}),
        ...(currencyCode ? { currencyCode } : {}),
        ...(currencySymbol ? { currencySymbol } : {}),
        ...(exchangeRate ? { exchangeRate } : {}),
        ...(timezone ? { timezone } : {}),
        ...(homeDir ? { homeDir } : {}),
        ...(offline ? { offline: true } : {}),
        ...(refreshPricing ? { refreshPricing: true } : {}),
    });
    await emitRenderedOutputs(data, format, {
        noColor,
        ...(width !== undefined ? { width } : {}),
        mode,
        wantsPrintBundle,
        openAfter,
        ...(homeDir ? { homeDir } : {}),
        ...(outPath ? { outPath } : {}),
    });
    return 0;
}
const isEntrypoint = typeof process.argv[1] === 'string' && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isEntrypoint) {
    runCli(process.argv.slice(2))
        .then((code) => {
        process.exitCode = code;
    })
        .catch((err) => {
        console.error(`receipt error: ${err instanceof Error ? err.message : String(err)}`);
        process.exitCode = 1;
    });
}
//# sourceMappingURL=cli.js.map