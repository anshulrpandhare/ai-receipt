import type { TriggerPrefix } from '../core/types.js';
import { type HostDetectionResult, type InstallableHostId, type McpServerCommandSpec } from './hosts.js';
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
export declare function getDefaultServerSpec(): McpServerCommandSpec;
export declare function computeLineDiff(path: string, before: string | null, after: string | null): string;
export declare function planInstallChanges(options?: InstallOptions): {
    detectedHosts: HostDetectionResult[];
    changes: PlannedFileChange[];
};
export declare function planUninstallChanges(options?: InstallOptions): {
    detectedHosts: HostDetectionResult[];
    changes: PlannedFileChange[];
};
export declare function executeInstallPlan(mode: 'install' | 'uninstall', options?: InstallOptions): Promise<InstallResult>;
export declare function formatHostDetectionTable(hosts: HostDetectionResult[]): string;
export declare function getBackupDirHint(homeDir?: string): string;
//# sourceMappingURL=installer.d.ts.map