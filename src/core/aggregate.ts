import { deduplicateEvents } from './dedupe.js';
import { computeReceiptHash } from './integrity.js';
import {
  DEFAULT_CURRENCY,
  ROUNDING_RULE,
  formatMoney,
  parseDecimalToScaledInt,
  PICO_PER_USD,
} from './money.js';
import { PricingEngine } from './pricing.js';
import type {
  AccuracyMode,
  AuditData,
  BudgetConfig,
  BudgetStatus,
  CurrencySpec,
  DayBreakdown,
  HostId,
  ModelUsageLine,
  ProjectBreakdown,
  ReceiptData,
  ResolvedPrice,
  UsageEvent,
  UsageTotals,
  WeekStartsOn,
} from './types.js';

export const RECEIPT_DISCLAIMER =
  'ESTIMATE FOR PERSONAL BOOKKEEPING ONLY — NOT AN INVOICE OR TAX DOCUMENT. ' +
  'Figures may differ from provider billing. Not affiliated with or endorsed by any AI provider; ' +
  'all product names and trademarks belong to their owners. Software provided "as is" without warranty.';

export interface AggregateSessionOptions {
  host: HostId;
  themeId: string;
  projectName: string;
  sessionId: string;
  timezone?: string;
  currency?: CurrencySpec;
  pricing?: PricingEngine;
  budget?: BudgetConfig;
  generatedAt?: Date;
  receiptNumber?: string;
}

export interface AggregateAuditOptions {
  host: HostId | 'all';
  themeId: string;
  windowExpr: string;
  projectFilter?: string;
  timezone?: string;
  weekStartsOn?: WeekStartsOn;
  currency?: CurrencySpec;
  pricing?: PricingEngine;
  budget?: BudgetConfig;
  now?: Date;
  receiptNumber?: string;
}

export interface DateWindow {
  label: string;
  startDateLocal: string; // YYYY-MM-DD
  endDateLocal: string; // YYYY-MM-DD (inclusive)
}

export function getLocalTimezone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}

const DATE_FORMATTER_CACHE = new Map<string, Intl.DateTimeFormat>();

function getDateFormatter(timezone: string): Intl.DateTimeFormat {
  let fmt = DATE_FORMATTER_CACHE.get(timezone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    if (DATE_FORMATTER_CACHE.size >= 32) {
      const firstKey = DATE_FORMATTER_CACHE.keys().next().value;
      if (firstKey !== undefined) DATE_FORMATTER_CACHE.delete(firstKey);
    }
    DATE_FORMATTER_CACHE.set(timezone, fmt);
  }
  return fmt;
}

/**
 * Formats an instant into `YYYY-MM-DD` in the specified IANA timezone (DST-aware).
 */
