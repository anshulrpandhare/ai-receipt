import { describe, expect, it } from 'vitest';
import { aggregateAuditReport, aggregateSessionReceipt } from '../src/core/aggregate.js';
import { renderCsvReceipt } from '../src/core/render/csv.js';
import { renderHtmlReceipt } from '../src/core/render/html.js';
import { renderJsonReceipt } from '../src/core/render/json.js';
import { renderMarkdownReceipt } from '../src/core/render/markdown.js';
import { renderPdfReceipt } from '../src/core/render/pdf.js';
import { renderPngReceipt } from '../src/core/render/png.js';
import { renderSvgReceipt } from '../src/core/render/svg.js';
import { renderTerminalReceipt } from '../src/core/render/terminal.js';
import { listAvailableThemes, loadTheme } from '../src/core/themes.js';
import type { UsageEvent } from '../src/core/types.js';

const SAMPLE_EVENTS: UsageEvent[] = [
  {
    dedupeKey: 'e1',
    host: 'claude-code',
    sessionId: 'golden-sess-01',
    projectName: 'sample-project',
    timestamp: '2026-12-07T09:00:00Z',
    model: 'claude-sonnet-4',
    calls: 3,
    inputTokens: 12500,
    outputTokens: 2400,
    cachedReadTokens: 8000,
    cachedWriteTokens: 0,
    reasoningTokens: 0,
    reasoningIncludedInOutput: true,
    subagentTokens: 0,
    toolTokens: 0,
    accuracy: 'EXACT',
  },
  {
    dedupeKey: 'e2',
    host: 'claude-code',
    sessionId: 'golden-sess-01',
    projectName: 'sample-project',
    timestamp: '2026-12-07T09:05:00Z',
    model: 'claude-haiku-4-5',
    calls: 1,
    inputTokens: 4000,
    outputTokens: 600,
    cachedReadTokens: 0,
    cachedWriteTokens: 0,
    reasoningTokens: 0,
    reasoningIncludedInOutput: true,
    subagentTokens: 4600,
    toolTokens: 0,
    accuracy: 'EXACT',
    isSubagent: true,
  },
];

