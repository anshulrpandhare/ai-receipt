import { readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import type { UsageEvent } from '../core/types.js';
import {
  asNum,
  asStr,
  resolveHome,
  safeJsonParse,
  streamLines,
  walkFiles,
  type AdapterContext,
  type SessionDescriptor,
  type TranscriptAdapter,
} from './interface.js';

export class GeminiCliAdapter implements TranscriptAdapter {
  public readonly id = 'gemini-cli' as const;
  public readonly displayName = 'Gemini CLI';
  public readonly verifiedStatus = 'verified' as const;

  public getSearchRoots(ctx?: AdapterContext): string[] {
    return [join(resolveHome(ctx), '.gemini', 'tmp')];
  }

  public async discoverSessions(ctx?: AdapterContext): Promise<SessionDescriptor[]> {
    const sessions: SessionDescriptor[] = [];
    for (const root of this.getSearchRoots(ctx)) {
      const files = await walkFiles(
        root,
        (full, name) =>
          (name.endsWith('.json') || name.endsWith('.jsonl')) &&
          (full.includes(`${join('chats', '')}`) || basename(dirname(full)) === 'chats'),
        4
      );
      for (const f of files) {
        const chatsParent = dirname(dirname(f.path));
        const projectHash = basename(chatsParent);
        sessions.push({
          host: this.id,
          sessionId: basename(f.path).replace(/\.(jsonl|json)$/, ''),
          projectName: projectHash ? `gemini-${projectHash.slice(0, 8)}` : 'gemini-cli',
          filePath: f.path,
          modifiedAt: f.mtime,
          sizeBytes: f.size,
        });
      }
    }
    return sessions;
  }

  public async *parseFile(
    filePath: string,
    meta?: Partial<Pick<SessionDescriptor, 'sessionId' | 'projectName'>>
  ): AsyncIterable<UsageEvent> {
    const sessionId = meta?.sessionId ?? basename(filePath).replace(/\.(jsonl|json)$/, '');
    const projectName = meta?.projectName ?? 'gemini-cli';

    if (filePath.endsWith('.json')) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(readFileSync(filePath, 'utf8'));
      } catch {
        return;
      }
      const records = extractGeminiRecords(parsed);
      let idx = 0;
      for (const rec of records) {
        idx++;
        const ev = this.recordToEvent(rec, sessionId, projectName, idx);
        if (ev) yield ev;
      }
      return;
    }

    let lineNo = 0;
    for await (const line of streamLines(filePath)) {
      lineNo++;
      const rec = safeJsonParse(line);
      if (!rec) continue;
      const ev = this.recordToEvent(rec, sessionId, projectName, lineNo);
      if (ev) yield ev;
    }
  }

  private recordToEvent(
    rec: Record<string, unknown>,
    sessionId: string,
    projectName: string,
    seq: number
  ): UsageEvent | null {
    const tokens =
      rec['tokens'] && typeof rec['tokens'] === 'object'
        ? (rec['tokens'] as Record<string, unknown>)
        : null;
    if (!tokens) return null;

    const model = asStr(rec['model']) || 'unknown';
    const inputTokens = asNum(tokens['input']);
    const outputTokens = asNum(tokens['output']);
    const cachedReadTokens = asNum(tokens['cached']);
    const reasoningTokens = asNum(tokens['thoughts']);
    const toolTokens = asNum(tokens['tool']);
    const timestamp = asStr(rec['timestamp']) || new Date(0).toISOString();
    const id = asStr(rec['id']) || `turn-${seq}`;

    return {
      dedupeKey: `gemini-cli:${sessionId}:${id}`,
      host: this.id,
      sessionId,
      projectName,
      timestamp,
      model,
      calls: 1,
      inputTokens,
      outputTokens,
      cachedReadTokens,
      cachedWriteTokens: 0,
      reasoningTokens,
      reasoningIncludedInOutput: false,
      subagentTokens: 0,
      toolTokens,
      accuracy: 'EXACT',
    };
  }
}

function extractGeminiRecords(parsed: unknown): Record<string, unknown>[] {
  if (Array.isArray(parsed)) {
    return parsed.filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) && typeof item === 'object' && !Array.isArray(item)
    );
  }
  if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj['messages'])) {
      return extractGeminiRecords(obj['messages']);
    }
    if (Array.isArray(obj['history'])) {
      return extractGeminiRecords(obj['history']);
    }
  }
  return [];
}
