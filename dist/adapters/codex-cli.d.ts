import type { UsageEvent } from '../core/types.js';
import { type AdapterContext, type SessionDescriptor, type TranscriptAdapter } from './interface.js';
export declare class CodexCliAdapter implements TranscriptAdapter {
    readonly id: "codex-cli";
    readonly displayName = "Codex CLI";
    readonly verifiedStatus: "verified";
    getSearchRoots(ctx?: AdapterContext): string[];
    discoverSessions(ctx?: AdapterContext): Promise<SessionDescriptor[]>;
    parseFile(filePath: string, meta?: Partial<Pick<SessionDescriptor, 'sessionId' | 'projectName'>>): AsyncIterable<UsageEvent>;
}
//# sourceMappingURL=codex-cli.d.ts.map