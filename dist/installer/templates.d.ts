import type { TriggerPrefix } from '../core/types.js';
import type { InstallableHostId, McpServerCommandSpec } from './hosts.js';
export interface GeneratedSupportFile {
    path: string;
    content: string;
    description: string;
}
export declare function getSupportFilesForHost(host: InstallableHostId, homeDir: string, trigger: TriggerPrefix, serverSpec: McpServerCommandSpec): GeneratedSupportFile[];
//# sourceMappingURL=templates.d.ts.map