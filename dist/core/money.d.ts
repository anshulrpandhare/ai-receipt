import type { CurrencySpec } from './types.js';
/** 1 USD = 10^12 pico-dollars. Allows exact integer pricing down to $0.000001 / 1M tokens. */
export declare const PICO_PER_USD = 1000000000000n;
export declare const DEFAULT_CURRENCY: CurrencySpec;
export declare const ROUNDING_RULE = "Exact integer pico-dollar (10^-12 USD) math; half-up rounding on display (2 decimals, 4 if non-zero < 0.01).";
/**
 * Parses a non-negative decimal string (e.g. "3.00", "0.075") into an integer scaled by 10^scaleDigits.
 * Throws a descriptive error on invalid input. Never uses floating-point math.
 */
export declare function parseDecimalToScaledInt(raw: string, scaleDigits: number): bigint;
/**
 * Converts a USD price-per-million-tokens string into pico-dollars per single token.
 * Since 1 USD = 10^12 pico-dollars and 1M = 10^6 tokens, $1.00 / 1M tokens = 10^6 pico-dollars/token.
 */
export declare function perMillionToPicoPerToken(perMillionStr: string): bigint;
/**
 * Computes exact cost in pico-dollars for a non-negative integer token count and a per-million rate string.
 */
export declare function computeTokenCostPico(tokens: number, perMillionStr: string): bigint;
/**
 * Converts a USD pico-dollar amount to target currency pico-units using a decimal exchange rate string.
 */
export declare function convertPicoCurrency(picoUsd: bigint, exchangeRateStr: string): bigint;
/**
 * Formats an integer pico-dollar amount into a currency string using half-up rounding.
 */
export declare function formatMoney(picoUsd: bigint, currency?: CurrencySpec, explicitDecimals?: number): string;
export declare function formatWithCommas(n: bigint | number): string;
//# sourceMappingURL=money.d.ts.map