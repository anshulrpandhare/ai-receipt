import type { AnyReceipt, ThemePack } from '../types.js';
export interface TerminalRenderOptions {
    color?: boolean;
    width?: number;
    theme?: ThemePack;
}
export declare function renderTerminalReceipt(data: AnyReceipt, options?: TerminalRenderOptions): string;
//# sourceMappingURL=terminal.d.ts.map