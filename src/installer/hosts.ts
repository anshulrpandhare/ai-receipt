import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { parse as parseToml, stringify as stringifyToml } from 'smol-toml';

export type InstallableHostId =
  'claude-code' | 'claude-desktop' | 'gemini-cli' | 'codex-cli' | 'antigravity' | 'opencode';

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
  format: 'json' | 'toml';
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

export function patchHostConfigContent(
  host: InstallableHostId,
  existingContent: string | null,
  action: 'install' | 'uninstall',
  serverSpec: McpServerCommandSpec
): string {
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

  // Claude Code, Gemini CLI, Antigravity all use `mcpServers.<name>`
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
