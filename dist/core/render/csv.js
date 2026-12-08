import { formatMoney } from '../money.js';
function csvCell(val) {
    const s = String(val);
    if (/[",\r\n]/.test(s)) {
        return `"${s.replaceAll('"', '""')}"`;
    }
    return s;
}
/**
 * Renders a metadata-only RFC 4180 CSV receipt or audit report for spreadsheets.
 */
export function renderCsvReceipt(data) {
    const rows = [];
    const models = data.kind === 'receipt' ? data.lineItems : data.byModel;
    const scope = data.kind === 'receipt' ? data.sessionId : data.windowLabel;
    rows.push([
        'receipt_number',
        'kind',
        'host',
        'scope',
        'model',
        'display_name',
        'provider',
        'calls',
        'input_tokens',
        'output_tokens',
        'cached_read_tokens',
        'cached_write_tokens',
        'reasoning_tokens',
        'subagent_tokens',
        'tool_tokens',
        'total_tokens',
        'accuracy',
        'cost_status',
        'cost_formatted',
        'currency',
        'price_source_url',
    ].join(','));
    for (const m of models) {
        rows.push([
            data.receiptNumber,
            data.kind,
            data.host,
            scope,
            m.model,
            m.displayName,
            m.provider,
            m.calls,
            m.inputTokens,
            m.outputTokens,
            m.cachedReadTokens,
            m.cachedWriteTokens,
            m.reasoningTokens,
            m.subagentTokens,
            m.toolTokens,
            m.totalTokens,
            m.accuracy,
            m.costStatus,
            m.costStatus === 'KNOWN' ? formatMoney(m.totalCostPico, data.currency) : 'PRICE UNKNOWN',
            data.currency.code,
            m.priceSourceUrl ?? '',
        ]
            .map(csvCell)
            .join(','));
    }
    rows.push([
        data.receiptNumber,
        data.kind,
        data.host,
        scope,
        'TOTAL',
        'Grand Total',
        'all',
        data.totals.calls,
        data.totals.inputTokens,
        data.totals.outputTokens,
        data.totals.cachedReadTokens,
        data.totals.cachedWriteTokens,
        data.totals.reasoningTokens,
        data.totals.subagentTokens,
        data.totals.toolTokens,
        data.totals.totalTokens,
        data.accuracy,
        data.unknownModels.length > 0 ? 'PARTIAL' : 'KNOWN',
        formatMoney(data.totals.grandTotalPico, data.currency),
        data.currency.code,
        '',
    ]
        .map(csvCell)
        .join(','));
    return rows.join('\n') + '\n';
}
//# sourceMappingURL=csv.js.map