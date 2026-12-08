import { formatMoney, formatWithCommas } from '../money.js';
export function getModelsList(data) {
    return data.kind === 'receipt' ? data.lineItems : data.byModel;
}
export function formatCompactUsdRate(perMillionStr) {
    const trimmed = perMillionStr.trim();
    if (!trimmed.includes('.'))
        return `$${trimmed}`;
    const [intPart = '0', fracPart = ''] = trimmed.split('.');
    const noTrailing = fracPart.replace(/0+$/, '');
    if (!noTrailing)
        return `$${intPart}`;
    return `$${intPart}.${noTrailing.padEnd(2, '0')}`;
}
export function formatModelRateSummary(m, sep = ' | ') {
    if (m.costStatus !== 'KNOWN' || !m.ratesPerMillion)
        return undefined;
    const r = m.ratesPerMillion;
    const parts = [
        `in ${formatCompactUsdRate(r.inputPerMillion)}`,
        `out ${formatCompactUsdRate(r.outputPerMillion)}`,
    ];
    if (r.cachedReadPerMillion !== undefined) {
        parts.push(`cache ${formatCompactUsdRate(r.cachedReadPerMillion)}`);
    }
    if (r.cachedWritePerMillion !== undefined &&
        (m.cachedWriteTokens > 0 || r.cachedReadPerMillion === undefined)) {
        parts.push(`c-wr ${formatCompactUsdRate(r.cachedWritePerMillion)}`);
    }
    return `rate/1M: ${parts.join(sep)}`;
}
export function formatModelCostSplit(m, currency, sep = ' | ') {
    if (m.costStatus !== 'KNOWN')
        return undefined;
    const parts = [];
    if (m.inputTokens > 0 || m.inputCostPico > 0n) {
        parts.push(`in ${formatMoney(m.inputCostPico, currency)}`);
    }
    if (m.outputTokens > 0 || m.reasoningTokens > 0 || m.outputCostPico > 0n) {
        parts.push(`out ${formatMoney(m.outputCostPico, currency)}`);
    }
    if (m.cachedReadTokens + m.cachedWriteTokens > 0 || m.cachedCostPico > 0n) {
        parts.push(`cache ${formatMoney(m.cachedCostPico, currency)}`);
    }
    if (parts.length === 0)
        return undefined;
    return `cost: ${parts.join(sep)}`;
}
export function formatModelExtras(m) {
    const extras = [];
    if (m.cachedReadTokens > 0)
        extras.push(`cache-rd ${formatWithCommas(m.cachedReadTokens)}`);
    if (m.cachedWriteTokens > 0)
        extras.push(`cache-wr ${formatWithCommas(m.cachedWriteTokens)}`);
    if (m.reasoningTokens > 0)
        extras.push(`think ${formatWithCommas(m.reasoningTokens)}`);
    if (m.subagentTokens > 0)
        extras.push(`subagent ${formatWithCommas(m.subagentTokens)}`);
    if (m.toolTokens > 0)
        extras.push(`tool ${formatWithCommas(m.toolTokens)}`);
    if (m.isOverride)
        extras.push('user rate override');
    return extras;
}
export function wrapTextLines(text, maxChars) {
    const words = text.split(/\s+/).filter(Boolean);
    const lines = [];
    let current = '';
    for (const w of words) {
        if (!current) {
            current = w;
        }
        else if (current.length + 1 + w.length <= maxChars) {
            current += ` ${w}`;
        }
        else {
            lines.push(current);
            current = w;
        }
    }
    if (current)
        lines.push(current);
    return lines;
}
//# sourceMappingURL=helpers.js.map