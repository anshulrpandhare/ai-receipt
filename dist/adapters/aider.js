import { existsSync, statSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { GenericAdapter } from './generic.js';
export class AiderAdapter {
    id = 'aider';
    displayName = 'Aider';
    verifiedStatus = 'verified';
    generic = new GenericAdapter();
    getSearchRoots(ctx) {
        const cwd = ctx?.cwd ?? process.cwd();
        return [join(cwd, '.aider.chat.history.md')];
    }
    async discoverSessions(ctx) {
        await Promise.resolve();
        const sessions = [];
        for (const candidate of this.getSearchRoots(ctx)) {
            if (!existsSync(candidate))
                continue;
            try {
                const st = statSync(candidate);
                sessions.push({
                    host: this.id,
                    sessionId: 'aider-history',
                    projectName: basename(dirname(candidate)),
                    filePath: candidate,
                    modifiedAt: st.mtime,
                    sizeBytes: st.size,
                });
            }
            catch {
                // Ignore unreadable file
            }
        }
        return sessions;
    }
    async *parseFile(filePath, meta) {
        for await (const ev of this.generic.parseFile(filePath, meta)) {
            yield {
                ...ev,
                host: this.id,
                dedupeKey: ev.dedupeKey.replace(/^generic-md:/, 'aider:'),
            };
        }
    }
}
//# sourceMappingURL=aider.js.map