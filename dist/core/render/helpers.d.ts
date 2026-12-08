import type { AnyReceipt, CurrencySpec, ModelUsageLine } from '../types.js';
export declare function getModelsList(data: AnyReceipt): ModelUsageLine[];
export declare function formatCompactUsdRate(perMillionStr: string): string;
export declare function formatModelRateSummary(m: ModelUsageLine, sep?: string): string | undefined;
export declare function formatModelCostSplit(m: ModelUsageLine, currency: CurrencySpec, sep?: string): string | undefined;
export declare function formatModelExtras(m: ModelUsageLine): string[];
export declare function wrapTextLines(text: string, maxChars: number): string[];
//# sourceMappingURL=helpers.d.ts.map