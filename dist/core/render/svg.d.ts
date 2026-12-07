import type { AnyReceipt, ThemePack } from '../types.js';
export interface SvgRenderOptions {
    mode?: 'light' | 'dark';
    theme?: ThemePack;
}
export declare function renderSvgReceipt(data: AnyReceipt, options?: SvgRenderOptions): string;
//# sourceMappingURL=svg.d.ts.map