import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import type { AdapterContext, SessionDescriptor } from './adapters/interface.js';
import { collectEventsForSessions, discoverAllSessions, getAdapter } from './adapters/registry.js';
import { getReceiptHomeDir, loadUserConfig, type ReceiptUserConfig } from './config/config.js';
import { aggregateAuditReport, aggregateSessionReceipt } from './core/aggregate.js';
import {
  getPriceCachePath,
  loadOnlinePriceCache,
  shouldRefreshPriceCache,
  syncOnlinePrices,
  type OnlinePriceCache,
  type PriceFetchFn,
} from './core/online-pricing.js';
import { PricingEngine } from './core/pricing.js';
import { renderHtmlReceipt } from './core/render/html.js';
import { renderJsonReceipt } from './core/render/json.js';
import { renderPdfReceipt } from './core/render/pdf.js';
import { renderPngReceipt } from './core/render/png.js';
import { renderSvgReceipt } from './core/render/svg.js';
import { renderTerminalReceipt } from './core/render/terminal.js';
import { loadTheme } from './core/themes.js';
import type { AnyReceipt, AuditData, HostId, ReceiptData, UsageEvent } from './core/types.js';
import type { OutputFormat } from './triggers/parser.js';

export interface ReceiptRequestOptions {
  host?: HostId;
  filePath?: string;
  sessionId?: string;
  projectName?: string;
  theme?: string;
  currencyCode?: string;
  currencySymbol?: string;
  exchangeRate?: string;
  timezone?: string;
  homeDir?: string;
  offline?: boolean;
  refreshPricing?: boolean;
  priceFetchFn?: PriceFetchFn;
  now?: Date;
}

export interface AuditRequestOptions {
  windowExpr: string;
  host?: HostId | 'all';
  projectFilter?: string;
  theme?: string;
  currencyCode?: string;
  currencySymbol?: string;
  exchangeRate?: string;
  timezone?: string;
  weekStartsOn?: 'monday' | 'sunday';
  homeDir?: string;
  offline?: boolean;
  refreshPricing?: boolean;
  priceFetchFn?: PriceFetchFn;
  now?: Date;
}

export interface ProjectSummary {
  projectName: string;
  host: HostId;
  sessionsCount: number;
  latestModifiedAt: string;
  latestSessionId: string;
}

export interface RenderOutputResult {
  format: OutputFormat;
  content: string | Buffer;
  terminalText: string;
  filePath?: string;
}

function buildCurrency(
  config: ReceiptUserConfig,
  opts: { currencyCode?: string; currencySymbol?: string; exchangeRate?: string }
) {
  return {
    code: opts.currencyCode ?? config.currency.code,
    symbol: opts.currencySymbol ?? config.currency.symbol,
    exchangeRate: opts.exchangeRate ?? config.currency.exchangeRate,
    decimals: config.currency.decimals ?? 2,
  };
}

function inferAdapterForFile(filePath: string, explicitHost?: HostId): HostId {
  if (explicitHost) return explicitHost;
  const norm = filePath.replace(/\\/g, '/').toLowerCase();
  if (norm.includes('/.claude/projects/')) return 'claude-code';
  if (norm.includes('/.gemini/tmp/')) return 'gemini-cli';
  if (
    norm.includes('/.codex/sessions/') ||
    norm.includes('/.codex/archived_sessions/') ||
    norm.includes('/rollout-')
  ) {
    return 'codex-cli';
  }
  if (norm.includes('/.gemini/antigravity/brain/') || norm.endsWith('/transcript.jsonl')) {
    return 'antigravity';
  }
  if (
    norm.includes('/.dsh/sessions/') ||
    norm.endsWith('.jsonl.zstd') ||
    /session\.v\d+\.jsonl$/i.test(norm) ||
    norm.includes('deepseek-harness')
  ) {
    return 'deepseek-harness';
  }
  if (norm.includes('/opencode/storage/')) return 'opencode';
  if (norm.endsWith('/ui_messages.json')) return 'cline';
  if (norm.includes('/.continue/sessions/')) return 'continue';
  if (norm.endsWith('/.aider.chat.history.md')) return 'aider';
  return 'generic';
}

