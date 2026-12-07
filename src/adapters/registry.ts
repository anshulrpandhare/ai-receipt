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
  ctx?: AdapterContext
): Promise<SessionDescriptor[]> {
  const adapters = hostFilter && hostFilter !== 'all' ? [getAdapter(hostFilter)] : ALL_ADAPTERS;
  const all: SessionDescriptor[] = [];
  for (const adapter of adapters) {
    const found = await adapter.discoverSessions(ctx);
    all.push(...found);
  }
  all.sort((a, b) => b.modifiedAt.getTime() - a.modifiedAt.getTime());
  return all;
}

export async function collectEventsForSessions(
  sessions: SessionDescriptor[]
): Promise<UsageEvent[]> {
  const events: UsageEvent[] = [];
  for (const sess of sessions) {
    const adapter = getAdapter(sess.host);
    for await (const ev of adapter.parseFile(sess.filePath, {
      sessionId: sess.sessionId,
      projectName: sess.projectName,
    })) {
      events.push(ev);
    }
  }
  return events;
}
