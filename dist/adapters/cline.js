import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { asNum, asStr, resolveHome, safeJsonParse, walkFiles, } from './interface.js';
const EXTENSION_IDS = ['saoudrizwan.claude-dev', 'rooveterinaryinc.roo-cline'];
export class ClineAdapter {
    id = 'cline';
    displayName = 'Cline / Roo Code';
    verifiedStatus = 'verified';
    getSearchRoots(ctx) {
        const home = resolveHome(ctx);
        const appData = ctx?.env?.['APPDATA'] ?? process.env['APPDATA'] ?? join(home, 'AppData', 'Roaming');
        const roots = [];
        const baseDirs = [
            join(appData, 'Code', 'User', 'globalStorage'),
            join(appData, 'Cursor', 'User', 'globalStorage'),
            join(home, 'Library', 'Application Support', 'Code', 'User', 'globalStorage'),
            join(home, 'Library', 'Application Support', 'Cursor', 'User', 'globalStorage'),
            join(home, '.config', 'Code', 'User', 'globalStorage'),
            join(home, '.config', 'Cursor', 'User', 'globalStorage'),
        ];
        for (const base of new Set(baseDirs)) {
            for (const ext of EXTENSION_IDS) {
                roots.push(join(base, ext, 'tasks'));
            }
        }
        return roots;
    }
    async discoverSessions(ctx) {
        const sessions = [];
        for (const root of this.getSearchRoots(ctx)) {
            const files = await walkFiles(root, (_full, name) => name === 'ui_messages.json', 4);
            for (const f of files) {
                const taskId = basename(dirname(f.path));
                sessions.push({
                    host: this.id,
                    sessionId: taskId,
                    projectName: `cline-${taskId.slice(0, 8)}`,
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
        if (!Array.isArray(parsed))
            return;
        const taskDir = dirname(filePath);
        const sessionId = meta?.sessionId ?? basename(taskDir);
        const projectName = meta?.projectName ?? `cline-${sessionId.slice(0, 8)}`;
        // Check sibling task_metadata.json for fallback model ID
        let defaultModel = 'unknown';
        const metaPath = join(taskDir, 'task_metadata.json');
        if (existsSync(metaPath)) {
            try {
                const mObj = JSON.parse(readFileSync(metaPath, 'utf8'));
                defaultModel = asStr(mObj['model']) || asStr(mObj['modelId']) || defaultModel;
            }
            catch {
                // Ignore invalid metadata
            }
        }
        let seq = 0;
        for (const item of parsed) {
            seq++;
            if (!item || typeof item !== 'object' || Array.isArray(item))
                continue;
            const msg = item;
            if (asStr(msg['say']) !== 'api_req_started')
                continue;
            const payload = safeJsonParse(asStr(msg['text']));
            if (!payload)
                continue;
            const inputTokens = asNum(payload['tokensIn']);
            const outputTokens = asNum(payload['tokensOut']);
            const cachedReadTokens = asNum(payload['cacheReads']);
            const cachedWriteTokens = asNum(payload['cacheWrites']);
            if (inputTokens === 0 &&
                outputTokens === 0 &&
                cachedReadTokens === 0 &&
                cachedWriteTokens === 0) {
                continue;
            }
            const model = asStr(payload['model']) || defaultModel;
            const rawTs = msg['ts'];
            const timestamp = typeof rawTs === 'number' && Number.isFinite(rawTs)
                ? new Date(rawTs).toISOString()
                : asStr(rawTs) || new Date(0).toISOString();
            yield {
                dedupeKey: `cline:${sessionId}:${typeof rawTs === 'number' ? rawTs : seq}`,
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
                reasoningTokens: 0,
                reasoningIncludedInOutput: true,
                subagentTokens: 0,
                toolTokens: 0,
                accuracy: 'EXACT',
            };
        }
    }
}
//# sourceMappingURL=cline.js.map