async function resolvePricingForEvents(
  events: UsageEvent[],
  homeDir: string,
  config: ReceiptUserConfig,
  options: {
    offline?: boolean;
    refreshPricing?: boolean;
    priceFetchFn?: PriceFetchFn;
    now?: Date;
  }
): Promise<PricingEngine> {
  const basePricing = new PricingEngine({ overrides: config.priceOverrides });
  const uniqueModels = Array.from(
    new Set(events.map((e) => e.model.trim()).filter((m) => m && m !== '<synthetic>'))
  );

  const hasInitialUnknown = uniqueModels.some(
    (m) => basePricing.resolveModel(m).status === 'UNKNOWN'
  );
  if (!hasInitialUnknown && !options.refreshPricing) {
    return basePricing;
  }

  let cache = loadOnlinePriceCache(homeDir);
  let currentPricing = cache
    ? new PricingEngine({ overrides: config.priceOverrides, extraModels: cache.models })
    : basePricing;

  const stillUnknown = uniqueModels.some(
    (m) => currentPricing.resolveModel(m).status === 'UNKNOWN'
  );

  const allowOnline =
    !options.offline && process.env['RECEIPT_OFFLINE'] !== '1' && config.onlinePricing.enabled;

  if (
    allowOnline &&
    (options.refreshPricing ||
      shouldRefreshPriceCache(
        cache,
        stillUnknown,
        config.onlinePricing.ttlHours,
        (options.now ?? new Date()).getTime()
      ))
  ) {
    const synced = await syncOnlinePrices({
      homeDir,
      includeLiteLLM: stillUnknown,
      ...(options.priceFetchFn ? { fetchFn: options.priceFetchFn } : {}),
      ...(options.now ? { now: options.now } : {}),
    });
    if (Object.keys(synced.models).length > 0) {
      cache = synced;
      currentPricing = new PricingEngine({
        overrides: config.priceOverrides,
        extraModels: cache.models,
      });
    }
  }

  return currentPricing;
}

export async function syncPricingCatalog(
  options: {
    homeDir?: string;
    includeLiteLLM?: boolean;
    fetchFn?: PriceFetchFn;
    now?: Date;
  } = {}
): Promise<{ cache: OnlinePriceCache; cachePath: string }> {
  const homeDir = options.homeDir ?? homedir();
  const cache = await syncOnlinePrices({
    homeDir,
    ...(options.includeLiteLLM !== undefined ? { includeLiteLLM: options.includeLiteLLM } : {}),
    ...(options.fetchFn ? { fetchFn: options.fetchFn } : {}),
    ...(options.now ? { now: options.now } : {}),
  });
  return { cache, cachePath: getPriceCachePath(homeDir) };
}

