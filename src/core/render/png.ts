import { Resvg } from '@resvg/resvg-js';
import { renderSvgReceipt, type SvgRenderOptions } from './svg.js';
import type { AnyReceipt } from '../types.js';

export interface PngRenderOptions extends SvgRenderOptions {
  widthPx?: number;
}

export function renderPngReceipt(data: AnyReceipt, options: PngRenderOptions = {}): Buffer {
  const svg = renderSvgReceipt(data, options);
  const resvg = new Resvg(svg, {
    fitTo: {
      mode: 'width',
      value: options.widthPx ?? 1120,
    },
  });
  const rendered = resvg.render();
  return rendered.asPng();
}
