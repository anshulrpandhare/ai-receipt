import type { HostId, UsageEvent } from '../core/types.js';
import { AiderAdapter } from './aider.js';
import { AntigravityAdapter } from './antigravity.js';
import { ClaudeCodeAdapter } from './claude-code.js';
import { ClineAdapter } from './cline.js';
import { CodexCliAdapter } from './codex-cli.js';
import { ContinueAdapter } from './continue.js';
import { DeepSeekHarnessAdapter } from './deepseek-harness.js';
import { GeminiCliAdapter } from './gemini-cli.js';
import { GenericAdapter } from './generic.js';
import type { AdapterContext, SessionDescriptor, TranscriptAdapter } from './interface.js';
import { OpenCodeAdapter } from './opencode.js';

export const ALL_ADAPTERS: readonly TranscriptAdapter[] = [
  new ClaudeCodeAdapter(),
  new GeminiCliAdapter(),
  new CodexCliAdapter(),
  new AntigravityAdapter(),
  new DeepSeekHarnessAdapter(),
  new OpenCodeAdapter(),
  new ClineAdapter(),
  new ContinueAdapter(),
  new AiderAdapter(),
  new GenericAdapter(),
];

export function getAdapter(host: HostId): TranscriptAdapter {
  const found = ALL_ADAPTERS.find((a) => a.id === host);
  if (!found) {
    throw new Error(`Unsupported host adapter "${host}".`);
  }
  return found;
}

export async function discoverAllSessions(
  hostFilter?: HostId | 'all',
  ctx?: AdapterContext,
  opts?: { minModifiedAt?: Date }
): Promise<SessionDescriptor[]> {
  const adapters = hostFilter && hostFilter !== 'all' ? [getAdapter(hostFilter)] : ALL_ADAPTERS;
  const perAdapter = await Promise.all(adapters.map((adapter) => adapter.discoverSessions(ctx)));
  const minMs = opts?.minModifiedAt?.getTime();
  const all: SessionDescriptor[] = [];
  for (const list of perAdapter) {
    for (const s of list) {
      if (minMs !== undefined && s.modifiedAt.getTime() < minMs) {
        continue;
      }
      all.push(s);
    }
  }
  all.sort((a, b) => b.modifiedAt.getTime() - a.modifiedAt.getTime());
  return all;
}

export async function collectEventsForSessions(
  sessions: SessionDescriptor[]
): Promise<UsageEvent[]> {
  const CONCURRENCY = 8;
  const chunks: UsageEvent[][] = new Array<UsageEvent[]>(sessions.length);

  for (let start = 0; start < sessions.length; start += CONCURRENCY) {
    const end = Math.min(start + CONCURRENCY, sessions.length);
    await Promise.all(
      sessions.slice(start, end).map(async (sess, offset) => {
        const adapter = getAdapter(sess.host);
        const list: UsageEvent[] = [];
        for await (const ev of adapter.parseFile(sess.filePath, {
          sessionId: sess.sessionId,
          projectName: sess.projectName,
        })) {
          list.push(ev);
        }
        chunks[start + offset] = list;
      })
    );
  }

  return chunks.flat();
}