export async function generateSessionReceipt(
  options: ReceiptRequestOptions = {}
): Promise<ReceiptData> {
  const homeDir = options.homeDir ?? homedir();
  const config = loadUserConfig(homeDir);
  const currency = buildCurrency(config, options);
  const ctx: AdapterContext = { homeDir };

  let targetSession: SessionDescriptor | undefined;
  let host: HostId = options.host ?? 'generic';

  if (options.filePath) {
    if (!existsSync(options.filePath)) {
      throw new Error(`Transcript file not found: ${options.filePath}`);
    }
    host = inferAdapterForFile(options.filePath, options.host);
    targetSession = {
      host,
      sessionId:
        options.sessionId ?? basename(options.filePath).replace(/\.(jsonl|json|md|txt)$/, ''),
      projectName: options.projectName ?? 'session',
      filePath: options.filePath,
      modifiedAt: new Date(),
      sizeBytes: 0,
    };
  } else {
    const discovered = await discoverAllSessions(options.host ?? 'all', ctx);
    if (options.sessionId) {
      const needle = options.sessionId.trim();
      targetSession =
        discovered.find((s) => s.sessionId === needle) ??
        discovered.find((s) => s.sessionId.startsWith(needle));
      if (!targetSession) {
        throw new Error(
          `Session "${options.sessionId}" not found${options.host ? ` for host ${options.host}` : ''}.`
        );
      }
    } else if (options.projectName) {
      const needle = options.projectName.trim().toLowerCase();
      targetSession = discovered.find(
        (s) =>
          s.projectName.toLowerCase() === needle || s.projectName.toLowerCase().includes(needle)
      );
      if (!targetSession) {
        throw new Error(
          `No sessions found matching project "${options.projectName}"${options.host ? ` for host ${options.host}` : ''}.`
        );
      }
    } else {
      targetSession = discovered[0];
    }

    if (!targetSession) {
      throw new Error(
        'No AI session logs found for this host on this machine. Pass --file <path> to import a JSON, JSONL, or Markdown transcript.'
      );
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

  const pricing = await resolvePricingForEvents(events, homeDir, config, options);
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

export async function generateAuditReport(options: AuditRequestOptions): Promise<AuditData> {
  const homeDir = options.homeDir ?? homedir();
  const config = loadUserConfig(homeDir);
  const currency = buildCurrency(config, options);
  const ctx: AdapterContext = { homeDir };

  const hostFilter = options.host ?? 'all';
  const sessions = await discoverAllSessions(hostFilter, ctx);
  const events = await collectEventsForSessions(sessions);
  const pricing = await resolvePricingForEvents(events, homeDir, config, options);

  const themeId =
    options.theme ?? config.defaultTheme ?? (hostFilter === 'all' ? 'default' : hostFilter);

  return aggregateAuditReport(events, {
    host: hostFilter,
    themeId,
    windowExpr: options.windowExpr,
    ...(options.projectFilter ? { projectFilter: options.projectFilter } : {}),
    weekStartsOn: options.weekStartsOn ?? config.weekStartsOn,
    currency,
    pricing,
    ...(options.timezone ? { timezone: options.timezone } : {}),
    ...(options.now ? { now: options.now } : {}),
  });
}

export async function listTrackedProjects(
  options: { host?: HostId | 'all'; homeDir?: string } = {}
): Promise<ProjectSummary[]> {
  const homeDir = options.homeDir ?? homedir();
  const sessions = await discoverAllSessions(options.host ?? 'all', { homeDir });
  const byKey = new Map<string, ProjectSummary>();

  for (const s of sessions) {
    const key = `${s.host}::${s.projectName}`;
    const existing = byKey.get(key);
    const iso = s.modifiedAt.toISOString();
    if (!existing) {
      byKey.set(key, {
        projectName: s.projectName,
        host: s.host,
        sessionsCount: 1,
        latestModifiedAt: iso,
        latestSessionId: s.sessionId,
      });
    } else {
      existing.sessionsCount += 1;
      if (iso > existing.latestModifiedAt) {
        existing.latestModifiedAt = iso;
        existing.latestSessionId = s.sessionId;
      }
    }
  }

  return Array.from(byKey.values()).sort((a, b) =>
    b.latestModifiedAt.localeCompare(a.latestModifiedAt)
  );
}

export function getFunctionsGuideText(): string {
  return [
    'RECEIPT — AVAILABLE IN-CHAT FUNCTIONS & COMMANDS',
    '────────────────────────────────────────────────────────────',
    'Single Session / Project:',
    '  !receipt                         Bill ONLY this current chat session',
    '  !receipt project <name>          Bill the latest session of an old or specific project',
    '  !receipt html | png | pdf | svg  Render this chat bill in a specific format',
    '',
    'App-Specific Audits (Current App Only by Default):',
    '  !receipt audit today             Bill today in this app',
    '  !receipt audit yesterday         Bill yesterday in this app',
    '  !receipt audit week              Bill this week in this app',
    '  !receipt audit month             Bill this month in this app',
    '  !receipt audit all               Bill ALL-TIME usage in this app (incl. old projects)',
    '  !receipt audit last 7 days       Bill a rolling N-day window in this app',
    '  !receipt audit 2026-12-01..2026-12-07   Bill a custom date range in this app',
    '',
    'Cross-App Audits (Add "all" at the end):',
    '  !receipt audit week all          Bill this week across ALL installed AI apps',
    '  !receipt audit today all         Bill today across ALL installed AI apps',
    '  !receipt audit all all           Bill all-time usage across ALL installed AI apps',
    '',
    'Discovery & Help:',
    '  !receipt projects                List all current & old projects in this app',
    '  !receipt projects all            List all projects across ALL installed AI apps',
    '  !receipt functions               Show this command reference',
    '',
    'Triggers: !receipt, @receipt, or #receipt all work identically.',
    'Note: Totals show API-equivalent retail worth (useful even on free/subscription plans).',
  ].join('\n');
}

export async function renderReceiptFormat(
  data: AnyReceipt,
  format: OutputFormat,
  options: {
    color?: boolean;
    homeDir?: string;
    outPath?: string;
    mode?: 'light' | 'dark' | 'auto';
  } = {}
): Promise<RenderOutputResult> {
  const homeDir = options.homeDir ?? homedir();
  const extraThemesDir = join(getReceiptHomeDir(homeDir), 'themes');
  const theme = loadTheme(data.themeId, extraThemesDir);
  const terminalText = renderTerminalReceipt(data, { color: options.color ?? false, theme });

  let content: string | Buffer;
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

  let filePath: string | undefined;
  if (options.outPath) {
    const extDir = join(options.outPath, '..');
    mkdirSync(extDir, { recursive: true });
    writeFileSync(options.outPath, content);
    filePath = options.outPath;
  } else if (format !== 'terminal') {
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
