import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import type { AdapterContext, SessionDescriptor } from './adapters/interface.js';
import { collectEventsForSessions, discoverAllSessions, getAdapter } from './adapters/registry.js';
import {
  getReceiptHomeDir,
  loadUserConfig,
  resolveConfigFilePath,
  type ReceiptUserConfig,
} from './config/config.js';
import {
  aggregateAuditReport,
  aggregateSessionReceipt,
  getLocalTimezone,
  resolveAuditWindow,
} from './core/aggregate.js';
import { formatMoney, formatWithCommas } from './core/money.js';
import {
  getPriceCachePath,
  loadOnlinePriceCache,
  shouldRefreshPriceCache,
  syncOnlinePrices,
  type OnlinePriceCache,
  type PriceFetchFn,
} from './core/online-pricing.js';
import { loadBundledPricingTable, PricingEngine } from './core/pricing.js';
import { renderCsvReceipt } from './core/render/csv.js';
import { renderJsonReceipt } from './core/render/json.js';
import { renderMarkdownReceipt } from './core/render/markdown.js';
import {
  renderTerminalReceipt,
  type CatalogTableItem,
  type EstimateRow,
} from './core/render/terminal.js';
import { loadTheme } from './core/themes.js';
import type { AnyReceipt, AuditData, HostId, ReceiptData, UsageEvent } from './core/types.js';
import {
  detectInstallableHosts,
  getLockedHostForTarget,
  readExistingFileOrNull,
} from './installer/hosts.js';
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

export function parseTokenQuantity(raw: string | number): number {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw < 0) {
      throw new Error(`Invalid non-negative token quantity: ${raw}`);
    }
    return Math.round(raw);
  }
  const clean = raw.trim().replaceAll(',', '').replaceAll('_', '').toLowerCase();
  const match = /^(\d+(?:\.\d+)?)(k|m|b)?$/.exec(clean);
  if (!match) {
    throw new Error(`Invalid token quantity "${raw}". Examples: 50000, 50k, 1.5m`);
  }
  const num = Number(match[1]);
  const unit = match[2];
  const mult = unit === 'k' ? 1_000 : unit === 'm' ? 1_000_000 : unit === 'b' ? 1_000_000_000 : 1;
  return Math.round(num * mult);
}

export function listCatalogModels(
  options: {
    query?: string;
    provider?: string;
    homeDir?: string;
    offline?: boolean;
  } = {}
): CatalogTableItem[] {
  const homeDir = options.homeDir ?? homedir();
  const config = loadUserConfig(homeDir);
  const cache = options.offline ? undefined : loadOnlinePriceCache(homeDir);
  const engine = new PricingEngine({
    overrides: config.priceOverrides,
    ...(cache ? { extraModels: cache.models } : {}),
  });
  return engine.listModels({
    ...(options.query ? { query: options.query } : {}),
    ...(options.provider ? { provider: options.provider } : {}),
  });
}

export function estimateModelCosts(options: {
  query?: string;
  provider?: string;
  inputTokens: number;
  outputTokens: number;
  cachedReadTokens?: number;
  homeDir?: string;
  offline?: boolean;
  currencyCode?: string;
  currencySymbol?: string;
  exchangeRate?: string;
}): { currency: ReturnType<typeof buildCurrency>; rows: EstimateRow[] } {
  const homeDir = options.homeDir ?? homedir();
  const config = loadUserConfig(homeDir);
  const currency = buildCurrency(config, options);
  const cache = options.offline ? undefined : loadOnlinePriceCache(homeDir);
  const engine = new PricingEngine({
    overrides: config.priceOverrides,
    ...(cache ? { extraModels: cache.models } : {}),
  });

  const models = engine.listModels({
    ...(options.query ? { query: options.query } : {}),
    ...(options.provider ? { provider: options.provider } : {}),
  });
  const cachedReadTokens = options.cachedReadTokens ?? 0;

  const rows: EstimateRow[] = models.map((item) => {
    const cost = engine.computeCost(item.entry, {
      inputTokens: options.inputTokens,
      outputTokens: options.outputTokens,
      cachedReadTokens,
      cachedWriteTokens: 0,
      reasoningTokens: 0,
      reasoningIncludedInOutput: true,
    });
    return {
      id: item.id,
      displayName: item.entry.displayName,
      provider: item.entry.provider,
      rates: item.entry,
      inputCostPico: cost.inputCostPico,
      outputCostPico: cost.outputCostPico,
      cachedCostPico: cost.cachedCostPico,
      totalCostPico: cost.totalCostPico,
    };
  });

  rows.sort((a, b) => {
    if (a.totalCostPico !== b.totalCostPico) {
      return a.totalCostPico < b.totalCostPico ? -1 : 1;
    }
    return a.id.localeCompare(b.id);
  });

  return { currency, rows };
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
    ...(config.budget ? { budget: config.budget } : {}),
    ...(options.timezone ? { timezone: options.timezone } : {}),
    ...(options.now ? { generatedAt: options.now } : {}),
  });
}

