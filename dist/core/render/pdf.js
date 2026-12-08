import PDFDocument from 'pdfkit';
import { buildBarcodeModules } from '../integrity.js';
import { formatMoney, formatWithCommas } from '../money.js';
import { loadTheme } from '../themes.js';
import { formatModelCostSplit, formatModelExtras, formatModelRateSummary, getModelsList, } from './helpers.js';
export async function renderPdfReceipt(data, options = {}) {
    const theme = options.theme ?? loadTheme(data.themeId);
    const palette = theme.light;
    const models = getModelsList(data);
    const extraAuditRows = data.kind === 'audit' ? data.byDay.length + data.byProject.length + 6 : 0;
    const heightPt = Math.max(540, 395 + models.length * 76 + extraAuditRows * 16 + data.warnings.length * 38);
    const doc = new PDFDocument({
        size: [280, heightPt],
        margins: { top: 22, bottom: 22, left: 20, right: 20 },
        info: {
            Title: `AI Receipt ${data.receiptNumber}`,
            Author: 'ai-receipt (local)',
            Subject: 'AI Usage Receipt Estimate',
        },
    });
    const chunks = [];
    const done = new Promise((resolve, reject) => {
        doc.on('data', (c) => chunks.push(c));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.on('error', reject);
    });
    const left = 20;
    const right = 260;
    const contentW = right - left;
    doc.rect(0, 0, 280, heightPt).fill(palette.paper);
    // Fine serrated top and bottom thermal edges (56 peaks across 280pt)
    doc.save().strokeColor(palette.divider).lineWidth(0.6);
    for (let x = 0; x < 280; x += 5) {
        doc
            .moveTo(x, 6)
            .lineTo(x + 2.5, 10)
            .lineTo(x + 5, 6);
        doc
            .moveTo(x, heightPt - 6)
            .lineTo(x + 2.5, heightPt - 10)
            .lineTo(x + 5, heightPt - 6);
    }
    doc.stroke().restore();
    doc.y = 34; // generous padding above main title
    doc
        .font('Courier-Bold')
        .fontSize(12)
        .fillColor(palette.accent)
        .text(theme.wordmark, left, doc.y, { width: contentW, align: 'center' });
    doc
        .font('Courier')
        .fontSize(7.5)
        .fillColor(palette.muted)
        .text(theme.tagline, left, doc.y + 3, { width: contentW, align: 'center' });
    const dashedRule = () => {
        const yy = doc.y + 5;
        doc
            .save()
            .moveTo(left, yy)
            .lineTo(right, yy)
            .dash(3, { space: 3 })
            .strokeColor(palette.divider)
            .lineWidth(0.7)
            .stroke()
            .undash()
            .restore();
        doc.y = yy + 6;
    };
    const twoColLine = (lText, rText, bold = false, size = 8) => {
        const yy = doc.y;
        doc
            .font(bold ? 'Courier-Bold' : 'Courier')
            .fontSize(size)
            .fillColor(palette.ink);
        doc.text(lText, left, yy, { width: contentW * 0.64, continued: false });
        doc.text(rText, left, yy, { width: contentW, align: 'right' });
        doc.y = Math.max(doc.y, yy + size + 3);
    };
    dashedRule();
    twoColLine(`Receipt #: ${data.receiptNumber}`, `${data.accuracy} | ${data.currency.code}`, true);
    twoColLine(`Host: ${data.host}`, data.generatedAt.slice(0, 10));
    if (data.kind === 'receipt') {
        doc
            .font('Courier')
            .fontSize(8)
            .fillColor(palette.ink)
            .text(`Project: ${data.projectName}`, left, doc.y, { width: contentW });
        doc
            .fillColor(palette.muted)
            .text(`Session: ${data.sessionId}`, left, doc.y + 1, { width: contentW });
    }
    else {
        doc
            .font('Courier-Bold')
            .fontSize(8)
            .fillColor(palette.ink)
            .text(`Audit: ${data.windowLabel}`, left, doc.y, { width: contentW });
    }
    dashedRule();
    twoColLine('MODEL / USAGE', 'EST. COST', true, 8);
    dashedRule();
    if (models.length === 0) {
        doc
            .font('Courier')
            .fontSize(8)
            .fillColor(palette.muted)
            .text('No model usage events found.', left, doc.y, { width: contentW });
    }
    else {
        for (const m of models) {
            const costStr = m.costStatus === 'KNOWN' ? formatMoney(m.totalCostPico, data.currency) : 'PRICE UNKNOWN';
            twoColLine(`${m.displayName} [${m.accuracy}]`, costStr, true, 8.5);
            doc
                .font('Courier')
                .fontSize(7.2)
                .fillColor(palette.muted)
                .text(` ${m.calls}x | in ${formatWithCommas(m.inputTokens)} | out ${formatWithCommas(m.outputTokens)}`, left, doc.y, { width: contentW });
            const extras = formatModelExtras(m);
            if (extras.length > 0) {
                doc.text(` ${extras.join(' | ')}`, left, doc.y, { width: contentW });
            }
            const splitLine = formatModelCostSplit(m, data.currency);
            if (splitLine) {
                doc.fontSize(6.4).text(` ${splitLine}`, left, doc.y, { width: contentW });
            }
            const rateLine = formatModelRateSummary(m);
            if (rateLine) {
                doc.fontSize(6.4).text(` ${rateLine}`, left, doc.y, { width: contentW });
            }
            doc.y += 3;
        }
    }
    if (data.kind === 'audit' && data.byDay.length > 0) {
        dashedRule();
        twoColLine('BY DAY', 'TOKENS | COST', true, 7.8);
        for (const d of data.byDay) {
            twoColLine(`${d.dateLocal} (${d.calls}x)`, `${formatWithCommas(d.totalTokens)} | ${formatMoney(d.costPico, data.currency)}`, false, 7.5);
        }
    }
    if (data.kind === 'audit' && data.byProject.length > 0) {
        dashedRule();
        twoColLine('BY PROJECT', 'SESS | COST', true, 7.8);
        for (const p of data.byProject) {
            twoColLine(`${p.projectName}`, `${p.sessionsCount}s | ${formatMoney(p.costPico, data.currency)}`, false, 7.5);
        }
    }
    dashedRule();
    twoColLine('Total Calls', formatWithCommas(data.totals.calls), false, 8);
    twoColLine('Total Tokens', formatWithCommas(data.totals.totalTokens), false, 8);
    twoColLine('Subtotal', formatMoney(data.totals.subtotalPico, data.currency), false, 8);
    if (data.totals.cacheSavingsPico > 0n) {
        doc.font('Courier').fontSize(7.2).fillColor(palette.muted);
        twoColLine('Cache Saved', formatMoney(data.totals.cacheSavingsPico, data.currency), false, 7.2);
    }
    dashedRule();
    twoColLine(`TOTAL (${data.currency.code})`, formatMoney(data.totals.grandTotalPico, data.currency), true, 11.5);
    dashedRule();
    if (data.warnings.length > 0) {
        doc.font('Courier').fontSize(7).fillColor(palette.warningInk);
        for (const w of data.warnings) {
            doc.text(`! ${w}`, left, doc.y, { width: contentW });
        }
        dashedRule();
    }
    const modules = buildBarcodeModules(data.integrityHash);
    const totalModW = modules.reduce((acc, m) => acc + m, 0) * 1.3;
    let bx = 140 - totalModW / 2;
    const by = doc.y + 4;
    doc.save().fillColor(palette.ink);
    for (let i = 0; i < modules.length; i++) {
        const mw = (modules[i] ?? 1) * 1.3;
        if (i % 2 === 0) {
            doc.rect(bx, by, mw, 22).fill();
        }
        bx += mw;
    }
    doc.restore();
    doc.y = by + 26;
    doc
        .font('Courier')
        .fontSize(6.5)
        .fillColor(palette.muted)
        .text(`SHA256:${data.integrityHash.slice(0, 24).toUpperCase()}`, left, doc.y, {
        width: contentW,
        align: 'center',
    });
    doc.y += 4;
    doc.text(`ROUNDING: ${data.roundingRule}`, left, doc.y, { width: contentW, align: 'center' });
    doc.y += 3;
    doc.text(data.disclaimer, left, doc.y, { width: contentW, align: 'center' });
    doc.end();
    return done;
}
//# sourceMappingURL=pdf.js.map