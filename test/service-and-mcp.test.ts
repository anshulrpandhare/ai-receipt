import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { runCli } from '../src/cli.js';
import { createReceiptMcpServer } from '../src/mcp/server.js';
import {
  generateAuditReport,
  generateSessionReceipt,
  getFunctionsGuideText,
  listTrackedProjects,
  renderReceiptFormat,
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
    } finally {
      logSpy.mockRestore();
      rmSync(printHome, { recursive: true, force: true });
    }
  });

  it('registers receipt and audit tools on MCP server', () => {
    const server = createReceiptMcpServer();
    expect(server).toBeDefined();
  });
});
