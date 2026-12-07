import { createWriteStream, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import PDFDocument from 'pdfkit';

const outPath = resolve('docs', 'INSTALL_GUIDE.pdf');
mkdirSync(dirname(outPath), { recursive: true });

const doc = new PDFDocument({
  size: 'A4',
  margins: { top: 48, bottom: 48, left: 54, right: 54 },
  info: {
    Title: 'Receipt Plugin — Simple Installation Guide (Zero Terminal Required)',
    Author: 'ai-receipt contributors',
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
const PAGE_W = 595.28 - 108; // A4 width minus left/right margins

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
  'Receipt — Simple Installation Guide',
  'Zero-terminal setup for everyday users • 100% local & offline • Version 0.1.0'
);

body(
  'Receipt is a small local plugin that prints a clear, realistic bill showing which AI models you used, how many tokens were spent, and what the session or week cost. Everything stays on your computer—zero cloud uploads, zero background servers, and no terminal required.'
);

section('Before You Start');
bullet('Node.js 20 or newer', 'Most AI desktop apps and developer setups already include Node.js.');
bullet(
  'Supported Apps',
  'Antigravity, Claude Desktop, Claude Code, Gemini CLI, Codex CLI, Cursor, and VS Code.'
);
bullet(
  'No Background App Needed',
  'Your AI app starts Receipt automatically when you ask for a bill and closes it when you exit.'
);

section('Option 1 (Easiest): Let Your AI Assistant Install It');
body(
  'You do not need to open a terminal or edit files yourself. Simply open your AI assistant (for example, Antigravity, Claude Code, Codex CLI, or Gemini CLI), paste the GitHub repository link, and send this message:'
);

codeBox([
  'Install the Receipt plugin from <GITHUB_REPO_URL> by following',
  'INSTALL_FOR_AI_AGENTS.md. Show me the config diff before changing anything.',
]);

body(
  'What happens next: your AI assistant reads INSTALL_FOR_AI_AGENTS.md, backs up your existing configuration file, shows you the exact change, and asks for your confirmation before saving.'
);

section('How to Use Receipt Inside Chat');
body('Once installed, you never need to leave your chat window. Just type one of these triggers:');
bullet('!receipt', 'Prints a bill for your current or most recent session plus a clickable HTML link.');
bullet('!receipt audit today', 'Bills everything you ran today across your local AI tools.');
bullet('!receipt audit week', 'Bills your entire week, broken down by day, project, and model.');
bullet('!receipt html / pdf / png', 'Saves a printable HTML, PDF, or PNG receipt and links it in chat.');

// PAGE 2
doc.addPage();
heading(
  'Option 2: Copy-Paste Setup in Desktop Apps (No Terminal)',
  'Use these steps if you prefer adding the plugin yourself through your app settings.'
);

body('First, copy this short JSON snippet (replace <owner>/<repo> with the GitHub repository):');
codeBox([
  '{',
  '  "mcpServers": {',
  '    "receipt": {',
  '      "command": "npx",',
  '      "args": ["-y", "github:<owner>/<repo>", "mcp"]',
  '    }',
  '  }',
  '}',
]);

section('Antigravity (GUI)');
bullet('Step 1', 'Click Additional Options (...) in the top-right panel and choose MCP Servers.');
bullet('Step 2', 'Click Manage MCP Servers, then click View raw config (opens mcp_config.json).');
bullet('Step 3', 'Paste the "receipt" entry inside "mcpServers" and save the file.');
bullet(
  'Step 4 (Optional)',
  'Copy integrations/antigravity-plugin/ to ~/.gemini/config/plugins/receipt/ so !receipt triggers work automatically.'
);

section('Claude Desktop (GUI)');
bullet('Step 1', 'Open Claude Desktop -> Settings (Ctrl+, on Windows or Cmd+, on macOS).');
bullet('Step 2', 'Choose Developer on the left -> click Edit Config (opens claude_desktop_config.json).');
bullet('Step 3', 'Paste the "receipt" entry inside "mcpServers", save, and restart Claude Desktop.');

section('Cursor / VS Code (GUI)');
bullet('Step 1', 'Open Settings -> Tools & Integrations / MCP -> Add New MCP Server.');
bullet(
  'Step 2',
  'Select Command (stdio), set command to npx and args to -y github:<owner>/<repo> mcp.'
);

section('Option 3: Optional One-Line Setup for CLI Apps');
body(
  'If you already use Codex CLI or Gemini CLI inside a terminal, you can register Receipt with one line:'
);
codeBox([
  '# Codex CLI:',
  'codex mcp add receipt -- npx -y github:<owner>/<repo> mcp',
  '',
  '# Gemini CLI (preview changes first, then apply):',
  'npx -y github:<owner>/<repo> install --host gemini-cli --dry-run',
  'npx -y github:<owner>/<repo> install --host gemini-cli',
]);

// PAGE 3
doc.addPage();
heading(
  'Unsupported Apps, Privacy & Quick Help',
  'Honest limits so you know exactly what works and how your data is protected.'
);

section('Apps That Cannot Load Local Plugins (Unsupported Hosts)');
body(
  'Web-only and mobile chat apps run inside remote cloud browsers and cannot read files on your computer or start local MCP plugins. Receipt will NOT work inside:'
);
bullet('Browser-only ChatGPT', 'chatgpt.com in a web browser');
bullet('Browser-only Claude.ai', 'claude.ai in a web browser');
bullet('Browser-only Gemini', 'gemini.google.com in a web browser');
bullet('Mobile AI Apps', 'iOS and Android apps for ChatGPT, Claude, or Gemini');
body(
  'Tip: If you export a conversation as Markdown or JSON from a web app, you can still generate an estimated receipt from an MCP-enabled desktop app by passing its filePath.'
);

section('Privacy & Accuracy Guarantee');
bullet('100% Local', 'Receipt makes zero network calls and sends zero telemetry.');
bullet('No Message Contents', 'Your prompts and code are never stored or printed on any receipt.');
bullet(
  'Price Unknown Protection',
  'If a model has no verified public price, Receipt marks it PRICE UNKNOWN and excludes it from totals rather than guessing.'
);
bullet(
  'Estimates Only',
  'Receipts are for personal bookkeeping only, not official invoices or tax documents.'
);

section('How to Uninstall');
body(
  'Open the same config file you edited above, delete the "receipt" block (or restore your .receipt-bak-* backup file), and remove any command/skill files under ~/.claude/commands/, ~/.gemini/commands/, ~/.agents/skills/receipt/, or ~/.gemini/config/plugins/receipt/.'
);

doc.end();
await new Promise((resolveDone, rejectDone) => {
  stream.on('finish', resolveDone);
  stream.on('error', rejectDone);
});
console.log(`Generated ${outPath}`);
