import { createReadStream, existsSync, statSync } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
export function resolveHome(ctx) {
    return ctx?.homeDir ?? homedir();
}
/**
 * Streams a file line-by-line without loading the entire file into memory.
 * Safe for multi-hundred-MB JSONL transcripts.
 */
export async function* streamLines(filePath) {
    if (!existsSync(filePath))
        return;
    const stream = createReadStream(filePath, { encoding: 'utf8', highWaterMark: 256 * 1024 });
    const rl = createInterface({ input: stream, crlfDelay: Infinity });
    try {
        for await (const line of rl) {
            if (line.trim().length > 0) {
                yield line;
            }
        }
    }
    finally {
        rl.close();
        stream.destroy();
    }
}
export async function walkFiles(rootDir, predicate, maxDepth = 6) {
    const results = [];
    if (!existsSync(rootDir))
        return results;
    const visit = async (dir, depth) => {
        if (depth > maxDepth)
            return;
        let entries;
        try {
            entries = await readdir(dir, { withFileTypes: true });
        }
        catch {
            return;
        }
        for (const entry of entries) {
            const full = join(dir, entry.name);
            if (entry.isDirectory()) {
                await visit(full, depth + 1);
            }
            else if (entry.isFile() && predicate(full, entry.name)) {
                try {
                    const st = statSync(full);
                    results.push({ path: full, mtime: st.mtime, size: st.size });
                }
                catch {
                    // Ignore unreadable/vanished files
                }
            }
        }
    };
    await visit(rootDir, 0);
    results.sort((a, b) => b.mtime.getTime() - a.mtime.getTime());
    return results;
}
export function safeJsonParse(line) {
    try {
        const parsed = JSON.parse(line);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            return parsed;
        }
        return null;
    }
    catch {
        return null;
    }
}
export function asNum(val) {
    return typeof val === 'number' && Number.isFinite(val) && val >= 0 ? Math.trunc(val) : 0;
}
export function asStr(val) {
    return typeof val === 'string' ? val : '';
}
//# sourceMappingURL=interface.js.map