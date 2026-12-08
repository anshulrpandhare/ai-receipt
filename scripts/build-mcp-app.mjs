import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import esbuild from 'esbuild';

const entry = resolve('ui-src', 'mcp-app.ts');
const outHtml = resolve('ui', 'receipt-app.html');

const bundled = await esbuild.build({
  entryPoints: [entry],
  bundle: true,
  minify: true,
  write: false,
  format: 'iife',
  platform: 'browser',
  target: ['es2022'],
  logLevel: 'silent',
});

const jsCode = bundled.outputFiles?.[0]?.text ?? '';

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Receipt Interactive Dashboard</title>
  <style>
    :root {
      color-scheme: light dark;
      --bg: var(--color-background-primary, #f7f4ee);
      --panel: var(--color-background-secondary, #ffffff);
      --ink: var(--color-text-primary, #18181b);
      --muted: var(--color-text-secondary, #62626e);
      --border: var(--color-border-primary, #e2ddd3);
      --accent: #b45309;
      --accent-soft: rgba(180, 83, 9, 0.12);
      --warn-bg: rgba(217, 119, 6, 0.14);
      --warn-ink: #b45309;
      --danger: #dc2626;
      --font-ui: var(--font-sans, system-ui, -apple-system, sans-serif);
      --font-mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --bg: var(--color-background-primary, #121215);
        --panel: var(--color-background-secondary, #1b1b20);
        --ink: var(--color-text-primary, #f4f4f5);
        --muted: var(--color-text-secondary, #a1a1aa);
        --border: var(--color-border-primary, #2c2c34);
        --accent: #f59e0b;
        --accent-soft: rgba(245, 158, 11, 0.16);
        --warn-bg: rgba(245, 158, 11, 0.14);
        --warn-ink: #fbbf24;
      }
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 10px;
      background: transparent;
      color: var(--ink);
      font-family: var(--font-ui);
      font-size: 13px;
    }
    .card {
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 14px;
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.06);
    }
    .loading {
      display: flex;
      align-items: center;
      gap: 8px;
      color: var(--muted);
      font-family: var(--font-mono);
      font-size: 12px;
    }
    .dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--accent);
      display: inline-block;
    }
    .top-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
    }
    .eyebrow {
      font-family: var(--font-mono);
      font-size: 11px;
      color: var(--muted);
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .scope {
      font-size: 15px;
      font-weight: 700;
      margin-top: 2px;
    }
    .grand { text-align: right; }
    .grand-label {
      font-family: var(--font-mono);
      font-size: 10px;
      color: var(--muted);
    }
    .grand-val {
      font-family: var(--font-mono);
      font-size: 22px;
      font-weight: 800;
      color: var(--accent);
      font-variant-numeric: tabular-nums;
    }
    .badge, .badge-mini {
      background: var(--accent-soft);
      color: var(--accent);
      padding: 1px 6px;
      border-radius: 4px;
      font-size: 10px;
      font-weight: 700;
      font-family: var(--font-mono);
    }
    .stats-strip {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      margin: 10px 0;
      padding: 8px 10px;
      border-radius: 8px;
      background: var(--bg);
      font-family: var(--font-mono);
      font-size: 11px;
      color: var(--muted);
    }
    .stats-strip strong { color: var(--ink); }
    .controls {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      margin: 10px 0;
    }
    .tab-group { display: flex; flex-wrap: wrap; gap: 4px; }
    .tab, .pill, .btn {
      font-family: var(--font-mono);
      font-size: 11px;
      padding: 5px 9px;
      border-radius: 7px;
      border: 1px solid var(--border);
      background: var(--bg);
      color: var(--ink);
      cursor: pointer;
    }
    .tab.active, .pill.active, .btn.primary {
      background: var(--accent);
      border-color: var(--accent);
      color: #ffffff;
      font-weight: 700;
    }
    .models-list {
      display: flex;
      flex-direction: column;
      gap: 9px;
      margin-top: 8px;
    }
    .model-item {
      border-bottom: 1px dashed var(--border);
      padding-bottom: 8px;
    }
    .model-top {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      font-weight: 600;
    }
    .model-cost {
      font-family: var(--font-mono);
      font-variant-numeric: tabular-nums;
    }
    .model-cost.unk { color: var(--warn-ink); font-size: 11px; }
    .model-meta {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 3px;
      font-family: var(--font-mono);
      font-size: 11px;
      color: var(--muted);
    }
    .model-rate {
      font-family: var(--font-mono);
      font-size: 11px;
      font-weight: 700;
      color: var(--ink);
      margin-top: 3px;
    }
    .bar-track {
      height: 5px;
      background: var(--bg);
      border-radius: 999px;
      overflow: hidden;
      margin-top: 5px;
    }
    .bar-fill {
      height: 100%;
      background: var(--accent);
      border-radius: 999px;
    }
    .budget-box {
      padding: 8px 10px;
      border-radius: 8px;
      border: 1px solid var(--border);
      margin-bottom: 8px;
      font-size: 12px;
    }
    .budget-over {
      border-color: var(--danger);
      color: var(--danger);
    }
    .budget-over .bar-fill { background: var(--danger); }
    .budget-row {
      display: flex;
      justify-content: space-between;
      font-family: var(--font-mono);
      font-size: 11px;
    }
    .sub-card {
      margin-top: 10px;
      padding: 8px 10px;
      background: var(--bg);
      border-radius: 8px;
    }
    .sub-head {
      font-family: var(--font-mono);
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--muted);
      margin-bottom: 6px;
    }
    .proj-list { display: flex; flex-direction: column; gap: 4px; }
    .proj-row {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      font-size: 12px;
      font-family: var(--font-mono);
    }
    .muted { color: var(--muted); font-size: 11px; }
    .warn-box {
      margin-top: 10px;
      padding: 8px 10px;
      border-radius: 8px;
      background: var(--warn-bg);
      color: var(--warn-ink);
      font-family: var(--font-mono);
      font-size: 11px;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 12px;
    }
    .toast {
      margin-top: 8px;
      font-family: var(--font-mono);
      font-size: 11px;
      color: var(--accent);
      min-height: 16px;
      opacity: 0;
      transition: opacity 0.15s ease;
    }
    .toast.visible { opacity: 1; }
    .empty { color: var(--muted); font-style: italic; padding: 8px 0; }
  </style>
</head>
<body>
  <div id="app"></div>
  <script>${jsCode}</script>
</body>
</html>
`;

mkdirSync(dirname(outHtml), { recursive: true });
writeFileSync(outHtml, html, 'utf8');
console.log(`Built MCP App bundle -> ${outHtml} (${Buffer.byteLength(html)} bytes)`);
