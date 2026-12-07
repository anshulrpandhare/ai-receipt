import { existsSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { estimateTokens } from '../core/tokenizer.js';
import { asNum, asStr, resolveHome, walkFiles, } from './interface.js';
export class ContinueAdapter {
    id = 'continue';
    displayName = 'Continue';
    verifiedStatus = 'verified';
    getSearchRoots(ctx) {
        const customDir = ctx?.env?.['CONTINUE_GLOBAL_DIR'] ?? process.env['CONTINUE_GLOBAL_DIR'];
        const base = customDir && customDir.trim() ? customDir : join(resolveHome(ctx), '.continue');
        return [join(base, 'sessions')];
    }
    async discoverSessions(ctx) {
        const sessions = [];
        for (const root of this.getSearchRoots(ctx)) {
            const files = await walkFiles(root, (_full, name) => name.endsWith('.json') && name !== 'sessions.json', 4);
            for (const f of files) {
                let projectName = 'continue';
                try {
                    const parsed = JSON.parse(readFileSync(f.path, 'utf8'));
                    const ws = asStr(parsed['workspaceDirectory']);
                    if (ws)
                        projectName = basename(ws);
                }
                catch {
                    // Keep default project name
                }
                sessions.push({
                    host: this.id,
                    sessionId: basename(f.path, '.json'),
                    projectName,
                    filePath: f.path,
                    modifiedAt: f.mtime,
                    sizeBytes: f.size,
                });
            }
        }
        return sessions;
    }
    async *parseFile(filePath, meta) {
        if (!existsSync(filePath))
            return;
        await Promise.resolve();
        let parsed;
        try {
            parsed = JSON.parse(readFileSync(filePath, 'utf8'));
        }
        catch {
            return;
        }
        const sessionId = meta?.sessionId ?? (asStr(parsed['sessionId']) || basename(filePath, '.json'));
        const ws = asStr(parsed['workspaceDirectory']);
        const projectName = meta?.projectName ?? (ws ? basename(ws) : 'continue');
        const fallbackModel = asStr(parsed['model']) ||
            asStr(parsed['selectedModel']?.['model']) ||
            'unknown';
        const fallbackTs = asStr(parsed['dateCreated']) || new Date(0).toISOString();
        const history = Array.isArray(parsed['history'])
            ? parsed['history']
            : Array.isArray(parsed['messages'])
                ? parsed['messages']
                : [];
        let pendingUserTokens = 0;
        let seq = 0;
        for (const rawItem of history) {
            seq++;
            if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem))
                continue;
            const entry = rawItem;
            const msg = entry['message'] && typeof entry['message'] === 'object'
                ? entry['message']
                : entry;
            const role = asStr(msg['role']).toLowerCase();
            const usage = entry['usage'] && typeof entry['usage'] === 'object'
                ? entry['usage']
                : msg['usage'] && typeof msg['usage'] === 'object'
                    ? msg['usage']
                    : null;
            const model = asStr(entry['model']) || asStr(msg['model']) || fallbackModel;
            const timestamp = asStr(entry['timestamp']) || asStr(msg['timestamp']) || fallbackTs;
            if (usage) {
                const inputTokens = asNum(usage['promptTokens']) ||
                    asNum(usage['input_tokens']) ||
                    asNum(usage['inputTokens']);
                const outputTokens = asNum(usage['completionTokens']) ||
                    asNum(usage['output_tokens']) ||
                    asNum(usage['outputTokens']);
                yield {
                    dedupeKey: `continue:${sessionId}:turn-${seq}`,
                    host: this.id,
                    sessionId,
                    projectName,
                    timestamp,
                    model,
                    calls: 1,
                    inputTokens,
                    outputTokens,
                    cachedReadTokens: asNum(usage['cachedTokens']) || asNum(usage['cache_read_input_tokens']),
                    cachedWriteTokens: 0,
                    reasoningTokens: 0,
                    subagentTokens: 0,
                    toolTokens: 0,
                    accuracy: 'EXACT',
                };
                pendingUserTokens = 0;
                continue;
            }
            const contentRaw = msg['content'] ?? '';
            const text = typeof contentRaw === 'string' ? contentRaw : JSON.stringify(contentRaw);
            const tokens = estimateTokens(text);
            if (role === 'user') {
                pendingUserTokens += tokens;
            }
            else if (role === 'assistant' && (tokens > 0 || pendingUserTokens > 0)) {
                yield {
                    dedupeKey: `continue:${sessionId}:est-${seq}`,
                    host: this.id,
                    sessionId,
                    projectName,
                    timestamp,
                    model,
                    calls: 1,
                    inputTokens: pendingUserTokens,
                    outputTokens: tokens,
                    cachedReadTokens: 0,
                    cachedWriteTokens: 0,
                    reasoningTokens: 0,
                    subagentTokens: 0,
                    toolTokens: 0,
                    accuracy: 'ESTIMATED',
                };
                pendingUserTokens = 0;
            }
        }
    }
}
//# sourceMappingURL=continue.js.map