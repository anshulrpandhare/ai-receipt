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
    now?: Date;
}
export interface AuditRequestOptions {
    windowExpr: string;
    host?: HostId | 'all';
    theme?: string;
    currencyCode?: string;
    currencySymbol?: string;
    exchangeRate?: string;
    timezone?: string;
    weekStartsOn?: 'monday' | 'sunday';
    homeDir?: string;
    now?: Date;
}
export interface RenderOutputResult {
    format: OutputFormat;
    content: string | Buffer;
    terminalText: string;
    filePath?: string;
}
export declare function generateSessionReceipt(options?: ReceiptRequestOptions): Promise<ReceiptData>;
export declare function generateAuditReport(options: AuditRequestOptions): Promise<AuditData>;
export declare function renderReceiptFormat(data: AnyReceipt, format: OutputFormat, options?: {
    color?: boolean;
    homeDir?: string;
    outPath?: string;
    mode?: 'light' | 'dark' | 'auto';
}): Promise<RenderOutputResult>;
//# sourceMappingURL=service.d.ts.map