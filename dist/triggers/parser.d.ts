import type { TriggerPrefix } from '../core/types.js';
export type OutputFormat = 'terminal' | 'html' | 'svg' | 'png' | 'pdf' | 'json' | 'csv' | 'md';
export interface ParsedTriggerCommand {
    matched: boolean;
    prefix?: TriggerPrefix;
    mode: 'receipt' | 'audit' | 'export' | 'projects' | 'functions';
    windowExpr?: string;
    projectName?: string;
    allHosts?: boolean;
    format?: OutputFormat;
    unrecognizedCommand?: string;
    trailingText?: string;
}
/**
 * Parses trigger strings such as:
 * - `!receipt`
 * - `!receipt functions` / `!receipt help`
 * - `!receipt projects` / `!receipt projects all`
 * - `!receipt project my-old-app`
 * - `@receipt html`
 * - `#receipt audit week` (current app only)
 * - `!receipt audit week all` (across all installed apps)
 * - `!receipt audit all` (all-time usage for current app)
 * - `!receipt audit last 7 days --format png`
 * - `!receipt audit 2026-12-01..2026-12-07`
 */
export declare function parseTriggerInput(rawText: string, expectedPrefix?: TriggerPrefix): ParsedTriggerCommand;
//# sourceMappingURL=parser.d.ts.map