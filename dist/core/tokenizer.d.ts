/**
 * Estimates token count offline using gpt-tokenizer (cl100k_base/o200k_base BPE).
 * Only used transiently in ESTIMATED mode when a host log lacks exact usage fields.
 * Text is never retained or stored on the receipt.
 */
export declare function estimateTokens(text: string): number;
//# sourceMappingURL=tokenizer.d.ts.map