function computeWindowMinModifiedAt(
  windowExpr: string,
  now: Date,
  timezone: string,
  weekStartsOn: 'monday' | 'sunday'
): Date | undefined {
  const norm = windowExpr.trim().toLowerCase();
  if (norm === 'all' || norm === 'lifetime' || norm === 'ever') {
    return undefined;
  }
  try {
    const win = resolveAuditWindow(windowExpr, now, timezone, weekStartsOn);
    if (win.startDateLocal <= '1970-01-01') return undefined;
    // 48-hour cushion accounts for cross-timezone timestamps and multi-day active sessions.
    return new Date(Date.parse(`${win.startDateLocal}T00:00:00Z`) - 48 * 60 * 60 * 1000);
  } catch {
    return undefined;
  }
}

export async function generateAuditReport(options: AuditRequestOptions): Promise<AuditData> {
  const homeDir = options.homeDir ?? homedir();
  const config = loadUserConfig(homeDir);
  const currency = buildCurrency(config, options);
  const ctx: AdapterContext = { homeDir };
  const now = options.now ?? new Date();
  const timezone = options.timezone ?? getLocalTimezone();
  const weekStartsOn = options.weekStartsOn ?? config.weekStartsOn;

  const hostFilter = options.host ?? 'all';
  const minModifiedAt = computeWindowMinModifiedAt(options.windowExpr, now, timezone, weekStartsOn);
  const sessions = await discoverAllSessions(
    hostFilter,
    ctx,
    minModifiedAt ? { minModifiedAt } : undefined
  );
  const events = await collectEventsForSessions(sessions);
  const pricing = await resolvePricingForEvents(events, homeDir, config, options);

  const themeId =
    options.theme ?? config.defaultTheme ?? (hostFilter === 'all' ? 'default' : hostFilter);

  return aggregateAuditReport(events, {
    host: hostFilter,
    themeId,
    windowExpr: options.windowExpr,
    ...(options.projectFilter ? { projectFilter: options.projectFilter } : {}),
    weekStartsOn,
    currency,
    pricing,
    ...(config.budget ? { budget: config.budget } : {}),
    timezone,
    now,
  });
}

export interface StatusLineResult {
  text: string;
  todayCostFormatted: string;
  todayTokens: number;
  weekCostFormatted: string;
  weekTokens: number;
  currencyCode: string;
  budgetExceeded: boolean;
}

