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
  totalCostPicoUsd: string;
  ratesPerMillion?: ModelRatePayload | null;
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

interface ThemePalettePayload {
  backdrop: string;
  paper: string;
  ink: string;
  muted: string;
  accent: string;
  divider: string;
  badgeBg: string;
  warningBg: string;
  warningInk: string;
  shadow: string;
}

interface ThemePayload {
  id: string;
  fontFamily: string;
  light: ThemePalettePayload;
  dark: ThemePalettePayload;
}

interface ReceiptPayload {
  kind: 'receipt' | 'audit';
  billOnly?: boolean;
  receiptNumber: string;
  generatedAt: string;
  host: string;
  themeId?: string;
  theme?: ThemePayload;
  wordmark?: string;
  tagline?: string;
  projectName?: string;
  sessionId?: string;
  windowLabel?: string;
  timezone?: string;
  weekStartsOn?: string;
  periodStart: string;
  periodEnd: string;
  currency: { code: string; symbol: string };
  accuracy: string;
  totals: {
    calls: number;
    totalTokens: number;
    subtotalFormatted?: string;
    cacheSavingsFormatted?: string;
    cacheSavingsPicoUsd?: string;
    grandTotalFormatted: string;
  };
  budget?: BudgetPayload;
  warnings?: string[];
  lineItems?: ModelLinePayload[];
  byModel?: ModelLinePayload[];
  byProject?: ProjectPayload[];
  integrityHash?: string;
  roundingRule?: string;
  disclaimer?: string;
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
  if (
    r.cachedWritePerMillion !== undefined &&
    (m.cachedWriteTokens > 0 || r.cachedReadPerMillion === undefined)
  ) {
    parts.push(`c-wr ${fmtRate(r.cachedWritePerMillion)}`);
  }
  return `rate/1M: ${parts.join(' · ')}`;
}

function renderBarcodeSvg(hexHash: string): string {
  const clean = hexHash
    .replace(/[^0-9a-f]/gi, '')
    .slice(0, 32)
    .padEnd(32, '0');
  const modules: number[] = [2, 1, 1, 2];
  for (let i = 0; i < clean.length; i++) {
    const nibble = Number.parseInt(clean[i] ?? '0', 16);
    modules.push(((nibble >> 2) & 0x3) + 1);
    modules.push((nibble & 0x3) + 1);
  }
  modules.push(2, 1, 2);

  const totalW = modules.reduce((acc, w) => acc + w * 2, 0);
  const bars: string[] = [];
  let x = 0;
  for (let i = 0; i < modules.length; i++) {
    const w = (modules[i] ?? 1) * 2;
    if (i % 2 === 0) {
      bars.push(`<rect x="${x}" y="0" width="${w}" height="32" fill="currentColor" />`);
    }
    x += w;
  }
  return `<svg class="barcode-svg" viewBox="0 0 ${totalW} 32" width="${totalW}" height="32" aria-hidden="true">${bars.join('')}</svg>`;
}

const rootEl = document.getElementById('app')!;
const app = new App({ name: 'Receipt', version: '0.1.0' }, {});

let currentPayload: ReceiptPayload | undefined;
let currentWindow: 'session' | 'today' | 'week' | 'month' | 'all' = 'session';
let currentAllHosts = false;
let lastHostHint: string | undefined;
let lastSessionIdHint: string | undefined;

function isDarkModeActive(): boolean {
  const cur = document.documentElement.getAttribute('data-theme');
  if (cur === 'dark') return true;
  if (cur === 'light') return false;
  return Boolean(
    typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
  );
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    return `rgba(31, 41, 55, ${alpha})`;
  }
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function pickContrastInk(hex: string): string {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return '#ffffff';
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.58 ? '#111827' : '#ffffff';
}

function applyReceiptThemePalette(theme?: ThemePayload): void {
  if (!theme) return;
  const dark = isDarkModeActive();
  const palette = dark ? theme.dark : theme.light;
  const style = document.documentElement.style;
  style.setProperty('--backdrop', palette.backdrop);
  style.setProperty('--paper', palette.paper);
  style.setProperty('--ink', palette.ink);
  style.setProperty('--muted', palette.muted);
  style.setProperty('--accent', palette.accent);
  style.setProperty('--accent-ink', pickContrastInk(palette.accent));
  style.setProperty('--accent-soft', hexToRgba(palette.accent, dark ? 0.18 : 0.12));
  style.setProperty('--divider', palette.divider);
  style.setProperty('--badge-bg', palette.badgeBg);
  style.setProperty('--warn-bg', palette.warningBg);
  style.setProperty('--warn-ink', palette.warningInk);
  style.setProperty('--shadow', palette.shadow);
  if (theme.fontFamily) {
    style.setProperty('--font-mono', theme.fontFamily);
  }
}

