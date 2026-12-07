import { createHash } from 'node:crypto';

export interface IntegrityPayload {
  kind: 'receipt' | 'audit';
  receiptNumber: string;
  host: string;
  periodStart: string;
  periodEnd: string;
  totalTokens: number;
  grandTotalPico: string;
  accuracy: string;
  models: Array<{ model: string; totalTokens: number; costPico: string }>;
}

/**
 * Computes a deterministic SHA-256 hex digest over canonical receipt metadata (never message contents).
 */
export function computeReceiptHash(payload: IntegrityPayload): string {
  const canonical = JSON.stringify(payload);
  return createHash('sha256').update(canonical, 'utf8').digest('hex');
}

/**
 * Generates deterministic vertical bar widths (1..3 modules) from the SHA-256 digest
 * to render a realistic thermal-receipt integrity barcode.
 */
export function buildBarcodeModules(hexHash: string): number[] {
  const clean = hexHash
    .replace(/[^0-9a-f]/gi, '')
    .slice(0, 32)
    .padEnd(32, '0');
  const modules: number[] = [2, 1, 1, 2]; // start guard
  for (let i = 0; i < clean.length; i++) {
    const nibble = Number.parseInt(clean[i] ?? '0', 16);
    modules.push(((nibble >> 2) & 0x3) + 1);
    modules.push((nibble & 0x3) + 1);
  }
  modules.push(2, 1, 2); // stop guard
  return modules;
}

export function renderAsciiBarcode(hexHash: string): string[] {
  const modules = buildBarcodeModules(hexHash);
  let row = '';
  for (let i = 0; i < modules.length; i++) {
    const width = modules[i] ?? 1;
    const char = i % 2 === 0 ? '█' : ' ';
    row += char.repeat(width);
  }
  const trimmed = row.slice(0, 38);
  return [trimmed, trimmed, `SHA256:${hexHash.slice(0, 16).toUpperCase()}`];
}
