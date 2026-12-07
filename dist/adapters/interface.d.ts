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
    parseFile(filePath: string, meta?: Partial<Pick<SessionDescriptor, 'sessionId' | 'projectName'>>): AsyncIterable<UsageEvent>;
}
export declare function resolveHome(ctx?: AdapterContext): string;
/**
 * Streams a file line-by-line without loading the entire file into memory.
 * Safe for multi-hundred-MB JSONL transcripts.
 */
export declare function streamLines(filePath: string): AsyncIterable<string>;
export declare function walkFiles(rootDir: string, predicate: (fullPath: string, name: string) => boolean, maxDepth?: number): Promise<Array<{
    path: string;
    mtime: Date;
    size: number;
}>>;
export declare function safeJsonParse(line: string): Record<string, unknown> | null;
export declare function asNum(val: unknown): number;
export declare function asStr(val: unknown): string;
//# sourceMappingURL=interface.d.ts.map