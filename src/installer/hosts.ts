import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { parse as parseToml, stringify as stringifyToml } from 'smol-toml';

export type InstallableHostId =
  | 'claude-code'
  | 'claude-desktop'
  | 'gemini-cli'
  | 'codex-cli'
  | 'antigravity'
  | 'deepseek-harness'
  | 'cursor'
  | 'opencode';

export interface McpServerCommandSpec {
  command: string;
  args: string[];
  env?: Record<string, string>;
}

export interface HostDetectionResult {
  host: InstallableHostId;
  displayName: string;
  detected: boolean;
  configPath: string;
  format: 'json' | 'toml' | 'yaml';
  notes: string;
}

function resolveClaudeDesktopConfigPath(homeDir: string): string {
  if (process.platform === 'win32') {
    const appData = process.env['APPDATA'] ?? join(homeDir, 'AppData', 'Roaming');
    return join(appData, 'Claude', 'claude_desktop_config.json');
  }
  if (process.platform === 'darwin') {
    return join(homeDir, 'Library', 'Application Support', 'Claude', 'claude_desktop_config.json');
  }
  return join(homeDir, '.config', 'Claude', 'claude_desktop_config.json');
}

export function detectInstallableHosts(homeDir: string = homedir()): HostDetectionResult[] {
  const claudeConfig = join(homeDir, '.claude.json');
  const claudeDir = join(homeDir, '.claude');

  const claudeDesktopConfig = resolveClaudeDesktopConfigPath(homeDir);
  const claudeDesktopDir = dirname(claudeDesktopConfig);

  const geminiConfig = join(homeDir, '.gemini', 'settings.json');
  const geminiDir = join(homeDir, '.gemini');

  const codexConfig = join(homeDir, '.codex', 'config.toml');
  const codexDir = join(homeDir, '.codex');

  const agyConfig = join(homeDir, '.gemini', 'config', 'mcp_config.json');
  const agyDir = join(homeDir, '.gemini', 'antigravity');

  const dshConfig = join(homeDir, '.dsh', 'profiles', 'desktop', 'cordis.patch.yml');
  const dshDir = join(homeDir, '.dsh');

  const cursorConfig = join(homeDir, '.cursor', 'mcp.json');
  const cursorDir = join(homeDir, '.cursor');

  const opencodeConfig = join(homeDir, '.config', 'opencode', 'opencode.json');
  const opencodeDir = join(homeDir, '.config', 'opencode');

  return [
    {
      host: 'claude-code',
      displayName: 'Claude Code',
      detected: existsSync(claudeConfig) || existsSync(claudeDir),
      configPath: claudeConfig,
      format: 'json',
      notes: 'Global MCP config (~/.claude.json -> mcpServers.receipt)',
    },
    {
      host: 'claude-desktop',
      displayName: 'Claude Desktop',
      detected: existsSync(claudeDesktopConfig) || existsSync(claudeDesktopDir),
      configPath: claudeDesktopConfig,
      format: 'json',
      notes: 'Desktop MCP config (claude_desktop_config.json -> mcpServers.receipt)',
    },
    {
      host: 'gemini-cli',
      displayName: 'Gemini CLI',
      detected: existsSync(geminiConfig) || existsSync(join(geminiDir, 'tmp')),
      configPath: geminiConfig,
      format: 'json',
      notes: 'Global MCP config (~/.gemini/settings.json -> mcpServers.receipt)',
    },
    {
      host: 'codex-cli',
      displayName: 'Codex CLI',
      detected: existsSync(codexConfig) || existsSync(codexDir),
      configPath: codexConfig,
      format: 'toml',
      notes: 'Global TOML MCP config (~/.codex/config.toml -> [mcp_servers.receipt])',
    },
    {
      host: 'antigravity',
      displayName: 'Antigravity',
      detected: existsSync(agyConfig) || existsSync(agyDir),
      configPath: agyConfig,
      format: 'json',
      notes: 'Global MCP config (~/.gemini/config/mcp_config.json -> mcpServers.receipt)',
    },
    {
      host: 'deepseek-harness',
      displayName: 'DeepSeek Harness',
      detected: existsSync(dshConfig) || existsSync(dshDir),
      configPath: dshConfig,
      format: 'yaml',
      notes: 'Cordis patch (~/.dsh/profiles/desktop/cordis.patch.yml -> mcp-receipt)',
    },
    {
      host: 'cursor',
      displayName: 'Cursor',
      detected: existsSync(cursorConfig) || existsSync(cursorDir),
      configPath: cursorConfig,
      format: 'json',
      notes: 'Global MCP config (~/.cursor/mcp.json -> mcpServers.receipt)',
    },
    {
      host: 'opencode',
      displayName: 'OpenCode',
      detected:
        existsSync(opencodeConfig) ||
        existsSync(opencodeDir) ||
        existsSync(join(homeDir, '.local', 'share', 'opencode')),
      configPath: opencodeConfig,
      format: 'json',
      notes:
        'XDG MCP config (~/.config/opencode/opencode.json -> mcp.receipt; unverified on Windows)',
    },
  ];
}

