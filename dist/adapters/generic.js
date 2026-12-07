import { readFileSync } from 'node:fs';
import { basename, extname } from 'node:path';
import { estimateTokens } from '../core/tokenizer.js';
import { asNum, asStr, safeJsonParse, streamLines, } from './interface.js';
export class GenericAdapter {
    id = 'generic';
    displayName = 'Generic (JSON / JSONL / Markdown)';
    verifiedStatus = 'generic';
    getSearchRoots(_ctx) {
        return [];
    }
    async discoverSessions() {
        return Promise.resolve([]);
    }
    async *parseFile(filePath, meta) {
        const ext = extname(filePath).toLowerCase();
        const sessionId = meta?.sessionId ?? basename(filePath, ext);
        const projectName = meta?.projectName ?? 'generic-import';
        if (ext === '.jsonl') {
            let seq = 0;
            for await (const line of streamLines(filePath)) {
                seq++;
                const obj = safeJsonParse(line);
                if (!obj)
                    continue;
                const ev = this.parseRecord(obj, sessionId, projectName, seq);
                if (ev)
                    yield ev;
            }
            return;
        }
        if (ext === '.json') {
            let parsed;
            try {
                parsed = JSON.parse(readFileSync(filePath, 'utf8'));
            }
            catch {
                return;
            }
            const list = Array.isArray(parsed)
                ? parsed
                : parsed &&
                    typeof parsed === 'object' &&
                    Array.isArray(parsed['messages'])
                    ? parsed['messages']
                    : [parsed];
            let seq = 0;
            for (const item of list) {
                seq++;
                if (!item || typeof item !== 'object' || Array.isArray(item))
                    continue;
                const ev = this.parseRecord(item, sessionId, projectName, seq);
                if (ev)
                    yield ev;
            }
            return;
        }
        // Markdown or plain-text chat export fallback -> always ESTIMATED via local tokenizer
        yield* this.parseMarkdown(filePath, sessionId, projectName);
    }
    parseRecord(obj, sessionId, projectName, seq) {
        const usage = obj['usage'] && typeof obj['usage'] === 'object'
            ? obj['usage']
            : obj['tokens'] && typeof obj['tokens'] === 'object'
                ? obj['tokens']
                : null;
        const model = asStr(obj['model']) || 'unknown';
        const timestamp = asStr(obj['timestamp']) || asStr(obj['created_at']) || new Date(0).toISOString();
        const id = asStr(obj['id']) || `rec-${seq}`;
        if (usage) {
            const inputTokens = asNum(usage['input_tokens']) || asNum(usage['input']) || asNum(usage['prompt_tokens']);
            const outputTokens = asNum(usage['output_tokens']) ||
                asNum(usage['output']) ||
                asNum(usage['completion_tokens']);
            const cachedReadTokens = asNum(usage['cached_tokens']) ||
                asNum(usage['cache_read_input_tokens']) ||
                asNum(usage['cached']);
            const cachedWriteTokens = asNum(usage['cache_creation_input_tokens']);
            const reasoningTokens = asNum(usage['reasoning_tokens']) || asNum(usage['thoughts']);
            return {
                dedupeKey: `generic:${sessionId}:${id}`,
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
        // Fall back to local BPE estimation from transient text without retaining text
        const role = asStr(obj['role']).toLowerCase();
        const contentRaw = obj['content'] ?? obj['text'] ?? '';
        const text = typeof contentRaw === 'string' ? contentRaw : JSON.stringify(contentRaw);
        if (!text)
            return null;
        const est = estimateTokens(text);
        const isAssistant = role === 'assistant' || role === 'model';
        return {
            dedupeKey: `generic:${sessionId}:${id}`,
            host: this.id,
            sessionId,
            projectName,
            timestamp,
            model,
            calls: isAssistant ? 1 : 0,
            inputTokens: isAssistant ? 0 : est,
            outputTokens: isAssistant ? est : 0,
            cachedReadTokens: 0,
            cachedWriteTokens: 0,
            reasoningTokens: 0,
            subagentTokens: 0,
            toolTokens: 0,
            accuracy: 'ESTIMATED',
        };
    }
    async *parseMarkdown(filePath, sessionId, projectName) {
        let currentRole = 'user';
        let currentModel = 'unknown';
        let pendingUserTokens = 0;
        let buffer = [];
        let turn = 0;
        const flush = () => {
            const text = buffer.join('\n').trim();
            buffer = [];
            if (!text)
                return null;
            const tokens = estimateTokens(text);
            if (currentRole === 'user') {
                pendingUserTokens += tokens;
                return null;
            }
            turn++;
            const inputTokens = pendingUserTokens;
            pendingUserTokens = 0;
            return {
                dedupeKey: `generic-md:${sessionId}:turn-${turn}`,
                host: this.id,
                sessionId,
                projectName,
                timestamp: new Date(0).toISOString(),
                model: currentModel,
                calls: 1,
                inputTokens,
                outputTokens: tokens,
                cachedReadTokens: 0,
                cachedWriteTokens: 0,
                reasoningTokens: 0,
                subagentTokens: 0,
                toolTokens: 0,
                accuracy: 'ESTIMATED',
            };
        };
        for await (const line of streamLines(filePath)) {
            const modelMeta = /^<!--\s*model:\s*([^\s>]+)\s*-->$/i.exec(line.trim()) ??
                /^\*\*Model:\*\*\s*(.+)$/i.exec(line.trim());
            if (modelMeta && modelMeta[1]) {
                currentModel = modelMeta[1].trim();
                continue;
            }
            if (/^#{1,3}\s*(User|Human|Prompt)\b/i.test(line)) {
                const ev = flush();
                if (ev)
                    yield ev;
                currentRole = 'user';
                continue;
            }
            const assistantHeading = /^#{1,3}\s*(Assistant|Model|Claude|Gemini|GPT|Codex)(?:\s*\(([^)]+)\))?/i.exec(line);
            if (assistantHeading) {
                const ev = flush();
                if (ev)
                    yield ev;
                currentRole = 'assistant';
                if (assistantHeading[2]) {
                    currentModel = assistantHeading[2].trim();
                }
                continue;
            }
            buffer.push(line);
        }
        const tail = flush();
        if (tail) {
            yield tail;
        }
        else if (pendingUserTokens > 0) {
            turn++;
            yield {
                dedupeKey: `generic-md:${sessionId}:turn-${turn}`,
                host: this.id,
                sessionId,
                projectName,
                timestamp: new Date(0).toISOString(),
                model: currentModel,
                calls: 1,
                inputTokens: pendingUserTokens,
                outputTokens: 0,
                cachedReadTokens: 0,
                cachedWriteTokens: 0,
                reasoningTokens: 0,
                subagentTokens: 0,
                toolTokens: 0,
                accuracy: 'ESTIMATED',
            };
        }
    }
}
//# sourceMappingURL=generic.js.map