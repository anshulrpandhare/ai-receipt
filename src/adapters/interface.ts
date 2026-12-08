import { createReadStream, existsSync, statSync } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import type { HostId, UsageEvent } from '../core/types.js';

export interface SessionDescriptor {
  host: HostId;
  sessionId: string;
  projectName: string;
  filePath: string;
  modifiedAt: Date;
  sizeBytes: number;
}

export interface AdapterContext {
  homeDir?: string;
  cwd?: string;
  env?: Record<string, string | undefined>;
}

export interface TranscriptAdapter {
  readonly id: HostId;
  readonly displayName: string;
  readonly verifiedStatus: 'verified' | 'partial' | 'generic';
  getSearchRoots(ctx?: AdapterContext): string[];
  discoverSessions(ctx?: AdapterContext): Promise<SessionDescriptor[]>;
  parseFile(
    filePath: string,
    meta?: Partial<Pick<SessionDescriptor, 'sessionId' | 'projectName'>>
  ): AsyncIterable<UsageEvent>;
}

export function resolveHome(ctx?: AdapterContext): string {
  return ctx?.homeDir ?? homedir();
}

/**
 * Streams a file line-by-line without loading the entire file into memory.
 * Safe for multi-hundred-MB JSONL transcripts.
 */
export async function* streamLines(filePath: string): AsyncIterable<string> {
  if (!existsSync(filePath)) return;
  const stream = createReadStream(filePath, { encoding: 'utf8', highWaterMark: 256 * 1024 });
  const rl = createInterface({ input: stream, crlfDelay: Infinity });
  try {
    for await (const line of rl) {
      if (line.trim().length > 0) {
        yield line;
      }
    }
  } finally {
    rl.close();
    stream.destroy();
  }
}

export async function walkFiles(
  rootDir: string,
  predicate: (fullPath: string, name: string) => boolean,
  maxDepth = 6
): Promise<Array<{ path: string; mtime: Date; size: number }>> {
  const results: Array<{ path: string; mtime: Date; size: number }> = [];
  if (!existsSync(rootDir)) return results;

  const visit = async (dir: string, depth: number): Promise<void> => {
    if (depth > maxDepth) return;
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        await visit(full, depth + 1);
      } else if (entry.isFile() && predicate(full, entry.name)) {
        try {
          const st = statSync(full);
          results.push({ path: full, mtime: st.mtime, size: st.size });
        } catch {
          // Ignore unreadable/vanished files
        }
      }
    }
  };

  await visit(rootDir, 0);
  results.sort((a, b) => b.mtime.getTime() - a.mtime.getTime());
  return results;
}

export function safeJsonParse(line: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(line);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

export function asNum(val: unknown): number {
  return typeof val === 'number' && Number.isFinite(val) && val >= 0 ? Math.trunc(val) : 0;
}

export function asStr(val: unknown): string {
  return typeof val === 'string' ? val : '';
}
