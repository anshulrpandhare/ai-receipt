import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import * as zlib from 'node:zlib';
import { decompress } from 'fzstd';
import { asNum, asStr, resolveHome, safeJsonParse, streamLines, walkFiles, } from './interface.js';
function decodeDshWorkspaceName(encodedDir) {
    const trimmed = encodedDir.replace(/^-+|-+$/g, '');
    const markerMatch = /^(?:.*?-)?(?:Desktop|Documents|Projects|Repos|Workspace|work|src|code|tmp)-(.+)$/i.exec(trimmed);
    if (markerMatch && markerMatch[1]) {
        return markerMatch[1];
    }
    const parts = trimmed.split('-').filter(Boolean);
    return parts.length > 0 ? parts[parts.length - 1] : trimmed || 'deepseek-harness';
}
export class DeepSeekHarnessAdapter {
    id = 'deepseek-harness';
    displayName = 'DeepSeek Harness';
    verifiedStatus = 'verified';
    getSearchRoots(ctx) {
        const dshHome = ctx?.env?.['DSH_HOME'] ?? process.env['DSH_HOME'];
        const base = dshHome && dshHome.trim() ? dshHome : join(resolveHome(ctx), '.dsh');
        return [join(base, 'sessions')];
    }
    async discoverSessions(ctx) {
        const sessions = [];
        for (const root of this.getSearchRoots(ctx)) {
            const files = await walkFiles(root, (_full, name) => name.endsWith('.jsonl.zstd') || name.endsWith('.jsonl'), 6);
            for (const f of files) {
                const sessionDir = dirname(f.path);
                const sessionDirName = basename(sessionDir);
                const workspaceDirName = basename(dirname(sessionDir));
                const sessionId = sessionDirName.startsWith('session-')
                    ? sessionDirName.slice('session-'.length)
                    : basename(f.path).replace(/\.(jsonl\.zstd|jsonl)$/, '');
                sessions.push({
                    host: this.id,
                    sessionId,
                    projectName: decodeDshWorkspaceName(workspaceDirName),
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
        const sessionDirName = basename(dirname(filePath));
        const fallbackSession = sessionDirName.startsWith('session-')
            ? sessionDirName.slice('session-'.length)
            : basename(filePath).replace(/\.(jsonl\.zstd|jsonl)$/, '');
        const sessionId = meta?.sessionId ?? fallbackSession;
        const projectName = meta?.projectName ?? decodeDshWorkspaceName(basename(dirname(dirname(filePath))));
        let currentModel = 'unknown';
        let seq = 0;
        const lines = filePath.endsWith('.zstd') || filePath.endsWith('.zst')
            ? iterateZstdLines(filePath)
            : streamLines(filePath);
        for await (const line of lines) {
            seq++;
            if (!line.includes('"assistant/message"') && !line.includes('"request/header"')) {
                continue;
            }
            const obj = safeJsonParse(line);
            if (!obj)
                continue;
            const type = asStr(obj['type']);
            const data = obj['data'] && typeof obj['data'] === 'object'
                ? obj['data']
                : null;
            if (!data)
                continue;
            if (type === 'request/header') {
                const header = data['header'] && typeof data['header'] === 'object'
                    ? data['header']
                    : null;
                const cfg = header?.['config'] && typeof header['config'] === 'object'
                    ? header['config']
                    : null;
                const m = asStr(cfg?.['model']);
                if (m)
                    currentModel = m;
                continue;
            }
            if (type !== 'assistant/message')
                continue;
            const usage = data['usage'] && typeof data['usage'] === 'object'
                ? data['usage']
                : null;
            if (!usage)
                continue;
            const message = data['message'] && typeof data['message'] === 'object'
                ? data['message']
                : null;
            const source = message?.['source'] && typeof message['source'] === 'object'
                ? message['source']
                : null;
            const model = asStr(source?.['model']) || currentModel;
            const inputTokens = asNum(usage['inputTokens']) || asNum(usage['input_tokens']);
            const outputTokens = asNum(usage['outputTokens']) || asNum(usage['output_tokens']);
            const cachedReadTokens = asNum(usage['cacheReadTokens']) ||
                asNum(usage['cachedInputTokens']) ||
                asNum(usage['cache_read_input_tokens']);
            const cachedWriteTokens = asNum(usage['cacheWriteTokens']) || asNum(usage['cache_creation_input_tokens']);
            const reasoningTokens = asNum(usage['reasoningTokens']) || asNum(usage['reasoning_tokens']);
            const rawTime = obj['time'];
            const timestamp = typeof rawTime === 'number' && Number.isFinite(rawTime)
                ? new Date(rawTime).toISOString()
                : asStr(rawTime) || new Date(0).toISOString();
            const msgId = asStr(message?.['id']);
            const objSeq = obj['seq'];
            const dedupeTail = msgId || (typeof objSeq === 'number' ? `seq-${objSeq}` : `line-${seq}`);
            yield {
                dedupeKey: `deepseek-harness:${sessionId}:${dedupeTail}`,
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
                reasoningIncludedInOutput: true,
                subagentTokens: 0,
                toolTokens: 0,
                accuracy: 'EXACT',
            };
        }
    }
}
async function* iterateZstdLines(filePath) {
    let text = '';
    try {
        const rawBuf = readFileSync(filePath);
        const nativeZstd = zlib.zstdDecompressSync;
        if (typeof nativeZstd === 'function') {
            text = nativeZstd(rawBuf).toString('utf8');
        }
        else {
            const decompressed = decompress(new Uint8Array(rawBuf));
            text = Buffer.from(decompressed).toString('utf8');
        }
    }
    catch {
        return;
    }
    await Promise.resolve();
    for (const line of text.split(/\r?\n/)) {
        if (line.trim().length > 0) {
            yield line;
        }
    }
}
//# sourceMappingURL=deepseek-harness.js.map