export function formatLocalDate(date: Date, timezone: string): string {
  const formatted = getDateFormatter(timezone).format(date);
  if (/^\d{4}-\d{2}-\d{2}$/.test(formatted)) {
    return formatted;
  }
  const parts = getDateFormatter(timezone).formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value ?? '1970';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

/**
 * Shifts a calendar `YYYY-MM-DD` string by `deltaDays` cleanly without DST hour drift.
 */
export function shiftCalendarDate(ymd: string, deltaDays: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  if (!y || !m || !d) {
    throw new Error(`Invalid calendar date "${ymd}"`);
  }
  const utc = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = utc.getUTCFullYear().toString().padStart(4, '0');
  const mm = (utc.getUTCMonth() + 1).toString().padStart(2, '0');
  const dd = utc.getUTCDate().toString().padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function getDayOfWeekUtc(ymd: string): number {
  const [y, m, d] = ymd.split('-').map(Number);
  if (!y || !m || !d) throw new Error(`Invalid calendar date "${ymd}"`);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun..6=Sat
}

/**
 * Resolves an audit window expression ("today", "yesterday", "week", "month",
 * "last N days", or "YYYY-MM-DD..YYYY-MM-DD") in the target local timezone.
 */
export function resolveAuditWindow(
  expr: string,
  now: Date = new Date(),
  timezone: string = getLocalTimezone(),
  weekStartsOn: WeekStartsOn = 'monday'
): DateWindow {
  const normalized = expr.trim().toLowerCase();
  const todayLocal = formatLocalDate(now, timezone);

  if (normalized === 'today') {
    return { label: `Today (${todayLocal})`, startDateLocal: todayLocal, endDateLocal: todayLocal };
  }
  if (normalized === 'yesterday') {
    const yest = shiftCalendarDate(todayLocal, -1);
    return { label: `Yesterday (${yest})`, startDateLocal: yest, endDateLocal: yest };
  }
  if (normalized === 'week' || normalized === 'this week') {
    const dow = getDayOfWeekUtc(todayLocal);
    const startOffset = weekStartsOn === 'monday' ? (dow === 0 ? -6 : 1 - dow) : -dow;
    const start = shiftCalendarDate(todayLocal, startOffset);
    return {
      label: `This Week (${start}..${todayLocal})`,
      startDateLocal: start,
      endDateLocal: todayLocal,
    };
  }
  if (normalized === 'month' || normalized === 'this month') {
    const start = `${todayLocal.slice(0, 7)}-01`;
    return {
      label: `This Month (${start}..${todayLocal})`,
      startDateLocal: start,
      endDateLocal: todayLocal,
    };
  }
  if (normalized === 'all' || normalized === 'lifetime' || normalized === 'ever') {
    return {
      label: `All Time (through ${todayLocal})`,
      startDateLocal: '1970-01-01',
      endDateLocal: todayLocal,
    };
  }
  const lastDaysMatch = /^last\s+(\d+)\s+days?$/.exec(normalized);
  if (lastDaysMatch) {
    const n = Number.parseInt(lastDaysMatch[1] ?? '1', 10);
    if (!Number.isFinite(n) || n < 1 || n > 3650) {
      throw new Error(`Invalid day count in audit window "${expr}". Expected 1..3650.`);
    }
    const start = shiftCalendarDate(todayLocal, -(n - 1));
    return {
      label: `Last ${n} Day${n === 1 ? '' : 's'} (${start}..${todayLocal})`,
      startDateLocal: start,
      endDateLocal: todayLocal,
    };
  }
  const rangeMatch = /^(\d{4}-\d{2}-\d{2})\.\.(\d{4}-\d{2}-\d{2})$/.exec(normalized);
  if (rangeMatch) {
    const start = rangeMatch[1]!;
    const end = rangeMatch[2]!;
    validateYmd(start);
    validateYmd(end);
    if (start > end) {
      throw new Error(`Invalid audit date range "${expr}": start date must be <= end date.`);
    }
    return { label: `${start}..${end}`, startDateLocal: start, endDateLocal: end };
  }

  throw new Error(
    `Unsupported audit window "${expr}". Use: today, yesterday, week, month, "last N days", or YYYY-MM-DD..YYYY-MM-DD.`
  );
}

function validateYmd(ymd: string): void {
  const [y, m, d] = ymd.split('-').map(Number);
  if (!y || !m || !d) throw new Error(`Invalid date "${ymd}"`);
  const probe = new Date(Date.UTC(y, m - 1, d));
  if (probe.getUTCFullYear() !== y || probe.getUTCMonth() + 1 !== m || probe.getUTCDate() !== d) {
    throw new Error(`Calendar date does not exist: "${ymd}"`);
  }
}

function combineAccuracy(hasExact: boolean, hasEstimated: boolean): AccuracyMode {
  if (hasExact && hasEstimated) return 'MIXED';
  if (hasEstimated) return 'ESTIMATED';
  return 'EXACT';
}

function makeReceiptNumber(seed: string, date: Date): string {
  const stamp = formatLocalDate(date, 'UTC').replace(/-/g, '');
  const shortHash = computeReceiptHash({
    kind: 'receipt',
    receiptNumber: seed,
    host: 'id',
    periodStart: stamp,
    periodEnd: stamp,
    totalTokens: 0,
    grandTotalPico: '0',
    accuracy: 'EXACT',
    models: [],
  })
    .slice(0, 6)
    .toUpperCase();
  return `RCPT-${stamp}-${shortHash}`;
}

function createModelResolverCache(pricing: PricingEngine): (rawModel: string) => ResolvedPrice {
  const cache = new Map<string, ResolvedPrice>();
  return (rawModel: string) => {
    const key = rawModel || 'unknown';
    let hit = cache.get(key);
    if (!hit) {
      hit = pricing.resolveModel(key);
      cache.set(key, hit);
    }
    return hit;
  };
}

function isSyntheticZeroEvent(model: string, tokens: number): boolean {
  return model.trim().toLowerCase() === '<synthetic>' && tokens === 0;
}

export function evaluateBudgetStatus(
  spentPicoUsd: bigint,
  currency: CurrencySpec,
  budget: BudgetConfig | undefined,
  periodHint: 'daily' | 'weekly' | 'monthly'
): BudgetStatus | undefined {
  if (!budget) return undefined;
  const order: Array<'daily' | 'weekly' | 'monthly'> =
    periodHint === 'daily'
      ? ['daily', 'weekly', 'monthly']
      : periodHint === 'weekly'
        ? ['weekly', 'monthly', 'daily']
        : ['monthly', 'weekly', 'daily'];

  let selectedPeriod: 'daily' | 'weekly' | 'monthly' | undefined;
  let limitStr: string | undefined;
  for (const p of order) {
    const raw =
      p === 'daily' ? budget.dailyUsd : p === 'weekly' ? budget.weeklyUsd : budget.monthlyUsd;
    if (raw) {
      selectedPeriod = p;
      limitStr = raw;
      break;
    }
  }
  if (!selectedPeriod || !limitStr) return undefined;

  const limitPico = parseDecimalToScaledInt(limitStr, 6) * (PICO_PER_USD / 1_000_000n);
  if (limitPico <= 0n) return undefined;

  const exceeded = spentPicoUsd > limitPico;
  const remainingPico = exceeded ? 0n : limitPico - spentPicoUsd;
  const pctScaled = Number((spentPicoUsd * 1000n) / limitPico);
  const percentUsed = Math.round(pctScaled) / 10;

  return {
    period: selectedPeriod,
    limitUsd: formatMoney(limitPico, currency),
    spentUsd: formatMoney(spentPicoUsd, currency),
    remainingUsd: formatMoney(remainingPico, currency),
    percentUsed,
    exceeded,
  };
}

function aggregateModels(
  events: UsageEvent[],
  pricing: PricingEngine,
  resolveCached: (rawModel: string) => ResolvedPrice = createModelResolverCache(pricing)
): {
  lines: ModelUsageLine[];
  unknownModels: string[];
  warnings: string[];
  totals: UsageTotals;
  accuracy: AccuracyMode;
} {
  interface Bucket {
    model: string;
    resolved: ResolvedPrice;
    calls: number;
    inputTokens: number;
    outputTokens: number;
    cachedReadTokens: number;
    cachedWriteTokens: number;
    reasoningTokens: number;
    extraReasoningTokens: number;
    subagentTokens: number;
    toolTokens: number;
    hasExact: boolean;
    hasEstimated: boolean;
  }

  const buckets = new Map<string, Bucket>();
  let globalExact = false;
  let globalEstimated = false;

  for (const ev of events) {
    const rawKey = ev.model || 'unknown';
    const resolved = resolveCached(rawKey);
    const bucketKey =
      resolved.status === 'KNOWN' ? `known:${resolved.canonicalModelId}` : `unk:${rawKey}`;

    let b = buckets.get(bucketKey);
    if (!b) {
      b = {
        model: resolved.status === 'KNOWN' ? resolved.canonicalModelId : rawKey,
        resolved,
        calls: 0,
        inputTokens: 0,
        outputTokens: 0,
        cachedReadTokens: 0,
        cachedWriteTokens: 0,
        reasoningTokens: 0,
        extraReasoningTokens: 0,
        subagentTokens: 0,
        toolTokens: 0,
        hasExact: false,
        hasEstimated: false,
      };
      buckets.set(bucketKey, b);
    }

    b.calls += ev.calls;
    b.inputTokens += ev.inputTokens;
    b.outputTokens += ev.outputTokens;
    b.cachedReadTokens += ev.cachedReadTokens;
    b.cachedWriteTokens += ev.cachedWriteTokens;
    b.reasoningTokens += ev.reasoningTokens;
    if (!ev.reasoningIncludedInOutput && ev.reasoningTokens > 0) {
      b.extraReasoningTokens += ev.reasoningTokens;
    }
    b.subagentTokens += ev.subagentTokens;
    b.toolTokens += ev.toolTokens;

    if (ev.accuracy === 'EXACT') {
      b.hasExact = true;
      globalExact = true;
    } else {
      b.hasEstimated = true;
      globalEstimated = true;
    }
  }

  const lines: ModelUsageLine[] = [];
  const unknownModels: string[] = [];
  const warnings: string[] = [];

  const totals: UsageTotals = {
    calls: 0,
    inputTokens: 0,
    outputTokens: 0,
    cachedReadTokens: 0,
    cachedWriteTokens: 0,
    reasoningTokens: 0,
    subagentTokens: 0,
    toolTokens: 0,
    totalTokens: 0,
    inputCostPico: 0n,
    outputCostPico: 0n,
    cachedCostPico: 0n,
    cacheSavingsPico: 0n,
    subtotalPico: 0n,
    grandTotalPico: 0n,
  };

  for (const b of buckets.values()) {
    const resolved = b.resolved;
    const totalTokens =
      b.inputTokens +
      b.outputTokens +
      b.cachedReadTokens +
      b.cachedWriteTokens +
      b.extraReasoningTokens +
      b.toolTokens;

    if (resolved.status === 'UNKNOWN' && isSyntheticZeroEvent(b.model, totalTokens)) {
      totals.calls += b.calls;
      continue;
    }

    let inputCostPico = 0n;
    let outputCostPico = 0n;
    let cachedCostPico = 0n;
    let cacheSavingsPico = 0n;
    let totalCostPico = 0n;
    let costStatus: 'KNOWN' | 'UNKNOWN' = 'UNKNOWN';

    if (resolved.status === 'KNOWN' && resolved.entry) {
      costStatus = 'KNOWN';
      const cost = pricing.computeCost(resolved.entry, {
        inputTokens: b.inputTokens,
        outputTokens: b.outputTokens,
        cachedReadTokens: b.cachedReadTokens,
        cachedWriteTokens: b.cachedWriteTokens,
        reasoningTokens: b.extraReasoningTokens,
        reasoningIncludedInOutput: false,
      });
      inputCostPico = cost.inputCostPico;
      outputCostPico = cost.outputCostPico;
      cachedCostPico = cost.cachedCostPico;
      cacheSavingsPico = cost.cacheSavingsPico;
      totalCostPico = cost.totalCostPico;
      totals.inputCostPico += inputCostPico;
      totals.outputCostPico += outputCostPico;
      totals.cachedCostPico += cachedCostPico;
      totals.cacheSavingsPico += cacheSavingsPico;
      totals.subtotalPico += totalCostPico;
      totals.grandTotalPico += totalCostPico;
    } else {
      unknownModels.push(b.model);
    }

    const line: ModelUsageLine = {
      model: b.model,
      displayName: resolved.entry?.displayName ?? b.model,
      provider: resolved.entry?.provider ?? 'unknown',
      calls: b.calls,
      inputTokens: b.inputTokens,
      outputTokens: b.outputTokens,
      cachedReadTokens: b.cachedReadTokens,
      cachedWriteTokens: b.cachedWriteTokens,
      reasoningTokens: b.reasoningTokens,
      subagentTokens: b.subagentTokens,
      toolTokens: b.toolTokens,
      totalTokens,
      accuracy: combineAccuracy(b.hasExact, b.hasEstimated),
      costStatus,
      inputCostPico,
      outputCostPico,
      cachedCostPico,
      cacheSavingsPico,
      totalCostPico,
    };
    if (resolved.status === 'KNOWN' && resolved.entry) {
      line.ratesPerMillion = {
        inputPerMillion: resolved.entry.inputPerMillion,
        outputPerMillion: resolved.entry.outputPerMillion,
        ...(resolved.entry.cachedReadPerMillion !== undefined
          ? { cachedReadPerMillion: resolved.entry.cachedReadPerMillion }
          : {}),
        ...(resolved.entry.cachedWritePerMillion !== undefined
          ? { cachedWritePerMillion: resolved.entry.cachedWritePerMillion }
          : {}),
      };
    }
    if (resolved.entry?.source_url) line.priceSourceUrl = resolved.entry.source_url;
    if (resolved.entry?.retrieved_on) line.priceRetrievedOn = resolved.entry.retrieved_on;
    if (resolved.entry?.isOverride !== undefined) line.isOverride = resolved.entry.isOverride;
    lines.push(line);

    totals.calls += b.calls;
    totals.inputTokens += b.inputTokens;
    totals.outputTokens += b.outputTokens;
    totals.cachedReadTokens += b.cachedReadTokens;
    totals.cachedWriteTokens += b.cachedWriteTokens;
    totals.reasoningTokens += b.reasoningTokens;
    totals.subagentTokens += b.subagentTokens;
    totals.toolTokens += b.toolTokens;
    totals.totalTokens += totalTokens;
  }

  lines.sort((a, b) => {
    if (b.totalCostPico !== a.totalCostPico) {
      return b.totalCostPico > a.totalCostPico ? 1 : -1;
    }
    return b.totalTokens - a.totalTokens;
  });

  if (unknownModels.length > 0) {
    warnings.push(
      `Price unknown for: ${unknownModels.join(', ')}. Excluded from totals; add overrides in ~/.receipt/config.json.`
    );
  }
  if (globalEstimated && globalExact) {
    warnings.push(
      'Mixed accuracy: some turns used host-reported exact tokens while others used local BPE estimation.'
    );
  } else if (globalEstimated) {
    warnings.push('Estimated token counts: host log lacked native usage fields.');
  }

  return {
    lines,
    unknownModels,
    warnings,
    totals,
    accuracy: combineAccuracy(globalExact, globalEstimated),
  };
}

export function aggregateSessionReceipt(
  rawEvents: Iterable<UsageEvent>,
  options: AggregateSessionOptions
): ReceiptData {
  const events = deduplicateEvents(rawEvents);
  const pricing = options.pricing ?? new PricingEngine();
  const currency = options.currency ?? DEFAULT_CURRENCY;
  const timezone = options.timezone ?? getLocalTimezone();
  const generatedAtDate = options.generatedAt ?? new Date();
  const generatedAt = generatedAtDate.toISOString();

  const sortedTimestamps = events
    .map((e) => e.timestamp)
    .filter(Boolean)
    .sort();
  const periodStart = sortedTimestamps[0] ?? generatedAt;
  const periodEnd = sortedTimestamps[sortedTimestamps.length - 1] ?? generatedAt;

  const resolveCached = createModelResolverCache(pricing);
  const { lines, unknownModels, warnings, totals, accuracy } = aggregateModels(
    events,
    pricing,
    resolveCached
  );
  if (events.length === 0) {
    warnings.push('No model usage events found in this session.');
  }
  const budget = evaluateBudgetStatus(totals.grandTotalPico, currency, options.budget, 'daily');
  if (budget?.exceeded) {
    warnings.push(
      `Budget alert (${budget.period}): spent ${budget.spentUsd} exceeds limit of ${budget.limitUsd}.`
    );
  }

  const receiptNumber =
    options.receiptNumber ??
    makeReceiptNumber(`${options.host}:${options.sessionId}`, generatedAtDate);

  const integrityHash = computeReceiptHash({
    kind: 'receipt',
    receiptNumber,
    host: options.host,
    periodStart,
    periodEnd,
    totalTokens: totals.totalTokens,
    grandTotalPico: totals.grandTotalPico.toString(),
    accuracy,
    models: lines.map((l) => ({
      model: l.model,
      totalTokens: l.totalTokens,
      costPico: l.totalCostPico.toString(),
    })),
  });

  return {
    kind: 'receipt',
    receiptNumber,
    generatedAt,
    host: options.host,
    themeId: options.themeId,
    projectName: options.projectName,
    sessionId: options.sessionId,
    periodStart,
    periodEnd,
    timezone,
    currency,
    accuracy,
    lineItems: lines,
    unknownModels,
    warnings,
    totals,
    ...(budget ? { budget } : {}),
    roundingRule: ROUNDING_RULE,
    disclaimer: RECEIPT_DISCLAIMER,
    integrityHash,
  };
}

export function aggregateAuditReport(
  rawEvents: Iterable<UsageEvent>,
  options: AggregateAuditOptions
): AuditData {
  const deduped = deduplicateEvents(rawEvents);
  const pricing = options.pricing ?? new PricingEngine();
  const resolveCached = createModelResolverCache(pricing);
  const currency = options.currency ?? DEFAULT_CURRENCY;
  const timezone = options.timezone ?? getLocalTimezone();
  const weekStartsOn = options.weekStartsOn ?? 'monday';
  const now = options.now ?? new Date();
  const generatedAt = now.toISOString();

  const window = resolveAuditWindow(options.windowExpr, now, timezone, weekStartsOn);

  const projNeedle = options.projectFilter?.trim().toLowerCase();
  const inWindow: Array<{ event: UsageEvent; dateLocal: string }> = [];
  for (const event of deduped) {
    if (
      projNeedle &&
      !event.projectName.toLowerCase().includes(projNeedle) &&
      !event.sessionId.toLowerCase().includes(projNeedle)
    ) {
      continue;
    }
    const parsedDate = new Date(event.timestamp);
    if (Number.isNaN(parsedDate.getTime())) continue;
    const dateLocal = formatLocalDate(parsedDate, timezone);
    if (dateLocal >= window.startDateLocal && dateLocal <= window.endDateLocal) {
      inWindow.push({ event, dateLocal });
    }
  }

  const filteredEvents = inWindow.map((x) => x.event);
  const { lines, unknownModels, warnings, totals, accuracy } = aggregateModels(
    filteredEvents,
    pricing,
    resolveCached
  );
  if (filteredEvents.length === 0) {
    warnings.push(`No usage events matched audit window ${window.label}.`);
  }
  const winNorm = options.windowExpr.trim().toLowerCase();
  const periodHint: 'daily' | 'weekly' | 'monthly' =
    winNorm === 'today' || winNorm === 'yesterday'
      ? 'daily'
      : winNorm === 'week' || winNorm === 'this week'
        ? 'weekly'
        : 'monthly';
  const budget = evaluateBudgetStatus(totals.grandTotalPico, currency, options.budget, periodHint);
  if (budget?.exceeded) {
    warnings.push(
      `Budget alert (${budget.period}): spent ${budget.spentUsd} exceeds limit of ${budget.limitUsd}.`
    );
  }

  // Per-day breakdown
  const dayMap = new Map<
    string,
    {
      calls: number;
      totalTokens: number;
      costPico: bigint;
      hasExact: boolean;
      hasEstimated: boolean;
      unknownModels: Set<string>;
    }
  >();

  // Per-project breakdown
  const projMap = new Map<
    string,
    {
      projectName: string;
      host: HostId;
      sessions: Set<string>;
      calls: number;
      totalTokens: number;
      costPico: bigint;
      hasExact: boolean;
      hasEstimated: boolean;
    }
  >();

  for (const { event, dateLocal } of inWindow) {
    const resolved = resolveCached(event.model);
    const extraReasoning =
      event.reasoningIncludedInOutput || event.reasoningTokens <= 0 ? 0 : event.reasoningTokens;
    const evTokens =
      event.inputTokens +
      event.outputTokens +
      event.cachedReadTokens +
      event.cachedWriteTokens +
      extraReasoning +
      event.toolTokens;

    let evCost = 0n;
    if (resolved.status === 'KNOWN' && resolved.entry) {
      evCost = pricing.computeCost(resolved.entry, event).totalCostPico;
    }

    let d = dayMap.get(dateLocal);
    if (!d) {
      d = {
        calls: 0,
        totalTokens: 0,
        costPico: 0n,
        hasExact: false,
        hasEstimated: false,
        unknownModels: new Set(),
      };
      dayMap.set(dateLocal, d);
    }
    d.calls += event.calls;
    d.totalTokens += evTokens;
    d.costPico += evCost;
    if (event.accuracy === 'EXACT') d.hasExact = true;
    else d.hasEstimated = true;
    if (resolved.status === 'UNKNOWN') d.unknownModels.add(event.model);

    const projKey = `${event.host}::${event.projectName}`;
    let p = projMap.get(projKey);
    if (!p) {
      p = {
        projectName: event.projectName,
        host: event.host,
        sessions: new Set(),
        calls: 0,
        totalTokens: 0,
        costPico: 0n,
        hasExact: false,
        hasEstimated: false,
      };
      projMap.set(projKey, p);
    }
    p.sessions.add(event.sessionId);
    p.calls += event.calls;
    p.totalTokens += evTokens;
    p.costPico += evCost;
    if (event.accuracy === 'EXACT') p.hasExact = true;
    else p.hasEstimated = true;
  }

  const byDay: DayBreakdown[] = Array.from(dayMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dateLocal, d]) => ({
      dateLocal,
      calls: d.calls,
      totalTokens: d.totalTokens,
      costPico: d.costPico,
      accuracy: combineAccuracy(d.hasExact, d.hasEstimated),
      unknownModelsCount: d.unknownModels.size,
    }));

  const byProject: ProjectBreakdown[] = Array.from(projMap.values())
    .sort((a, b) => {
      if (b.costPico !== a.costPico) return b.costPico > a.costPico ? 1 : -1;
      return b.totalTokens - a.totalTokens;
    })
    .map((p) => ({
      projectName: p.projectName,
      host: p.host,
      sessionsCount: p.sessions.size,
      calls: p.calls,
      totalTokens: p.totalTokens,
      costPico: p.costPico,
      accuracy: combineAccuracy(p.hasExact, p.hasEstimated),
    }));

  const receiptNumber =
    options.receiptNumber ?? makeReceiptNumber(`audit:${options.host}:${window.label}`, now);

  const integrityHash = computeReceiptHash({
    kind: 'audit',
    receiptNumber,
    host: options.host,
    periodStart: window.startDateLocal,
    periodEnd: window.endDateLocal,
    totalTokens: totals.totalTokens,
    grandTotalPico: totals.grandTotalPico.toString(),
    accuracy,
    models: lines.map((l) => ({
      model: l.model,
      totalTokens: l.totalTokens,
      costPico: l.totalCostPico.toString(),
    })),
  });

  return {
    kind: 'audit',
    receiptNumber,
    generatedAt,
    host: options.host,
    themeId: options.themeId,
    windowLabel: window.label,
    periodStart: window.startDateLocal,
    periodEnd: window.endDateLocal,
    timezone,
    weekStartsOn,
    currency,
    accuracy,
    byDay,
    byProject,
    byModel: lines,
    unknownModels,
    warnings,
    totals,
    ...(budget ? { budget } : {}),
    roundingRule: ROUNDING_RULE,
    disclaimer: RECEIPT_DISCLAIMER,
    integrityHash,
  };
}
