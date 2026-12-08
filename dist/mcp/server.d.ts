import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { HostId } from '../core/types.js';
export declare const RECEIPT_APP_URI = "ui://receipt/app.html";
export declare const RECEIPT_APP_MIME = "text/html;profile=mcp-app";
export declare function createReceiptMcpServer(options?: {
    defaultHost?: HostId;
}): McpServer;
export declare function startMcpStdioServer(options?: {
    defaultHost?: HostId;
}): Promise<void>;
//# sourceMappingURL=server.d.ts.map