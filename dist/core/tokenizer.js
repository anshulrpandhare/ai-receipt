import { encode } from 'gpt-tokenizer';
/**
 * Estimates token count offline using gpt-tokenizer (cl100k_base/o200k_base BPE).
 * Only used transiently in ESTIMATED mode when a host log lacks exact usage fields.
 * Text is never retained or stored on the receipt.
 */
export function estimateTokens(text) {
    if (!text) {
        return 0;
    }
    try {
        return encode(text).length;
    }
    catch {
        // Defensive fallback if an unusual unicode surrogate sequence fails BPE encoding.
        return Math.max(1, Math.ceil(text.length / 4));
    }
}
//# sourceMappingURL=tokenizer.js.map