import { formatMoney } from '../money.js';
function serializeModelLine(m, data) {
    return {
        model: m.model,
        displayName: m.displayName,
        provider: m.provider,
        calls: m.calls,
        inputTokens: m.inputTokens,
        outputTokens: m.outputTokens,
        cachedReadTokens: m.cachedReadTokens,
        cachedWriteTokens: m.cachedWriteTokens,
        reasoningTokens: m.reasoningTokens,
        subagentTokens: m.subagentTokens,
        toolTokens: m.toolTokens,
        totalTokens: m.totalTokens,
        accuracy: m.accuracy,
        costStatus: m.costStatus,
        costFormatted: m.costStatus === 'KNOWN' ? formatMoney(m.totalCostPico, data.currency) : 'PRICE UNKNOWN',
        totalCostPicoUsd: m.totalCostPico.toString(),
        priceSourceUrl: m.priceSourceUrl ?? null,
        priceRetrievedOn: m.priceRetrievedOn ?? null,
        isOverride: m.isOverride ?? false,
    };
}
export function renderJsonReceipt(data) {
    const base = {
        kind: data.kind,
        receiptNumber: data.receiptNumber,
        generatedAt: data.generatedAt,
        host: data.host,
        themeId: data.themeId,
        periodStart: data.periodStart,
        periodEnd: data.periodEnd,
        timezone: data.timezone,
        currency: data.currency,
        accuracy: data.accuracy,
        unknownModels: data.unknownModels,
        warnings: data.warnings,
        totals: {
            calls: data.totals.calls,
            inputTokens: data.totals.inputTokens,
            outputTokens: data.totals.outputTokens,
            cachedReadTokens: data.totals.cachedReadTokens,
            cachedWriteTokens: data.totals.cachedWriteTokens,
            reasoningTokens: data.totals.reasoningTokens,
            subagentTokens: data.totals.subagentTokens,
            toolTokens: data.totals.toolTokens,
            totalTokens: data.totals.totalTokens,
            subtotalFormatted: formatMoney(data.totals.subtotalPico, data.currency),
            grandTotalFormatted: formatMoney(data.totals.grandTotalPico, data.currency),
            subtotalPicoUsd: data.totals.subtotalPico.toString(),
            grandTotalPicoUsd: data.totals.grandTotalPico.toString(),
        },
        ...(data.budget ? { budget: data.budget } : {}),
        roundingRule: data.roundingRule,
        disclaimer: data.disclaimer,
        integrityHash: data.integrityHash,
    };
    if (data.kind === 'receipt') {
        return JSON.stringify({
            ...base,
            projectName: data.projectName,
            sessionId: data.sessionId,
            lineItems: data.lineItems.map((m) => serializeModelLine(m, data)),
        }, null, 2);
    }
    return JSON.stringify({
        ...base,
        windowLabel: data.windowLabel,
        weekStartsOn: data.weekStartsOn,
        byDay: data.byDay.map((d) => ({
            dateLocal: d.dateLocal,
            calls: d.calls,
            totalTokens: d.totalTokens,
            accuracy: d.accuracy,
            unknownModelsCount: d.unknownModelsCount,
            costFormatted: formatMoney(d.costPico, data.currency),
            costPicoUsd: d.costPico.toString(),
        })),
        byProject: data.byProject.map((p) => ({
            projectName: p.projectName,
            host: p.host,
            sessionsCount: p.sessionsCount,
            calls: p.calls,
            totalTokens: p.totalTokens,
            accuracy: p.accuracy,
            costFormatted: formatMoney(p.costPico, data.currency),
            costPicoUsd: p.costPico.toString(),
        })),
        byModel: data.byModel.map((m) => serializeModelLine(m, data)),
    }, null, 2);
}
//# sourceMappingURL=json.js.map