function currentThemeLabel(): string {
  return isDarkModeActive() ? 'Light' : 'Dark';
}

function renderLoading(message: string): void {
  rootEl.innerHTML = `<div class="receipt-wrap"><div class="loading"><span class="dot"></span> ${esc(message)}</div></div>`;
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

function renderDashboard(data: ReceiptPayload): void {
  currentPayload = data;
  applyReceiptThemePalette(data.theme);
  if (data.kind === 'receipt') {
    currentWindow = 'session';
  }
  const models = data.kind === 'receipt' ? (data.lineItems ?? []) : (data.byModel ?? []);
  const maxCost = models.reduce((mx, m) => {
    const val = Number(BigInt(m.totalCostPicoUsd || '0'));
    return val > mx ? val : mx;
  }, 0);

  const wordmark = data.wordmark ?? `${data.host.toUpperCase()} // RECEIPT`;
  const tagline = data.tagline ?? 'LOCAL AGENT WORKSPACE REGISTER';
  const subtotalText = data.totals.subtotalFormatted ?? data.totals.grandTotalFormatted;
  const hasCacheSaved = Boolean(
    data.totals.cacheSavingsPicoUsd &&
      BigInt(data.totals.cacheSavingsPicoUsd) > 0n &&
      data.totals.cacheSavingsFormatted
  );

  const metaHtml =
    data.kind === 'receipt'
      ? `
      <span class="meta-label">RECEIPT #</span><span class="meta-val"><strong>${esc(data.receiptNumber)}</strong></span>
      <span class="meta-label">ACCURACY</span><span class="meta-val"><span class="badge">${esc(data.accuracy)}</span></span>
      <span class="meta-label">HOST</span><span class="meta-val">${esc(data.host)}</span>
      <span class="meta-label">PROJECT</span><span class="meta-val">${esc(data.projectName ?? 'session')}</span>
      <span class="meta-label">SESSION</span><span class="meta-val">${esc(data.sessionId ?? '')}</span>
      <span class="meta-label">PERIOD</span><span class="meta-val">${esc(data.periodStart.slice(0, 10))} &rarr; ${esc(data.periodEnd.slice(0, 10))}</span>`
      : `
      <span class="meta-label">RECEIPT #</span><span class="meta-val"><strong>${esc(data.receiptNumber)}</strong></span>
      <span class="meta-label">ACCURACY</span><span class="meta-val"><span class="badge">${esc(data.accuracy)}</span></span>
      <span class="meta-label">HOST</span><span class="meta-val">${esc(data.host === 'all' ? 'All Installed Apps' : data.host)}</span>
      <span class="meta-label">AUDIT</span><span class="meta-val"><strong>${esc(data.windowLabel ?? 'Audit')}</strong></span>`;

  const modelRows =
    models.length === 0
      ? '<div class="empty">No model usage events recorded.</div>'
      : models
          .map((m) => {
            const pct =
              maxCost > 0 && m.costStatus === 'KNOWN'
                ? Math.max(4, Math.round((Number(BigInt(m.totalCostPicoUsd || '0')) / maxCost) * 100))
                : 0;
            const rateText = buildRateSummary(m);
            const extraBits: string[] = [];
            if (m.cachedReadTokens > 0) extraBits.push(`cache-rd ${fmtNum(m.cachedReadTokens)}`);
            if (m.cachedWriteTokens > 0) extraBits.push(`cache-wr ${fmtNum(m.cachedWriteTokens)}`);
            if (m.reasoningTokens > 0) extraBits.push(`think ${fmtNum(m.reasoningTokens)}`);

            return `<div class="model-item">
              <div class="model-top">
                <span class="model-name">${esc(m.displayName)} <span class="badge-mini">${esc(m.accuracy)}</span></span>
                <span class="model-cost ${m.costStatus === 'UNKNOWN' ? 'unk' : ''}">${esc(m.costFormatted)}</span>
              </div>
              ${rateText ? `<div class="model-rate">${esc(rateText)}</div>` : ''}
              <div class="model-meta">${fmtNum(m.calls)} call${m.calls === 1 ? '' : 's'} &middot; in ${fmtNum(m.inputTokens)} &middot; out ${fmtNum(m.outputTokens)}</div>
              ${extraBits.length > 0 ? `<div class="model-meta">${esc(extraBits.join(' · '))}</div>` : ''}
              ${pct > 0 ? `<div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>` : ''}
            </div>`;
          })
          .join('');

  const projectRows =
    data.kind === 'audit' && data.byProject && data.byProject.length > 0
      ? `
      <hr class="solid" />
      <div class="section-head"><span>BY PROJECT</span><span>SESS / COST</span></div>
      <hr class="dashed" />
      ${data.byProject
        .slice(0, 8)
        .map(
          (p) => `<div class="mini-row">
            <span>${esc(p.projectName)} <span class="muted">[${esc(p.host)}]</span></span>
            <span>${fmtNum(p.sessionsCount)}s &middot; <strong>${esc(p.costFormatted)}</strong></span>
          </div>`
        )
        .join('')}`
      : '';

  const budgetHtml = data.budget
    ? `<div class="budget-box ${data.budget.exceeded ? 'budget-over' : ''}">
        <div class="totals-row">
          <span>Budget (${esc(data.budget.period)})</span>
          <strong>${esc(data.budget.spentUsd)} / ${esc(data.budget.limitUsd)} (${esc(data.budget.percentUsed)}%)</strong>
        </div>
        <div class="bar-track"><div class="bar-fill" style="width:${Math.min(100, data.budget.percentUsed)}%"></div></div>
      </div>`
    : '';

  const warningsHtml =
    data.warnings && data.warnings.length > 0
      ? `<div class="warn-box">${data.warnings.map((w) => `<div>! ${esc(w)}</div>`).join('')}</div>`
      : '';

  const hashHex = data.integrityHash ?? data.receiptNumber.replace(/[^0-9a-f]/gi, '');
  const tabs: Array<{ id: typeof currentWindow; label: string }> = [
    { id: 'session', label: 'Session' },
    { id: 'today', label: 'Today' },
    { id: 'week', label: 'Week' },
    { id: 'month', label: 'Month' },
    { id: 'all', label: 'All' },
  ];

  const isBillOnly = Boolean(data.billOnly);
  const toolbarHtml = isBillOnly
    ? ''
    : `
    <div class="toolbar">
      <div class="tab-group">
        ${tabs
          .map(
            (t) =>
              `<button type="button" class="tab ${currentWindow === t.id ? 'active' : ''}" data-win="${t.id}">${t.label}</button>`
          )
          .join('')}
      </div>
      <div class="util-group">
        <button type="button" class="pill ${currentAllHosts ? 'active' : ''}" id="toggle-hosts">${currentAllHosts ? 'All Apps' : 'This App'}</button>
        <button type="button" class="pill" id="btn-theme">${currentThemeLabel()}</button>
      </div>
    </div>`;

  const actionsHtml = isBillOnly
    ? data.filePath
      ? `
        <div class="actions">
          <button type="button" class="btn primary btn-block" id="btn-open">Open HTML Receipt</button>
        </div>
        <div class="toast" id="toast"></div>`
      : '<div class="toast" id="toast"></div>'
    : `
        <div class="actions">
          ${data.markdownText ? '<button type="button" class="btn" id="btn-md">Copy MD</button>' : ''}
          ${data.csvText ? '<button type="button" class="btn" id="btn-csv">Copy CSV</button>' : ''}
          ${data.filePath ? '<button type="button" class="btn primary" id="btn-open">Open HTML</button>' : ''}
        </div>
        <div class="toast" id="toast"></div>`;

  rootEl.innerHTML = `
    ${toolbarHtml}

    <div class="receipt-wrap">
      <div class="zigzag zigzag-top" aria-hidden="true"></div>
      <article class="paper">
        <header>
          <h1 class="wordmark">${esc(wordmark)}</h1>
          <p class="tagline">${esc(tagline)}</p>
        </header>
        <hr class="dashed" />
        <section class="meta-grid">${metaHtml}</section>
        <hr class="solid" />
        <div class="section-head"><span>MODEL / TOKEN USAGE</span><span>EST. COST</span></div>
        <hr class="dashed" />
        <div class="models-list">${modelRows}</div>
        ${projectRows}
        <hr class="solid" />
        <div class="totals-row"><span class="muted">Total Calls</span><span>${fmtNum(data.totals.calls)}</span></div>
        <div class="totals-row"><span class="muted">Total Tokens</span><span>${fmtNum(data.totals.totalTokens)}</span></div>
        <div class="totals-row"><span class="muted">Subtotal</span><span>${esc(subtotalText)}</span></div>
        ${
          hasCacheSaved
            ? `<div class="totals-row"><span class="muted">Cache Saved</span><span>${esc(data.totals.cacheSavingsFormatted)}</span></div>`
            : ''
        }
        <hr class="dashed" />
        <div class="grand-total">
          <span class="label">TOTAL (${esc(data.currency.code)})</span>
          <span class="amount">${esc(data.totals.grandTotalFormatted)}</span>
        </div>
        ${budgetHtml}
        <hr class="solid" />
        ${warningsHtml}
        <div class="barcode-block">
          ${renderBarcodeSvg(hashHex)}
          <div class="barcode-caption">SHA256:${esc(hashHex.slice(0, 24).toUpperCase())}</div>
        </div>
        ${actionsHtml}
        <hr class="dashed" />
        <footer>
          <p><strong>ROUNDING:</strong> ${esc(data.roundingRule ?? 'Exact integer pico-dollar math; half-up rounding.')}</p>
          <p>${esc(data.disclaimer ?? 'ESTIMATE FOR PERSONAL BOOKKEEPING ONLY — NOT AN INVOICE.')}</p>
        </footer>
      </article>
      <div class="zigzag zigzag-bottom" aria-hidden="true"></div>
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

  document.getElementById('btn-theme')?.addEventListener('click', () => {
    const root = document.documentElement;
    root.setAttribute('data-theme', isDarkModeActive() ? 'light' : 'dark');
    applyReceiptThemePalette(currentPayload?.theme);
    const btn = document.getElementById('btn-theme');
    if (btn) btn.textContent = currentThemeLabel();
  });

  document.getElementById('btn-md')?.addEventListener('click', () => {
    if (currentPayload?.markdownText) void copyText(currentPayload.markdownText, 'Markdown');
  });

  document.getElementById('btn-csv')?.addEventListener('click', () => {
    if (currentPayload?.csvText) void copyText(currentPayload.csvText, 'CSV');
  });

  document.getElementById('btn-open')?.addEventListener('click', async () => {
    if (!currentPayload?.filePath) return;
    const fileUri = toFileUri(currentPayload.filePath);
    const hostAgent = String(app.getHostContext()?.userAgent ?? '').toLowerCase();
    const caps = app.getHostCapabilities();

    if (hostAgent.includes('antigravity')) {
      try {
        const res = await app.request(
          {
            method: 'com.google.antigravity/toggle-aux-pane',
            params: { tabType: 'fileView', uri: fileUri },
          } as never,
          undefined as never
        );
        if (!(res as { isError?: boolean })?.isError) return;
      } catch {
        // Fall through to standard MCP Apps openLink
      }
    }

    if (caps?.openLinks) {
      try {
        const res = await app.openLink({ url: fileUri });
        if (!res?.isError) return;
      } catch {
        // Fall through to Antigravity/window fallback
      }
    }

    try {
      const res = await app.request(
        {
          method: 'com.google.antigravity/toggle-aux-pane',
          params: { tabType: 'fileView', uri: fileUri },
        } as never,
        undefined as never
      );
      if (!(res as { isError?: boolean })?.isError) return;
    } catch {
      // Ignore if host is not Antigravity
    }

    const opened = window.open(fileUri, '_blank', 'noopener');
    if (!opened) {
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
  renderLoading('Printing thermal register...');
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
  applyReceiptThemePalette(currentPayload?.theme);
  const btn = document.getElementById('btn-theme');
  if (btn) btn.textContent = currentThemeLabel();
};

if (typeof window !== 'undefined' && window.matchMedia) {
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    applyReceiptThemePalette(currentPayload?.theme);
    const btn = document.getElementById('btn-theme');
    if (btn) btn.textContent = currentThemeLabel();
  });
}

async function boot(): Promise<void> {
  renderLoading('Connecting to Receipt register...');
  await app.connect();
  const ctx = app.getHostContext();
  if (ctx?.theme) applyDocumentTheme(ctx.theme);
  if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
}

void boot();
