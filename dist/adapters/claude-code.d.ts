import type { UsageEvent } from '../core/types.js';
import { type AdapterContext, type SessionDescriptor, type TranscriptAdapter } from './interface.js';
export declare class ClaudeCodeAdapter implements TranscriptAdapter {
    readonly id: "claude-code";
    readonly displayName = "Claude Code";
    readonly verifiedStatus: "verified";
    getSearchRoots(ctx?: AdapterContext): string[];
    discoverSessions(ctx?: AdapterContext): Promise<SessionDescriptor[]>;
    parseFile(filePath: string, meta?: Partial<Pick<SessionDescriptor, 'sessionId' | 'projectName'>>): AsyncIterable<UsageEvent>;
}
//# sourceMappingURL=claude-code.d.ts.map