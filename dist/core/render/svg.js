import { buildBarcodeModules } from '../integrity.js';
import { formatMoney, formatWithCommas } from '../money.js';
import { loadTheme } from '../themes.js';
import { formatModelCostSplit, formatModelExtras, formatModelRateSummary, getModelsList, wrapTextLines, } from './helpers.js';
function escapeXml(raw) {
    return raw
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}
function buildZigZagPath(x0, x1, yBase, teeth, amp, top) {
    const step = (x1 - x0) / teeth;
    const pts = [];
    for (let i = 0; i <= teeth; i++) {
        const x = (x0 + i * step).toFixed(2);
        const y = i % 2 === 0 ? yBase : top ? yBase + amp : yBase - amp;
        pts.push(`${x},${y.toFixed(2)}`);
    }
    return pts.join(' ');
}
export function renderSvgReceipt(data, options = {}) {
    const theme = options.theme ?? loadTheme(data.themeId);
    const palette = options.mode === 'dark' ? theme.dark : theme.light;
    const width = 560;
    const paperX = 24;
    const paperW = width - paperX * 2;
    const padX = 28;
    const contentLeft = paperX + padX;
    const contentRight = paperX + paperW - padX;
    const teeth = 56; // 28 fine thermal serration peaks
    const amp = 6;
    const elements = [];
    let y = 64; // generous top padding below serrations above main title
    const addText = (x, yy, text, opts = {}) => {
        const size = opts.size ?? 12;
        const weight = opts.weight ?? 400;
        const fill = opts.fill ?? palette.ink;
        const anchor = opts.anchor ?? 'start';
        elements.push(`<text x="${x}" y="${yy}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace">${escapeXml(text)}</text>`);
    };
    const addDashed = (yy) => {
        elements.push(`<line x1="${contentLeft}" y1="${yy}" x2="${contentRight}" y2="${yy}" stroke="${palette.divider}" stroke-width="1" stroke-dasharray="4 4" />`);
    };
    const addSolid = (yy) => {
        elements.push(`<line x1="${contentLeft}" y1="${yy}" x2="${contentRight}" y2="${yy}" stroke="${palette.divider}" stroke-width="1.5" />`);
    };
    // Header
    addText(width / 2, y, theme.wordmark, {
        size: 19,
        weight: 700,
        fill: palette.accent,
        anchor: 'middle',
    });
    y += 20;
    addText(width / 2, y, theme.tagline, {
        size: 10,
        fill: palette.muted,
        anchor: 'middle',
    });
    y += 18;
    addDashed(y);
    y += 20;
    addText(contentLeft, y, `RECEIPT # ${data.receiptNumber}`, { size: 11, weight: 700 });
    addText(contentRight, y, `${data.accuracy} | ${data.currency.code}`, {
        size: 11,
        weight: 700,
        fill: palette.accent,
        anchor: 'end',
    });
    y += 17;
    addText(contentLeft, y, `HOST: ${data.host}`, { size: 11, fill: palette.muted });
    addText(contentRight, y, `ISSUED: ${data.generatedAt.slice(0, 19)}Z`, {
        size: 11,
        fill: palette.muted,
        anchor: 'end',
    });
    y += 17;
    if (data.kind === 'receipt') {
        addText(contentLeft, y, `PROJECT: ${data.projectName}`, { size: 11 });
        y += 16;
        addText(contentLeft, y, `SESSION: ${data.sessionId}`, { size: 11, fill: palette.muted });
        y += 16;
        addText(contentLeft, y, `WINDOW: ${data.periodStart.slice(0, 19)}Z .. ${data.periodEnd.slice(0, 19)}Z`, { size: 10, fill: palette.muted });
        y += 16;
    }
    else {
        addText(contentLeft, y, `AUDIT WINDOW: ${data.windowLabel}`, { size: 11, weight: 700 });
        y += 16;
        addText(contentLeft, y, `TIMEZONE: ${data.timezone} (week starts ${data.weekStartsOn})`, {
            size: 10,
            fill: palette.muted,
        });
        y += 16;
    }
    addSolid(y);
    y += 18;
    addText(contentLeft, y, 'MODEL / USAGE', { size: 11, weight: 700, fill: palette.muted });
    addText(contentRight, y, 'EST. COST', {
        size: 11,
        weight: 700,
        fill: palette.muted,
        anchor: 'end',
    });
    y += 10;
    addDashed(y);
    y += 18;
    const models = getModelsList(data);
    if (models.length === 0) {
        addText(contentLeft, y, 'No model usage events found.', { size: 12, fill: palette.muted });
        y += 20;
    }
    else {
        for (const m of models) {
            const costText = m.costStatus === 'KNOWN' ? formatMoney(m.totalCostPico, data.currency) : 'PRICE UNKNOWN';
            const costColor = m.costStatus === 'KNOWN' ? palette.ink : palette.warningInk;
            addText(contentLeft, y, `${m.displayName} [${m.accuracy}]`, { size: 12, weight: 700 });
            addText(contentRight, y, costText, {
                size: 12,
                weight: 700,
                fill: costColor,
                anchor: 'end',
            });
            y += 16;
            addText(contentLeft + 8, y, `${m.calls}x | in ${formatWithCommas(m.inputTokens)} | out ${formatWithCommas(m.outputTokens)}`, { size: 10, fill: palette.muted });
            y += 14;
            const extras = formatModelExtras(m);
            if (extras.length > 0) {
                addText(contentLeft + 8, y, extras.join(' | '), { size: 10, fill: palette.muted });
                y += 14;
            }
            const splitLine = formatModelCostSplit(m, data.currency);
            if (splitLine) {
                addText(contentLeft + 8, y, splitLine, { size: 9, fill: palette.muted });
                y += 12;
            }
            const rateLine = formatModelRateSummary(m);
            if (rateLine) {
                addText(contentLeft + 8, y, rateLine, { size: 9, fill: palette.muted });
                y += 12;
            }
            y += 4;
        }
    }
    if (data.kind === 'audit' && data.byDay.length > 0) {
        addSolid(y);
        y += 18;
        addText(contentLeft, y, 'BY DAY', { size: 11, weight: 700, fill: palette.muted });
        addText(contentRight, y, 'TOKENS | COST', {
            size: 11,
            weight: 700,
            fill: palette.muted,
            anchor: 'end',
        });
        y += 10;
        addDashed(y);
        y += 16;
        for (const d of data.byDay) {
            addText(contentLeft, y, `${d.dateLocal} (${d.calls} calls)`, { size: 11 });
            addText(contentRight, y, `${formatWithCommas(d.totalTokens)} | ${formatMoney(d.costPico, data.currency)}`, { size: 11, anchor: 'end' });
            y += 16;
        }
    }
    if (data.kind === 'audit' && data.byProject.length > 0) {
        addSolid(y);
        y += 18;
        addText(contentLeft, y, 'BY PROJECT', { size: 11, weight: 700, fill: palette.muted });
        addText(contentRight, y, 'SESSIONS | COST', {
            size: 11,
            weight: 700,
            fill: palette.muted,
            anchor: 'end',
        });
        y += 10;
        addDashed(y);
        y += 16;
        for (const p of data.byProject) {
            addText(contentLeft, y, `${p.projectName} [${p.host}]`, { size: 11 });
            addText(contentRight, y, `${p.sessionsCount}s | ${formatMoney(p.costPico, data.currency)}`, {
                size: 11,
                anchor: 'end',
            });
            y += 16;
        }
    }
    addSolid(y);
    y += 18;
    addText(contentLeft, y, 'Total Calls', { size: 11, fill: palette.muted });
    addText(contentRight, y, formatWithCommas(data.totals.calls), { size: 11, anchor: 'end' });
    y += 16;
    addText(contentLeft, y, 'Total Tokens', { size: 11, fill: palette.muted });
    addText(contentRight, y, formatWithCommas(data.totals.totalTokens), { size: 11, anchor: 'end' });
    y += 16;
    addText(contentLeft, y, 'Subtotal', { size: 11, fill: palette.muted });
    addText(contentRight, y, formatMoney(data.totals.subtotalPico, data.currency), {
        size: 11,
        anchor: 'end',
    });
    if (data.totals.cacheSavingsPico > 0n) {
        y += 15;
        addText(contentLeft, y, 'Cache Saved', { size: 10, fill: palette.muted });
        addText(contentRight, y, formatMoney(data.totals.cacheSavingsPico, data.currency), {
            size: 10,
            fill: palette.muted,
            anchor: 'end',
        });
    }
    y += 12;
    addDashed(y);
    y += 26;
    addText(contentLeft, y, `TOTAL (${data.currency.code})`, { size: 18, weight: 700 });
    addText(contentRight, y, formatMoney(data.totals.grandTotalPico, data.currency), {
        size: 20,
        weight: 700,
        fill: palette.accent,
        anchor: 'end',
    });
    y += 14;
    addSolid(y);
    y += 14;
    if (data.warnings.length > 0) {
        const warningLines = data.warnings.flatMap((w) => wrapTextLines(`! ${w}`, 64));
        const boxH = warningLines.length * 14 + 14;
        elements.push(`<rect x="${contentLeft}" y="${y}" width="${contentRight - contentLeft}" height="${boxH}" rx="4" fill="${palette.warningBg}" />`);
        let wy = y + 15;
        for (const wl of warningLines) {
            addText(contentLeft + 8, wy, wl, { size: 10, fill: palette.warningInk });
            wy += 14;
        }
        y += boxH + 10;
    }
    const modules = buildBarcodeModules(data.integrityHash);
    const totalModWidth = modules.reduce((acc, w) => acc + w, 0) * 2;
    let bx = Math.round((width - totalModWidth) / 2);
    for (let i = 0; i < modules.length; i++) {
        const mw = (modules[i] ?? 1) * 2;
        if (i % 2 === 0) {
            elements.push(`<rect x="${bx}" y="${y}" width="${mw}" height="32" fill="${palette.ink}" />`);
        }
        bx += mw;
    }
    y += 45;
    addText(width / 2, y, `INTEGRITY SHA256:${data.integrityHash.slice(0, 24).toUpperCase()}`, {
        size: 9,
        fill: palette.muted,
        anchor: 'middle',
    });
    y += 16;
    addDashed(y);
    y += 14;
    for (const rl of wrapTextLines(`ROUNDING: ${data.roundingRule}`, 68)) {
        addText(width / 2, y, rl, { size: 9, fill: palette.muted, anchor: 'middle' });
        y += 12;
    }
    y += 4;
    for (const dl of wrapTextLines(data.disclaimer, 68)) {
        addText(width / 2, y, dl, { size: 9, fill: palette.muted, anchor: 'middle' });
        y += 12;
    }
    const paperBottom = y + 22;
    const totalHeight = paperBottom + 24;
    const topPts = buildZigZagPath(paperX, paperX + paperW, 18, teeth, amp, true);
    const botPts = buildZigZagPath(paperX + paperW, paperX, paperBottom, teeth, amp, false);
    const paperPoints = `${topPts} ${botPts}`;
    return [
        `<?xml version="1.0" encoding="UTF-8"?>`,
        `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${totalHeight}" viewBox="0 0 ${width} ${totalHeight}" role="img" aria-label="AI Usage Receipt ${escapeXml(data.receiptNumber)}">`,
        `  <rect width="${width}" height="${totalHeight}" fill="${palette.backdrop}" />`,
        `  <polygon points="${paperPoints}" fill="${palette.paper}" stroke="${palette.divider}" stroke-width="0.8" />`,
        `  ${elements.join('\n  ')}`,
        `</svg>`,
    ].join('\n');
}
//# sourceMappingURL=svg.js.map