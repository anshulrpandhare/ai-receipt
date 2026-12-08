import { renderAsciiBarcode } from '../integrity.js';
import { formatMoney, formatWithCommas } from '../money.js';
import { loadTheme } from '../themes.js';
import type { AnyReceipt, ThemePack } from '../types.js';
import { formatModelExtras, getModelsList, wrapTextLines } from './helpers.js';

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
