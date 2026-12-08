import type { BudgetConfig, CurrencySpec, PriceEntry, TriggerPrefix, WeekStartsOn } from '../core/types.js';
export type PriceOverrideEntry = Partial<PriceEntry> & {
    inputPerMillion: string;
    outputPerMillion: string;
};
export interface ReceiptUserConfig {
    trigger: TriggerPrefix;
    currency: CurrencySpec;
    weekStartsOn: WeekStartsOn;
    defaultTheme?: string;
    outputDir: string;
    onlinePricing: {
        enabled: boolean;
        ttlHours: number;
    };
    budget?: BudgetConfig;
    priceOverrides: Record<string, PriceOverrideEntry>;
}
export declare function getReceiptHomeDir(homeDir?: string): string;
export declare function getDefaultConfig(homeDir?: string): ReceiptUserConfig;
export declare function resolveConfigFilePath(homeDir?: string): string;
export declare function loadUserConfig(homeDir?: string): ReceiptUserConfig;
export declare function saveUserConfig(config: ReceiptUserConfig, homeDir?: string): string;
export declare function setUserConfigKey(keyPath: string, rawValue: string, homeDir?: string): {
    path: string;
    config: ReceiptUserConfig;
};
//# sourceMappingURL=config.d.ts.map