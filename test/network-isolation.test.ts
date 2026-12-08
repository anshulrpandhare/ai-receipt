import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createReceiptMcpServer } from '../src/mcp/server.js';
import { executeInstallPlan } from '../src/installer/installer.js';
import { generateSessionReceipt, renderReceiptFormat } from '../src/service.js';

const FORBIDDEN_MODULES = new Set([
  'http',
  'https',
  'http2',
  'net',
  'tls',
  'dgram',
  'dns',
  'node:http',
  'node:https',
  'node:http2',
  'node:net',
  'node:tls',
  'node:dgram',
  'node:dns',
]);

function listSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...listSourceFiles(full));
    else if (name.endsWith('.ts') || name.endsWith('.js')) out.push(full);
  }
  return out;
}

const ALLOWED_FETCH_FILES = new Set([resolve('src', 'core', 'online-pricing.ts')]);

describe('Zero-Telemetry & Offline Isolation', () => {
  it('bans raw network modules everywhere and isolates fetch() strictly to online-pricing.ts', () => {
    const files = [...listSourceFiles(resolve('src')), ...listSourceFiles(resolve('bin'))];
    for (const file of files) {
      const content = readFileSync(file, 'utf8');
      const importMatches = content.matchAll(
        /(?:import\s+[^'"]*['"]([^'"]+)['"]|require\(\s*['"]([^'"]+)['"]\s*\))/g
      );
      for (const m of importMatches) {
        const mod = m[1] ?? m[2] ?? '';
        expect(FORBIDDEN_MODULES.has(mod), `Forbidden network import "${mod}" in ${file}`).toBe(
          false
        );
      }
      if (!ALLOWED_FETCH_FILES.has(resolve(file))) {
        expect(content, `Unexpected fetch reference in ${file}`).not.toMatch(/\bfetch\s*\(/);
      }
      expect(content, `Unexpected XMLHttpRequest in ${file}`).not.toContain('XMLHttpRequest');
      expect(content, `Unexpected WebSocket in ${file}`).not.toContain('WebSocket');
    }
  });

  it('executes offline parsing, rendering, MCP server creation, and installer dry-run with network APIs disabled', async () => {
    const require = createRequire(import.meta.url);
    const http = require('node:http') as { request: unknown };
    const https = require('node:https') as { request: unknown };
    const net = require('node:net') as { connect: unknown };
    const dns = require('node:dns') as { lookup: unknown };

    const origFetch = globalThis.fetch;
    const origHttpReq = http.request;
    const origHttpsReq = https.request;
    const origNetConnect = net.connect;
    const origDnsLookup = dns.lookup;

    const failNet = (api: string) => () => {
      throw new Error(`NETWORK_ISOLATION_VIOLATION: ${api} was called at runtime!`);
    };

    globalThis.fetch = failNet('globalThis.fetch') as unknown as typeof fetch;
    http.request = failNet('http.request');
    https.request = failNet('https.request');
    net.connect = failNet('net.connect');
    dns.lookup = failNet('dns.lookup');

    const outDir = mkdtempSync(join(tmpdir(), 'receipt-net-iso-'));
    try {
      const receipt = await generateSessionReceipt({
        host: 'claude-code',
        filePath: resolve('fixtures', 'claude-code-session.jsonl'),
        offline: true,
        homeDir: outDir,
      });
      await renderReceiptFormat(receipt, 'terminal');
      await renderReceiptFormat(receipt, 'html', { outPath: join(outDir, 'receipt.html') });
      await renderReceiptFormat(receipt, 'svg', { outPath: join(outDir, 'receipt.svg') });
      await renderReceiptFormat(receipt, 'png', { outPath: join(outDir, 'receipt.png') });
      await renderReceiptFormat(receipt, 'pdf', { outPath: join(outDir, 'receipt.pdf') });
      await renderReceiptFormat(receipt, 'json', { outPath: join(outDir, 'receipt.json') });

      const mcp = createReceiptMcpServer();
      expect(mcp).toBeDefined();

      await executeInstallPlan('install', { dryRun: true, log: () => {} });
    } finally {
      rmSync(outDir, { recursive: true, force: true });
      globalThis.fetch = origFetch;
      http.request = origHttpReq;
      https.request = origHttpsReq;
      net.connect = origNetConnect;
      dns.lookup = origDnsLookup;
    }
  });
});