const INSTALLABLE_HOST_LOCK_MAP: Partial<Record<InstallableHostId, string>> = {
  'claude-code': 'claude-code',
  'claude-desktop': 'claude-code',
  'gemini-cli': 'gemini-cli',
  'codex-cli': 'codex-cli',
  antigravity: 'antigravity',
  'deepseek-harness': 'deepseek-harness',
  opencode: 'opencode',
};

export function getServerSpecForHost(
  baseSpec: McpServerCommandSpec,
  host: InstallableHostId
): McpServerCommandSpec {
  const lockedHost = INSTALLABLE_HOST_LOCK_MAP[host];
  if (!lockedHost) return baseSpec;
  const args = [...baseSpec.args];
  if (!args.includes('--host')) {
    args.push('--host', lockedHost);
  }
  return {
    ...baseSpec,
    args,
  };
}

function patchDeepSeekHarnessYaml(
  existingContent: string | null,
  action: 'install' | 'uninstall',
  serverSpec: McpServerCommandSpec
): string {
  const base = existingContent ?? '';
  const blockRegex =
    /\r?\n?- insert:\r?\n\s+- id: mcp-receipt\r?\n\s+name: ["']@deepseek-ai\/dsh-mcp-client["']\r?\n\s+config:\r?\n\s+serverName: receipt\r?\n\s+transport: stdio\r?\n\s+command: [^\r\n]+\r?\n\s+args: \[[^\r\n]+\]\r?\n?/g;

  const cleaned = base.replace(blockRegex, '\n').trimEnd();
  if (action === 'uninstall') {
    return cleaned ? `${cleaned}\n` : '';
  }

  const argsYaml = serverSpec.args.map((a) => JSON.stringify(a)).join(', ');
  const block = [
    '- insert:',
    '    - id: mcp-receipt',
    '      name: "@deepseek-ai/dsh-mcp-client"',
    '      config:',
    '        serverName: receipt',
    '        transport: stdio',
    `        command: ${serverSpec.command}`,
    `        args: [${argsYaml}]`,
  ].join('\n');

  if (base.includes('id: mcp-receipt') && !blockRegex.test(base)) {
    return base;
  }

  return cleaned ? `${cleaned}\n${block}\n` : `${block}\n`;
}

export function patchHostConfigContent(
  host: InstallableHostId,
  existingContent: string | null,
  action: 'install' | 'uninstall',
  serverSpec: McpServerCommandSpec
): string {
  if (host === 'deepseek-harness') {
    return patchDeepSeekHarnessYaml(existingContent, action, serverSpec);
  }

  if (host === 'codex-cli') {
    const parsed: Record<string, unknown> = existingContent?.trim()
      ? parseToml(existingContent)
      : {};
    const mcpServers =
      parsed['mcp_servers'] && typeof parsed['mcp_servers'] === 'object'
        ? { ...(parsed['mcp_servers'] as Record<string, unknown>) }
        : {};

    if (action === 'install') {
      mcpServers['receipt'] = {
        command: serverSpec.command,
        args: serverSpec.args,
      };
      parsed['mcp_servers'] = mcpServers;
    } else {
      delete mcpServers['receipt'];
      if (Object.keys(mcpServers).length === 0) {
        delete parsed['mcp_servers'];
      } else {
        parsed['mcp_servers'] = mcpServers;
      }
    }
    return stringifyToml(parsed).trimEnd() + '\n';
  }

  const parsed: Record<string, unknown> = existingContent?.trim()
    ? (JSON.parse(existingContent) as Record<string, unknown>)
    : {};

  if (host === 'opencode') {
    const mcp =
      parsed['mcp'] && typeof parsed['mcp'] === 'object'
        ? { ...(parsed['mcp'] as Record<string, unknown>) }
        : {};
    if (action === 'install') {
      mcp['receipt'] = {
        type: 'local',
        command: [serverSpec.command, ...serverSpec.args],
        enabled: true,
      };
      parsed['mcp'] = mcp;
    } else {
      delete mcp['receipt'];
      if (Object.keys(mcp).length === 0) delete parsed['mcp'];
      else parsed['mcp'] = mcp;
    }
    return JSON.stringify(parsed, null, 2) + '\n';
  }

  // Claude Code, Claude Desktop, Gemini CLI, Antigravity, Cursor all use `mcpServers.<name>`
  const mcpServers =
    parsed['mcpServers'] && typeof parsed['mcpServers'] === 'object'
      ? { ...(parsed['mcpServers'] as Record<string, unknown>) }
      : {};

  if (action === 'install') {
    mcpServers['receipt'] = {
      command: serverSpec.command,
      args: serverSpec.args,
    };
    parsed['mcpServers'] = mcpServers;
  } else {
    delete mcpServers['receipt'];
    if (Object.keys(mcpServers).length === 0) delete parsed['mcpServers'];
    else parsed['mcpServers'] = mcpServers;
  }

  return JSON.stringify(parsed, null, 2) + '\n';
}

export function readExistingFileOrNull(filePath: string): string | null {
  if (!existsSync(filePath)) return null;
  return readFileSync(filePath, 'utf8');
}

export function parentDir(filePath: string): string {
  return dirname(filePath);
}
