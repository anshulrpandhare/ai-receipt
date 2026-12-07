import { basename, dirname, join } from 'node:path';
import { asNum, asStr, resolveHome, safeJsonParse, streamLines, walkFiles, } from './interface.js';
export class AntigravityAdapter {
    id = 'antigravity';
    displayName = 'Antigravity';
    verifiedStatus = 'verified';
    getSearchRoots(ctx) {
        return [join(resolveHome(ctx), '.gemini', 'antigravity', 'brain')];
    }
    async discoverSessions(ctx) {
        const sessions = [];
        for (const root of this.getSearchRoots(ctx)) {
            const files = await walkFiles(root, (_full, name) => name === 'transcript.jsonl', 4);
            for (const f of files) {
                // <root>/<conversation-id>/.system_generated/logs/transcript.jsonl
                const convDir = dirname(dirname(dirname(f.path)));
                const sessionId = basename(convDir);
                sessions.push({
                    host: this.id,
                    sessionId,
                    projectName: `agy-${sessionId.slice(0, 8)}`,
                    filePath: f.path,
                    modifiedAt: f.mtime,
                    sizeBytes: f.size,
                });
            }
        }
        return sessions;
    }
    async *parseFile(filePath, meta) {
        const convId = meta?.sessionId ??
            basename(dirname(dirname(dirname(filePath)))) ??
            basename(filePath, '.jsonl');
        const projectName = meta?.projectName ?? `agy-${convId.slice(0, 8)}`;
        let seq = 0;
        for await (const line of streamLines(filePath)) {
            seq++;
            const obj = safeJsonParse(line);
            if (!obj)
                continue;
            const source = asStr(obj['source']);
            if (source !== 'MODEL')
                continue;
            const model = asStr(obj['model']);
            if (!model)
                continue;
            const inputTokens = asNum(obj['input_tokens']);
            const outputTokens = asNum(obj['output_tokens']);
            const cachedReadTokens = asNum(obj['cache_read_tokens']);
            if (inputTokens === 0 && outputTokens === 0 && cachedReadTokens === 0)
                continue;
            const rawStep = obj['step_index'];
            const stepIndex = typeof rawStep === 'number' || typeof rawStep === 'string'
                ? String(rawStep)
                : `line-${seq}`;
            const timestamp = asStr(obj['created_at']) || new Date(0).toISOString();
            const isSubagent = obj['is_subagent'] === true;
            yield {
                dedupeKey: `antigravity:${convId}:step-${stepIndex}`,
                host: this.id,
                sessionId: convId,
                projectName,
                timestamp,
                model,
                calls: 1,
                inputTokens,
                outputTokens,
                cachedReadTokens,
                cachedWriteTokens: 0,
                reasoningTokens: 0,
                reasoningIncludedInOutput: true,
                subagentTokens: isSubagent ? inputTokens + outputTokens + cachedReadTokens : 0,
                toolTokens: 0,
                accuracy: 'EXACT',
                isSubagent,
            };
        }
    }
}
//# sourceMappingURL=antigravity.js.map