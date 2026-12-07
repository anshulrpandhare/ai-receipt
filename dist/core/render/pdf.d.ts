import type { AnyReceipt, ThemePack } from '../types.js';
export interface PdfRenderOptions {
    theme?: ThemePack;
}
export declare function renderPdfReceipt(data: AnyReceipt, options?: PdfRenderOptions): Promise<Buffer>;
//# sourceMappingURL=pdf.d.ts.map