describe('Receipt Renderers & Golden Snapshots', () => {
  const receipt = aggregateSessionReceipt(SAMPLE_EVENTS, {
    host: 'claude-code',
    themeId: 'claude-code',
    projectName: 'sample-project',
    sessionId: 'golden-sess-01',
    timezone: 'UTC',
    generatedAt: new Date('2026-12-07T10:00:00Z'),
    receiptNumber: 'RCPT-20261207-GOLD01',
  });

  const audit = aggregateAuditReport(SAMPLE_EVENTS, {
    host: 'all',
    themeId: 'default',
    windowExpr: 'week',
    timezone: 'UTC',
    now: new Date('2026-12-07T10:00:00Z'),
    receiptNumber: 'RCPT-20261207-AUDIT1',
  });

  it('matches golden snapshot for terminal receipt', () => {
    const out = renderTerminalReceipt(receipt, { color: false });
    expect(out).toMatchSnapshot();
    expect(out).toContain('CLAUDE CODE // RECEIPT');
    expect(out).toContain('RCPT-20261207-GOLD01');
    expect(out).toContain('ESTIMATE FOR PERSONAL BOOKKEEPING ONLY');
    expect(out).toContain('SHA256:');
  });

  it('matches golden snapshot for terminal audit report', () => {
    const out = renderTerminalReceipt(audit, { color: false });
    expect(out).toMatchSnapshot();
    expect(out).toContain('BY DAY');
    expect(out).toContain('BY PROJECT');
  });

  it('matches golden snapshot for SVG receipt without external links', () => {
    const svg = renderSvgReceipt(receipt, { mode: 'light' });
    expect(svg).toMatchSnapshot();
    expect(svg).toContain('<svg');
    expect(svg).toContain('<polygon');
    const withoutXmlns = svg.replaceAll('http://www.w3.org/2000/svg', '');
    expect(withoutXmlns).not.toMatch(/https?:\/\//);
  });

  it('renders self-contained HTML with light/dark support and zero external requests', () => {
    const html = renderHtmlReceipt(receipt);
    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('prefers-color-scheme: dark');
    expect(html).toContain('data-theme="dark"');
    expect(html).toContain('@media print');
    expect(html).toContain('RCPT-20261207-GOLD01');
    // Verify no remote asset URLs in HTML (excluding standard SVG xmlns URI)
    const withoutXmlns = html.replaceAll('http://www.w3.org/2000/svg', '');
    expect(withoutXmlns).not.toMatch(/https?:\/\//);
  });

  it('matches golden snapshot for JSON receipt', () => {
    const json = renderJsonReceipt(receipt);
    expect(json).toMatchSnapshot();
    const parsed = JSON.parse(json) as Record<string, unknown>;
    expect(parsed['receiptNumber']).toBe('RCPT-20261207-GOLD01');
  });

  it('renders valid PNG and PDF buffers offline', async () => {
    const png = renderPngReceipt(receipt);
    expect(png.subarray(0, 8)).toEqual(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    );
    expect(png.length).toBeGreaterThan(2000);

    const pdf = await renderPdfReceipt(receipt);
    expect(pdf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect(pdf.length).toBeGreaterThan(1000);

    const auditPdf = await renderPdfReceipt(audit);
    expect(auditPdf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  });

  it('renders audit reports across HTML, SVG, JSON, and PNG, plus unknown-model warnings and dark mode', async () => {
    const unknownAudit = aggregateAuditReport(
      [
        ...SAMPLE_EVENTS,
        {
          dedupeKey: 'u1',
          host: 'antigravity',
          sessionId: 'unk-1',
          projectName: 'alpha',
          timestamp: '2026-12-07T11:00:00Z',
          model: 'unpriced-model-x',
          calls: 1,
          inputTokens: 1000,
          outputTokens: 200,
          cachedReadTokens: 100,
          cachedWriteTokens: 50,
          reasoningTokens: 40,
          subagentTokens: 0,
          toolTokens: 30,
          accuracy: 'ESTIMATED',
        },
      ],
      {
        host: 'all',
        themeId: 'default',
        windowExpr: 'week',
        timezone: 'UTC',
        now: new Date('2026-12-07T12:00:00Z'),
        receiptNumber: 'RCPT-20261207-AUDX',
      }
    );

    const htmlAudit = renderHtmlReceipt(unknownAudit, { initialMode: 'dark' });
    expect(htmlAudit).toContain('data-theme="dark"');
    expect(htmlAudit).toContain('BY DAY');
    expect(htmlAudit).toContain('BY PROJECT');
    expect(htmlAudit).toContain('PRICE UNKNOWN');
    expect(htmlAudit).toContain('role="alert"');

    const svgAuditDark = renderSvgReceipt(unknownAudit, { mode: 'dark' });
    expect(svgAuditDark).toContain('BY DAY');
    expect(svgAuditDark).toContain('BY PROJECT');
    expect(svgAuditDark).toContain('PRICE UNKNOWN');

    const jsonAudit = JSON.parse(renderJsonReceipt(unknownAudit)) as Record<string, unknown>;
    expect(jsonAudit['kind']).toBe('audit');
    expect(Array.isArray(jsonAudit['byDay'])).toBe(true);
    expect(Array.isArray(jsonAudit['byProject'])).toBe(true);

    const pdfAudit = await renderPdfReceipt(unknownAudit);
    expect(pdfAudit.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  });

  it('loads all bundled host themes and falls back to default', () => {
    const themes = listAvailableThemes();
    expect(themes).toEqual(
      expect.arrayContaining([
        'aider',
        'antigravity',
        'claude-code',
        'cline',
        'codex-cli',
        'continue',
        'deepseek-harness',
        'default',
        'gemini-cli',
        'opencode',
      ])
    );
    expect(loadTheme('non-existent-host').id).toBe('default');
  });

  it('renders CSV, Markdown, and optional budget indicators cleanly', () => {
    const budgetedAudit = aggregateAuditReport(SAMPLE_EVENTS, {
      host: 'all',
      themeId: 'default',
      windowExpr: 'week',
      timezone: 'UTC',
      now: new Date('2026-12-07T10:00:00Z'),
      receiptNumber: 'RCPT-20261207-BUDG1',
      budget: { weeklyUsd: '1.00' },
    });

    const csv = renderCsvReceipt(budgetedAudit);
    expect(csv).toContain('receipt_number,kind,host,scope,model');
    expect(csv).toContain('rate_in_per_1m,rate_out_per_1m');
    expect(csv).toContain('RCPT-20261207-BUDG1');
    expect(csv).toContain('TOTAL,Grand Total');

    const md = renderMarkdownReceipt(budgetedAudit);
    expect(md).toContain(
      '| Model | Calls | Input | Output | Cached | Tokens | Cost | Rate (/1M) |'
    );
    expect(md).toContain('Prompt Cache Saved');
    expect(md).toContain('#### By Project');
    expect(md).toContain('Budget (weekly)');

    const term = renderTerminalReceipt(budgetedAudit, { color: false });
    expect(term).toContain('Budget (weekly)');
    expect(term).toContain('rate/1M: in $3 | out $15 | cache $0.30');
    expect(term).not.toContain('cost: in ');
    expect(term.indexOf('rate/1M: in $3')).toBeLessThan(term.indexOf('3 calls |'));
    expect(term).toContain('Cache Saved');

    const html = renderHtmlReceipt(budgetedAudit);
    expect(html).toContain('Budget (weekly)');
    expect(html).toContain('rate/1M: in $3');
    expect(html).not.toContain('cost: in ');
    expect(html.indexOf('rate/1M: in $3')).toBeLessThan(html.indexOf('3 calls &middot;'));
    expect(html).toContain('Cache Saved');
  });
});