export async function generateStatusLine(
  options: {
    host?: HostId | 'all';
    homeDir?: string;
    offline?: boolean;
    timezone?: string;
    now?: Date;
  } = {}
): Promise<StatusLineResult> {
  const homeDir = options.homeDir ?? homedir();
  const config = loadUserConfig(homeDir);
  const currency = buildCurrency(config, {});
  const now = options.now ?? new Date();
  const timezone = options.timezone ?? getLocalTimezone();
  const hostFilter = options.host ?? 'all';
  const minModifiedAt = computeWindowMinModifiedAt('week', now, timezone, config.weekStartsOn);

  const sessions = await discoverAllSessions(
    hostFilter,
    { homeDir },
    minModifiedAt ? { minModifiedAt } : undefined
  );
  const events = await collectEventsForSessions(sessions);
  const pricing = await resolvePricingForEvents(events, homeDir, config, {
    ...(options.offline !== undefined ? { offline: options.offline } : {}),
    now,
  });

  const today = aggregateAuditReport(events, {
    host: hostFilter,
    themeId: 'default',
    windowExpr: 'today',
    weekStartsOn: config.weekStartsOn,
    currency,
    pricing,
    ...(config.budget ? { budget: config.budget } : {}),
    timezone,
    now,
  });

  const week = aggregateAuditReport(events, {
    host: hostFilter,
    themeId: 'default',
    windowExpr: 'week',
    weekStartsOn: config.weekStartsOn,
    currency,
    pricing,
    ...(config.budget ? { budget: config.budget } : {}),
    timezone,
    now,
  });

  const todayCostFormatted = formatMoney(today.totals.grandTotalPico, currency);
  const weekCostFormatted = formatMoney(week.totals.grandTotalPico, currency);
  const budgetExceeded = Boolean(today.budget?.exceeded || week.budget?.exceeded);
  const budgetSuffix = today.budget
    ? ` · Budget: ${today.budget.percentUsed}%${today.budget.exceeded ? '!' : ''}`
    : '';
  const text = `Receipt | Today: ${todayCostFormatted} (${formatWithCommas(today.totals.totalTokens)} tok) · Wk: ${weekCostFormatted}${budgetSuffix}`;

  return {
    text,
    todayCostFormatted,
    todayTokens: today.totals.totalTokens,
    weekCostFormatted,
    weekTokens: week.totals.totalTokens,
    currencyCode: currency.code,
    budgetExceeded,
  };
}

export interface DoctorCheck {
  name: string;
  ok: boolean;
  detail: string;
}

export interface DoctorReport {
  ok: boolean;
  checks: DoctorCheck[];
  formatted: string;
}

