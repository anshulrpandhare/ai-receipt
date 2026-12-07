import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import * as zlib from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { AiderAdapter } from '../src/adapters/aider.js';
import { AntigravityAdapter } from '../src/adapters/antigravity.js';
import { ClaudeCodeAdapter } from '../src/adapters/claude-code.js';
import { ClineAdapter } from '../src/adapters/cline.js';
import { CodexCliAdapter } from '../src/adapters/codex-cli.js';
import { ContinueAdapter } from '../src/adapters/continue.js';
import { DeepSeekHarnessAdapter } from '../src/adapters/deepseek-harness.js';
import { GeminiCliAdapter } from '../src/adapters/gemini-cli.js';
import { GenericAdapter } from '../src/adapters/generic.js';
import { OpenCodeAdapter } from '../src/adapters/opencode.js';
import { discoverAllSessions } from '../src/adapters/registry.js';
import { deduplicateEvents } from '../src/core/dedupe.js';

const FIXTURES_DIR = resolve('fixtures');

describe('Transcript Adapters & Streaming Performance', () => {
  it('parses Claude Code JSONL with streaming deduplication, subagent sidechain, and malformed lines', async () => {
    const adapter = new ClaudeCodeAdapter();
    const raw = [];
    for await (const ev of adapter.parseFile(join(FIXTURES_DIR, 'claude-code-session.jsonl'))) {
      raw.push(ev);
    }
    const deduped = deduplicateEvents(raw);
    expect(deduped).toHaveLength(3);
    const req1 = deduped.find((e) => e.dedupeKey.endsWith('req_001'));
    expect(req1?.outputTokens).toBe(420); // final streaming chunk won
    const sidechain = deduped.find((e) => e.isSubagent);
    expect(sidechain?.model).toBe('claude-haiku-4-5');
    expect(sidechain?.subagentTokens).toBe(800 + 250 + 1500);
  });

  it('parses Gemini CLI JSON sessions including thoughts and tool tokens', async () => {
    const adapter = new GeminiCliAdapter();
    const events = [];
    for await (const ev of adapter.parseFile(join(FIXTURES_DIR, 'gemini-cli-session.json'))) {
      events.push(ev);
    }
    expect(events).toHaveLength(2);
    expect(events[0]!.reasoningTokens).toBe(340);
    expect(events[0]!.toolTokens).toBe(120);
    expect(events[0]!.reasoningIncludedInOutput).toBe(false);
  });

  it('parses Codex CLI rollout JSONL and skips duplicate cumulative snapshots', async () => {
    const adapter = new CodexCliAdapter();
    const events = [];
    for await (const ev of adapter.parseFile(join(FIXTURES_DIR, 'codex-cli-rollout.jsonl'))) {
      events.push(ev);
    }
    expect(events).toHaveLength(2);
    expect(events[0]!.model).toBe('o4-mini');
    expect(events[0]!.projectName).toBe('synthetic-billing-app');
    // input 3500 - cached 1500 = 2000 non-cached input
    expect(events[0]!.inputTokens).toBe(2000);
    expect(events[0]!.cachedReadTokens).toBe(1500);
    expect(events[1]!.model).toBe('gpt-5');
  });

  it('parses Antigravity transcript.jsonl and deduplicates identical step_index entries', async () => {
    const adapter = new AntigravityAdapter();
    const raw = [];
    for await (const ev of adapter.parseFile(join(FIXTURES_DIR, 'antigravity-transcript.jsonl'))) {
      raw.push(ev);
    }
    const deduped = deduplicateEvents(raw);
    expect(deduped).toHaveLength(2);
    expect(deduped[0]!.model).toBe('gemini-2.5-pro');
    expect(deduped[1]!.model).toBe('gemini-experimental-unpriced');
  });

  it('parses OpenCode exported JSON and storage trees', async () => {
    const adapter = new OpenCodeAdapter();
    const events = [];
    for await (const ev of adapter.parseFile(join(FIXTURES_DIR, 'opencode-session.json'))) {
      events.push(ev);
    }
    expect(events).toHaveLength(1);
    expect(events[0]!.cachedWriteTokens).toBe(500);
    expect(events[0]!.reasoningTokens).toBe(150);
  });

  it('parses Generic Markdown exports as ESTIMATED without storing chat text', async () => {
    const adapter = new GenericAdapter();
    const events = [];
    for await (const ev of adapter.parseFile(join(FIXTURES_DIR, 'generic-chat.md'))) {
      events.push(ev);
    }
    expect(events).toHaveLength(1);
    expect(events[0]!.accuracy).toBe('ESTIMATED');
    expect(events[0]!.model).toBe('gpt-4o');
    expect(events[0]!.inputTokens).toBeGreaterThan(5);
    expect(events[0]!.outputTokens).toBeGreaterThan(10);
    expect(JSON.stringify(events[0])).not.toContain('deployment checklist');
  });

  it('handles empty transcripts cleanly', async () => {
    const adapter = new ClaudeCodeAdapter();
    const events = [];
    for await (const ev of adapter.parseFile(join(FIXTURES_DIR, 'empty-session.jsonl'))) {
      events.push(ev);
    }
    expect(events).toHaveLength(0);
  });

  it('parses DeepSeek Harness JSONL and Zstd-compressed session.v4.jsonl.zstd logs', async () => {
    const adapter = new DeepSeekHarnessAdapter();
    const plainEvents = [];
    for await (const ev of adapter.parseFile(
      join(FIXTURES_DIR, 'deepseek-harness-session.jsonl')
    )) {
      plainEvents.push(ev);
    }
    expect(plainEvents).toHaveLength(2);
    expect(plainEvents[0]!.model).toBe('deepseek-v4-pro');
    expect(plainEvents[0]!.cachedReadTokens).toBe(4000);
    expect(plainEvents[1]!.model).toBe('nvidia/nemotron-3-ultra-550b-a55b');

    if (typeof zlib.zstdCompressSync === 'function') {
      const sandbox = mkdtempSync(join(tmpdir(), 'receipt-dsh-'));
      try {
        const sessDir = join(
          sandbox,
          '.dsh',
          'sessions',
          '--C-Users-demo-Desktop-dsh-trial--',
          'session-abc-123'
        );
        mkdirSync(sessDir, { recursive: true });
        const compressed = zlib.zstdCompressSync(
          readFileSync(join(FIXTURES_DIR, 'deepseek-harness-session.jsonl'))
        );
        const zstdPath = join(sessDir, 'session.v4.jsonl.zstd');
        writeFileSync(zstdPath, compressed);

        const discovered = await adapter.discoverSessions({ homeDir: sandbox });
        expect(discovered).toHaveLength(1);
        expect(discovered[0]!.projectName).toBe('dsh-trial');
        expect(discovered[0]!.sessionId).toBe('abc-123');

        const zEvents = [];
        for await (const ev of adapter.parseFile(zstdPath)) {
          zEvents.push(ev);
        }
        expect(zEvents).toHaveLength(2);
      } finally {
        rmSync(sandbox, { recursive: true, force: true });
      }
    }
  });

  it('parses Cline/Roo Code, Continue, and Aider sessions', async () => {
    const cline = new ClineAdapter();
    const clineEvents = [];
    for await (const ev of cline.parseFile(join(FIXTURES_DIR, 'cline-ui-messages.json'))) {
      clineEvents.push(ev);
    }
    expect(clineEvents).toHaveLength(2);
    expect(clineEvents[0]!.model).toBe('claude-sonnet-4');
    expect(clineEvents[0]!.cachedReadTokens).toBe(8000);

    const cont = new ContinueAdapter();
    const contEvents = [];
    for await (const ev of cont.parseFile(join(FIXTURES_DIR, 'continue-session.json'))) {
      contEvents.push(ev);
    }
    expect(contEvents).toHaveLength(1);
    expect(contEvents[0]!.accuracy).toBe('ESTIMATED');
    expect(contEvents[0]!.model).toBe('gpt-4o');

    const sandbox = mkdtempSync(join(tmpdir(), 'receipt-aider-'));
    try {
      const aiderPath = join(sandbox, '.aider.chat.history.md');
      writeFileSync(aiderPath, readFileSync(join(FIXTURES_DIR, 'generic-chat.md'), 'utf8'));
      const aider = new AiderAdapter();
      const found = await aider.discoverSessions({ cwd: sandbox });
      expect(found).toHaveLength(1);
      const aEvents = [];
      for await (const ev of aider.parseFile(aiderPath)) {
        aEvents.push(ev);
      }
      expect(aEvents).toHaveLength(1);
      expect(aEvents[0]!.host).toBe('aider');
    } finally {
      rmSync(sandbox, { recursive: true, force: true });
    }
  });

  it('discovers sessions across sandboxed host directories', async () => {
    const sandbox = mkdtempSync(join(tmpdir(), 'receipt-discover-'));
    try {
      mkdirSync(join(sandbox, '.claude', 'projects', '-tmp-demo'), { recursive: true });
      writeFileSync(join(sandbox, '.claude', 'projects', '-tmp-demo', 's1.jsonl'), '{}');

      mkdirSync(join(sandbox, '.gemini', 'tmp', 'abc123', 'chats'), { recursive: true });
      writeFileSync(join(sandbox, '.gemini', 'tmp', 'abc123', 'chats', 'c1.json'), '[]');

      mkdirSync(join(sandbox, '.codex', 'sessions', '2026', '12', '07'), { recursive: true });
      writeFileSync(
        join(sandbox, '.codex', 'sessions', '2026', '12', '07', 'rollout-2026-12-07-x.jsonl'),
        '{}'
      );

      mkdirSync(
        join(sandbox, '.gemini', 'antigravity', 'brain', 'conv-1', '.system_generated', 'logs'),
        {
          recursive: true,
        }
      );
      writeFileSync(
        join(
          sandbox,
          '.gemini',
          'antigravity',
          'brain',
          'conv-1',
          '.system_generated',
          'logs',
          'transcript.jsonl'
        ),
        '{}'
      );

      const found = await discoverAllSessions('all', { homeDir: sandbox });
      const hosts = new Set(found.map((s) => s.host));
      expect(hosts.has('claude-code')).toBe(true);
      expect(hosts.has('gemini-cli')).toBe(true);
      expect(hosts.has('codex-cli')).toBe(true);
      expect(hosts.has('antigravity')).toBe(true);
    } finally {
      rmSync(sandbox, { recursive: true, force: true });
    }
  });

  it('streams a large 40,000-line JSONL file efficiently without excessive memory', async () => {
    const sandbox = mkdtempSync(join(tmpdir(), 'receipt-stream-'));
    try {
      const largeFile = join(sandbox, 'large-session.jsonl');
      const chunkLines: string[] = [];
      for (let i = 0; i < 40_000; i++) {
        chunkLines.push(
          JSON.stringify({
            type: 'assistant',
            requestId: `req_${i}`,
            timestamp: '2026-12-07T00:00:00Z',
            message: {
              id: `msg_${i}`,
              model: 'claude-haiku-4-5',
              usage: { input_tokens: 100, output_tokens: 20 },
            },
          })
        );
      }
      writeFileSync(largeFile, chunkLines.join('\n') + '\n', 'utf8');

      const adapter = new ClaudeCodeAdapter();
      let count = 0;
      const startMs = Date.now();
      for await (const ev of adapter.parseFile(largeFile)) {
        count += ev.calls;
      }
      const elapsedMs = Date.now() - startMs;
      expect(count).toBe(40_000);
      expect(elapsedMs).toBeLessThan(10_000);
    } finally {
      rmSync(sandbox, { recursive: true, force: true });
    }
  });
});
