import {
  copyFileSync,
  existsSync,
  mkdirSync,
  realpathSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import type { TriggerPrefix } from '../core/types.js';
import {
  detectInstallableHosts,
  getServerSpecForHost,
  patchHostConfigContent,
  readExistingFileOrNull,
  type HostDetectionResult,
  type InstallableHostId,
  type McpServerCommandSpec,
} from './hosts.js';
import { getSupportFilesForHost } from './templates.js';

export interface PlannedFileChange {
  path: string;
  description: string;
  action: 'create' | 'modify' | 'delete' | 'noop';
  before: string | null;
  after: string | null;
  diff: string;
}

export interface InstallOptions {
  homeDir?: string;
  hosts?: InstallableHostId[];
  allDetected?: boolean;
  withCommands?: boolean;
  trigger?: TriggerPrefix;
  dryRun?: boolean;
  yes?: boolean;
  serverSpec?: McpServerCommandSpec;
  confirm?: (diffText: string) => Promise<boolean>;
  log?: (msg: string) => void;
}

export interface InstallResult {
  applied: boolean;
  dryRun: boolean;
  detectedHosts: HostDetectionResult[];
  changes: PlannedFileChange[];
  backups: string[];
}

function resolvePermanentGlobalBin(): string | undefined {
  const candidates: string[] = [];
  const envPrefix = process.env['npm_config_prefix'];
  if (envPrefix) {
    candidates.push(join(envPrefix, 'node_modules', 'ai-receipt', 'bin', 'receipt.js'));
    candidates.push(join(envPrefix, 'lib', 'node_modules', 'ai-receipt', 'bin', 'receipt.js'));
  }
  if (process.platform === 'win32') {
    const appData = process.env['APPDATA'] ?? join(homedir(), 'AppData', 'Roaming');
    candidates.push(join(appData, 'npm', 'node_modules', 'ai-receipt', 'bin', 'receipt.js'));
  } else {
    const nodeBinDir = dirname(process.execPath);
    candidates.push(
      join(nodeBinDir, '..', 'lib', 'node_modules', 'ai-receipt', 'bin', 'receipt.js')
    );
    candidates.push('/usr/local/lib/node_modules/ai-receipt/bin/receipt.js');
  }
  return candidates.find((p) => {
    if (!existsSync(p)) return false;
    try {
      const real = realpathSync(p);
      return !/[\\/]_npx[\\/]/i.test(real);
    } catch {
      return false;
    }
  });
}

export function getDefaultServerSpec(): McpServerCommandSpec {
  const __dirname = dirname(fileURLToPath(import.meta.url));
  const binPath = resolve(__dirname, '..', '..', 'bin', 'receipt.js');
  // Avoid baking an ephemeral `_npx` cache path into permanent host MCP configs.
  if (/[\\/]_npx[\\/]/i.test(binPath)) {
    const globalBin = resolvePermanentGlobalBin();
    if (globalBin) {
      return {
        command: 'node',
        args: [globalBin, 'mcp'],
      };
    }
    return {
      command: process.platform === 'win32' ? 'npx.cmd' : 'npx',
      args: ['-y', 'github:anshulrpandhare/ai-receipt', 'mcp'],
    };
  }
  return {
    command: 'node',
    args: [binPath, 'mcp'],
  };
}

export function computeLineDiff(path: string, before: string | null, after: string | null): string {
  if (before === after) return '';
  const beforeLines = before === null ? [] : before.replace(/\r\n/g, '\n').split('\n');
  const afterLines = after === null ? [] : after.replace(/\r\n/g, '\n').split('\n');

  const lines: string[] = [`--- a/${path}`, `+++ b/${path}`];
  const maxLen = Math.max(beforeLines.length, afterLines.length);
  for (let i = 0; i < maxLen; i++) {
    const b = beforeLines[i];
    const a = afterLines[i];
    if (b === a) {
      if (b !== undefined) lines.push(`  ${b}`);
    } else {
      if (b !== undefined) lines.push(`- ${b}`);
      if (a !== undefined) lines.push(`+ ${a}`);
    }
  }
  return lines.join('\n');
}

export function planInstallChanges(options: InstallOptions = {}): {
  detectedHosts: HostDetectionResult[];
  changes: PlannedFileChange[];
} {
  const homeDir = options.homeDir ?? homedir();
  const detectedHosts = detectInstallableHosts(homeDir);
  const serverSpec = options.serverSpec ?? getDefaultServerSpec();
  const trigger: TriggerPrefix = options.trigger ?? '!receipt';
  const withCommands = options.withCommands ?? true;

  const targetHosts = options.hosts?.length
    ? detectedHosts.filter((h) => options.hosts!.includes(h.host))
    : detectedHosts.filter((h) => h.detected);

  const changes: PlannedFileChange[] = [];

  for (const h of targetHosts) {
    const hostSpec = getServerSpecForHost(serverSpec, h.host);
    const before = readExistingFileOrNull(h.configPath);
    const after = patchHostConfigContent(h.host, before, 'install', hostSpec);
    const action = before === null ? 'create' : before === after ? 'noop' : 'modify';
    changes.push({
      path: h.configPath,
      description: `${h.displayName}: ${h.notes}`,
      action,
      before,
      after,
      diff: computeLineDiff(h.configPath, before, after),
    });

    if (withCommands) {
      for (const sf of getSupportFilesForHost(h.host, homeDir, trigger, hostSpec)) {
        const sfBefore = readExistingFileOrNull(sf.path);
        const sfAction = sfBefore === null ? 'create' : sfBefore === sf.content ? 'noop' : 'modify';
        changes.push({
          path: sf.path,
          description: sf.description,
          action: sfAction,
          before: sfBefore,
          after: sf.content,
          diff: computeLineDiff(sf.path, sfBefore, sf.content),
        });
      }
    }
  }

  return { detectedHosts, changes };
}

export function planUninstallChanges(options: InstallOptions = {}): {
  detectedHosts: HostDetectionResult[];
  changes: PlannedFileChange[];
} {
  const homeDir = options.homeDir ?? homedir();
  const detectedHosts = detectInstallableHosts(homeDir);
  const serverSpec = options.serverSpec ?? getDefaultServerSpec();
  const trigger: TriggerPrefix = options.trigger ?? '!receipt';

  const targetHosts = options.hosts?.length
    ? detectedHosts.filter((h) => options.hosts!.includes(h.host))
    : detectedHosts.filter((h) => h.detected || existsSync(h.configPath));

  const changes: PlannedFileChange[] = [];

  for (const h of targetHosts) {
    const before = readExistingFileOrNull(h.configPath);
    if (before !== null) {
      const after = patchHostConfigContent(h.host, before, 'uninstall', serverSpec);
      const action = before === after ? 'noop' : 'modify';
      changes.push({
        path: h.configPath,
        description: `${h.displayName}: remove MCP server entry`,
        action,
        before,
        after,
        diff: computeLineDiff(h.configPath, before, after),
      });
    }

    for (const sf of getSupportFilesForHost(h.host, homeDir, trigger, serverSpec)) {
      const sfBefore = readExistingFileOrNull(sf.path);
      if (sfBefore !== null) {
        changes.push({
          path: sf.path,
          description: `Remove ${sf.description}`,
          action: 'delete',
          before: sfBefore,
          after: null,
          diff: computeLineDiff(sf.path, sfBefore, null),
        });
      }
    }
  }

  return { detectedHosts, changes };
}

async function promptTerminalConfirm(question: string): Promise<boolean> {
  if (!process.stdin.isTTY) {
    return false;
  }
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const answer = await rl.question(`${question} [y/N] `);
    return /^y(?:es)?$/i.test(answer.trim());
  } finally {
    rl.close();
  }
}

