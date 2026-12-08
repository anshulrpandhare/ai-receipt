import type { PriceEntry, PricingTable } from './types.js';
export declare const OPENROUTER_MODELS_URL = "https://openrouter.ai/api/v1/models";
export declare const LITELLM_PRICES_URL = "https://raw.githubusercontent.com/BerriAI/litellm/main/model_prices_and_context_window.json";
export declare const DEFAULT_PRICE_CACHE_TTL_HOURS = 24;
export interface OnlinePriceCache {
    schemaVersion: 1;
    fetchedAt: string;
    sources: string[];
    models: Record<string, PriceEntry>;
}
export type PriceFetchFn = (input: string | URL, init?: RequestInit) => Promise<{
    ok: boolean;
    status: number;
    json(): Promise<unknown>;
}>;
/**
 * Converts a per-token USD price (string or number, including scientific notation)
 * into a USD-per-1M-tokens decimal string with at most 6 fractional digits.
 * Never uses floating-point arithmetic on money digits.
 */
export declare function perTokenToPerMillionString(raw: unknown): string | undefined;
/**
 * Parses OpenRouter's public GET /api/v1/models JSON into local PriceEntry records.
 */
export declare function parseOpenRouterCatalog(payload: unknown, retrievedOn: string): Record<string, PriceEntry>;
/**
 * Parses LiteLLM's public model_prices_and_context_window.json catalog into local PriceEntry records.
 */
export declare function parseLiteLLMCatalog(payload: unknown, retrievedOn: string): Record<string, PriceEntry>;
export declare function getPriceCachePath(homeDir: string): string;
export declare function loadOnlinePriceCache(homeDir: string): OnlinePriceCache | undefined;
export declare function saveOnlinePriceCache(homeDir: string, cache: OnlinePriceCache): void;
export interface SyncOnlinePricesOptions {
    homeDir: string;
    includeLiteLLM?: boolean;
    fetchFn?: PriceFetchFn;
    timeoutMs?: number;
    now?: Date;
}
/**
 * Fetches public model pricing JSON catalogs (with zero prompt, session, or model telemetry sent)
 * and persists the parsed pricing dictionary in `~/.receipt/price-cache.json`.
 */
export declare function syncOnlinePrices(options: SyncOnlinePricesOptions): Promise<OnlinePriceCache>;
export declare function shouldRefreshPriceCache(cache: OnlinePriceCache | undefined, hasUnknownModels: boolean, ttlHours: number, nowMs?: number): boolean;
/**
 * Deterministically merges freshly fetched public pricing entries into a bundled PricingTable
 * for automated weekly PR refreshes, preserving curated display names, aliases, and key order.
 */
export declare function mergeBundledPricingCatalog(currentTable: PricingTable, remoteModels: Record<string, PriceEntry>, updatedDateIso: string): {
    table: PricingTable;
    updatedCount: number;
    addedCount: number;
};
//# sourceMappingURL=online-pricing.d.ts.map