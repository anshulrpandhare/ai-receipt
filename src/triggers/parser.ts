import type { TriggerPrefix } from '../core/types.js';

export type OutputFormat = 'terminal' | 'html' | 'svg' | 'png' | 'pdf' | 'json';

export interface ParsedTriggerCommand {
  matched: boolean;
  prefix?: TriggerPrefix;
  mode: 'receipt' | 'audit';
  windowExpr?: string;
  format?: OutputFormat;
}

const VALID_PREFIXES: readonly TriggerPrefix[] = ['!receipt', '@receipt', '#receipt'];
const VALID_FORMATS = new Set<string>(['terminal', 'html', 'svg', 'png', 'pdf', 'json']);

/**
 * Parses trigger strings such as:
 * - `!receipt`
 * - `@receipt html`
 * - `#receipt audit week`
 * - `!receipt audit last 7 days --format png`
 * - `!receipt audit 2026-12-01..2026-12-07`
 */
export function parseTriggerInput(
  rawText: string,
  expectedPrefix?: TriggerPrefix
): ParsedTriggerCommand {
  const trimmed = rawText.trim();
  const allowedPrefixes = expectedPrefix ? [expectedPrefix] : VALID_PREFIXES;
  const matchedPrefix = allowedPrefixes.find(
    (p) => trimmed === p || trimmed.startsWith(`${p} `) || trimmed.startsWith(`${p}\t`)
  );

  if (!matchedPrefix) {
    return { matched: false, mode: 'receipt' };
  }

  const rest = trimmed.slice(matchedPrefix.length).trim();
  if (!rest) {
    return { matched: true, prefix: matchedPrefix, mode: 'receipt' };
  }

  const tokens = rest.split(/\s+/);
  let format: OutputFormat | undefined;
  const remaining: string[] = [];

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i]!;
    if ((tok === '--format' || tok === '-f') && i + 1 < tokens.length) {
      const candidate = tokens[i + 1]!.toLowerCase();
      if (VALID_FORMATS.has(candidate)) {
        format = candidate as OutputFormat;
        i++;
        continue;
      }
    }
    if (VALID_FORMATS.has(tok.toLowerCase()) && remaining[0]?.toLowerCase() !== 'audit') {
      format = tok.toLowerCase() as OutputFormat;
      continue;
    }
    remaining.push(tok);
  }

  if (remaining[0]?.toLowerCase() === 'audit') {
    const trailing = remaining.slice(1);
    // Extract optional trailing format keyword if e.g. `audit week html`
    const lastTok = trailing[trailing.length - 1]?.toLowerCase();
    if (!format && lastTok && VALID_FORMATS.has(lastTok) && trailing.length >= 2) {
      format = lastTok as OutputFormat;
      trailing.pop();
    }
    const windowExpr = trailing.join(' ').trim() || 'today';
    const result: ParsedTriggerCommand = {
      matched: true,
      prefix: matchedPrefix,
      mode: 'audit',
      windowExpr,
    };
    if (format) result.format = format;
    return result;
  }

  const result: ParsedTriggerCommand = {
    matched: true,
    prefix: matchedPrefix,
    mode: 'receipt',
  };
  if (format) result.format = format;
  return result;
}
