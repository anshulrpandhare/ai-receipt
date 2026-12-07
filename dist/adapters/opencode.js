import { readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { asNum, asStr, resolveHome, walkFiles, } from './interface.js';
export class OpenCodeAdapter {
    id = 'opencode';
    displayName = 'OpenCode';
    verifiedStatus = 'partial';
    getSearchRoots(ctx) {
        const home = resolveHome(ctx);
        const xdgData = ctx?.env?.['XDG_DATA_HOME'] ?? process.env['XDG_DATA_HOME'];
        const base = xdgData && xdgData.trim() ? xdgData : join(home, '.local', 'share');
        return [join(base, 'opencode', 'storage', 'message')];
    }
    async discoverSessions(ctx) {
        const bySession = new Map();
        for (const root of this.getSearchRoots(ctx)) {
            const files = await walkFiles(root, (_full, name) => name.endsWith('.json'), 4);
            for (const f of files) {
                const sessionId = basename(dirname(f.path));
                const existing = bySession.get(sessionId);
                if (!existing || f.mtime > existing.modifiedAt) {
                    bySession.set(sessionId, {
                        host: this.id,
                        sessionId,
                        projectName: `opencode-${sessionId.slice(0, 8)}`,
                        filePath: dirname(f.path), // directory containing message JSON files
                        modifiedAt: f.mtime,
                        sizeBytes: (existing?.sizeBytes ?? 0) + f.size,
                    });
                }
            }
        }
        return Array.from(bySession.values()).sort((a, b) => b.modifiedAt.getTime() - a.modifiedAt.getTime());
    }
    async *parseFile(filePath, meta) {
        // Supports either a single exported JSON file OR a storage/message/<sessionId>/ directory
        const targetFiles = filePath.endsWith('.json')
            ? [{ path: filePath }]
            : await walkFiles(filePath, (_f, n) => n.endsWith('.json'), 2);
        const sessionId = meta?.sessionId ?? basename(filePath).replace(/\.json$/, '');
        const projectName = meta?.projectName ?? `opencode-${sessionId.slice(0, 8)}`;
        for (const f of targetFiles) {
            let parsed;
            try {
                parsed = JSON.parse(readFileSync(f.path, 'utf8'));
            }
            catch {
                continue;
            }
            const items = Array.isArray(parsed)
                ? parsed
                : parsed &&
                    typeof parsed === 'object' &&
                    Array.isArray(parsed['messages'])
                    ? parsed['messages']
                    : [parsed];
            let seq = 0;
            for (const item of items) {
                seq++;
                if (!item || typeof item !== 'object' || Array.isArray(item))
                    continue;
                const obj = item;
                const tokens = obj['tokens'] && typeof obj['tokens'] === 'object'
                    ? obj['tokens']
                    : null;
                if (!tokens)
                    continue;
                const cache = tokens['cache'] && typeof tokens['cache'] === 'object'
                    ? tokens['cache']
                    : {};
                const model = asStr(obj['model']) || asStr(obj['modelID']) || 'unknown';
                const inputTokens = asNum(tokens['input']);
                const outputTokens = asNum(tokens['output']);
                const reasoningTokens = asNum(tokens['reasoning']);
                const cachedReadTokens = asNum(cache['read']);
                const cachedWriteTokens = asNum(cache['write']);
                const msgId = asStr(obj['id']) || `${basename(f.path)}-${seq}`;
                const timestamp = asStr(obj['createdAt']) || asStr(obj['timestamp']) || new Date(0).toISOString();
                yield {
                    dedupeKey: `opencode:${sessionId}:${msgId}`,
                    host: this.id,
                    sessionId,
                    projectName,
                    timestamp,
                    model,
                    calls: 1,
                    inputTokens,
                    outputTokens,
                    cachedReadTokens,
                    cachedWriteTokens,
                    reasoningTokens,
                    reasoningIncludedInOutput: false,
                    subagentTokens: 0,
                    toolTokens: 0,
                    accuracy: 'EXACT',
                };
            }
        }
    }
}
//# sourceMappingURL=opencode.js.map