function createBackup(filePath: string, stamp: string): string {
  const backupPath = `${filePath}.receipt-bak-${stamp}`;
  copyFileSync(filePath, backupPath);
  return backupPath;
}

export async function executeInstallPlan(
  mode: 'install' | 'uninstall',
  options: InstallOptions = {}
): Promise<InstallResult> {
  const log = options.log ?? ((m: string) => console.log(m));
  const dryRun = options.dryRun ?? false;
  const plan = mode === 'install' ? planInstallChanges(options) : planUninstallChanges(options);

  const actionable = plan.changes.filter((c) => c.action !== 'noop');
  if (actionable.length === 0) {
    log(
      mode === 'install'
        ? 'No host config changes needed (either no hosts detected or already installed).'
        : 'Nothing to uninstall.'
    );
    return {
      applied: false,
      dryRun,
      detectedHosts: plan.detectedHosts,
      changes: plan.changes,
      backups: [],
    };
  }

  const diffPreview = actionable
    .map((c) => `# ${c.description} (${c.action.toUpperCase()})\n${c.diff}`)
    .join('\n\n');

  log(diffPreview);

  if (dryRun) {
    log('\n[dry-run] No files were modified.');
    return {
      applied: false,
      dryRun: true,
      detectedHosts: plan.detectedHosts,
      changes: plan.changes,
      backups: [],
    };
  }

  let confirmed = options.yes ?? false;
  if (!confirmed) {
    confirmed = options.confirm
      ? await options.confirm(diffPreview)
      : await promptTerminalConfirm(`\nApply ${actionable.length} config change(s)?`);
  }

  if (!confirmed) {
    log('Aborted by user. No files were modified.');
    return {
      applied: false,
      dryRun: false,
      detectedHosts: plan.detectedHosts,
      changes: plan.changes,
      backups: [],
    };
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backups: string[] = [];

  for (const ch of actionable) {
    if (ch.before !== null && existsSync(ch.path)) {
      backups.push(createBackup(ch.path, stamp));
    }
    if (ch.action === 'delete') {
      if (existsSync(ch.path)) unlinkSync(ch.path);
    } else if (ch.after !== null) {
      mkdirSync(dirname(ch.path), { recursive: true });
      writeFileSync(ch.path, ch.after, 'utf8');
    }
  }

  log(
    `\nApplied ${actionable.length} change(s).${
      backups.length > 0 ? ` Backups saved (${backups.length}).` : ''
    }`
  );

  return {
    applied: true,
    dryRun: false,
    detectedHosts: plan.detectedHosts,
    changes: plan.changes,
    backups,
  };
}

export function formatHostDetectionTable(hosts: HostDetectionResult[]): string {
  return hosts
    .map(
      (h) =>
        `${h.detected ? '[FOUND]' : '[     ]'} ${h.displayName.padEnd(13)} ${h.configPath} (${h.notes})`
    )
    .join('\n');
}

export function getBackupDirHint(homeDir: string = homedir()): string {
  return join(homeDir, '.receipt');
}
