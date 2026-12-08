import type { HostId, UsageEvent } from '../core/types.js';
import type { AdapterContext, SessionDescriptor, TranscriptAdapter } from './interface.js';
export declare const ALL_ADAPTERS: readonly TranscriptAdapter[];
export declare function getAdapter(host: HostId): TranscriptAdapter;
export declare function discoverAllSessions(hostFilter?: HostId | 'all', ctx?: AdapterContext, opts?: {
    minModifiedAt?: Date;
}): Promise<SessionDescriptor[]>;
export declare function collectEventsForSessions(sessions: SessionDescriptor[]): Promise<UsageEvent[]>;
//# sourceMappingURL=registry.d.ts.map