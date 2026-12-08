import { App, applyDocumentTheme, applyHostStyleVariables } from '@modelcontextprotocol/ext-apps';

interface ModelRatePayload {
  inputPerMillion: string;
  outputPerMillion: string;
  cachedReadPerMillion?: string;
  cachedWritePerMillion?: string;
}

interface ModelLinePayload {
  model: string;
  displayName: string;
  provider: string;
  calls: number;
  inputTokens: number;
  outputTokens: number;
  cachedReadTokens: number;
  cachedWriteTokens: number;
  reasoningTokens: number;
  totalTokens: number;
  accuracy: string;
  costStatus: 'KNOWN' | 'UNKNOWN';
  costFormatted: string;
  inputCostFormatted?: string | null;
  outputCostFormatted?: string | null;
  cachedCostFormatted?: string | null;
  cacheSavingsFormatted?: string | null;
  totalCostPicoUsd: string;
  ratesPerMillion?: ModelRatePayload | null;
}

interface DayPayload {
  dateLocal: string;
  calls: number;
  totalTokens: number;
  costFormatted: string;
  costPicoUsd: string;
}

interface ProjectPayload {
  projectName: string;
  host: string;
  sessionsCount: number;
  calls: number;
  totalTokens: number;
  costFormatted: string;
  costPicoUsd: string;
}

interface BudgetPayload {
  period: string;
  limitUsd: string;
  spentUsd: string;
  remainingUsd: string;
  percentUsed: number;
  exceeded: boolean;
}

interface ReceiptPayload {
  kind: 'receipt' | 'audit';
  receiptNumber: string;
  host: string;
  projectName?: string;
  sessionId?: string;
  windowLabel?: string;
  periodStart: string;
  periodEnd: string;
  currency: { code: string; symbol: string };
  accuracy: string;
  totals: {
    calls: number;
    totalTokens: number;
    cacheSavingsFormatted?: string;
    cacheSavingsPicoUsd?: string;
    grandTotalFormatted: string;
  };
  budget?: BudgetPayload;
  warnings?: string[];
  lineItems?: ModelLinePayload[];
  byModel?: ModelLinePayload[];
  byDay?: DayPayload[];
  byProject?: ProjectPayload[];
  filePath?: string;
  csvText?: string;
  markdownText?: string;
}

