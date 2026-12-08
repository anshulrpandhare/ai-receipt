import { renderAsciiBarcode } from '../integrity.js';
import { formatMoney, formatWithCommas } from '../money.js';
import { loadTheme } from '../themes.js';
import type { AnyReceipt, CurrencySpec, PriceEntry, ThemePack } from '../types.js';
import {
  formatCompactUsdRate,
  formatModelCostSplit,
  formatModelExtras,
  formatModelRateSummary,
  getModelsList,
  wrapTextLines,
} from './helpers.js';

export interface TerminalRenderOptions {
  color?: boolean;
  width?: number;
  theme?: ThemePack;
}

const RESET = '\u001b[0m';
const BOLD = '\u001b[1m';
const DIM = '\u001b[2m';
const YELLOW = '\u001b[33m';

function padRight(text: string, width: number): string {
  if (text.length >= width) return text.slice(0, width);
  return text + ' '.repeat(width - text.length);
}

function twoCol(left: string, right: string, width: number): string {
  const minGap = 2;
  const maxLeft = Math.max(8, width - right.length - minGap);
  const clippedLeft = left.length > maxLeft ? `${left.slice(0, maxLeft - 1)}…` : left;
  const spaces = Math.max(1, width - clippedLeft.length - right.length);
  return `${clippedLeft}${' '.repeat(spaces)}${right}`;
}

function center(text: string, width: number): string {
  if (text.length >= width) return text.slice(0, width);
  const left = Math.floor((width - text.length) / 2);
  return `${' '.repeat(left)}${text}${' '.repeat(width - text.length - left)}`;
}

