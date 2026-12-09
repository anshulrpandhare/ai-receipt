import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { executeInstallPlan } from '../src/installer/installer.js';

describe('Host Config Installer & Uninstaller', () => {
  function setupSandboxHome(): string {
    const home = mkdtempSync(join(tmpdir(), 'receipt-install-'));
    // Existing Claude Code config with an existing MCP server that MUST be preserved
    writeFileSync(
      join(home, '.claude.json'),
      JSON.stringify({ mcpServers: { existingServer: { command: 'echo', args: ['hi'] } } }, null, 2)
    );
    // Existing Gemini CLI settings.json
    mkdirSync(join(home, '.gemini'), { recursive: true });
    writeFileSync(
      join(home, '.gemini', 'settings.json'),
      JSON.stringify({ theme: 'Default' }, null, 2)
    );
    // Existing Codex CLI config.toml
    mkdirSync(join(home, '.codex'), { recursive: true });
    writeFileSync(join(home, '.codex', 'config.toml'), 'model = "o4-mini"\n');
    // Existing Antigravity mcp_config.json
    mkdirSync(join(home, '.gemini', 'config'), { recursive: true });
    writeFileSync(
      join(home, '.gemini', 'config', 'mcp_config.json'),
      JSON.stringify({ mcpServers: {} })
    );
    // Existing DeepSeek Harness cordis.patch.yml with a stale multi-line mcp-receipt block to upgrade
    mkdirSync(join(home, '.dsh', 'profiles', 'desktop'), { recursive: true });
    writeFileSync(
      join(home, '.dsh', 'profiles', 'desktop', 'cordis.patch.yml'),
      [
        '- id: ui-chat',
        '  name: "@deepseek-ai/dsh-client-ui-chat"',
        '- insert:',
        '    - id: mcp-receipt',
        '      name: "@deepseek-ai/dsh-mcp-client"',
        '      config:',
        '        serverName: receipt',
        '        transport: stdio',
        '        command: npx.cmd',
        '        args:',
        '          - -y',
        '          - github:anshulrpandhare/ai-receipt',
        '',
      ].join('\n')
    );
    // Existing Cursor mcp.json
    mkdirSync(join(home, '.cursor'), { recursive: true });
    writeFileSync(join(home, '.cursor', 'mcp.json'), JSON.stringify({ mcpServers: {} }));
    return home;
  }

  it('previews diff in --dry-run without modifying any file', async () => {
    const home = setupSandboxHome();
    try {
      const logs: string[] = [];
      const res = await executeInstallPlan('install', {
        homeDir: home,
        dryRun: true,
        log: (m) => logs.push(m),
      });
      expect(res.dryRun).toBe(true);
      expect(res.applied).toBe(false);
      expect(res.backups).toHaveLength(0);
      expect(logs.join('\n')).toContain('receipt');
      // Verify .claude.json was untouched
      const claude = JSON.parse(readFileSync(join(home, '.claude.json'), 'utf8')) as {
        mcpServers: Record<string, unknown>;
      };
      expect(claude.mcpServers['receipt']).toBeUndefined();
      expect(existsSync(join(home, '.claude', 'commands', 'receipt.md'))).toBe(false);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  it('installs with backups, preserves existing config, and uninstalls cleanly', async () => {
    const home = setupSandboxHome();
    try {
      const logs: string[] = [];
      const installRes = await executeInstallPlan('install', {
        homeDir: home,
        yes: true,
        log: (m) => logs.push(m),
      });
      expect(installRes.applied).toBe(true);
      expect(installRes.backups.length).toBeGreaterThanOrEqual(4);

      // Verify Claude Code preserves existingServer and adds receipt + command + skill
      const claude = JSON.parse(readFileSync(join(home, '.claude.json'), 'utf8')) as {
        mcpServers: Record<string, unknown>;
      };
      expect(claude.mcpServers['existingServer']).toBeDefined();
      expect(claude.mcpServers['receipt']).toBeDefined();
      expect(existsSync(join(home, '.claude', 'commands', 'receipt.md'))).toBe(true);
      expect(existsSync(join(home, '.claude', 'skills', 'receipt', 'SKILL.md'))).toBe(true);

      // Verify Gemini CLI settings.json + command
      const gemini = JSON.parse(readFileSync(join(home, '.gemini', 'settings.json'), 'utf8')) as {
        theme: string;
        mcpServers: Record<string, unknown>;
      };
      expect(gemini.theme).toBe('Default');
      expect(gemini.mcpServers['receipt']).toBeDefined();
      expect(existsSync(join(home, '.gemini', 'commands', 'receipt.toml'))).toBe(true);

      // Verify Codex TOML (with timeouts) + both skill paths
      const codexToml = readFileSync(join(home, '.codex', 'config.toml'), 'utf8');
      expect(codexToml).toContain('model = "o4-mini"');
      expect(codexToml).toContain('[mcp_servers.receipt]');
      expect(codexToml).toContain('startup_timeout_sec = 60');
      expect(codexToml).toContain('tool_timeout_sec = 120');
      expect(existsSync(join(home, '.agents', 'skills', 'receipt', 'SKILL.md'))).toBe(true);
      expect(
        readFileSync(join(home, '.agents', 'skills', 'receipt', 'SKILL.md'), 'utf8')
      ).not.toContain('Always pass `host: "codex-cli"`');
      expect(existsSync(join(home, '.codex', 'skills', 'receipt', 'SKILL.md'))).toBe(true);
      expect(readFileSync(join(home, '.codex', 'skills', 'receipt', 'SKILL.md'), 'utf8')).toContain(
        'Always pass `host: "codex-cli"`'
      );
      expect(
        readFileSync(join(home, '.codex', 'skills', 'receipt', 'agents', 'openai.yaml'), 'utf8')
      ).toContain('allow_implicit_invocation: true');

      // Verify Antigravity plugin bundle + mcp_config.json
      expect(existsSync(join(home, '.gemini', 'config', 'plugins', 'receipt', 'plugin.json'))).toBe(
        true
      );
      expect(readdirSync(home).some((f) => f.startsWith('.claude.json.receipt-bak-'))).toBe(true);

      // Verify DeepSeek Harness & Cursor (with --host isolation locks)
      const dshYml = readFileSync(
        join(home, '.dsh', 'profiles', 'desktop', 'cordis.patch.yml'),
        'utf8'
      );
      expect(dshYml.match(/id: mcp-receipt/g)).toHaveLength(1);
      expect(dshYml).not.toContain('npx.cmd');
      expect(dshYml).toContain('command: node');
      expect(dshYml).toContain('--host');
      expect(dshYml).toContain('deepseek-harness');
      expect(existsSync(join(home, '.dsh', 'skills', 'receipt', 'SKILL.md'))).toBe(true);
      expect(readFileSync(join(home, '.dsh', 'skills', 'receipt', 'SKILL.md'), 'utf8')).toContain(
        'present_files'
      );
      const cursor = JSON.parse(readFileSync(join(home, '.cursor', 'mcp.json'), 'utf8')) as {
        mcpServers: { receipt: { args: string[] } };
      };
      expect(cursor.mcpServers.receipt.args).toBeDefined();
      expect(existsSync(join(home, '.cursor', 'rules', 'receipt.mdc'))).toBe(true);

      // Now uninstall cleanly
      const uninstallRes = await executeInstallPlan('uninstall', {
        homeDir: home,
        yes: true,
        log: () => {},
      });
      expect(uninstallRes.applied).toBe(true);

      const claudeAfter = JSON.parse(readFileSync(join(home, '.claude.json'), 'utf8')) as {
        mcpServers: Record<string, unknown>;
      };
      expect(claudeAfter.mcpServers['existingServer']).toBeDefined();
      expect(claudeAfter.mcpServers['receipt']).toBeUndefined();
      expect(existsSync(join(home, '.claude', 'commands', 'receipt.md'))).toBe(false);
      expect(existsSync(join(home, '.claude', 'skills', 'receipt', 'SKILL.md'))).toBe(false);
      expect(existsSync(join(home, '.codex', 'skills', 'receipt', 'SKILL.md'))).toBe(false);
      expect(existsSync(join(home, '.dsh', 'skills', 'receipt', 'SKILL.md'))).toBe(false);
      expect(readFileSync(join(home, '.codex', 'config.toml'), 'utf8')).not.toContain(
        'mcp_servers.receipt'
      );
      expect(
        readFileSync(join(home, '.dsh', 'profiles', 'desktop', 'cordis.patch.yml'), 'utf8')
      ).not.toContain('mcp-receipt');
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  it('aborts safely when confirmation callback returns false', async () => {
    const home = setupSandboxHome();
    try {
      const res = await executeInstallPlan('install', {
        homeDir: home,
        confirm: () => Promise.resolve(false),
        log: () => {},
      });
      expect(res.applied).toBe(false);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });
});
