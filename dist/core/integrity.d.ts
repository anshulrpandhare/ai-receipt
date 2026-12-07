export interface IntegrityPayload {
    kind: 'receipt' | 'audit';
    receiptNumber: string;
    host: string;
    periodStart: string;
    periodEnd: string;
    totalTokens: number;
    grandTotalPico: string;
    accuracy: string;
    models: Array<{
        model: string;
        totalTokens: number;
        costPico: string;
    }>;
}
/**
 * Computes a deterministic SHA-256 hex digest over canonical receipt metadata (never message contents).
 */
export declare function computeReceiptHash(payload: IntegrityPayload): string;
/**
 * Generates deterministic vertical bar widths (1..3 modules) from the SHA-256 digest
 * to render a realistic thermal-receipt integrity barcode.
 */
export declare function buildBarcodeModules(hexHash: string): number[];
export declare function renderAsciiBarcode(hexHash: string): string[];
//# sourceMappingURL=integrity.d.ts.map