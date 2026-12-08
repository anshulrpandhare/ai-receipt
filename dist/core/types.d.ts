export type HostId = 'claude-code' | 'gemini-cli' | 'codex-cli' | 'antigravity' | 'deepseek-harness' | 'opencode' | 'cline' | 'continue' | 'aider' | 'generic';
export type EventAccuracy = 'EXACT' | 'ESTIMATED';
export type AccuracyMode = 'EXACT' | 'ESTIMATED' | 'MIXED';
export type TriggerPrefix = '!receipt' | '@receipt' | '#receipt';
export type WeekStartsOn = 'monday' | 'sunday';
export interface CurrencySpec {
    code: string;
    symbol: string;
    /** Decimal string multiplier from USD (e.g. "1" for USD, "0.92" for EUR). */
    exchangeRate: string;
    decimals?: number;
}
export interface UsageEvent {
    /** Stable identifier used to deduplicate streaming chunks, retries, and resumed logs. */
    dedupeKey: string;
    host: HostId;
    sessionId: string;
    projectName: string;
    /** ISO-8601 timestamp (UTC or offset). */
    timestamp: string;
    model: string;
    calls: number;
    inputTokens: number;
    outputTokens: number;
    cachedReadTokens: number;
    cachedWriteTokens: number;
    reasoningTokens: number;
    /** True when `outputTokens` already includes `reasoningTokens` (e.g. OpenAI Codex / Claude). */
    reasoningIncludedInOutput?: boolean;
    subagentTokens: number;
    toolTokens: number;
    accuracy: EventAccuracy;
    isSubagent?: boolean;
}
export interface PriceEntry {
    provider: string;
    displayName: string;
    inputPerMillion: string;
    outputPerMillion: string;
    cachedReadPerMillion?: string;
    cachedWritePerMillion?: string;
    reasoningBilledAsOutput?: boolean;
    source_url: string;
    retrieved_on: string;
    notes?: string;
    aliases?: string[];
    isOverride?: boolean;
}
export interface PricingTable {
    schemaVersion: number;
    currency: 'USD';
    updatedAt: string;
    notes?: string;
    models: Record<string, PriceEntry>;
}
export interface ResolvedPrice {
    status: 'KNOWN' | 'UNKNOWN';
    canonicalModelId: string;
    entry?: PriceEntry;
}
export interface ModelRateSpec {
    inputPerMillion: string;
    outputPerMillion: string;
    cachedReadPerMillion?: string;
    cachedWritePerMillion?: string;
}
export interface ModelUsageLine {
    model: string;
    displayName: string;
    provider: string;
    calls: number;
    inputTokens: number;
    outputTokens: number;
    cachedReadTokens: number;
    cachedWriteTokens: number;
    reasoningTokens: number;
    /** True when `outputTokens` already includes `reasoningTokens` (e.g. OpenAI Codex / Claude). */
    reasoningIncludedInOutput?: boolean;
    subagentTokens: number;
    toolTokens: number;
    totalTokens: number;
    accuracy: AccuracyMode;
    costStatus: 'KNOWN' | 'UNKNOWN';
    inputCostPico: bigint;
    outputCostPico: bigint;
    cachedCostPico: bigint;
    cacheSavingsPico: bigint;
    totalCostPico: bigint;
    ratesPerMillion?: ModelRateSpec;
    priceSourceUrl?: string;
    priceRetrievedOn?: string;
    isOverride?: boolean;
}
export interface UsageTotals {
    calls: number;
    inputTokens: number;
    outputTokens: number;
    cachedReadTokens: number;
    cachedWriteTokens: number;
    reasoningTokens: number;
    /** True when `outputTokens` already includes `reasoningTokens` (e.g. OpenAI Codex / Claude). */
    reasoningIncludedInOutput?: boolean;
    subagentTokens: number;
    toolTokens: number;
    totalTokens: number;
    inputCostPico: bigint;
    outputCostPico: bigint;
    cachedCostPico: bigint;
    cacheSavingsPico: bigint;
    subtotalPico: bigint;
    grandTotalPico: bigint;
}
export interface BudgetConfig {
    dailyUsd?: string;
    weeklyUsd?: string;
    monthlyUsd?: string;
}
export interface BudgetStatus {
    period: 'daily' | 'weekly' | 'monthly';
    limitUsd: string;
    spentUsd: string;
    remainingUsd: string;
    percentUsed: number;
    exceeded: boolean;
}
export interface ReceiptData {
    kind: 'receipt';
    receiptNumber: string;
    generatedAt: string;
    host: HostId;
    themeId: string;
    projectName: string;
    sessionId: string;
    periodStart: string;
    periodEnd: string;
    timezone: string;
    currency: CurrencySpec;
    accuracy: AccuracyMode;
    lineItems: ModelUsageLine[];
    unknownModels: string[];
    warnings: string[];
    totals: UsageTotals;
    budget?: BudgetStatus;
    roundingRule: string;
    disclaimer: string;
    integrityHash: string;
}
export interface DayBreakdown {
    dateLocal: string;
    calls: number;
    totalTokens: number;
    costPico: bigint;
    accuracy: AccuracyMode;
    unknownModelsCount: number;
}
export interface ProjectBreakdown {
    projectName: string;
    host: HostId;
    sessionsCount: number;
    calls: number;
    totalTokens: number;
    costPico: bigint;
    accuracy: AccuracyMode;
}
export interface AuditData {
    kind: 'audit';
    receiptNumber: string;
    generatedAt: string;
    host: HostId | 'all';
    themeId: string;
    windowLabel: string;
    periodStart: string;
    periodEnd: string;
    timezone: string;
    weekStartsOn: WeekStartsOn;
    currency: CurrencySpec;
    accuracy: AccuracyMode;
    byDay: DayBreakdown[];
    byProject: ProjectBreakdown[];
    byModel: ModelUsageLine[];
    unknownModels: string[];
    warnings: string[];
    totals: UsageTotals;
    budget?: BudgetStatus;
    roundingRule: string;
    disclaimer: string;
    integrityHash: string;
}
export type AnyReceipt = ReceiptData | AuditData;
export interface ThemePalette {
    backdrop: string;
    paper: string;
    ink: string;
    muted: string;
    accent: string;
    divider: string;
    badgeBg: string;
    warningBg: string;
    warningInk: string;
    shadow: string;
}
export interface ThemePack {
    id: string;
    name: string;
    wordmark: string;
    tagline: string;
    fontFamily: string;
    light: ThemePalette;
    dark: ThemePalette;
    ansiAccent: string;
}
//# sourceMappingURL=types.d.ts.map