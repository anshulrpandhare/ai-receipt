const VALID_PREFIXES = ['!receipt', '@receipt', '#receipt'];
const CONVERSATIONAL_STARTERS = new Set([
    'can',
    'could',
    'would',
    'will',
    'should',
    'please',
    'pls',
    'plz',
    'hey',
    'hi',
    'how',
    'what',
    'why',
    'when',
    'where',
    'who',
    'which',
    'show',
    'tell',
    'give',
    'calculate',
    'calc',
    'compute',
    'estimate',
    'compare',
    'check',
    'find',
    'get',
    'make',
    'explain',
    'summarize',
    'summarise',
    'do',
    'does',
    'did',
    'is',
    'are',
    'was',
    'i',
    'my',
    'me',
    'we',
    'for',
    'this',
    'that',
    'the',
    'if',
    'also',
    'and',
    'convert',
]);
function looksLikeNaturalLanguage(tokens) {
    if (tokens.length === 0)
        return false;
    const first = tokens[0].toLowerCase().replace(/^[^a-z0-9-]+|[^a-z0-9]+$/g, '');
    if (tokens[0].startsWith('-'))
        return false;
    if (CONVERSATIONAL_STARTERS.has(first))
        return true;
    const joined = tokens.join(' ');
    if (joined.includes('?') || joined.includes(','))
        return true;
    return tokens.length >= 3;
}
const VALID_FORMATS = new Set([
    'terminal',
    'html',
    'svg',
    'png',
    'pdf',
    'json',
    'csv',
    'md',
]);
/**
 * Parses trigger strings such as:
 * - `!receipt`
 * - `!receipt functions` / `!receipt help`
 * - `!receipt projects` / `!receipt projects all`
 * - `!receipt project my-old-app`
 * - `@receipt html`
 * - `#receipt audit week` (current app only)
 * - `!receipt audit week all` (across all installed apps)
 * - `!receipt audit all` (all-time usage for current app)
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
        return { matched: true, prefix: matchedPrefix, mode: 'receipt', allHosts: false };
    }
    const tokens = rest.split(/\s+/);
    let format;
    let allHosts = false;
    const remaining = [];
    for (let i = 0; i < tokens.length; i++) {
        const tok = tokens[i];
        const lower = tok.toLowerCase();
        if ((lower === '--format' || lower === '-f') && i + 1 < tokens.length) {
            const candidate = tokens[i + 1].toLowerCase();
            if (VALID_FORMATS.has(candidate)) {
                format = candidate;
                i++;
                continue;
            }
        }
        if (lower === '--all') {
            allHosts = true;
            continue;
        }
        if (VALID_FORMATS.has(lower) && remaining[0]?.toLowerCase() !== 'audit') {
            format = lower;
            continue;
        }
        remaining.push(tok);
    }
    const head = remaining[0]?.toLowerCase();
    if (head === 'functions' ||
        head === 'funcions' ||
        head === 'function' ||
        head === 'help' ||
        head === 'commands') {
        return { matched: true, prefix: matchedPrefix, mode: 'functions' };
    }
    if (head === 'projects' || head === 'sessions') {
        const wantsAll = allHosts || remaining.slice(1).some((t) => t.toLowerCase() === 'all');
        return {
            matched: true,
            prefix: matchedPrefix,
            mode: 'projects',
            allHosts: wantsAll,
        };
    }
    if (head === 'export' || head === 'ui' || head === 'dashboard') {
        const trailing = remaining.slice(1);
        let wantsAll = allHosts;
        if (trailing.some((t) => t.toLowerCase() === 'all') && trailing.length >= 2) {
            wantsAll = true;
        }
        const winToken = trailing.find((t) => ['session', 'today', 'yesterday', 'week', 'month', 'all'].includes(t.toLowerCase()));
        const result = {
            matched: true,
            prefix: matchedPrefix,
            mode: 'export',
            allHosts: wantsAll,
            ...(winToken ? { windowExpr: winToken.toLowerCase() } : {}),
        };
        if (format)
            result.format = format;
        return result;
    }
    if (head === 'project' && remaining.length >= 2) {
        return {
            matched: true,
            prefix: matchedPrefix,
            mode: 'receipt',
            projectName: remaining.slice(1).join(' '),
            allHosts: false,
            ...(format ? { format } : {}),
        };
    }
    if (head === 'audit') {
        const trailing = remaining.slice(1);
        const lastTok = trailing[trailing.length - 1]?.toLowerCase();
        if (!format && lastTok && VALID_FORMATS.has(lastTok) && trailing.length >= 2) {
            format = lastTok;
            trailing.pop();
        }
        // Trailing `all` (when at least 2 tokens remain, e.g. `audit week all` or `audit all all`)
        // means "across all apps"; a single `audit all` means "all-time for this app".
        if (trailing.length >= 2 && trailing[trailing.length - 1]?.toLowerCase() === 'all') {
            allHosts = true;
            trailing.pop();
        }
        const windowExpr = trailing.join(' ').trim() || 'today';
        const result = {
            matched: true,
            prefix: matchedPrefix,
            mode: 'audit',
            windowExpr,
            allHosts,
        };
        if (format)
            result.format = format;
        return result;
    }
    if (remaining.length > 0 && !looksLikeNaturalLanguage(remaining)) {
        return {
            matched: true,
            prefix: matchedPrefix,
            mode: 'functions',
            unrecognizedCommand: remaining.join(' '),
        };
    }
    const result = {
        matched: true,
        prefix: matchedPrefix,
        mode: 'receipt',
        allHosts: false,
        ...(remaining.length > 0 ? { trailingText: remaining.join(' ') } : {}),
    };
    if (format)
        result.format = format;
    return result;
}
//# sourceMappingURL=parser.js.map