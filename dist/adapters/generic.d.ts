import type { UsageEvent } from '../core/types.js';
import { type AdapterContext, type SessionDescriptor, type TranscriptAdapter } from './interface.js';
export declare class GenericAdapter implements TranscriptAdapter {
    readonly id: "generic";
    readonly displayName = "Generic (JSON / JSONL / Markdown)";
    readonly verifiedStatus: "generic";
    getSearchRoots(_ctx?: AdapterContext): string[];
    discoverSessions(): Promise<SessionDescriptor[]>;
    parseFile(filePath: string, meta?: Partial<Pick<SessionDescriptor, 'sessionId' | 'projectName'>>): AsyncIterable<UsageEvent>;
    private parseRecord;
    private parseMarkdown;
}
//# sourceMappingURL=generic.d.ts.map