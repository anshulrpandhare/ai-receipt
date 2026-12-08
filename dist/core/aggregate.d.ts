import { PricingEngine } from './pricing.js';
import type { AuditData, BudgetConfig, BudgetStatus, CurrencySpec, HostId, ReceiptData, UsageEvent, WeekStartsOn } from './types.js';
export declare const RECEIPT_DISCLAIMER: string;
export interface AggregateSessionOptions {
    host: HostId;
    themeId: string;
    projectName: string;
    sessionId: string;
    timezone?: string;
    currency?: CurrencySpec;
    pricing?: PricingEngine;
    budget?: BudgetConfig;
    generatedAt?: Date;
    receiptNumber?: string;
}
export interface AggregateAuditOptions {
    host: HostId | 'all';
    themeId: string;
    windowExpr: string;
    projectFilter?: string;
    timezone?: string;
    weekStartsOn?: WeekStartsOn;
    currency?: CurrencySpec;
    pricing?: PricingEngine;
    budget?: BudgetConfig;
    now?: Date;
    receiptNumber?: string;
}
export interface DateWindow {
    label: string;
    startDateLocal: string;
    endDateLocal: string;
}
export declare function getLocalTimezone(): string;
/**
 * Formats an instant into `YYYY-MM-DD` in the specified IANA timezone (DST-aware).
 */
export declare function formatLocalDate(date: Date, timezone: string): string;
/**
 * Shifts a calendar `YYYY-MM-DD` string by `deltaDays` cleanly without DST hour drift.
 */
export declare function shiftCalendarDate(ymd: string, deltaDays: number): string;
export declare function getDayOfWeekUtc(ymd: string): number;
/**
 * Resolves an audit window expression ("today", "yesterday", "week", "month",
 * "last N days", or "YYYY-MM-DD..YYYY-MM-DD") in the target local timezone.
 */
export declare function resolveAuditWindow(expr: string, now?: Date, timezone?: string, weekStartsOn?: WeekStartsOn): DateWindow;
export declare function evaluateBudgetStatus(spentPicoUsd: bigint, currency: CurrencySpec, budget: BudgetConfig | undefined, periodHint: 'daily' | 'weekly' | 'monthly'): BudgetStatus | undefined;
export declare function aggregateSessionReceipt(rawEvents: Iterable<UsageEvent>, options: AggregateSessionOptions): ReceiptData;
export declare function aggregateAuditReport(rawEvents: Iterable<UsageEvent>, options: AggregateAuditOptions): AuditData;
//# sourceMappingURL=aggregate.d.ts.map