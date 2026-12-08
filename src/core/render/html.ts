import { buildBarcodeModules } from '../integrity.js';
import { formatMoney, formatWithCommas } from '../money.js';
import { loadTheme } from '../themes.js';
import type { AnyReceipt, ThemePack } from '../types.js';
import {
  formatModelCostSplit,
  formatModelExtras,
  formatModelRateSummary,
  getModelsList,
} from './helpers.js';

export interface HtmlRenderOptions {
  theme?: ThemePack;
  initialMode?: 'auto' | 'light' | 'dark';
}

function esc(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderBarcodeSvg(hexHash: string): string {
  const modules = buildBarcodeModules(hexHash);
  const totalW = modules.reduce((acc, m) => acc + m * 2, 0);
  const bars: string[] = [];
  let x = 0;
  for (let i = 0; i < modules.length; i++) {
    const w = (modules[i] ?? 1) * 2;
    if (i % 2 === 0) {
      bars.push(`<rect x="${x}" y="0" width="${w}" height="38" fill="currentColor" />`);
    }
    x += w;
  }
  return `<svg class="barcode-svg" viewBox="0 0 ${totalW} 38" width="${totalW}" height="38" aria-hidden="true">${bars.join('')}</svg>`;
}

function buildZigZagClipPolygon(flip: boolean): string {
  const teeth = 56; // 28 fine serration peaks across top and bottom edges
  const pts: string[] = [];
  if (!flip) {
    for (let i = 0; i <= teeth; i++) {
      const x = ((i / teeth) * 100).toFixed(3);
      const y = i % 2 === 0 ? '100%' : '0%';
      pts.push(`${x}% ${y}`);
    }
  } else {
    for (let i = 0; i <= teeth; i++) {
      const x = ((i / teeth) * 100).toFixed(3);
      const y = i % 2 === 0 ? '0%' : '100%';
      pts.push(`${x}% ${y}`);
    }
  }
  return `polygon(${pts.join(', ')})`;
}

function renderZigZagEdge(flip: boolean): string {
  const cls = flip ? 'zigzag zigzag-bottom' : 'zigzag zigzag-top';
  return `<div class="${cls}" aria-hidden="true"></div>`;
}

export function renderHtmlReceipt(data: AnyReceipt, options: HtmlRenderOptions = {}): string {
  const theme = options.theme ?? loadTheme(data.themeId);
  const initialMode = options.initialMode ?? 'auto';
  const models = getModelsList(data);

  const modelRows =
    models.length === 0
      ? `<tr><td colspan="2" class="muted empty-row">No model usage events recorded.</td></tr>`
      : models
          .map((m) => {
            const costStr =
              m.costStatus === 'KNOWN'
                ? formatMoney(m.totalCostPico, data.currency)
                : 'PRICE UNKNOWN';
            const costClass = m.costStatus === 'KNOWN' ? 'cost' : 'cost unknown';
            const extras = formatModelExtras(m);
            const costSplit = formatModelCostSplit(m, data.currency, ' · ');
            const rateLine = formatModelRateSummary(m, ' · ');
            return `
            <tr class="item-row">
              <td>
                <div class="model-name">${esc(m.displayName)} <span class="pill">${esc(m.accuracy)}</span></div>
                <div class="model-meta">${m.calls} call${m.calls === 1 ? '' : 's'} &middot; in ${formatWithCommas(m.inputTokens)} &middot; out ${formatWithCommas(m.outputTokens)}</div>
                ${extras.length > 0 ? `<div class="model-meta">${esc(extras.join(' · '))}</div>` : ''}
                ${costSplit ? `<div class="model-rate">${esc(costSplit)}</div>` : ''}
                ${rateLine ? `<div class="model-rate">${esc(rateLine)}</div>` : ''}
              </td>
              <td class="${costClass}">${esc(costStr)}</td>
            </tr>`;
          })
          .join('\n');

  const auditSections =
    data.kind === 'audit'
      ? `
      ${
        data.byDay.length > 0
          ? `<section aria-label="Daily Breakdown">
              <div class="section-head"><span>BY DAY</span><span>TOKENS / COST</span></div>
              <hr class="dashed" />
              <table class="mini-table">
                <tbody>
                  ${data.byDay
                    .map(
                      (d) =>
                        `<tr><td>${esc(d.dateLocal)} <span class="muted">(${d.calls}x)</span></td><td class="num">${formatWithCommas(d.totalTokens)} &middot; ${esc(formatMoney(d.costPico, data.currency))}</td></tr>`
                    )
                    .join('\n')}
                </tbody>
              </table>
            </section>`
          : ''
      }
      ${
        data.byProject.length > 0
          ? `<section aria-label="Project Breakdown">
              <div class="section-head"><span>BY PROJECT</span><span>SESS / COST</span></div>
              <hr class="dashed" />
              <table class="mini-table">
                <tbody>
                  ${data.byProject
                    .map(
                      (p) =>
                        `<tr><td>${esc(p.projectName)} <span class="muted">[${esc(p.host)}]</span></td><td class="num">${p.sessionsCount}s &middot; ${esc(formatMoney(p.costPico, data.currency))}</td></tr>`
                    )
                    .join('\n')}
                </tbody>
              </table>
            </section>`
          : ''
      }`
      : '';

  const warningsHtml =
    data.warnings.length > 0
      ? `<div class="warning-box" role="alert">${data.warnings.map((w) => `<div>&#9888; ${esc(w)}</div>`).join('')}</div>`
      : '';

  const dataAttr = initialMode === 'auto' ? '' : ` data-theme="${initialMode}"`;

  return `<!DOCTYPE html>
<html lang="en"${dataAttr}>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>AI Receipt — ${esc(data.receiptNumber)}</title>
  <style>
    :root {
      color-scheme: light dark;
      --backdrop: ${theme.light.backdrop};
      --paper: ${theme.light.paper};
      --ink: ${theme.light.ink};
      --muted: ${theme.light.muted};
      --accent: ${theme.light.accent};
      --divider: ${theme.light.divider};
      --badge-bg: ${theme.light.badgeBg};
      --warning-bg: ${theme.light.warningBg};
      --warning-ink: ${theme.light.warningInk};
      --shadow: ${theme.light.shadow};
      --edge-sheen: rgba(255, 255, 255, 0.55);
      --row-hover: rgba(0, 0, 0, 0.02);
      --font-mono: ${theme.fontFamily};
      --paper-grain: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='120' height='120' filter='url(%23n)' opacity='0.03'/%3E%3C/svg%3E");
    }
    @media (prefers-color-scheme: dark) {
      :root:not([data-theme="light"]) {
        --backdrop: ${theme.dark.backdrop};
        --paper: ${theme.dark.paper};
        --ink: ${theme.dark.ink};
        --muted: ${theme.dark.muted};
        --accent: ${theme.dark.accent};
        --divider: ${theme.dark.divider};
        --badge-bg: ${theme.dark.badgeBg};
        --warning-bg: ${theme.dark.warningBg};
        --warning-ink: ${theme.dark.warningInk};
        --shadow: ${theme.dark.shadow};
        --edge-sheen: rgba(255, 255, 255, 0.06);
        --row-hover: rgba(255, 255, 255, 0.025);
      }
    }
    :root[data-theme="dark"] {
      --backdrop: ${theme.dark.backdrop};
      --paper: ${theme.dark.paper};
      --ink: ${theme.dark.ink};
      --muted: ${theme.dark.muted};
      --accent: ${theme.dark.accent};
      --divider: ${theme.dark.divider};
      --badge-bg: ${theme.dark.badgeBg};
      --warning-bg: ${theme.dark.warningBg};
      --warning-ink: ${theme.dark.warningInk};
      --shadow: ${theme.dark.shadow};
      --edge-sheen: rgba(255, 255, 255, 0.06);
      --row-hover: rgba(255, 255, 255, 0.025);
    }

    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 28px 16px 52px;
      background: radial-gradient(circle at top, var(--edge-sheen), transparent 65%), var(--backdrop);
      color: var(--ink);
      font-family: var(--font-mono);
      font-variant-numeric: tabular-nums;
      display: flex;
      flex-direction: column;
      align-items: center;
      min-height: 100vh;
    }
    .toolbar {
      display: flex;
      gap: 10px;
      margin-bottom: 18px;
    }
    .toolbar button {
      font-family: var(--font-mono);
      font-size: 12px;
      font-weight: 600;
      padding: 7px 14px;
      border-radius: 999px;
      border: 1px solid var(--divider);
      background: var(--paper);
      color: var(--ink);
      cursor: pointer;
      transition: transform 0.12s ease, border-color 0.12s ease;
    }
    .toolbar button:hover {
      border-color: var(--accent);
      transform: translateY(-1px);
    }
    .receipt-wrap {
      width: 100%;
      max-width: 448px;
      filter: drop-shadow(0 16px 30px var(--shadow));
    }
    .zigzag {
      display: block;
      width: 100%;
      height: 9px;
      background-color: var(--paper);
      background-image: var(--paper-grain);
    }
    .zigzag-top {
      clip-path: ${buildZigZagClipPolygon(false)};
      margin-bottom: -1px;
    }
    .zigzag-bottom {
      clip-path: ${buildZigZagClipPolygon(true)};
      margin-top: -1px;
    }
    .paper {
      position: relative;
      background-color: var(--paper);
      background-image: var(--paper-grain);
      padding: 34px 26px 26px;
    }
    header {
      text-align: center;
      margin-bottom: 14px;
    }
    .wordmark {
      margin: 0;
      font-size: 19px;
      font-weight: 800;
      letter-spacing: 0.08em;
      color: var(--accent);
    }
    .tagline {
      margin: 6px 0 0;
      font-size: 10px;
      letter-spacing: 0.14em;
      color: var(--muted);
    }
    hr.dashed {
      border: none;
      border-top: 1px dashed var(--divider);
      margin: 13px 0;
    }
    hr.solid {
      border: none;
      border-top: 2px solid var(--divider);
      margin: 13px 0;
    }
    .meta-grid {
      display: grid;
      grid-template-columns: 1fr auto;
      gap: 5px 12px;
      font-size: 11px;
      line-height: 1.45;
    }
    .meta-label { color: var(--muted); }
    .meta-val { text-align: right; word-break: break-all; }
    .badge {
      display: inline-block;
      padding: 2px 7px;
      border-radius: 4px;
      background: var(--badge-bg);
      color: var(--accent);
      font-weight: 700;
      font-size: 10px;
      letter-spacing: 0.04em;
    }
    .section-head {
      display: flex;
      justify-content: space-between;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: var(--muted);
      margin-top: 10px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    .item-row:hover td { background: var(--row-hover); }
    .item-row td {
      padding: 8px 0;
      vertical-align: top;
      border-bottom: 1px dotted var(--divider);
    }
    .item-row:last-child td { border-bottom: none; }
    .model-name {
      font-size: 12.5px;
      font-weight: 700;
    }
    .pill {
      display: inline-block;
      font-size: 9px;
      padding: 1px 5px;
      border-radius: 3px;
      background: var(--badge-bg);
      color: var(--accent);
      vertical-align: middle;
      margin-left: 3px;
    }
    .model-meta {
      font-size: 10.5px;
      color: var(--muted);
      margin-top: 3px;
    }
    .model-rate {
      font-size: 9.5px;
      color: var(--muted);
      opacity: 0.88;
      margin-top: 2px;
      letter-spacing: 0.01em;
    }
    .cost {
      text-align: right;
      font-size: 13px;
      font-weight: 700;
      white-space: nowrap;
      padding-left: 10px;
    }
    .cost.unknown {
      color: var(--warning-ink);
      background: var(--warning-bg);
      padding: 2px 6px;
      border-radius: 4px;
      font-size: 10px;
    }
    .mini-table td {
      padding: 3px 0;
      font-size: 11px;
    }
    .num {
      text-align: right;
      white-space: nowrap;
    }
    .totals-row {
      display: flex;
      justify-content: space-between;
      font-size: 12px;
      margin: 4px 0;
    }
    .grand-total {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      margin: 10px 0 4px;
      font-weight: 800;
    }
    .grand-total .label { font-size: 16px; }
    .grand-total .amount { font-size: 25px; color: var(--accent); }
    .warning-box {
      background: var(--warning-bg);
      color: var(--warning-ink);
      padding: 9px 11px;
      border-radius: 6px;
      font-size: 10.5px;
      line-height: 1.45;
      margin: 12px 0;
    }
    .barcode-block {
      text-align: center;
      margin: 16px 0 12px;
      padding: 8px 10px;
      border-radius: 6px;
      border: 1px dashed var(--divider);
      color: var(--ink);
    }
    .barcode-svg { max-width: 100%; height: 38px; }
    .barcode-caption {
      font-size: 9px;
      letter-spacing: 0.1em;
      color: var(--muted);
      margin-top: 5px;
    }
    footer {
      font-size: 9.5px;
      line-height: 1.5;
      color: var(--muted);
      text-align: center;
    }
    .muted { color: var(--muted); }
    .empty-row { text-align: center; padding: 14px 0; font-size: 12px; }

    @page {
      size: A4 portrait;
      margin: 12mm;
    }
    @media print {
      :root, :root[data-theme="dark"] {
        --backdrop: #ffffff;
        --paper: #ffffff;
        --ink: #111111;
        --muted: #444444;
        --accent: #111111;
        --divider: #888888;
        --badge-bg: #eeeeee;
      }
      body {
        background: #ffffff;
        padding: 0;
      }
      .toolbar { display: none !important; }
      .receipt-wrap {
        max-width: 80mm;
        filter: none;
      }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <button type="button" id="theme-toggle">Toggle Light / Dark</button>
    <button type="button" onclick="window.print()">Print Receipt</button>
  </div>
  <main class="receipt-wrap" aria-label="AI Usage Receipt">
    ${renderZigZagEdge(false)}
    <article class="paper">
      <header>
        <h1 class="wordmark">${esc(theme.wordmark)}</h1>
        <p class="tagline">${esc(theme.tagline)}</p>
      </header>
      <hr class="dashed" />
      <section class="meta-grid" aria-label="Receipt Metadata">
        <span class="meta-label">RECEIPT #</span><span class="meta-val"><strong>${esc(data.receiptNumber)}</strong></span>
        <span class="meta-label">ACCURACY</span><span class="meta-val"><span class="badge">${esc(data.accuracy)}</span></span>
        <span class="meta-label">HOST</span><span class="meta-val">${esc(data.host)}</span>
        ${
          data.kind === 'receipt'
            ? `<span class="meta-label">PROJECT</span><span class="meta-val">${esc(data.projectName)}</span>
               <span class="meta-label">SESSION</span><span class="meta-val">${esc(data.sessionId)}</span>
               <span class="meta-label">PERIOD</span><span class="meta-val">${esc(data.periodStart.slice(0, 19))}Z &rarr; ${esc(data.periodEnd.slice(0, 19))}Z</span>`
            : `<span class="meta-label">AUDIT</span><span class="meta-val">${esc(data.windowLabel)}</span>
               <span class="meta-label">TIMEZONE</span><span class="meta-val">${esc(data.timezone)} (wk: ${esc(data.weekStartsOn)})</span>`
        }
        <span class="meta-label">ISSUED</span><span class="meta-val">${esc(data.generatedAt.slice(0, 19))}Z</span>
      </section>

      <hr class="solid" />
      <div class="section-head"><span>MODEL / TOKEN USAGE</span><span>EST. COST</span></div>
      <hr class="dashed" />

      <table aria-label="Model Usage Breakdown">
        <tbody>
          ${modelRows}
        </tbody>
      </table>

      ${auditSections}

      <hr class="solid" />
      <div class="totals-row"><span class="muted">Total Calls</span><span>${formatWithCommas(data.totals.calls)}</span></div>
      <div class="totals-row"><span class="muted">Total Tokens</span><span>${formatWithCommas(data.totals.totalTokens)}</span></div>
      <div class="totals-row"><span class="muted">Subtotal</span><span>${esc(formatMoney(data.totals.subtotalPico, data.currency))}</span></div>
      ${
        data.totals.cacheSavingsPico > 0n
          ? `<div class="totals-row"><span class="muted">Cache Saved</span><span>${esc(formatMoney(data.totals.cacheSavingsPico, data.currency))}</span></div>`
          : ''
      }
      <hr class="dashed" />
      <div class="grand-total">
        <span class="label">TOTAL (${esc(data.currency.code)})</span>
        <span class="amount">${esc(formatMoney(data.totals.grandTotalPico, data.currency))}</span>
      </div>
      ${
        data.budget
          ? `<div class="totals-row"><span class="muted">Budget (${esc(data.budget.period)})</span><span>${esc(data.budget.spentUsd)} / ${esc(data.budget.limitUsd)} (${data.budget.percentUsed}%)</span></div>`
          : ''
      }
      <hr class="solid" />

      ${warningsHtml}

      <div class="barcode-block">
        ${renderBarcodeSvg(data.integrityHash)}
        <div class="barcode-caption">SHA256:${esc(data.integrityHash.slice(0, 24).toUpperCase())}</div>
      </div>

      <hr class="dashed" />
      <footer>
        <p><strong>LEGEND:</strong> EXACT = host-reported token counts; EST = local BPE tokenizer fallback. Totals show estimated API-equivalent retail worth (even on free or flat-rate plans).</p>
        <p><strong>ROUNDING:</strong> ${esc(data.roundingRule)}</p>
        <p>${esc(data.disclaimer)}</p>
      </footer>
    </article>
    ${renderZigZagEdge(true)}
  </main>
  <script>
    (function () {
      var btn = document.getElementById('theme-toggle');
      if (!btn) return;
      function syncLabel() {
        var root = document.documentElement;
        var cur = root.getAttribute('data-theme');
        if (!cur) {
          cur = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
        }
        btn.textContent = cur === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode';
      }
      syncLabel();
      btn.addEventListener('click', function () {
        var root = document.documentElement;
        var current = root.getAttribute('data-theme');
        if (!current) {
          var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
          root.setAttribute('data-theme', prefersDark ? 'light' : 'dark');
        } else {
          root.setAttribute('data-theme', current === 'dark' ? 'light' : 'dark');
        }
        syncLabel();
      });
    })();
  </script>
</body>
</html>
`;
}