export function renderTerminalReceipt(
  data: AnyReceipt,
  options: TerminalRenderOptions = {}
): string {
  const width = Math.max(46, options.width ?? 52);
  const useColor = options.color ?? false;
  const theme = options.theme ?? loadTheme(data.themeId);
  const inner = width - 4;

  const paint = (code: string, s: string): string => (useColor ? `${code}${s}${RESET}` : s);
  const boxLine = (content: string): string => `│ ${padRight(content, inner)} │`;
  const dashed = (): string =>
    `├${'- '.repeat(Math.floor((width - 2) / 2))}${width % 2 === 1 ? '-' : ''}┤`;
  const solid = (): string => `├${'─'.repeat(width - 2)}┤`;
  const zigTop = ' ' + '/\\'.repeat(Math.floor((width - 2) / 2));
  const zigBottom = ' ' + '\\/'.repeat(Math.floor((width - 2) / 2));

  const out: string[] = [];
  out.push(zigTop);
  out.push(`┌${'─'.repeat(width - 2)}┐`);
  out.push(boxLine(''));
  out.push(boxLine(paint(theme.ansiAccent, center(theme.wordmark, inner))));
  out.push(boxLine(paint(DIM, center(theme.tagline, inner))));
  out.push(dashed());

  out.push(boxLine(twoCol(`Receipt #: ${data.receiptNumber}`, data.accuracy, inner)));
  out.push(boxLine(twoCol(`Host: ${data.host}`, data.currency.code, inner)));
  if (data.kind === 'receipt') {
    out.push(boxLine(`Project: ${data.projectName}`));
    out.push(boxLine(`Session: ${data.sessionId}`));
    out.push(boxLine(`Period:  ${data.periodStart.slice(0, 19)}Z`));
    out.push(boxLine(`     to: ${data.periodEnd.slice(0, 19)}Z`));
  } else {
    out.push(boxLine(`Audit:   ${data.windowLabel}`));
    out.push(boxLine(`TZ:      ${data.timezone} (wk: ${data.weekStartsOn})`));
  }
  out.push(boxLine(`Issued:  ${data.generatedAt.slice(0, 19)}Z`));
  out.push(solid());

  const models = getModelsList(data);
  out.push(boxLine(paint(BOLD, twoCol('MODEL / TOKEN BREAKDOWN', 'COST', inner))));
  out.push(dashed());

  if (models.length === 0) {
    out.push(boxLine(paint(DIM, 'No model usage events recorded.')));
  } else {
    for (const m of models) {
      const tag = m.accuracy === 'EXACT' ? 'EXACT' : m.accuracy === 'ESTIMATED' ? 'EST' : 'MIX';
      const costStr =
        m.costStatus === 'KNOWN' ? formatMoney(m.totalCostPico, data.currency) : 'PRICE UNKNOWN';
      const headerLeft = `${m.displayName} [${tag}]`;
      out.push(
        boxLine(
          paint(
            BOLD,
            twoCol(headerLeft, m.costStatus === 'KNOWN' ? costStr : paint(YELLOW, costStr), inner)
          )
        )
      );
      out.push(
        boxLine(
          paint(
            DIM,
            `  ${m.calls} call${m.calls === 1 ? '' : 's'} | in ${formatWithCommas(m.inputTokens)} | out ${formatWithCommas(m.outputTokens)}`
          )
        )
      );
      const extras = formatModelExtras(m);
      if (extras.length > 0) {
        for (const wline of wrapTextLines(`  ${extras.join(' | ')}`, inner)) {
          out.push(boxLine(paint(DIM, wline)));
        }
      }
      const splitLine = formatModelCostSplit(m, data.currency);
      if (splitLine) {
        for (const sline of wrapTextLines(`  ${splitLine}`, inner)) {
          out.push(boxLine(paint(DIM, sline)));
        }
      }
      const rateLine = formatModelRateSummary(m);
      if (rateLine) {
        for (const rline of wrapTextLines(`  ${rateLine}`, inner)) {
          out.push(boxLine(paint(DIM, rline)));
        }
      }
    }
  }

  if (data.kind === 'audit' && data.byDay.length > 0) {
    out.push(solid());
    out.push(boxLine(paint(BOLD, twoCol('BY DAY', 'TOKENS / COST', inner))));
    out.push(dashed());
    for (const d of data.byDay) {
      const right = `${formatWithCommas(d.totalTokens)} | ${formatMoney(d.costPico, data.currency)}`;
      out.push(boxLine(twoCol(`${d.dateLocal} (${d.calls}x)`, right, inner)));
    }
  }

  if (data.kind === 'audit' && data.byProject.length > 0) {
    out.push(solid());
    out.push(boxLine(paint(BOLD, twoCol('BY PROJECT', 'SESS / COST', inner))));
    out.push(dashed());
    for (const p of data.byProject) {
      const right = `${p.sessionsCount}s | ${formatMoney(p.costPico, data.currency)}`;
      out.push(boxLine(twoCol(`${p.projectName} [${p.host}]`, right, inner)));
    }
  }

  out.push(solid());
  out.push(boxLine(twoCol('Total Calls', formatWithCommas(data.totals.calls), inner)));
  out.push(boxLine(twoCol('Total Tokens', formatWithCommas(data.totals.totalTokens), inner)));
  out.push(
    boxLine(twoCol('Subtotal', formatMoney(data.totals.subtotalPico, data.currency), inner))
  );
  if (data.totals.cacheSavingsPico > 0n) {
    out.push(
      boxLine(
        paint(
          DIM,
          twoCol('Cache Saved', formatMoney(data.totals.cacheSavingsPico, data.currency), inner)
        )
      )
    );
  }
  out.push(dashed());
  const grandStr = formatMoney(data.totals.grandTotalPico, data.currency);
  out.push(boxLine(paint(BOLD, twoCol(`TOTAL (${data.currency.code})`, grandStr, inner))));
  if (data.budget) {
    const label = `Budget (${data.budget.period})`;
    const val = `${data.budget.spentUsd} / ${data.budget.limitUsd} (${data.budget.percentUsed}%)`;
    out.push(boxLine(twoCol(label, val, inner)));
  }
  out.push(solid());

  if (data.warnings.length > 0) {
    for (const w of data.warnings) {
      for (const line of wrapTextLines(`! ${w}`, inner)) {
        out.push(boxLine(paint(YELLOW, line)));
      }
    }
    out.push(dashed());
  }

  out.push(boxLine(paint(DIM, 'LEGEND: EXACT=host usage | EST=local BPE')));
  for (const rline of wrapTextLines(`ROUNDING: ${data.roundingRule}`, inner)) {
    out.push(boxLine(paint(DIM, rline)));
  }
  out.push(dashed());
  for (const bline of renderAsciiBarcode(data.integrityHash)) {
    out.push(boxLine(center(bline, inner)));
  }
  out.push(dashed());
  for (const dline of wrapTextLines(data.disclaimer, inner)) {
    out.push(boxLine(paint(DIM, dline)));
  }
  out.push(`└${'─'.repeat(width - 2)}┘`);
  out.push(zigBottom);

  return out.join('\n');
}

export interface CatalogTableItem {
  id: string;
  entry: PriceEntry;
  isOverride: boolean;
}

