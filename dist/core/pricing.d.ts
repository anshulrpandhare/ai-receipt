import type { PriceEntry, PricingTable, ResolvedPrice } from './types.js';
export declare function loadBundledPricingTable(customPath?: string): PricingTable;
export interface PriceResolverOptions {
    table?: PricingTable;
    extraModels?: Record<string, PriceEntry>;
    overrides?: Record<string, Partial<PriceEntry> & {
        inputPerMillion: string;
        outputPerMillion: string;
    }>;
}
export declare class PricingEngine {
    private readonly models;
    private readonly aliasMap;
    private readonly overrides;
    constructor(options?: PriceResolverOptions);
    private registerModel;
    private lookupCandidate;
    resolveModel(rawModel: string): ResolvedPrice;
    /**
     * Lists known pricing entries across bundled catalog, cached public models, and user overrides.
     */
    listModels(options?: {
        query?: string;
        provider?: string;
    }): Array<{
        id: string;
        entry: PriceEntry;
        isOverride: boolean;
    }>;
    computeCost(entry: PriceEntry, usage: {
        inputTokens: number;
        outputTokens: number;
        cachedReadTokens: number;
        cachedWriteTokens: number;
        reasoningTokens: number;
        reasoningIncludedInOutput?: boolean;
    }): {
        inputCostPico: bigint;
        outputCostPico: bigint;
        cachedCostPico: bigint;
        cacheSavingsPico: bigint;
        totalCostPico: bigint;
    };
}
//# sourceMappingURL=pricing.d.ts.map