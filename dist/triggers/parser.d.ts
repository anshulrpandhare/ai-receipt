import type { TriggerPrefix } from '../core/types.js';
export type OutputFormat = 'terminal' | 'html' | 'svg' | 'png' | 'pdf' | 'json';
export interface ParsedTriggerCommand {
    matched: boolean;
    prefix?: TriggerPrefix;
    mode: 'receipt' | 'audit';
    windowExpr?: string;
    format?: OutputFormat;
}
/**
 * Parses trigger strings such as:
 * - `!receipt`
 * - `@receipt html`
 * - `#receipt audit week`
 * - `!receipt audit last 7 days --format png`
 * - `!receipt audit 2026-12-01..2026-12-07`
 */
export declare function parseTriggerInput(rawText: string, expectedPrefix?: TriggerPrefix): ParsedTriggerCommand;
//# sourceMappingURL=parser.d.ts.map