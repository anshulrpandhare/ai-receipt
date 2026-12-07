import { Resvg } from '@resvg/resvg-js';
import { renderSvgReceipt } from './svg.js';
export function renderPngReceipt(data, options = {}) {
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
//# sourceMappingURL=png.js.map