export type InstallableHostId = 'claude-code' | 'claude-desktop' | 'gemini-cli' | 'codex-cli' | 'antigravity' | 'deepseek-harness' | 'cursor' | 'opencode';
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
export declare function detectInstallableHosts(homeDir?: string): HostDetectionResult[];
export declare function getLockedHostForTarget(host: InstallableHostId): string | undefined;
export declare function getServerSpecForHost(baseSpec: McpServerCommandSpec, host: InstallableHostId): McpServerCommandSpec;
export declare function patchHostConfigContent(host: InstallableHostId, existingContent: string | null, action: 'install' | 'uninstall', serverSpec: McpServerCommandSpec): string;
export declare function readExistingFileOrNull(filePath: string): string | null;
export declare function parentDir(filePath: string): string;
//# sourceMappingURL=hosts.d.ts.map