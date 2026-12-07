import { basename, dirname, join } from 'node:path';
import { asNum, asStr, resolveHome, safeJsonParse, streamLines, walkFiles, } from './interface.js';
function decodeClaudeProjectName(encodedDir) {
    // Strip common path prefixes such as `C--Users-<name>-Desktop-` or `-work-` / `-tmp-`
    const markerMatch = /^(?:.*?-)?(?:Desktop|Documents|Projects|Repos|Workspace|work|src|code|tmp)-(.+)$/i.exec(encodedDir);
    if (markerMatch && markerMatch[1]) {
        return markerMatch[1];
    }
    const parts = encodedDir.split('-').filter(Boolean);
    return parts.length > 0 ? parts[parts.length - 1] : encodedDir;
}
export class ClaudeCodeAdapter {
    id = 'claude-code';
    displayName = 'Claude Code';
    verifiedStatus = 'verified';
    getSearchRoots(ctx) {
        return [join(resolveHome(ctx), '.claude', 'projects')];
    }
    async discoverSessions(ctx) {
        const sessions = [];
        for (const root of this.getSearchRoots(ctx)) {
            const files = await walkFiles(root, (_full, name) => name.endsWith('.jsonl'), 6);
            for (const f of files) {
                const parentName = basename(dirname(f.path));
                const fileStem = basename(f.path, '.jsonl');
                const isSubagentFile = parentName === 'subagents';
                const projectDir = isSubagentFile
                    ? basename(dirname(dirname(dirname(f.path))))
                    : parentName;
                sessions.push({
                    host: this.id,
                    sessionId: isSubagentFile ? basename(dirname(dirname(f.path))) : fileStem,
                    projectName: decodeClaudeProjectName(projectDir),
                    filePath: f.path,
                    modifiedAt: f.mtime,
                    sizeBytes: f.size,
                });
            }
        }
        return sessions;
    }
    async *parseFile(filePath, meta) {
        const fallbackSession = meta?.sessionId ?? basename(filePath, '.jsonl');
        const fallbackProject = meta?.projectName ?? decodeClaudeProjectName(basename(dirname(filePath)));
        const isSubagentPath = basename(dirname(filePath)) === 'subagents';
        let lineNo = 0;
        for await (const line of streamLines(filePath)) {
            lineNo++;
            const obj = safeJsonParse(line);
            if (!obj)
                continue;
            const type = asStr(obj['type']);
            if (type && type !== 'assistant')
                continue;
            const message = obj['message'] && typeof obj['message'] === 'object'
                ? obj['message']
                : obj;
            const usage = message['usage'] && typeof message['usage'] === 'object'
                ? message['usage']
                : null;
            if (!usage)
                continue;
            const model = asStr(message['model']) || asStr(obj['model']) || 'unknown';
            const inputTokens = asNum(usage['input_tokens']);
            const outputTokens = asNum(usage['output_tokens']);
            const cachedReadTokens = asNum(usage['cache_read_input_tokens']);
            const cachedWriteTokens = asNum(usage['cache_creation_input_tokens']);
            const timestamp = asStr(obj['timestamp']) || asStr(obj['created_at']) || new Date(0).toISOString();
            const sessionId = asStr(obj['sessionId']) || fallbackSession;
            const isSidechain = obj['isSidechain'] === true || isSubagentPath;
            const requestId = asStr(obj['requestId']);
            const messageId = asStr(message['id']);
            const uuid = asStr(obj['uuid']);
            const dedupeCore = requestId || messageId || uuid || `line-${lineNo}`;
            const dedupeKey = `claude-code:${sessionId}:${dedupeCore}`;
            const subagentTokens = isSidechain
                ? inputTokens + outputTokens + cachedReadTokens + cachedWriteTokens
                : 0;
            yield {
                dedupeKey,
                host: this.id,
                sessionId,
                projectName: fallbackProject,
                timestamp,
                model,
                calls: 1,
                inputTokens,
                outputTokens,
                cachedReadTokens,
                cachedWriteTokens,
                reasoningTokens: 0,
                reasoningIncludedInOutput: true,
                subagentTokens,
                toolTokens: 0,
                accuracy: 'EXACT',
                isSubagent: isSidechain,
            };
        }
    }
}
//# sourceMappingURL=claude-code.js.map