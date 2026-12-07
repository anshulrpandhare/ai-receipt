import { existsSync, statSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import type { UsageEvent } from '../core/types.js';
import { GenericAdapter } from './generic.js';
import type { AdapterContext, SessionDescriptor, TranscriptAdapter } from './interface.js';

export class AiderAdapter implements TranscriptAdapter {
  public readonly id = 'aider' as const;
  public readonly displayName = 'Aider';
  public readonly verifiedStatus = 'verified' as const;
  private readonly generic = new GenericAdapter();

  public getSearchRoots(ctx?: AdapterContext): string[] {
    const cwd = ctx?.cwd ?? process.cwd();
    return [join(cwd, '.aider.chat.history.md')];
  }

  public async discoverSessions(ctx?: AdapterContext): Promise<SessionDescriptor[]> {
    await Promise.resolve();
    const sessions: SessionDescriptor[] = [];
    for (const candidate of this.getSearchRoots(ctx)) {
      if (!existsSync(candidate)) continue;
      try {
        const st = statSync(candidate);
        sessions.push({
          host: this.id,
          sessionId: 'aider-history',
          projectName: basename(dirname(candidate)),
          filePath: candidate,
          modifiedAt: st.mtime,
          sizeBytes: st.size,
        });
      } catch {
        // Ignore unreadable file
      }
    }
    return sessions;
  }

  public async *parseFile(
    filePath: string,
    meta?: Partial<Pick<SessionDescriptor, 'sessionId' | 'projectName'>>
  ): AsyncIterable<UsageEvent> {
    for await (const ev of this.generic.parseFile(filePath, meta)) {
      yield {
        ...ev,
        host: this.id,
        dedupeKey: ev.dedupeKey.replace(/^generic-md:/, 'aider:'),
      };
    }
  }
}
