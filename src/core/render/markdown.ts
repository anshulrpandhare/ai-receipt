import { formatMoney, formatWithCommas } from '../money.js';
import type { AnyReceipt } from '../types.js';
import { formatModelCostSplit, formatModelRateSummary } from './helpers.js';

function mdEscape(s: string): string {
  return s.replaceAll('|', '\\|').replace(/\r?\n/g, ' ');
}

/**
 * Renders a metadata-only GitHub-Flavored Markdown table receipt or audit summary.
 */
export function renderMarkdownReceipt(data: AnyReceipt): string {
  const models = data.kind === 'receipt' ? data.lineItems : data.byModel;
  const lines: string[] = [];

  const title =
    data.kind === 'receipt'
      ? `Receipt ${data.receiptNumber} (${data.host} · ${data.projectName})`
      : `Audit ${data.receiptNumber} (${data.host} · ${data.windowLabel})`;

  lines.push(`### ${mdEscape(title)}`, '');
  lines.push(
    `- **Period:** ${data.periodStart} to ${data.periodEnd}`,
    `- **Calls / Tokens:** ${formatWithCommas(data.totals.calls)} calls · ${formatWithCommas(data.totals.totalTokens)} tokens`,
    `- **Total (${data.currency.code}):** **${formatMoney(data.totals.grandTotalPico, data.currency)}** (${data.accuracy})`
  );
  if (data.totals.cacheSavingsPico > 0n) {
    lines.push(
      `- **Prompt Cache Saved:** ${formatMoney(data.totals.cacheSavingsPico, data.currency)}`
    );
  }
  if (data.budget) {
    lines.push(
      `- **Budget (${data.budget.period}):** ${data.budget.spentUsd} / ${data.budget.limitUsd} (${data.budget.percentUsed}%${data.budget.exceeded ? ' — EXCEEDED' : ''})`
    );
  }
  lines.push('');

  lines.push(
    '| Model | Calls | Input | Output | Cached | Tokens | Cost | Cost Split | Rate (/1M) |',
    '| :--- | ---: | ---: | ---: | ---: | ---: | ---: | :--- | :--- |'
  );
  for (const m of models) {
    const cached = m.cachedReadTokens + m.cachedWriteTokens;
    const cost =
      m.costStatus === 'KNOWN' ? formatMoney(m.totalCostPico, data.currency) : '`PRICE UNKNOWN`';
    const splitRaw = formatModelCostSplit(m, data.currency, ' · ')?.replace(/^cost:\s*/, '') ?? '-';
    const rateRaw = formatModelRateSummary(m, ' · ')?.replace(/^rate\/1M:\s*/, '') ?? '-';
    lines.push(
      `| ${mdEscape(m.displayName)} | ${formatWithCommas(m.calls)} | ${formatWithCommas(m.inputTokens)} | ${formatWithCommas(m.outputTokens)} | ${formatWithCommas(cached)} | ${formatWithCommas(m.totalTokens)} | ${cost} | ${mdEscape(splitRaw)} | ${mdEscape(rateRaw)} |`
    );
  }

  if (data.kind === 'audit' && data.byProject.length > 0) {
    lines.push(
      '',
      '#### By Project',
      '',
      '| Project | Host | Sessions | Tokens | Cost |',
      '| :--- | :--- | ---: | ---: | ---: |'
    );
    for (const p of data.byProject) {
      lines.push(
        `| ${mdEscape(p.projectName)} | ${mdEscape(p.host)} | ${formatWithCommas(p.sessionsCount)} | ${formatWithCommas(p.totalTokens)} | ${formatMoney(p.costPico, data.currency)} |`
      );
    }
  }

  if (data.warnings.length > 0) {
    lines.push('', ...data.warnings.map((w) => `> **Note:** ${mdEscape(w)}`));
  }

  return lines.join('\n') + '\n';
}
