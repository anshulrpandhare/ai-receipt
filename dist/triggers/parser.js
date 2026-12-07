const VALID_PREFIXES = ['!receipt', '@receipt', '#receipt'];
const VALID_FORMATS = new Set(['terminal', 'html', 'svg', 'png', 'pdf', 'json']);
/**
 * Parses trigger strings such as:
 * - `!receipt`
 * - `@receipt html`
 * - `#receipt audit week`
 * - `!receipt audit last 7 days --format png`
 * - `!receipt audit 2026-12-01..2026-12-07`
 */
export function parseTriggerInput(rawText, expectedPrefix) {
    const trimmed = rawText.trim();
    const allowedPrefixes = expectedPrefix ? [expectedPrefix] : VALID_PREFIXES;
    const matchedPrefix = allowedPrefixes.find((p) => trimmed === p || trimmed.startsWith(`${p} `) || trimmed.startsWith(`${p}\t`));
    if (!matchedPrefix) {
        return { matched: false, mode: 'receipt' };
    }
    const rest = trimmed.slice(matchedPrefix.length).trim();
    if (!rest) {
        return { matched: true, prefix: matchedPrefix, mode: 'receipt' };
    }
    const tokens = rest.split(/\s+/);
    let format;
    const remaining = [];
    for (let i = 0; i < tokens.length; i++) {
        const tok = tokens[i];
        if ((tok === '--format' || tok === '-f') && i + 1 < tokens.length) {
            const candidate = tokens[i + 1].toLowerCase();
            if (VALID_FORMATS.has(candidate)) {
                format = candidate;
                i++;
                continue;
            }
        }
        if (VALID_FORMATS.has(tok.toLowerCase()) && remaining[0]?.toLowerCase() !== 'audit') {
            format = tok.toLowerCase();
            continue;
        }
        remaining.push(tok);
    }
    if (remaining[0]?.toLowerCase() === 'audit') {
        const trailing = remaining.slice(1);
        // Extract optional trailing format keyword if e.g. `audit week html`
        const lastTok = trailing[trailing.length - 1]?.toLowerCase();
        if (!format && lastTok && VALID_FORMATS.has(lastTok) && trailing.length >= 2) {
            format = lastTok;
            trailing.pop();
        }
        const windowExpr = trailing.join(' ').trim() || 'today';
        const result = {
            matched: true,
            prefix: matchedPrefix,
            mode: 'audit',
            windowExpr,
        };
        if (format)
            result.format = format;
        return result;
    }
    const result = {
        matched: true,
        prefix: matchedPrefix,
        mode: 'receipt',
    };
    if (format)
        result.format = format;
    return result;
}
//# sourceMappingURL=parser.js.map