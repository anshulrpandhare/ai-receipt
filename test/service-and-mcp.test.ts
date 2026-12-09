import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { runCli } from '../src/cli.js';
import { createReceiptMcpServer } from '../src/mcp/server.js';
import {
  generateAuditReport,
  generateSessionReceipt,
  generateStatusLine,
  getFunctionsGuideText,
  listTrackedProjects,
  parseTokenQuantity,
  renderReceiptFormat,
  runReceiptDoctor,
} from '../src/service.js';

describe('Service, CLI, and MCP Server', () => {
  it('generates session receipt and audit report from sandboxed home', async () => {
    const home = mkdtempSync(join(tmpdir(), 'receipt-svc-'));
    try {
      const claudeDir = join(home, '.claude', 'projects', '-work-my-proj');
      mkdirSync(claudeDir, { recursive: true });
      writeFileSync(
        join(claudeDir, 'sess-abc.jsonl'),
        JSON.stringify({
          type: 'assistant',
          requestId: 'r1',
          timestamp: new Date().toISOString(),
          message: {
            id: 'm1',
            model: 'claude-sonnet-4',
            usage: { input_tokens: 1500, output_tokens: 300 },
          },
        }) + '\n'
      );

      const receipt = await generateSessionReceipt({ homeDir: home });
      expect(receipt.host).toBe('claude-code');
      expect(receipt.totals.totalTokens).toBe(1800);

      const audit = await generateAuditReport({ windowExpr: 'today', homeDir: home });
      expect(audit.totals.totalTokens).toBe(1800);

      const projects = await listTrackedProjects({ host: 'claude-code', homeDir: home });
      expect(projects).toHaveLength(1);
      expect(projects[0]!.projectName).toBe('my-proj');

      const byProject = await generateSessionReceipt({
        host: 'claude-code',
        projectName: 'my-proj',
        homeDir: home,
      });
      expect(byProject.sessionId).toBe('sess-abc');

      expect(getFunctionsGuideText()).toContain('!receipt audit week all');

      const rendered = await renderReceiptFormat(receipt, 'html', { homeDir: home });
      expect(rendered.filePath).toBeDefined();
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  it('runs CLI commands for single fixture, trigger, print, functions, themes, and help', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const printHome = mkdtempSync(join(tmpdir(), 'receipt-print-'));
    try {
      expect(await runCli(['--help'])).toBe(0);
      expect(await runCli(['--version'])).toBe(0);
      expect(await runCli(['themes'])).toBe(0);
      expect(
        await runCli([
          '--host',
          'claude-code',
          '--file',
          resolve('fixtures', 'claude-code-session.jsonl'),
          '--no-color',
        ])
      ).toBe(0);
      expect(
        await runCli([
          'trigger',
          '!receipt',
          '--host',
          'gemini-cli',
          '--file',
          resolve('fixtures', 'gemini-cli-session.json'),
          '--no-color',
        ])
      ).toBe(0);
      expect(
        await runCli([
          'print',
          '--home',
          printHome,
          '--host',
          'claude-code',
          '--file',
          resolve('fixtures', 'claude-code-session.jsonl'),
          '--offline',
          '--no-color',
        ])
      ).toBe(0);
      expect(await runCli(['functions'])).toBe(0);
      expect(await runCli(['statusline', '--home', printHome, '--offline', '--json'])).toBe(0);
      expect(
        await runCli([
          '--home',
          printHome,
          '--host',
          'claude-code',
          '--file',
          resolve('fixtures', 'claude-code-session.jsonl'),
          '--csv',
          '--no-color',
        ])
      ).toBe(0);
      expect(
        await runCli([
          '--home',
          printHome,
          '--host',
          'claude-code',
          '--file',
          resolve('fixtures', 'claude-code-session.jsonl'),
          '--md',
          '--no-color',
        ])
      ).toBe(0);

      const st = await generateStatusLine({ homeDir: printHome, offline: true });
      expect(st.text).toContain('Receipt | Today:');

      const doc = runReceiptDoctor({ homeDir: printHome });
      expect(doc.ok).toBe(true);
      expect(doc.formatted).toContain('RECEIPT DOCTOR');
      expect(await runCli(['doctor', '--home', printHome])).toBe(0);
      expect(await runCli(['doctor', '--home', printHome, '--json'])).toBe(0);

      // New terminal UX commands: models, estimate, config set, shorthand window
      expect(parseTokenQuantity('50k')).toBe(50_000);
      expect(parseTokenQuantity('1.5m')).toBe(1_500_000);
      expect(() => parseTokenQuantity('abc')).toThrow();

      expect(
        await runCli(['models', 'claude', '--home', printHome, '--offline', '--no-color'])
      ).toBe(0);
      expect(await runCli(['models', '--home', printHome, '--offline', '--json'])).toBe(0);
      expect(
        await runCli([
          'estimate',
          'claude',
          '--in',
          '100k',
          '--output',
          '20k',
          '--cache',
          '50k',
          '--home',
          printHome,
          '--offline',
          '--no-color',
        ])
      ).toBe(0);
      expect(
        await runCli([
          'estimate',
          '--in',
          '10k',
          '--out',
          '5k',
          '--home',
          printHome,
          '--offline',
          '--json',
        ])
      ).toBe(0);
      expect(await runCli(['config', 'set', 'budget.dailyUsd', '12.50', '--home', printHome])).toBe(
        0
      );
      expect(await runCli(['today', '--home', printHome, '--offline', '--no-color'])).toBe(0);
    } finally {
      logSpy.mockRestore();
      rmSync(printHome, { recursive: true, force: true });
    }
  });

  it('registers receipt/audit/export visual tools, host lock, and self-contained MCP App resource', async () => {
    type RegisteredTools = Record<
      string,
      {
        _meta?: unknown;
        handler?: (args: Record<string, unknown>) => Promise<{
          content: Array<{ type: string; text?: string; mimeType?: string }>;
          structuredContent?: Record<string, unknown>;
        }>;
      }
    >;
    const getTools = (srv: ReturnType<typeof createReceiptMcpServer>): RegisteredTools =>
      (srv as unknown as { _registeredTools?: RegisteredTools })._registeredTools ?? {};

    const dshServer = createReceiptMcpServer({ defaultHost: 'deepseek-harness' });
    const claudeServer = createReceiptMcpServer({ defaultHost: 'claude-code' });
    expect(dshServer).toBeDefined();
    expect(claudeServer).toBeDefined();

    // Verify receipt/audit/export all carry thermal UI metadata, with billOnly separating plain bills from interactive tabs
    const claudeTools = getTools(claudeServer);
    const dshTools = getTools(dshServer);
    expect(claudeTools['receipt']?._meta).toEqual(
      expect.objectContaining({
        ui: { resourceUri: 'ui://receipt/app.html' },
        'com.google.antigravity/ui': { entrypoints: [{ type: 'aux_pane', title: 'Receipt' }] },
        'openai/ui': { entrypoints: [{ type: 'thread' }] },
      })
    );
    expect(claudeTools['audit']?._meta).toBeDefined();
    expect(claudeTools['export']?._meta).toBeDefined();

    const receiptRes = await claudeTools['receipt']?.handler?.({
      host: 'claude-code',
      filePath: resolve('fixtures', 'claude-code-session.jsonl'),
      offline: true,
    });
    expect(receiptRes?.content[0]?.text).not.toContain('File path:');
    expect(receiptRes?.content[0]?.text).not.toContain('┌');
    expect(receiptRes?.content[0]?.text).not.toContain('MODEL / TOKEN BREAKDOWN');
    expect(receiptRes?.content[0]?.text).toMatch(/^\[Open HTML Receipt\]\(file:\/\/\//);
    expect(receiptRes?.content.some((c) => c.type === 'image')).toBe(false);
    expect(receiptRes?.structuredContent?.['billOnly']).toBe(true);
    expect(receiptRes?.structuredContent?.['themeId']).toBe('claude-code');
    expect(
      (receiptRes?.structuredContent?.['theme'] as { light?: { accent?: string } } | undefined)
        ?.light?.accent
    ).toBe('#9a3412');

    const codexThemeRes = await claudeTools['receipt']?.handler?.({
      host: 'codex-cli',
      filePath: resolve('fixtures', 'codex-cli-rollout.jsonl'),
      offline: true,
    });
    expect(codexThemeRes?.structuredContent?.['themeId']).toBe('codex-cli');
    expect(
      (codexThemeRes?.structuredContent?.['theme'] as { light?: { accent?: string } } | undefined)
        ?.light?.accent
    ).toBe('#047857');

    const dshThemeRes = await dshTools['receipt']?.handler?.({
      host: 'deepseek-harness',
      filePath: resolve('fixtures', 'deepseek-harness-session.jsonl'),
      offline: true,
    });
    expect(dshThemeRes?.structuredContent?.['themeId']).toBe('deepseek-harness');
    expect(dshThemeRes?.content[0]?.text).toMatch(/^File path: .+\.html$/);
    expect(dshThemeRes?.content[0]?.text).not.toContain('┌');
    expect(
      (dshThemeRes?.structuredContent?.['theme'] as { light?: { accent?: string } } | undefined)
        ?.light?.accent
    ).toBe('#3730a3');

    const terminalRes = await claudeTools['receipt']?.handler?.({
      host: 'claude-code',
      filePath: resolve('fixtures', 'claude-code-session.jsonl'),
      format: 'terminal',
      offline: true,
    });
    expect(terminalRes?.content[0]?.text).toContain('CLAUDE CODE // RECEIPT');

    const exportRes = await dshTools['export']?.handler?.({
      window: 'week',
      host: 'all',
      allHosts: true,
      offline: true,
    });
    expect(exportRes?.content[0]?.text).toMatch(/^File path: .+\.html$/);
    expect(exportRes?.content[0]?.text).not.toContain('┌');
    expect(exportRes?.structuredContent?.['billOnly']).toBe(false);

    const uiBundle = resolve('ui', 'receipt-app.html');
    expect(existsSync(uiBundle)).toBe(true);
    const html = readFileSync(uiBundle, 'utf8');
    expect(html).toContain('Receipt Interactive Dashboard');
    expect(html).toContain('zigzag-top');
    expect(html).toContain('billOnly');
    expect(html).toContain('Open HTML Receipt');
    expect(html).toContain('--accent-ink');
    expect(html).not.toMatch(/<(?:script|link|img|iframe)[^>]+(?:src|href)\s*=\s*["']https?:\/\//i);
    expect(html).not.toMatch(/\bfetch\s*\(/);
  });
});