export function renderModelCatalogTable(
  items: CatalogTableItem[],
  options: { color?: boolean; limit?: number } = {}
): string {
  const useColor = options.color ?? false;
  const paint = (code: string, s: string): string => (useColor ? `${code}${s}${RESET}` : s);
  if (items.length === 0) {
    return 'No matching models found in catalog.';
  }

  const limit = options.limit ?? items.length;
  const shown = items.slice(0, limit);
  const cols = [
    Math.min(14, Math.max(8, ...shown.map((x) => x.entry.provider.length))),
    Math.min(34, Math.max(10, ...shown.map((x) => x.id.length + (x.isOverride ? 1 : 0)))),
    9,
    9,
    10,
    10,
  ] as const;

  const row = (cells: string[]): string =>
    cells
      .map((c, idx) => {
        const w = cols[idx] ?? 10;
        const truncated = c.length > w ? `${c.slice(0, w - 1)}…` : c;
        return idx >= 2 && idx <= 5 ? truncated.padStart(w) : truncated.padEnd(w);
      })
      .join('  ');

  const lines: string[] = [];
  lines.push(
    paint(BOLD, row(['PROVIDER', 'MODEL ID', 'IN /1M', 'OUT /1M', 'CACHE RD', 'CACHE WR']))
  );
  lines.push(paint(DIM, '─'.repeat(cols.reduce((a, b) => a + b, 0) + 10)));
  for (const item of shown) {
    const e = item.entry;
    const label = item.isOverride ? `${item.id}*` : item.id;
    lines.push(
      row([
        e.provider,
        label,
        formatCompactUsdRate(e.inputPerMillion),
        formatCompactUsdRate(e.outputPerMillion),
        e.cachedReadPerMillion !== undefined ? formatCompactUsdRate(e.cachedReadPerMillion) : '-',
        e.cachedWritePerMillion !== undefined ? formatCompactUsdRate(e.cachedWritePerMillion) : '-',
      ])
    );
  }
  if (items.length > shown.length) {
    lines.push(
      paint(
        DIM,
        `Showing ${shown.length} of ${items.length} models (use --limit <N> or pass a filter query).`
      )
    );
  } else {
    lines.push(
      paint(DIM, `${shown.length} model${shown.length === 1 ? '' : 's'} shown (USD per 1M tokens).`)
    );
  }
  return lines.join('\n');
}

export interface EstimateRow {
  id: string;
  displayName: string;
  provider: string;
  rates: PriceEntry;
  inputCostPico: bigint;
  outputCostPico: bigint;
  cachedCostPico: bigint;
  totalCostPico: bigint;
}

export function renderEstimateTable(
  rows: EstimateRow[],
  options: {
    inputTokens: number;
    outputTokens: number;
    cachedReadTokens: number;
    currency: CurrencySpec;
    color?: boolean;
    limit?: number;
  }
): string {
  const useColor = options.color ?? false;
  const paint = (code: string, s: string): string => (useColor ? `${code}${s}${RESET}` : s);
  if (rows.length === 0) {
    return 'No matching models found to estimate.';
  }

  const limit = options.limit ?? 20;
  const shown = rows.slice(0, limit);
  const wModel = Math.min(32, Math.max(12, ...shown.map((r) => r.id.length)));
  const wRate = 22;
  const wMoney = 9;

  const fmtLine = (c: [string, string, string, string, string, string]): string =>
    [
      (c[0].length > wModel ? `${c[0].slice(0, wModel - 1)}…` : c[0]).padEnd(wModel),
      (c[1].length > wRate ? `${c[1].slice(0, wRate - 1)}…` : c[1]).padEnd(wRate),
      c[2].padStart(wMoney),
      c[3].padStart(wMoney),
      c[4].padStart(wMoney),
      c[5].padStart(wMoney),
    ].join('  ');

  const lines: string[] = [];
  lines.push(
    paint(
      BOLD,
      `COST ESTIMATE (${options.currency.code}) · in ${formatWithCommas(options.inputTokens)} | out ${formatWithCommas(options.outputTokens)} | cache ${formatWithCommas(options.cachedReadTokens)}`
    )
  );
  lines.push(paint(DIM, '─'.repeat(wModel + wRate + wMoney * 4 + 10)));
  lines.push(
    paint(BOLD, fmtLine(['MODEL ID', 'RATES /1M (I/O/C)', 'IN COST', 'OUT COST', 'CACHE', 'TOTAL']))
  );
  for (const r of shown) {
    const rateCompact = `${formatCompactUsdRate(r.rates.inputPerMillion)}/${formatCompactUsdRate(r.rates.outputPerMillion)}/${r.rates.cachedReadPerMillion ? formatCompactUsdRate(r.rates.cachedReadPerMillion) : '-'}`;
    lines.push(
      fmtLine([
        r.id,
        rateCompact,
        formatMoney(r.inputCostPico, options.currency),
        formatMoney(r.outputCostPico, options.currency),
        formatMoney(r.cachedCostPico, options.currency),
        formatMoney(r.totalCostPico, options.currency),
      ])
    );
  }
  if (rows.length > shown.length) {
    lines.push(
      paint(DIM, `Showing top ${shown.length} cheapest of ${rows.length} matching models.`)
    );
  }
  return lines.join('\n');
}
