import { basename, join } from 'node:path';
import { asNum, asStr, resolveHome, safeJsonParse, streamLines, walkFiles, } from './interface.js';
export class CodexCliAdapter {
    id = 'codex-cli';
    displayName = 'Codex CLI';
    verifiedStatus = 'verified';
    getSearchRoots(ctx) {
        const codexHome = ctx?.env?.['CODEX_HOME'] ?? process.env['CODEX_HOME'];
        const base = codexHome && codexHome.trim() ? codexHome : join(resolveHome(ctx), '.codex');
        return [join(base, 'sessions'), join(base, 'archived_sessions')];
    }
    async discoverSessions(ctx) {
        const sessions = [];
        for (const root of this.getSearchRoots(ctx)) {
            const files = await walkFiles(root, (_full, name) => name.startsWith('rollout-') && name.endsWith('.jsonl'), 6);
            for (const f of files) {
                sessions.push({
                    host: this.id,
                    sessionId: basename(f.path, '.jsonl'),
                    projectName: 'codex-cli',
                    filePath: f.path,
                    modifiedAt: f.mtime,
                    sizeBytes: f.size,
                });
            }
        }
        return sessions;
    }
    async *parseFile(filePath, meta) {
        const sessionId = meta?.sessionId ?? basename(filePath, '.jsonl');
        let projectName = meta?.projectName ?? 'codex-cli';
        let currentModel = 'unknown';
        // Track cumulative totals in case a log only emits total_token_usage without last_token_usage
        let prevCumInput = 0;
        let prevCumCached = 0;
        let prevCumOutput = 0;
        let prevCumReasoning = 0;
        let lastCumTotalSignature = '';
        let seq = 0;
        for await (const line of streamLines(filePath)) {
            if (!line.includes('"token_count"') &&
                !line.includes('"turn_context"') &&
                !line.includes('"session_meta"')) {
                continue;
            }
            const obj = safeJsonParse(line);
            if (!obj)
                continue;
            const topType = asStr(obj['type']);
            const payload = obj['payload'] && typeof obj['payload'] === 'object'
                ? obj['payload']
                : null;
            if (topType === 'session_meta' && payload) {
                const cwd = asStr(payload['cwd']);
                if (cwd) {
                    projectName = basename(cwd) || projectName;
                }
                const m = asStr(payload['model']);
                if (m)
                    currentModel = m;
                continue;
            }
            if (topType === 'turn_context' && payload) {
                const m = asStr(payload['model']);
                if (m)
                    currentModel = m;
                const cwd = asStr(payload['cwd']);
                if (cwd)
                    projectName = basename(cwd) || projectName;
                continue;
            }
            if (topType === 'event_msg' && payload && asStr(payload['type']) === 'token_count') {
                const info = payload['info'] && typeof payload['info'] === 'object'
                    ? payload['info']
                    : null;
                if (!info)
                    continue;
                const model = asStr(info['model']) || asStr(payload['model']) || currentModel;
                const timestamp = asStr(obj['timestamp']) || new Date(0).toISOString();
                const lastUsage = info['last_token_usage'] && typeof info['last_token_usage'] === 'object'
                    ? info['last_token_usage']
                    : null;
                const totalUsage = info['total_token_usage'] && typeof info['total_token_usage'] === 'object'
                    ? info['total_token_usage']
                    : null;
                // Deduplicate repeated identical cumulative snapshots emitted before/after UI redraws
                if (totalUsage) {
                    const sig = `${asNum(totalUsage['input_tokens'])}:${asNum(totalUsage['cached_input_tokens'])}:${asNum(totalUsage['output_tokens'])}:${asNum(totalUsage['reasoning_output_tokens'])}`;
                    if (sig === lastCumTotalSignature) {
                        continue;
                    }
                    lastCumTotalSignature = sig;
                }
                let inputTokens = 0;
                let cachedReadTokens = 0;
                let outputTokens = 0;
                let reasoningTokens = 0;
                if (lastUsage) {
                    inputTokens = asNum(lastUsage['input_tokens']);
                    cachedReadTokens = asNum(lastUsage['cached_input_tokens']);
                    outputTokens = asNum(lastUsage['output_tokens']);
                    reasoningTokens = asNum(lastUsage['reasoning_output_tokens']);
                    if (totalUsage) {
                        prevCumInput = asNum(totalUsage['input_tokens']);
                        prevCumCached = asNum(totalUsage['cached_input_tokens']);
                        prevCumOutput = asNum(totalUsage['output_tokens']);
                        prevCumReasoning = asNum(totalUsage['reasoning_output_tokens']);
                    }
                }
                else if (totalUsage) {
                    const cIn = asNum(totalUsage['input_tokens']);
                    const cCached = asNum(totalUsage['cached_input_tokens']);
                    const cOut = asNum(totalUsage['output_tokens']);
                    const cReason = asNum(totalUsage['reasoning_output_tokens']);
                    inputTokens = Math.max(0, cIn - prevCumInput);
                    cachedReadTokens = Math.max(0, cCached - prevCumCached);
                    outputTokens = Math.max(0, cOut - prevCumOutput);
                    reasoningTokens = Math.max(0, cReason - prevCumReasoning);
                    prevCumInput = cIn;
                    prevCumCached = cCached;
                    prevCumOutput = cOut;
                    prevCumReasoning = cReason;
                }
                else {
                    continue;
                }
                // OpenAI input_tokens includes cached_input_tokens in some telemetry; avoid charging non-cached twice if cached <= input
                const nonCachedInput = cachedReadTokens > 0 && inputTokens >= cachedReadTokens
                    ? inputTokens - cachedReadTokens
                    : inputTokens;
                seq++;
                yield {
                    dedupeKey: `codex-cli:${sessionId}:turn-${seq}`,
                    host: this.id,
                    sessionId,
                    projectName,
                    timestamp,
                    model,
                    calls: 1,
                    inputTokens: nonCachedInput,
                    outputTokens,
                    cachedReadTokens,
                    cachedWriteTokens: 0,
                    reasoningTokens,
                    reasoningIncludedInOutput: true,
                    subagentTokens: 0,
                    toolTokens: 0,
                    accuracy: 'EXACT',
                };
            }
        }
    }
}
//# sourceMappingURL=codex-cli.js.map