import { formatMoney } from '../money.js';
import type { AnyReceipt, ModelUsageLine } from '../types.js';

function serializeModelLine(m: ModelUsageLine, data: AnyReceipt): Record<string, unknown> {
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
    costFormatted:
      m.costStatus === 'KNOWN' ? formatMoney(m.totalCostPico, data.currency) : 'PRICE UNKNOWN',
    inputCostFormatted:
      m.costStatus === 'KNOWN' ? formatMoney(m.inputCostPico, data.currency) : null,
    outputCostFormatted:
      m.costStatus === 'KNOWN' ? formatMoney(m.outputCostPico, data.currency) : null,
    cachedCostFormatted:
      m.costStatus === 'KNOWN' ? formatMoney(m.cachedCostPico, data.currency) : null,
    cacheSavingsFormatted:
      m.costStatus === 'KNOWN' ? formatMoney(m.cacheSavingsPico, data.currency) : null,
    inputCostPicoUsd: m.inputCostPico.toString(),
    outputCostPicoUsd: m.outputCostPico.toString(),
    cachedCostPicoUsd: m.cachedCostPico.toString(),
    cacheSavingsPicoUsd: m.cacheSavingsPico.toString(),
    totalCostPicoUsd: m.totalCostPico.toString(),
    ratesPerMillion: m.ratesPerMillion ?? null,
    priceSourceUrl: m.priceSourceUrl ?? null,
    priceRetrievedOn: m.priceRetrievedOn ?? null,
    isOverride: m.isOverride ?? false,
  };
}

export function renderJsonReceipt(data: AnyReceipt): string {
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
      inputCostFormatted: formatMoney(data.totals.inputCostPico, data.currency),
      outputCostFormatted: formatMoney(data.totals.outputCostPico, data.currency),
      cachedCostFormatted: formatMoney(data.totals.cachedCostPico, data.currency),
      cacheSavingsFormatted: formatMoney(data.totals.cacheSavingsPico, data.currency),
      subtotalFormatted: formatMoney(data.totals.subtotalPico, data.currency),
      grandTotalFormatted: formatMoney(data.totals.grandTotalPico, data.currency),
      inputCostPicoUsd: data.totals.inputCostPico.toString(),
      outputCostPicoUsd: data.totals.outputCostPico.toString(),
      cachedCostPicoUsd: data.totals.cachedCostPico.toString(),
      cacheSavingsPicoUsd: data.totals.cacheSavingsPico.toString(),
      subtotalPicoUsd: data.totals.subtotalPico.toString(),
      grandTotalPicoUsd: data.totals.grandTotalPico.toString(),
    },
    ...(data.budget ? { budget: data.budget } : {}),
    roundingRule: data.roundingRule,
    disclaimer: data.disclaimer,
    integrityHash: data.integrityHash,
  };

  if (data.kind === 'receipt') {
    return JSON.stringify(
      {
        ...base,
        projectName: data.projectName,
        sessionId: data.sessionId,
        lineItems: data.lineItems.map((m) => serializeModelLine(m, data)),
      },
      null,
      2
    );
  }

  return JSON.stringify(
    {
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
    },
    null,
    2
  );
}
