import type { UsageEvent } from '../core/types.js';
import { type AdapterContext, type SessionDescriptor, type TranscriptAdapter } from './interface.js';
export declare class GeminiCliAdapter implements TranscriptAdapter {
    readonly id: "gemini-cli";
    readonly displayName = "Gemini CLI";
    readonly verifiedStatus: "verified";
    getSearchRoots(ctx?: AdapterContext): string[];
    discoverSessions(ctx?: AdapterContext): Promise<SessionDescriptor[]>;
    parseFile(filePath: string, meta?: Partial<Pick<SessionDescriptor, 'sessionId' | 'projectName'>>): AsyncIterable<UsageEvent>;
    private recordToEvent;
}
//# sourceMappingURL=gemini-cli.d.ts.map