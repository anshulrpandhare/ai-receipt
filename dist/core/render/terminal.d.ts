import type { AnyReceipt, CurrencySpec, PriceEntry, ThemePack } from '../types.js';
export interface TerminalRenderOptions {
    color?: boolean;
    width?: number;
    theme?: ThemePack;
}
export declare function renderTerminalReceipt(data: AnyReceipt, options?: TerminalRenderOptions): string;
export interface CatalogTableItem {
    id: string;
    entry: PriceEntry;
    isOverride: boolean;
}
export declare function renderModelCatalogTable(items: CatalogTableItem[], options?: {
    color?: boolean;
    limit?: number;
}): string;
export interface EstimateRow {
    id: string;
    displayName: string;
    provider: string;
    rates: PriceEntry;
    inputCostPico: bigint;
    outputCostPico: bigint;
    cachedCostPico: bigint;
    totalCostPico: bigint;
}
export declare function renderEstimateTable(rows: EstimateRow[], options: {
    inputTokens: number;
    outputTokens: number;
    cachedReadTokens: number;
    currency: CurrencySpec;
    color?: boolean;
    limit?: number;
}): string;
//# sourceMappingURL=terminal.d.ts.map