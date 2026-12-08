import { createWriteStream, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import PDFDocument from 'pdfkit';

const outPath = resolve('docs', 'INSTALL_GUIDE.pdf');
mkdirSync(dirname(outPath), { recursive: true });

const doc = new PDFDocument({
  size: 'A4',
  margins: { top: 48, bottom: 48, left: 54, right: 54 },
  info: {
    Title: 'Receipt Plugin - Simple Installation Guide (Zero Terminal Required)',
    Author: 'anshulrpandhare',
    Subject: 'Plain-English installation guide for Receipt',
  },
});

const stream = createWriteStream(outPath);
doc.pipe(stream);

const INK = '#18181b';
const MUTED = '#52525b';
const ACCENT = '#9a3412';
const BOX_BG = '#f8f5f0';
const BOX_BORDER = '#d6cfc4';
const PAGE_W = 595.28 - 108;

function heading(title, subtitle) {
  doc.font('Helvetica-Bold').fontSize(20).fillColor(ACCENT).text(title, { width: PAGE_W });
  if (subtitle) {
    doc.moveDown(0.25);
    doc.font('Helvetica').fontSize(11).fillColor(MUTED).text(subtitle, { width: PAGE_W });
  }
  doc.moveDown(0.8);
}

function section(title) {
  doc.moveDown(0.4);
  doc.font('Helvetica-Bold').fontSize(13.5).fillColor(INK).text(title, { width: PAGE_W });
  doc
    .moveTo(54, doc.y + 3)
    .lineTo(54 + PAGE_W, doc.y + 3)
    .strokeColor(BOX_BORDER)
    .lineWidth(0.8)
    .stroke();
  doc.moveDown(0.5);
}

function body(text) {
  doc.font('Helvetica').fontSize(10.5).fillColor(INK).text(text, { width: PAGE_W, lineGap: 3 });
  doc.moveDown(0.4);
}

function codeBox(lines) {
  const text = lines.join('\n');
  doc.font('Courier').fontSize(9.5);
  const textH = doc.heightOfString(text, { width: PAGE_W - 24, lineGap: 2 });
  const boxH = textH + 18;
  const startY = doc.y;
  doc
    .save()
    .roundedRect(54, startY, PAGE_W, boxH, 5)
    .fillAndStroke(BOX_BG, BOX_BORDER)
    .restore();
  doc.fillColor(INK).text(text, 66, startY + 9, { width: PAGE_W - 24, lineGap: 2 });
  doc.y = startY + boxH + 10;
}

function bullet(label, detail) {
  doc
    .font('Helvetica-Bold')
    .fontSize(10.5)
    .fillColor(INK)
    .text(`• ${label}: `, { continued: true, width: PAGE_W, lineGap: 3 })
    .font('Helvetica')
    .fillColor(MUTED)
    .text(detail, { lineGap: 3 });
  doc.moveDown(0.2);
}

// PAGE 1
heading(
  'Receipt - Simple Installation Guide',
  'Zero-terminal setup · Local & offline · github.com/anshulrpandhare/ai-receipt'
);

body(
  'Receipt prints clear itemized bills showing which AI models you used, token counts, per-1M rates, cache savings, and API-equivalent cost, even on free or flat-rate plans. Everything stays on your computer with zero telemetry.'
);

section('Option 1 (Easiest): Let Your AI Assistant Install It');
body(
  'You do not need to open a terminal or edit files yourself. Open Antigravity, Claude Code, Codex, Gemini CLI, Cursor, or DeepSeek Harness and send this message:'
);

codeBox([
  'Install the Receipt plugin from https://github.com/anshulrpandhare/ai-receipt',
  'by following INSTALL_FOR_AI_AGENTS.md. Show me the config diff first.',
]);

section('What You Can Type Inside Chat');
bullet('!receipt', 'Bills ONLY this current chat and gives a clickable HTML link.');
bullet('!receipt export', 'Opens the interactive thermal receipt widget (Session, Today, Week, Month, All).');
bullet('!receipt audit today / week', 'Bills today or this week for ONLY the app you are in.');
bullet('!receipt audit week all', 'Bills this week across ALL your installed AI apps.');
bullet('!receipt audit all', 'Bills all-time usage in this app (including old projects).');
bullet('!receipt projects', 'Lists all current and older projects so you can bill any old project.');
bullet('!receipt project <name>', 'Bills a specific old or current project by name.');
bullet('!receipt functions', 'Shows all commands (typing an unknown flag like !receipt full shows this too).');

// PAGE 2
doc.addPage();
heading(
  'Option 2: Copy-Paste Setup in Desktop Apps (No Terminal)',
  'Paste this snippet into your app settings if you prefer manual setup.'
);

codeBox([
  '{',
  '  "mcpServers": {',
  '    "receipt": {',
  '      "command": "npx",',
  '      "args": ["-y", "github:anshulrpandhare/ai-receipt", "mcp"]',
  '    }',
  '  }',
  '}',
]);

section('Antigravity & Claude Desktop (GUI)');
bullet('Antigravity', 'Open MCP Servers -> Manage MCP Servers -> View raw config, paste "receipt", and save.');
bullet('Claude Desktop', 'Settings -> Developer -> Edit Config (claude_desktop_config.json), paste "receipt", save & restart.');
bullet('Cursor', 'Open ~/.cursor/mcp.json (or Settings -> MCP), paste "receipt", and reload Cursor.');

section('DeepSeek Harness (GUI)');
body('Open Settings -> Open configuration file (cordis.patch.yml) and add:');
codeBox([
  '- insert:',
  '    - id: mcp-receipt',
  '      name: "@deepseek-ai/dsh-mcp-client"',
  '      config:',
  '        serverName: receipt',
  '        transport: stdio',
  '        command: npx',
  '        args: ["-y", "github:anshulrpandhare/ai-receipt", "mcp"]',
]);

section('Option 3: Terminal CLI - Print Bills Straight from Any CLI');
codeBox([
  '# Quick terminal receipt + printable PDF/HTML bill in one command:',
  'npx -y github:anshulrpandhare/ai-receipt print',
  '',
  '# Install MCP + triggers across detected hosts (Claude, Gemini, Codex, Cursor, DSH, OpenCode):',
  'npx -y github:anshulrpandhare/ai-receipt install',
  '',
  '# Codex CLI:',
  'codex mcp add receipt -- npx -y github:anshulrpandhare/ai-receipt mcp',
]);

// PAGE 3
doc.addPage();
heading(
  'Supported Platforms, Privacy & Limits',
  '10 built-in platforms + honest limits so you know how your data stays private.'
);

section('Supported Apps, Extensions & CLIs');
bullet(
  'Desktop & CLI Agents',
  'Antigravity, Claude Code, Codex CLI, Gemini CLI, DeepSeek Harness (.jsonl.zstd), OpenCode, Aider'
);
bullet('IDE Extensions', 'Cursor (MCP), Cline & Roo Code (VS Code/Cursor), Continue (VS Code/JetBrains)');

section('Apps That Cannot Load Local Plugins (Unsupported Hosts)');
body(
  'Web-only and mobile chat apps run in remote browsers and cannot read files on your PC or start local plugins:'
);
bullet('Browser-only Web Apps', 'chatgpt.com, claude.ai, and gemini.google.com');
bullet('Mobile AI Apps', 'ChatGPT, Claude, and Gemini mobile apps on iOS / Android');
bullet('Claude Desktop Chat Tab', 'The Code tab logs tokens locally; plain Chat tabs do not.');

section('Privacy & Worth Calculation');
bullet('Local Only', 'Zero telemetry: transcripts and prompts never leave your machine.');
bullet('No Message Contents', 'Prompts and code are never stored or printed on any receipt.');
bullet(
  'API-Equivalent Worth',
  'Uses verified official per-million rates so you can see the value of tokens used even on free or Pro subscriptions.'
);
bullet(
  'PRICE UNKNOWN Safeguard',
  'Preview or private models without verified public pricing are marked PRICE UNKNOWN instead of guessing. Add custom rates in ~/.receipt/config.json.'
);

doc.end();
await new Promise((resolveDone, rejectDone) => {
  stream.on('finish', resolveDone);
  stream.on('error', rejectDone);
});
console.log(`Generated ${outPath}`);
