import { type ReceiptUserConfig } from './config/config.js';
import { type OnlinePriceCache, type PriceFetchFn } from './core/online-pricing.js';
import { type CatalogTableItem, type EstimateRow } from './core/render/terminal.js';
import type { AnyReceipt, AuditData, HostId, ReceiptData } from './core/types.js';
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
declare function buildCurrency(config: ReceiptUserConfig, opts: {
    currencyCode?: string;
    currencySymbol?: string;
    exchangeRate?: string;
}): {
    code: string;
    symbol: string;
    exchangeRate: string;
    decimals: number;
};
export declare function parseTokenQuantity(raw: string | number): number;
export declare function listCatalogModels(options?: {
    query?: string;
    provider?: string;
    homeDir?: string;
    offline?: boolean;
}): CatalogTableItem[];
export declare function estimateModelCosts(options: {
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
}): {
    currency: ReturnType<typeof buildCurrency>;
    rows: EstimateRow[];
};
export declare function syncPricingCatalog(options?: {
    homeDir?: string;
    includeLiteLLM?: boolean;
    fetchFn?: PriceFetchFn;
    now?: Date;
}): Promise<{
    cache: OnlinePriceCache;
    cachePath: string;
}>;
export declare function generateSessionReceipt(options?: ReceiptRequestOptions): Promise<ReceiptData>;
export declare function generateAuditReport(options: AuditRequestOptions): Promise<AuditData>;
export interface StatusLineResult {
    text: string;
    todayCostFormatted: string;
    todayTokens: number;
    weekCostFormatted: string;
    weekTokens: number;
    currencyCode: string;
    budgetExceeded: boolean;
}
export declare function generateStatusLine(options?: {
    host?: HostId | 'all';
    homeDir?: string;
    offline?: boolean;
    timezone?: string;
    now?: Date;
}): Promise<StatusLineResult>;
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
export declare function runReceiptDoctor(options?: {
    homeDir?: string;
}): DoctorReport;
export declare function listTrackedProjects(options?: {
    host?: HostId | 'all';
    homeDir?: string;
}): Promise<ProjectSummary[]>;
export declare function getFunctionsGuideText(): string;
export declare function renderReceiptFormat(data: AnyReceipt, format: OutputFormat, options?: {
    color?: boolean;
    width?: number;
    homeDir?: string;
    outPath?: string;
    mode?: 'light' | 'dark' | 'auto';
}): Promise<RenderOutputResult>;
export {};
//# sourceMappingURL=service.d.ts.map