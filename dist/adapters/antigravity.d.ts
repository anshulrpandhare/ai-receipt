import type { UsageEvent } from '../core/types.js';
import { type AdapterContext, type SessionDescriptor, type TranscriptAdapter } from './interface.js';
export declare class AntigravityAdapter implements TranscriptAdapter {
    readonly id: "antigravity";
    readonly displayName = "Antigravity";
    readonly verifiedStatus: "verified";
    getSearchRoots(ctx?: AdapterContext): string[];
    discoverSessions(ctx?: AdapterContext): Promise<SessionDescriptor[]>;
    parseFile(filePath: string, meta?: Partial<Pick<SessionDescriptor, 'sessionId' | 'projectName'>>): AsyncIterable<UsageEvent>;
}
//# sourceMappingURL=antigravity.d.ts.map