export function runReceiptDoctor(options: { homeDir?: string } = {}): DoctorReport {
  const homeDir = options.homeDir ?? homedir();
  const checks: DoctorCheck[] = [];

  const nodeMajor = Number.parseInt(process.versions.node.split('.')[0] ?? '0', 10);
  checks.push({
    name: 'Node.js runtime',
    ok: nodeMajor >= 20,
    detail: `v${process.versions.node} (requires >=20)`,
  });

  const bundled = loadBundledPricingTable();
  checks.push({
    name: 'Bundled pricing catalog',
    ok: Object.keys(bundled.models).length > 0,
    detail: `${Object.keys(bundled.models).length} verified models (updated ${bundled.updatedAt})`,
  });

  const cfgPath = resolveConfigFilePath(homeDir);
  try {
    const cfg = loadUserConfig(homeDir);
    checks.push({
      name: 'User config',
      ok: true,
      detail: existsSync(cfgPath)
        ? `${cfgPath} (onlinePricing=${cfg.onlinePricing.enabled}, overrides=${Object.keys(cfg.priceOverrides).length})`
        : `defaults active (no ${cfgPath} yet)`,
    });
  } catch (err) {
    checks.push({
      name: 'User config',
      ok: false,
      detail: err instanceof Error ? err.message : String(err),
    });
  }

  const cache = loadOnlinePriceCache(homeDir);
  checks.push({
    name: 'Online pricing cache',
    ok: true,
    detail: cache
      ? `${Object.keys(cache.models).length} cached models (synced ${cache.fetchedAt.slice(0, 10)}) -> ${getPriceCachePath(homeDir)}`
      : 'Not cached yet (auto-syncs on first unlisted model or via `receipt pricing sync`)',
  });

  for (const h of detectInstallableHosts(homeDir)) {
    if (!h.detected) continue;
    const raw = readExistingFileOrNull(h.configPath);
    const hasReceipt = Boolean(raw && raw.includes('receipt'));
    const expectedLock = getLockedHostForTarget(h.host);
    const hasHostLock = Boolean(
      !expectedLock || (raw && raw.includes('--host') && raw.includes(expectedLock))
    );
    const stalePathMatch = raw?.match(
      /(?:[A-Za-z]:\\[^"'\r\n]+|\/[^"'\r\n]+)\bbin[\\/]receipt\.js/
    );
    const referencedBin = stalePathMatch?.[0]?.replace(/\\\\/g, '\\');
    const missingReferencedBin = Boolean(referencedBin && !existsSync(referencedBin));
    const entryOk = hasReceipt && !missingReferencedBin;
    checks.push({
      name: `Host: ${h.displayName}`,
      ok: entryOk,
      detail: !hasReceipt
        ? `Detected at ${h.configPath} -- NOT registered (run \`receipt install --host ${h.host}\`)`
        : missingReferencedBin
          ? `Broken MCP binary path (${referencedBin}); run \`receipt install --host ${h.host}\` to repair`
          : hasHostLock
            ? `Registered${expectedLock ? ` with --host ${expectedLock} lock` : ''} (${h.configPath})`
            : `Registered (${h.configPath}); tip: run \`receipt install --host ${h.host}\` to lock --host`,
    });
  }

  const ok = checks.every((c) => c.ok);
  const formatted = [
    'RECEIPT DOCTOR',
    '────────────────────────────────────────────────────────────',
    ...checks.map((c) => `[${c.ok ? 'PASS' : 'FAIL'}] ${c.name}: ${c.detail}`),
  ].join('\n');

  return { ok, checks, formatted };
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
    'Single Session / Project (Bill Only):',
    '  !receipt                         Bill ONLY this current chat session',
    '  !receipt project <name>          Bill the latest session of an old or specific project',
    '  !receipt html | png | pdf | svg  Render this chat bill in a specific format',
    '',
    'Interactive Thermal Receipt Widget:',
    '  !receipt export                  Open interactive receipt widget (tabs, scope, Light/Dark, CSV/MD/HTML)',
    '  !receipt export week             Open interactive widget pre-loaded to this week',
    '  !receipt export all              Open interactive widget across all installed apps',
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
    width?: number;
    homeDir?: string;
    outPath?: string;
    mode?: 'light' | 'dark' | 'auto';
  } = {}
): Promise<RenderOutputResult> {
  const homeDir = options.homeDir ?? homedir();
  const extraThemesDir = join(getReceiptHomeDir(homeDir), 'themes');
  const theme = loadTheme(data.themeId, extraThemesDir);
  const terminalText = renderTerminalReceipt(data, {
    color: options.color ?? false,
    ...(options.width !== undefined ? { width: options.width } : {}),
    theme,
  });

  let content: string | Buffer;
  switch (format) {
    case 'terminal':
      content = terminalText;
      break;
    case 'html': {
      const { renderHtmlReceipt } = await import('./core/render/html.js');
      content = renderHtmlReceipt(data, { theme, initialMode: options.mode ?? 'auto' });
      break;
    }
    case 'svg': {
      const { renderSvgReceipt } = await import('./core/render/svg.js');
      content = renderSvgReceipt(data, {
        theme,
        mode: options.mode === 'dark' ? 'dark' : 'light',
      });
      break;
    }
    case 'png': {
      const { renderPngReceipt } = await import('./core/render/png.js');
      content = renderPngReceipt(data, {
        theme,
        mode: options.mode === 'dark' ? 'dark' : 'light',
      });
      break;
    }
    case 'pdf': {
      const { renderPdfReceipt } = await import('./core/render/pdf.js');
      content = await renderPdfReceipt(data, { theme });
      break;
    }
    case 'json':
      content = renderJsonReceipt(data);
      break;
    case 'csv':
      content = renderCsvReceipt(data);
      break;
    case 'md':
      content = renderMarkdownReceipt(data);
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
