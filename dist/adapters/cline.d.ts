import type { UsageEvent } from '../core/types.js';
import { type AdapterContext, type SessionDescriptor, type TranscriptAdapter } from './interface.js';
export declare class ClineAdapter implements TranscriptAdapter {
    readonly id: "cline";
    readonly displayName = "Cline / Roo Code";
    readonly verifiedStatus: "verified";
    getSearchRoots(ctx?: AdapterContext): string[];
    discoverSessions(ctx?: AdapterContext): Promise<SessionDescriptor[]>;
    parseFile(filePath: string, meta?: Partial<Pick<SessionDescriptor, 'sessionId' | 'projectName'>>): AsyncIterable<UsageEvent>;
}
//# sourceMappingURL=cline.d.ts.map