import type { UsageEvent } from '../core/types.js';
import type { AdapterContext, SessionDescriptor, TranscriptAdapter } from './interface.js';
export declare class AiderAdapter implements TranscriptAdapter {
    readonly id: "aider";
    readonly displayName = "Aider";
    readonly verifiedStatus: "verified";
    private readonly generic;
    getSearchRoots(ctx?: AdapterContext): string[];
    discoverSessions(ctx?: AdapterContext): Promise<SessionDescriptor[]>;
    parseFile(filePath: string, meta?: Partial<Pick<SessionDescriptor, 'sessionId' | 'projectName'>>): AsyncIterable<UsageEvent>;
}
//# sourceMappingURL=aider.d.ts.map