function esc(val: unknown): string {
  return String(val ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function fmtNum(n: number): string {
  return Number(n || 0).toLocaleString('en-US');
}

function toFileUri(filePath: string): string {
  const norm = filePath.replace(/\\/g, '/');
  return norm.startsWith('/') ? `file://${norm}` : `file:///${norm}`;
}

const rootEl = document.getElementById('app')!;
const app = new App({ name: 'Receipt', version: '0.1.0' }, {});

let currentPayload: ReceiptPayload | undefined;
let currentWindow: 'session' | 'today' | 'week' | 'month' | 'all' = 'session';
let currentAllHosts = false;
let lastHostHint: string | undefined;
let lastSessionIdHint: string | undefined;

function renderLoading(message: string): void {
  rootEl.innerHTML = `<div class="card loading"><span class="dot"></span> ${esc(message)}</div>`;
}

function showToast(msg: string): void {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('visible');
  window.setTimeout(() => el.classList.remove('visible'), 2200);
}

async function copyText(text: string, label: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    showToast(`Copied ${label} to clipboard`);
  } catch {
    showToast(`Clipboard blocked; use CLI --${label.toLowerCase()}`);
  }
}

function fmtRate(raw: string): string {
  const s = raw.trim();
  if (!s.includes('.')) return `$${s}`;
  const [intPart = '0', fracPart = ''] = s.split('.');
  const noTrailing = fracPart.replace(/0+$/, '');
  if (!noTrailing) return `$${intPart}`;
  return `$${intPart}.${noTrailing.padEnd(2, '0')}`;
}

function buildRateSummary(m: ModelLinePayload): string {
  if (m.costStatus !== 'KNOWN' || !m.ratesPerMillion) return '';
  const r = m.ratesPerMillion;
  const parts = [`in ${fmtRate(r.inputPerMillion)}`, `out ${fmtRate(r.outputPerMillion)}`];
  if (r.cachedReadPerMillion !== undefined) parts.push(`cache ${fmtRate(r.cachedReadPerMillion)}`);
  if (r.cachedWritePerMillion !== undefined && (m.cachedWriteTokens > 0 || r.cachedReadPerMillion === undefined)) {
    parts.push(`c-wr ${fmtRate(r.cachedWritePerMillion)}`);
  }
  return `rate/1M: ${parts.join(' · ')}`;
}

function buildCostSplit(m: ModelLinePayload): string {
  if (m.costStatus !== 'KNOWN') return '';
  const parts: string[] = [];
  if (m.inputCostFormatted && (m.inputTokens > 0 || m.inputCostFormatted !== '$0.00')) {
    parts.push(`in ${m.inputCostFormatted}`);
  }
  if (m.outputCostFormatted && (m.outputTokens > 0 || m.reasoningTokens > 0 || m.outputCostFormatted !== '$0.00')) {
    parts.push(`out ${m.outputCostFormatted}`);
  }
  if (m.cachedCostFormatted && (m.cachedReadTokens + m.cachedWriteTokens > 0 || m.cachedCostFormatted !== '$0.00')) {
    parts.push(`cache ${m.cachedCostFormatted}`);
  }
  return parts.length > 0 ? `cost: ${parts.join(' · ')}` : '';
}

function renderDashboard(data: ReceiptPayload): void {
  currentPayload = data;
  if (data.kind === 'receipt') {
    currentWindow = 'session';
  }
  const models = data.kind === 'receipt' ? (data.lineItems ?? []) : (data.byModel ?? []);
  const maxCost = models.reduce((mx, m) => {
    const val = Number(BigInt(m.totalCostPicoUsd || '0'));
    return val > mx ? val : mx;
  }, 0);

  const scopeTitle =
    data.kind === 'receipt'
      ? `${data.projectName ?? 'session'} · ${data.host}`
      : `${data.windowLabel ?? 'Audit'} · ${data.host === 'all' ? 'All Apps' : data.host}`;

  const budgetHtml = data.budget
    ? `<div class="budget-box ${data.budget.exceeded ? 'budget-over' : ''}">
        <div class="budget-row">
          <span>Budget (${esc(data.budget.period)})</span>
          <strong>${esc(data.budget.spentUsd)} / ${esc(data.budget.limitUsd)} (${esc(data.budget.percentUsed)}%)</strong>
        </div>
        <div class="bar-track"><div class="bar-fill" style="width:${Math.min(100, data.budget.percentUsed)}%"></div></div>
      </div>`
    : '';

  const modelRows =
    models.length === 0
      ? '<div class="empty">No token usage recorded for this view.</div>'
      : models
          .map((m) => {
            const pct =
              maxCost > 0 && m.costStatus === 'KNOWN'
                ? Math.max(4, Math.round((Number(BigInt(m.totalCostPicoUsd || '0')) / maxCost) * 100))
                : 0;
            const cached = m.cachedReadTokens + m.cachedWriteTokens;
            const splitText = buildCostSplit(m);
            const rateText = buildRateSummary(m);
            return `<div class="model-item">
              <div class="model-top">
                <span class="model-name">${esc(m.displayName)}</span>
                <span class="model-cost ${m.costStatus === 'UNKNOWN' ? 'unk' : ''}">${esc(m.costFormatted)}</span>
              </div>
              <div class="model-meta">
                <span>${fmtNum(m.calls)} calls · in ${fmtNum(m.inputTokens)} · out ${fmtNum(m.outputTokens)}${cached > 0 ? ` · cache ${fmtNum(cached)}` : ''}</span>
                <span class="badge-mini">${esc(m.accuracy)}</span>
              </div>
              ${splitText || rateText ? `<div class="model-rate">${[splitText, rateText].filter(Boolean).map(esc).join(' &nbsp;|&nbsp; ')}</div>` : ''}
              ${pct > 0 ? `<div class="bar-track"><div class="bar-fill accent" style="width:${pct}%"></div></div>` : ''}
            </div>`;
          })
          .join('');

  const projectRows =
    data.kind === 'audit' && data.byProject && data.byProject.length > 0
      ? `<div class="sub-card">
          <div class="sub-head">Top Projects</div>
          <div class="proj-list">
            ${data.byProject
              .slice(0, 8)
              .map(
                (p) => `<div class="proj-row">
                  <span class="proj-name">${esc(p.projectName)} <span class="muted">[${esc(p.host)}]</span></span>
                  <span class="proj-val">${fmtNum(p.sessionsCount)}s · <strong>${esc(p.costFormatted)}</strong></span>
                </div>`
              )
              .join('')}
          </div>
        </div>`
      : '';

  const warningsHtml =
    data.warnings && data.warnings.length > 0
      ? `<div class="warn-box">${data.warnings.map((w) => `<div>! ${esc(w)}</div>`).join('')}</div>`
      : '';

  const tabs: Array<{ id: typeof currentWindow; label: string }> = [
    { id: 'session', label: 'Session' },
    { id: 'today', label: 'Today' },
    { id: 'week', label: 'Week' },
    { id: 'month', label: 'Month' },
    { id: 'all', label: 'All Time' },
  ];

  rootEl.innerHTML = `
    <div class="card">
      <div class="top-row">
        <div>
          <div class="eyebrow">${esc(data.receiptNumber)} · <span class="badge">${esc(data.accuracy)}</span></div>
          <div class="scope">${esc(scopeTitle)}</div>
        </div>
        <div class="grand">
          <div class="grand-label">TOTAL (${esc(data.currency.code)})</div>
          <div class="grand-val">${esc(data.totals.grandTotalFormatted)}</div>
        </div>
      </div>

      <div class="stats-strip">
        <span><strong>${fmtNum(data.totals.calls)}</strong> calls</span>
        <span><strong>${fmtNum(data.totals.totalTokens)}</strong> tokens</span>
        ${
          data.totals.cacheSavingsPicoUsd && BigInt(data.totals.cacheSavingsPicoUsd) > 0n && data.totals.cacheSavingsFormatted
            ? `<span><strong>${esc(data.totals.cacheSavingsFormatted)}</strong> cache saved</span>`
            : ''
        }
        <span>${esc(data.periodStart.slice(0, 10))} → ${esc(data.periodEnd.slice(0, 10))}</span>
      </div>

      ${budgetHtml}

      <div class="controls">
        <div class="tab-group">
          ${tabs
            .map(
              (t) =>
                `<button class="tab ${currentWindow === t.id ? 'active' : ''}" data-win="${t.id}">${t.label}</button>`
            )
            .join('')}
        </div>
        <button class="pill ${currentAllHosts ? 'active' : ''}" id="toggle-hosts">${currentAllHosts ? 'Scope: All Apps' : 'Scope: This App'}</button>
      </div>

      <div class="models-list">${modelRows}</div>
      ${projectRows}
      ${warningsHtml}

      <div class="actions">
        ${data.markdownText ? '<button class="btn" id="btn-md">Copy Markdown</button>' : ''}
        ${data.csvText ? '<button class="btn" id="btn-csv">Copy CSV</button>' : ''}
        ${data.filePath ? '<button class="btn primary" id="btn-open">Open HTML Receipt</button>' : ''}
      </div>
      <div class="toast" id="toast"></div>
    </div>
  `;

  for (const btn of rootEl.querySelectorAll<HTMLButtonElement>('[data-win]')) {
    btn.addEventListener('click', () => {
      const next = btn.dataset['win'] as typeof currentWindow;
      void reloadView(next, currentAllHosts);
    });
  }

  document.getElementById('toggle-hosts')?.addEventListener('click', () => {
    void reloadView(currentWindow === 'session' ? 'week' : currentWindow, !currentAllHosts);
  });

  document.getElementById('btn-md')?.addEventListener('click', () => {
    if (currentPayload?.markdownText) void copyText(currentPayload.markdownText, 'Markdown');
  });

  document.getElementById('btn-csv')?.addEventListener('click', () => {
    if (currentPayload?.csvText) void copyText(currentPayload.csvText, 'CSV');
  });

  document.getElementById('btn-open')?.addEventListener('click', async () => {
    if (!currentPayload?.filePath) return;
    try {
      const res = await app.request(
        {
          method: 'com.google.antigravity/toggle-aux-pane',
          params: { tabType: 'fileView', uri: toFileUri(currentPayload.filePath) },
        } as never,
        undefined as never
      );
      if ((res as { isError?: boolean })?.isError) {
        showToast(`Saved at ${currentPayload.filePath}`);
      }
    } catch {
      showToast(`Saved at ${currentPayload.filePath}`);
    }
  });
}

async function reloadView(
  win: typeof currentWindow,
  allHosts: boolean
): Promise<void> {
  currentWindow = win;
  currentAllHosts = allHosts;
  const caps = app.getHostCapabilities();
  if (!caps?.serverTools) {
    showToast('Interactive refresh unavailable in this viewer');
    return;
  }
  renderLoading(`Loading ${win} (${allHosts ? 'All Apps' : lastHostHint ?? 'current app'})...`);
  try {
    const res = await app.callServerTool({
      name: 'receipt_app_query',
      arguments: {
        window: win,
        allHosts,
        ...(lastHostHint && !allHosts ? { host: lastHostHint } : {}),
        ...(lastSessionIdHint && win === 'session' ? { sessionId: lastSessionIdHint } : {}),
      },
    });
    const sc = (res as { structuredContent?: ReceiptPayload }).structuredContent;
    if (sc) {
      renderDashboard(sc);
    } else {
      renderLoading('No data returned.');
    }
  } catch (err) {
    renderLoading(`Refresh error: ${err instanceof Error ? err.message : String(err)}`);
  }
}

app.ontoolinput = ({ arguments: args }) => {
  if (args && typeof args === 'object') {
    const rec = args as Record<string, unknown>;
    if (typeof rec['host'] === 'string' && rec['host'] !== 'all') {
      lastHostHint = rec['host'];
    }
    if (typeof rec['sessionId'] === 'string') {
      lastSessionIdHint = rec['sessionId'];
    }
    if (typeof rec['window'] === 'string') {
      const w = rec['window'].toLowerCase();
      if (w === 'today' || w === 'week' || w === 'month' || w === 'all') {
        currentWindow = w;
      }
    }
    if (rec['allHosts'] === true || rec['host'] === 'all') {
      currentAllHosts = true;
    }
  }
  renderLoading('Calculating token receipt...');
};

app.ontoolresult = (result) => {
  const sc = (result as { structuredContent?: ReceiptPayload }).structuredContent;
  if (sc) {
    renderDashboard(sc);
  }
};

app.onhostcontextchanged = (ctx) => {
  if (ctx.theme) applyDocumentTheme(ctx.theme);
  if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
};

async function boot(): Promise<void> {
  renderLoading('Connecting to Receipt server...');
  await app.connect();
  const ctx = app.getHostContext();
  if (ctx?.theme) applyDocumentTheme(ctx.theme);
  if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
}

void boot();
