import { pathToFileURL } from 'node:url';
import { discoverAllSessions } from './adapters/registry.js';
import { getDefaultConfig, loadUserConfig, saveUserConfig } from './config/config.js';
import { listAvailableThemes } from './core/themes.js';
import { detectInstallableHosts } from './installer/hosts.js';
import { executeInstallPlan, formatHostDetectionTable } from './installer/installer.js';
import { generateAuditReport, generateSessionReceipt, generateStatusLine, getFunctionsGuideText, listTrackedProjects, renderReceiptFormat, runReceiptDoctor, syncPricingCatalog, } from './service.js';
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
  receipt [options]                      Print receipt right inside CLI (add --pdf/--html/--print for printable file)
  receipt print [options]                Print terminal bill AND save print-ready PDF + HTML bills
  receipt audit <window> [all] [options] Bill a time window (today|yesterday|week|month|all|last N days|YYYY-MM-DD..YYYY-MM-DD)
  receipt statusline [options]           Fast 1-line summary (Today + Week) for shell/status bars
  receipt doctor                         Diagnose Node, configs, price cache, and host registrations
  receipt trigger "<text>" [options]     Evaluate a chat trigger (!receipt / @receipt / #receipt)
  receipt projects [--host <id> | --all] List tracked current and older projects
  receipt sessions [--host <id>]         List discovered local sessions
  receipt functions                      Show all available triggers and commands
  receipt themes                         List available receipt theme packs
  receipt pricing sync [--all]           Fetch public model prices online into ~/.receipt/price-cache.json
  receipt install [options]              Register MCP server + commands in detected AI hosts
  receipt uninstall [options]            Remove MCP server + commands from AI hosts
  receipt mcp [--host <id>]              Start stdio MCP server (optionally locked to one host)
  receipt config init                    Write default ~/.receipt/config.json if absent

Options:
  -f, --format <fmt>   terminal | html | svg | png | pdf | json | csv | md (default: terminal)
  --pdf / --html / --png / --svg / --json / --csv / --md   Shorthand output format flags
  --print              Save both print-ready PDF and HTML alongside the CLI receipt
  --host <id>          claude-code | gemini-cli | codex-cli | antigravity | deepseek-harness | cline | continue | aider | opencode | generic | all
  --file <path>        Explicit transcript file (JSON, JSONL, .jsonl.zstd, or Markdown)
  --session <id>       Specific session ID
  --project <name>     Override project display name
  --theme <id>         Theme pack ID (default: auto from host)
  --mode <m>           auto | light | dark (for html/svg/png)
  --out <path>         Write rendered output to explicit file path
  --currency <code>    Currency code (e.g. EUR)
  --symbol <sym>       Currency symbol (e.g. €)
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
async function emitRenderedOutputs(data, format, opts) {
    const res = await renderReceiptFormat(data, format, {
        color: !opts.noColor,
        mode: opts.mode,
        ...(opts.homeDir ? { homeDir: opts.homeDir } : {}),
        ...(opts.outPath ? { outPath: opts.outPath } : {}),
    });
    console.log(res.terminalText);
    if (res.filePath) {
        console.log(`\nSaved ${format.toUpperCase()}: ${res.filePath}`);
    }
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
        console.log(report.formatted);
        return report.ok ? 0 : 1;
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
        const sessions = await discoverAllSessions(hostArg, homeDir ? { homeDir } : undefined);
        if (sessions.length === 0) {
            console.log('No local AI session logs detected.');
            return 0;
        }
        for (const s of sessions.slice(0, 30)) {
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
        console.log(JSON.stringify(loadUserConfig(homeDir), null, 2));
        return 0;
    }
    if (sub === 'pricing') {
        const action = positional[1]?.toLowerCase() ?? 'sync';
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
        console.log('Usage: receipt pricing sync [--all]');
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
        if (parsed.mode === 'audit') {
            const targetHost = parsed.allHosts
                ? 'all'
                : (asString(flags['host']) ?? 'all');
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
    const isPrintCmd = sub === 'print';
    const wantsPrintBundle = isPrintCmd || Boolean(flags['print']);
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
    const effectiveSub = isPrintCmd && positional[1]?.toLowerCase() === 'audit' ? 'audit' : sub;
    const auditArgsOffset = isPrintCmd && effectiveSub === 'audit' ? 2 : 1;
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
            mode,
            wantsPrintBundle,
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
        mode,
        wantsPrintBundle,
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