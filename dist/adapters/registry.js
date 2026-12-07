import { AiderAdapter } from './aider.js';
import { AntigravityAdapter } from './antigravity.js';
import { ClaudeCodeAdapter } from './claude-code.js';
import { ClineAdapter } from './cline.js';
import { CodexCliAdapter } from './codex-cli.js';
import { ContinueAdapter } from './continue.js';
import { DeepSeekHarnessAdapter } from './deepseek-harness.js';
import { GeminiCliAdapter } from './gemini-cli.js';
import { GenericAdapter } from './generic.js';
import { OpenCodeAdapter } from './opencode.js';
export const ALL_ADAPTERS = [
    new ClaudeCodeAdapter(),
    new GeminiCliAdapter(),
    new CodexCliAdapter(),
    new AntigravityAdapter(),
    new DeepSeekHarnessAdapter(),
    new OpenCodeAdapter(),
    new ClineAdapter(),
    new ContinueAdapter(),
    new AiderAdapter(),
    new GenericAdapter(),
];
export function getAdapter(host) {
    const found = ALL_ADAPTERS.find((a) => a.id === host);
    if (!found) {
        throw new Error(`Unsupported host adapter "${host}".`);
    }
    return found;
}
export async function discoverAllSessions(hostFilter, ctx) {
    const adapters = hostFilter && hostFilter !== 'all' ? [getAdapter(hostFilter)] : ALL_ADAPTERS;
    const all = [];
    for (const adapter of adapters) {
        const found = await adapter.discoverSessions(ctx);
        all.push(...found);
    }
    all.sort((a, b) => b.modifiedAt.getTime() - a.modifiedAt.getTime());
    return all;
}
export async function collectEventsForSessions(sessions) {
    const events = [];
    for (const sess of sessions) {
        const adapter = getAdapter(sess.host);
        for await (const ev of adapter.parseFile(sess.filePath, {
            sessionId: sess.sessionId,
            projectName: sess.projectName,
        })) {
            events.push(ev);
        }
    }
    return events;
}
//# sourceMappingURL=registry.js.map