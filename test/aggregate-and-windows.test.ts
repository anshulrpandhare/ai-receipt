import { describe, expect, it } from 'vitest';
import {
  aggregateAuditReport,
  aggregateSessionReceipt,
  formatLocalDate,
  resolveAuditWindow,
} from '../src/core/aggregate.js';
import { formatMoney } from '../src/core/money.js';
import type { UsageEvent } from '../src/core/types.js';

function makeEvent(overrides: Partial<UsageEvent>): UsageEvent {
  return {
    dedupeKey: `k-${Math.random()}`,
    host: 'claude-code',
    sessionId: 'sess-1',
    projectName: 'proj-alpha',
    timestamp: '2026-12-07T10:00:00Z',
    model: 'claude-sonnet-4',
    calls: 1,
    inputTokens: 1000,
    outputTokens: 500,
    cachedReadTokens: 0,
    cachedWriteTokens: 0,
    reasoningTokens: 0,
    reasoningIncludedInOutput: true,
    subagentTokens: 0,
    toolTokens: 0,
    accuracy: 'EXACT',
    ...overrides,
  };
}

describe('aggregation, mixed accuracy, unknown models, and TZ/DST audit windows', () => {
  it('excludes unknown models from totals and emits visible warnings', () => {
    const receipt = aggregateSessionReceipt(
      [
        makeEvent({ dedupeKey: '1', model: 'gpt-4o', inputTokens: 1_000_000, outputTokens: 0 }),
        makeEvent({
          dedupeKey: '2',
          model: 'unlisted-alpha',
          inputTokens: 500_000,
          outputTokens: 500_000,
        }),
      ],
      {
        host: 'antigravity',
        themeId: 'antigravity',
        projectName: 'demo',
        sessionId: 's-1',
        generatedAt: new Date('2026-12-07T12:00:00Z'),
      }
    );

    expect(receipt.unknownModels).toEqual(['unlisted-alpha']);
    expect(formatMoney(receipt.totals.grandTotalPico)).toBe('$2.50');
    expect(receipt.warnings.some((w) => w.includes('Price unknown for: unlisted-alpha'))).toBe(
      true
    );
    expect(receipt.totals.totalTokens).toBe(2_000_000);
  });

  it('flags mixed EXACT + ESTIMATED sessions as MIXED', () => {
    const receipt = aggregateSessionReceipt(
      [
        makeEvent({ dedupeKey: '1', accuracy: 'EXACT' }),
        makeEvent({ dedupeKey: '2', accuracy: 'ESTIMATED' }),
      ],
      {
        host: 'generic',
        themeId: 'default',
        projectName: 'mixed',
        sessionId: 's-mix',
      }
    );
    expect(receipt.accuracy).toBe('MIXED');
    expect(receipt.warnings.some((w) => w.includes('Mixed accuracy'))).toBe(true);
  });

  it('handles empty event list gracefully with warning', () => {
    const receipt = aggregateSessionReceipt([], {
      host: 'claude-code',
      themeId: 'claude-code',
      projectName: 'empty',
      sessionId: 's-empty',
    });
    expect(receipt.totals.totalTokens).toBe(0);
    expect(receipt.totals.grandTotalPico).toBe(0n);
    expect(receipt.warnings.some((w) => w.includes('No model usage events'))).toBe(true);
  });

  it('resolves today, yesterday, week (monday/sunday), month, last N days, and explicit range', () => {
    const now = new Date('2026-12-07T10:00:00Z'); // Monday Dec 7, 2026
    expect(resolveAuditWindow('today', now, 'UTC')).toEqual({
      label: 'Today (2026-12-07)',
      startDateLocal: '2026-12-07',
      endDateLocal: '2026-12-07',
    });
    expect(resolveAuditWindow('yesterday', now, 'UTC')).toEqual({
      label: 'Yesterday (2026-12-06)',
      startDateLocal: '2026-12-06',
      endDateLocal: '2026-12-06',
    });
    expect(resolveAuditWindow('week', now, 'UTC', 'monday').startDateLocal).toBe('2026-12-07');
    expect(resolveAuditWindow('week', now, 'UTC', 'sunday').startDateLocal).toBe('2026-12-06');
    expect(resolveAuditWindow('month', now, 'UTC')).toEqual({
      label: 'This Month (2026-12-01..2026-12-07)',
      startDateLocal: '2026-12-01',
      endDateLocal: '2026-12-07',
    });
    expect(resolveAuditWindow('last 7 days', now, 'UTC')).toEqual({
      label: 'Last 7 Days (2026-12-01..2026-12-07)',
      startDateLocal: '2026-12-01',
      endDateLocal: '2026-12-07',
    });
    expect(resolveAuditWindow('2026-12-01..2026-12-07', now, 'UTC')).toEqual({
      label: '2026-12-01..2026-12-07',
      startDateLocal: '2026-12-01',
      endDateLocal: '2026-12-07',
    });
    expect(resolveAuditWindow('all', now, 'UTC')).toEqual({
      label: 'All Time (through 2026-12-07)',
      startDateLocal: '1970-01-01',
      endDateLocal: '2026-12-07',
    });
  });

  it('handles DST transitions and month/year rollovers cleanly in local timezone', () => {
    // 2026-03-08 is US Spring Forward (America/New_York switches UTC-5 -> UTC-4 at 02:00 local)
    const dstSpring = new Date('2026-03-08T08:00:00Z'); // 04:00 EDT
    expect(formatLocalDate(dstSpring, 'America/New_York')).toBe('2026-03-08');
    const winSpring = resolveAuditWindow('last 3 days', dstSpring, 'America/New_York');
    expect(winSpring.startDateLocal).toBe('2026-03-06');
    expect(winSpring.endDateLocal).toBe('2026-03-08');

    // Year rollover: 2026-01-01 02:00 UTC is still 2025-12-31 21:00 EST in New York!
    const newYearUtc = new Date('2026-01-01T02:00:00Z');
    expect(formatLocalDate(newYearUtc, 'America/New_York')).toBe('2025-12-31');
    const winNy = resolveAuditWindow('week', newYearUtc, 'America/New_York', 'monday');
    expect(winNy.startDateLocal).toBe('2025-12-29');
    expect(winNy.endDateLocal).toBe('2025-12-31');

    // Non-leap Feb rollover: 2026-03-01 yesterday -> 2026-02-28
    const marFirst = new Date('2026-03-01T12:00:00Z');
    expect(resolveAuditWindow('yesterday', marFirst, 'UTC').startDateLocal).toBe('2026-02-28');
  });

  it('rejects invalid date ranges and non-existent calendar dates', () => {
    const now = new Date('2026-12-07T12:00:00Z');
    expect(() => resolveAuditWindow('2026-12-10..2026-12-01', now, 'UTC')).toThrow();
    expect(() => resolveAuditWindow('2026-02-30..2026-03-01', now, 'UTC')).toThrow();
    expect(() => resolveAuditWindow('next century', now, 'UTC')).toThrow();
  });

  it('produces consolidated audit breakdowns byDay, byProject, and byModel', () => {
    const audit = aggregateAuditReport(
      [
        makeEvent({
          dedupeKey: 'e1',
          host: 'claude-code',
          projectName: 'web-app',
          sessionId: 's1',
          timestamp: '2026-12-05T19:00:00Z', // 2026-12-06 in Asia/Kolkata (+05:30)!
          model: 'claude-sonnet-4',
          inputTokens: 100_000,
          outputTokens: 10_000,
        }),
        makeEvent({
          dedupeKey: 'e2',
          host: 'codex-cli',
          projectName: 'cli-tool',
          sessionId: 's2',
          timestamp: '2026-12-07T10:00:00Z', // 2026-12-07 in Asia/Kolkata
          model: 'gpt-5',
          inputTokens: 200_000,
          outputTokens: 20_000,
        }),
      ],
      {
        host: 'all',
        themeId: 'default',
        windowExpr: '2026-12-06..2026-12-07',
        timezone: 'Asia/Kolkata',
        now: new Date('2026-12-07T12:00:00Z'),
      }
    );

    expect(audit.byDay.map((d) => d.dateLocal)).toEqual(['2026-12-06', '2026-12-07']);
    expect(audit.byProject).toHaveLength(2);
    expect(audit.byModel).toHaveLength(2);
    expect(audit.totals.calls).toBe(2);
  });

  it('merges canonical model variants, ignores zero-token <synthetic>, and evaluates budgets', () => {
    const merged = aggregateAuditReport(
      [
        makeEvent({
          dedupeKey: 'm1',
          model: 'claude-sonnet-4-20250514',
          timestamp: '2026-12-07T10:00:00Z',
          inputTokens: 1_000_000,
          outputTokens: 0,
        }),
        makeEvent({
          dedupeKey: 'm2',
          model: 'claude-sonnet-4',
          timestamp: '2026-12-07T11:00:00Z',
          inputTokens: 0,
          outputTokens: 1_000_000,
        }),
        makeEvent({
          dedupeKey: 'syn1',
          model: '<synthetic>',
          timestamp: '2026-12-07T11:05:00Z',
          inputTokens: 0,
          outputTokens: 0,
        }),
      ],
      {
        host: 'claude-code',
        themeId: 'claude-code',
        windowExpr: 'today',
        timezone: 'UTC',
        now: new Date('2026-12-07T12:00:00Z'),
        budget: { dailyUsd: '10.00' },
      }
    );

    expect(merged.byModel).toHaveLength(1);
    expect(merged.byModel[0]!.calls).toBe(2);
    expect(merged.unknownModels).toHaveLength(0);
    expect(merged.budget?.period).toBe('daily');
    expect(merged.budget?.exceeded).toBe(true);
    expect(merged.warnings.some((w) => w.includes('Budget alert'))).toBe(true);
  });
});
