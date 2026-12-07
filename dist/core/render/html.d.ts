import type { AnyReceipt, ThemePack } from '../types.js';
export interface HtmlRenderOptions {
    theme?: ThemePack;
    initialMode?: 'auto' | 'light' | 'dark';
}
export declare function renderHtmlReceipt(data: AnyReceipt, options?: HtmlRenderOptions): string;
//# sourceMappingURL=html.d.ts.map