import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import esbuild from 'esbuild';

const entry = resolve('ui-src', 'mcp-app.ts');
const outHtml = resolve('ui', 'receipt-app.html');

function buildZigZagClipPolygon(flip) {
  const teeth = 56;
  const pts = [];
  for (let i = 0; i <= teeth; i++) {
    const x = ((i / teeth) * 100).toFixed(3);
    const y = flip ? (i % 2 === 0 ? '0%' : '100%') : i % 2 === 0 ? '100%' : '0%';
    pts.push(`${x}% ${y}`);
  }
  return `polygon(${pts.join(', ')})`;
}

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
      --backdrop: #e9e5dc;
      --paper: #fdfbf7;
      --ink: #18181b;
      --muted: #52525b;
      --accent: #1f2937;
      --accent-ink: #ffffff;
      --accent-soft: rgba(31, 41, 55, 0.12);
      --divider: #a1a1aa;
      --badge-bg: #f4f0e8;
      --warn-bg: #fef3c7;
      --warn-ink: #92400e;
      --danger: #dc2626;
      --shadow: rgba(24, 24, 27, 0.16);
      --font-mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      --paper-grain: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='120' height='120' filter='url(%23n)' opacity='0.03'/%3E%3C/svg%3E");
    }
    @media (prefers-color-scheme: dark) {
      :root:not([data-theme="light"]) {
        --backdrop: #0c0d10;
        --paper: #17191f;
        --ink: #f4f4f5;
        --muted: #b4b4be;
        --accent: #e4e4e7;
        --accent-ink: #111827;
        --accent-soft: rgba(228, 228, 231, 0.16);
        --divider: #44444e;
        --badge-bg: #252832;
        --warn-bg: #3b2608;
        --warn-ink: #fde68a;
        --shadow: rgba(0, 0, 0, 0.55);
      }
    }
    :root[data-theme="dark"] {
      --backdrop: #0c0d10;
      --paper: #17191f;
      --ink: #f4f4f5;
      --muted: #b4b4be;
      --accent: #e4e4e7;
      --accent-ink: #111827;
      --accent-soft: rgba(228, 228, 231, 0.16);
      --divider: #44444e;
      --badge-bg: #252832;
      --warn-bg: #3b2608;
      --warn-ink: #fde68a;
      --shadow: rgba(0, 0, 0, 0.55);
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 14px 12px 24px;
      background: var(--backdrop);
      color: var(--ink);
      font-family: var(--font-mono);
      font-variant-numeric: tabular-nums;
      display: flex;
      flex-direction: column;
      align-items: center;
    }
    #app {
      width: 100%;
      max-width: 468px;
    }
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 6px;
      margin-bottom: 12px;
    }
    .tab-group, .util-group {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
    }
    .tab, .pill, .btn {
      font-family: var(--font-mono);
      font-size: 10.5px;
      font-weight: 600;
      padding: 5px 8px;
      border-radius: 999px;
      border: 1px solid var(--divider);
      background: var(--paper);
      color: var(--ink);
      cursor: pointer;
    }
    .tab:hover, .pill:hover, .btn:hover {
      border-color: var(--accent);
    }
    .tab.active, .pill.active, .btn.primary {
      background: var(--accent);
      border-color: var(--accent);
      color: var(--accent-ink);
      font-weight: 700;
    }
    .btn.btn-block {
      width: 100%;
      padding: 8px 12px;
      font-size: 11px;
      border-radius: 7px;
      text-align: center;
    }
    .receipt-wrap {
      width: 100%;
      filter: drop-shadow(0 12px 24px var(--shadow));
    }
    .zigzag {
      display: block;
      width: 100%;
      height: 8px;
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
      background-color: var(--paper);
      background-image: var(--paper-grain);
      padding: 22px 22px 20px;
    }
    .loading {
      padding: 18px;
      display: flex;
      align-items: center;
      gap: 8px;
      color: var(--muted);
      font-size: 12px;
      background: var(--paper);
      border: 1px dashed var(--divider);
    }
    .dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--accent);
      display: inline-block;
    }
    header {
      text-align: center;
      margin-bottom: 12px;
    }
    .wordmark {
      margin: 0;
      font-size: 18px;
      font-weight: 800;
      letter-spacing: 0.08em;
      color: var(--accent);
    }
    .tagline {
      margin: 5px 0 0;
      font-size: 9.5px;
      letter-spacing: 0.14em;
      color: var(--muted);
    }
    hr.dashed {
      border: none;
      border-top: 1px dashed var(--divider);
      margin: 11px 0;
    }
    hr.solid {
      border: none;
      border-top: 2px solid var(--divider);
      margin: 11px 0;
    }
    .meta-grid {
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 4px 12px;
      font-size: 10.5px;
      line-height: 1.45;
    }
    .meta-label { color: var(--muted); }
    .meta-val { text-align: right; word-break: break-all; }
    .badge, .badge-mini {
      display: inline-block;
      padding: 1px 6px;
      border-radius: 3px;
      background: var(--badge-bg);
      color: var(--accent);
      font-weight: 700;
      font-size: 9.5px;
      letter-spacing: 0.04em;
      vertical-align: middle;
    }
    .section-head {
      display: flex;
      justify-content: space-between;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: var(--muted);
      margin-top: 4px;
    }
    .models-list {
      display: flex;
      flex-direction: column;
    }
    .model-item {
      padding: 7px 0;
      border-bottom: 1px dotted var(--divider);
    }
    .model-item:last-child { border-bottom: none; }
    .model-top {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 8px;
    }
    .model-name {
      font-size: 12px;
      font-weight: 700;
    }
    .model-cost {
      font-size: 12.5px;
      font-weight: 700;
      white-space: nowrap;
    }
    .model-cost.unk {
      color: var(--warn-ink);
      background: var(--warn-bg);
      padding: 1px 5px;
      border-radius: 3px;
      font-size: 9.5px;
    }
    .model-rate {
      font-size: 10.5px;
      font-weight: 700;
      color: var(--ink);
      margin-top: 3px;
    }
    .model-meta {
      font-size: 10.5px;
      color: var(--muted);
      margin-top: 2px;
    }
    .bar-track {
      height: 3px;
      background: var(--badge-bg);
      border-radius: 999px;
      overflow: hidden;
      margin-top: 5px;
    }
    .bar-fill {
      height: 100%;
      background: var(--accent);
      border-radius: 999px;
    }
    .mini-row {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      font-size: 10.5px;
      padding: 2.5px 0;
    }
    .totals-row {
      display: flex;
      justify-content: space-between;
      font-size: 11px;
      margin: 3px 0;
    }
    .grand-total {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      margin: 8px 0 4px;
      font-weight: 800;
    }
    .grand-total .label { font-size: 15px; }
    .grand-total .amount { font-size: 22px; color: var(--accent); }
    .budget-box {
      padding: 6px 8px;
      border: 1px dashed var(--divider);
      margin-top: 6px;
      font-size: 10.5px;
    }
    .budget-over {
      border-color: var(--danger);
      color: var(--danger);
    }
    .budget-over .bar-fill { background: var(--danger); }
    .warn-box {
      background: var(--warn-bg);
      color: var(--warn-ink);
      padding: 8px 10px;
      border-radius: 4px;
      font-size: 10px;
      line-height: 1.45;
      margin: 10px 0;
    }
    .barcode-block {
      text-align: center;
      margin: 12px 0 8px;
      padding: 7px 8px;
      border: 1px dashed var(--divider);
      color: var(--ink);
    }
    .barcode-svg { max-width: 100%; height: 32px; }
    .barcode-caption {
      font-size: 8.5px;
      letter-spacing: 0.1em;
      color: var(--muted);
      margin-top: 4px;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 6px;
      margin: 10px 0 6px;
    }
    .toast {
      text-align: center;
      font-size: 10px;
      color: var(--accent);
      min-height: 14px;
      opacity: 0;
      transition: opacity 0.15s ease;
    }
    .toast.visible { opacity: 1; }
    footer {
      font-size: 9px;
      line-height: 1.45;
      color: var(--muted);
      text-align: center;
      margin-top: 6px;
    }
    footer p { margin: 4px 0; }
    .muted { color: var(--muted); }
    .empty { color: var(--muted); text-align: center; padding: 10px 0; font-size: 11px; }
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
