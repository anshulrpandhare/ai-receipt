/**
 * Deduplicates UsageEvents by `dedupeKey` using last-write-wins semantics.
 * Why last-write-wins: Claude Code and streaming JSONL logs frequently emit multiple lines
 * with identical requestId/message.id where the final chunk carries the complete usage counts.
 */
export function deduplicateEvents(events) {
    const byKey = new Map();
    for (const event of events) {
        const existing = byKey.get(event.dedupeKey);
        if (!existing) {
            byKey.set(event.dedupeKey, event);
            continue;
        }
        // Prefer the record with higher total token counts (or later timestamp) so final streaming chunk wins.
        const existingTotal = existing.inputTokens +
            existing.outputTokens +
            existing.cachedReadTokens +
            existing.cachedWriteTokens +
            existing.reasoningTokens;
        const candidateTotal = event.inputTokens +
            event.outputTokens +
            event.cachedReadTokens +
            event.cachedWriteTokens +
            event.reasoningTokens;
        if (candidateTotal >= existingTotal) {
            byKey.set(event.dedupeKey, event);
        }
    }
    return Array.from(byKey.values());
}
//# sourceMappingURL=dedupe.js.map