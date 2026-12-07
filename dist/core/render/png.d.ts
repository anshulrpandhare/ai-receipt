import { type SvgRenderOptions } from './svg.js';
import type { AnyReceipt } from '../types.js';
export interface PngRenderOptions extends SvgRenderOptions {
    widthPx?: number;
}
export declare function renderPngReceipt(data: AnyReceipt, options?: PngRenderOptions): Buffer;
//# sourceMappingURL=png.d.ts.map