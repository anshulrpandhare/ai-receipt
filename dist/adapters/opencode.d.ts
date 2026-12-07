import type { UsageEvent } from '../core/types.js';
import { type AdapterContext, type SessionDescriptor, type TranscriptAdapter } from './interface.js';
export declare class OpenCodeAdapter implements TranscriptAdapter {
    readonly id: "opencode";
    readonly displayName = "OpenCode";
    readonly verifiedStatus: "partial";
    getSearchRoots(ctx?: AdapterContext): string[];
    discoverSessions(ctx?: AdapterContext): Promise<SessionDescriptor[]>;
    parseFile(filePath: string, meta?: Partial<Pick<SessionDescriptor, 'sessionId' | 'projectName'>>): AsyncIterable<UsageEvent>;
}
//# sourceMappingURL=opencode.d.ts.map