import type { UsageEvent } from './types.js';
/**
 * Deduplicates UsageEvents by `dedupeKey` using last-write-wins semantics.
 * Why last-write-wins: Claude Code and streaming JSONL logs frequently emit multiple lines
 * with identical requestId/message.id where the final chunk carries the complete usage counts.
 */
export declare function deduplicateEvents(events: Iterable<UsageEvent>): UsageEvent[];
//# sourceMappingURL=dedupe.d.ts.map